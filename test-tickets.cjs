const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['departures.js','tickets.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
const {tripTicket,departureTicket,ticketPreferences,enturLink,ticketOperators}=
 new Function(source+';return {tripTicket,departureTicket,ticketPreferences,enturLink,ticketOperators}')();
const stop=n=>({id:'NSR:StopPlace:'+n,name:'Stop '+n});
const from=stop(1),to=stop(2);
const point=stopPlace=>({quay:{stopPlace}});
const ruter='RUT:Authority:RUT';
const ride=(id,mode='bus',a=from,b=to)=>({line:{publicCode:'35',authority:{id}},mode,start:30000,
 aimedStartTime:new Date(20000).toISOString(),fromPlace:point(a),toPlace:point(b)});

test('Ticket settings default to off and ignore old app checkboxes',()=>{
 for(const raw of [null,'bad','{}','{"enabled":"false","ruter":true}']){
  assert.deepEqual(ticketPreferences(raw),{enabled:false})
 }
 for(const entur of [true,false]){
  assert.deepEqual(ticketPreferences(JSON.stringify({enabled:true,entur,ruter:true})),{enabled:true})
 }
});
test('Only supported services can link to Entur',()=>{
 for(const [id,mode] of [['AKT:Authority:AKT_ID','bus'],[ruter,'metro'],[ruter,'water'],[ruter,'tram'],
  ['VYG:Authority:VY','rail'],['SJN:Authority:SJN','rail']]){
  const item=tripTicket({rides:[ride(id,mode)]},100);
  assert.equal(new URL(enturLink(item.query)).host,'entur.no');
  assert.equal(new URLSearchParams(item.query).get('transportModes'),mode)
 }
 for(const rides of [[],[ride(null)],[ride('VYG:Authority:VY')],[ride('FLT:Authority:FLT','rail')],
  [ride(ruter),ride('UNKNOWN','bus',to,stop(3))],[ride(ruter,'bus',from,from)],[ride(ruter,'bus',from,{name:'x'})]]){
  assert.equal(tripTicket({rides},10),undefined)
 }
 assert.equal(tripTicket({rides:[ride(ruter)]},30000),undefined)
});
test('Transfers use the first boarding time, all transport modes and final alighting stop',()=>{
 const route={origin:'home address',start:100,rides:[ride(ruter),ride('SJN:Authority:SJN','rail',to,stop(3))]};
 const info=tripTicket(route,1000);
 assert.equal(info.expires,30000);
 assert.deepEqual(Object.fromEntries(new URLSearchParams(info.query)),{
  startId:from.id,stopId:stop(3).id,date:'20000',timepickerMode:'departAfter',transportModes:'bus,rail'
 })
});
test('Departure boards require one unambiguous destination, not the terminus',()=>{
 const state={place:from,mode:'bus'};
 const row={expected:30000,scheduled:20000,authority:ruter,line:'1',
  onward:[{name:to.name,stopPlace:to},{name:'End',stopPlace:stop(3)}]};
 assert.equal(departureTicket(state,row,null,1),undefined);
 const lookup=dest=>departureTicket(state,row,dest,1);
 assert.equal(new URLSearchParams(lookup({name:to.name}).query).get('stopId'),to.id);
 row.onward.push({name:to.name,stopPlace:stop(4)});
 assert.equal(lookup({name:to.name}),undefined);
 assert.equal(new URLSearchParams(lookup(to).query).get('stopId'),to.id)
});
test('One Entur link and one switch cover all listed partners',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const settings=html.split('id="settings"')[1].split('</dialog>')[0];
 const dialog=html.split('id="ticketDialog"')[1].split('</dialog>')[0];
 assert.equal(settings.match(/<input /g).length,1);
 assert.equal(dialog.match(/<a /g).length,1);
 assert.ok(dialog.includes('Go to Entur to buy tickets'));
 assert.ok(fs.readFileSync('ui.js','utf8').includes('"Go to Entur to buy tickets":"Gå til Entur for billettkjøp"'));
 const query=tripTicket({rides:[ride(ruter)]},1000).query;
 assert.equal(enturLink(query),'https://entur.no/reiseresultater?'+query);
 for(const {name} of Object.values(ticketOperators))assert.ok(settings.includes(name),name);
 for(const name of ['Vy Buss','Vy Gjøvikbanen','Vy Tog'])assert.ok(settings.includes(name))
});
test('Regional and train journeys use the same providers as boards',()=>{
 for(const [id,mode] of [['ATB:Authority:2','tram'],['SKY:Authority:SKY','tram'],['KOL:Authority:8','bus'],
  ['TRO:Authority:1','bus'],['VYG:Authority:FLB','rail'],['GOA:Authority:GOA','rail'],['VYG:Authority:TAG','rail']]){
  const leg=ride(id,mode);
  const row={expected:leg.start,scheduled:20000,authority:id,line:leg.line.publicCode,onward:[{stopPlace:to}]};
  const item=tripTicket({rides:[leg]},100);
  assert.ok(item,id);
  assert.deepEqual(departureTicket({place:from,mode},row,to,100),item)
 }
});
test('Only supported coach, airport bus and boat routes get the right Entur search filter',()=>{
 function lookup(id,code,mode='bus',transportSubmode){
  const leg=ride(id,mode);
  leg.line.publicCode=code;
  leg.transportSubmode=transportSubmode;
  const info=tripTicket({rides:[leg]},100);
  return info&&new URLSearchParams(info.query).get('transportModes')
 }
 const norway='NWY:Authority:d1ea7af1-3c2a-4825-893f-21408ef08480';
 assert.equal(lookup(norway,'NW400'),'coach');
 assert.equal(lookup('FLI:Authority:FlixMobility','FX652'),'coach');
 assert.equal(lookup(norway,'FB50'),'flybuss');
 assert.equal(lookup('NBU:Authority:002','FB5'),'flybuss');
 assert.equal(lookup(norway,'FB73'),undefined);
 assert.equal(lookup('SKY:Authority:SKY','490','water'),'water');
 assert.equal(lookup('SKY:Authority:SKY','999','water'),undefined);
 assert.equal(lookup('NOR:Authority:12','23','water','highSpeedPassengerService'),'water');
 assert.equal(lookup('NOR:Authority:12','23','water','localCarFerry'),undefined)
});
