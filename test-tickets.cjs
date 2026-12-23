const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['departures.js','tickets.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
const {tripTicket,departureTicket,ticketPreferences,nativeTicketLink}=
 new Function(source+';return {tripTicket,departureTicket,ticketPreferences,nativeTicketLink}')();
const stop=n=>({id:'NSR:StopPlace:'+n,name:'Stop '+n});
const from=stop(1),to=stop(2);
const point=stopPlace=>({quay:{stopPlace}});
const ruter='RUT:Authority:RUT';
const ride=(id,mode='bus',a=from,b=to)=>({line:{publicCode:'35',authority:{id}},mode,start:30000,
 aimedStartTime:new Date(20000).toISOString(),fromPlace:point(a),toPlace:point(b)});

test('Ticket settings require an explicit opt-in for every app',()=>{
 for(const raw of [null,'bad','{}','{"enabled":"false","ruter":1}']){
  assert.deepEqual(ticketPreferences(raw),{enabled:false,entur:false,ruter:false})
 }
 assert.deepEqual(ticketPreferences('{"enabled":true,"entur":true}'),{enabled:true,entur:true,ruter:false})
});
test('Only supported services can link to Entur',()=>{
 for(const [id,mode] of [['AKT:Authority:AKT_ID','bus'],[ruter,'metro'],[ruter,'water'],[ruter,'tram'],
  ['VYG:Authority:VY','rail'],['SJN:Authority:SJN','rail']]){
  const item=tripTicket({rides:[ride(id,mode)]},100);
  assert.equal(item.ruter,id===ruter);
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
 assert.equal(info.ruter,false);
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
 assert.ok(lookup(to).ruter)
});
test('Android intents route failures back to this tab and iOS links use official domains',()=>{
 const back='https://sigfly.github.io/Kor-ska-vi-reis/#ticket-failed-123';
 for(const [app,host,pkg] of [['entur','entur.no','no.entur'],['ruter','app.ruter.no','no.ruter.reise']]){
  const query=tripTicket({rides:[ride(ruter)]},1000).query;
  const url=nativeTicketLink(app,query,true,back);
  assert.ok(url.includes('package='+pkg+';'));
  assert.equal(decodeURIComponent(url.split('browser_fallback_url=')[1].split(';')[0]),back);
  const ios=new URL(nativeTicketLink(app,query,false));
  assert.equal(ios.host,host);
  assert.equal(ios.searchParams.get('startId'),app==='entur'?from.id:null)
 }
});
test('A failed launch must match a pending attempt and only clears that app',()=>{
 const handlers={},elements={};
 const prefs={enabled:true,ruter:true,entur:true};
 const sessionStorage={getItem:()=>JSON.stringify({hash:'#ticket-failed-real',app:'ruter'}),removeItem(){}};
 const localStorage={getItem:()=>JSON.stringify(prefs),setItem:(_,value)=>Object.assign(prefs,JSON.parse(value))};
 const location={hash:'#ticket-failed-fake'};
 const window={addEventListener:(key,fn)=>{handlers[key]=fn}};
 require('node:vm').runInNewContext(source,{window,navigator:{userAgent:'Android'},location,
  history:{replaceState(){}},sessionStorage,localStorage,translate:s=>s,
  $:id=>elements[id]??={addEventListener(){},showModal(){this.open=true}}});
 handlers.hashchange();
 assert.equal(prefs.ruter,true);
 location.hash='#ticket-failed-real';
 handlers.hashchange();
 assert.deepEqual(prefs,{enabled:true,ruter:false,entur:true});
 assert.equal(elements.ruterInstalled.checked,false)
});
