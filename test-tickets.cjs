const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['departures.js','tickets.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
const {tripTicket,departureTicket,ticketPreferences,enturLink,androidEnturLink}=
 new Function(source+';return {tripTicket,departureTicket,ticketPreferences,enturLink,androidEnturLink}')();
const stop=n=>({id:'NSR:StopPlace:'+n,name:'Stop '+n});
const from=stop(1),to=stop(2);
const point=stopPlace=>({quay:{stopPlace}});
const ruter='RUT:Authority:RUT';
const ride=(id,mode='bus',a=from,b=to)=>({line:{publicCode:'35',authority:{id}},mode,start:30000,
 aimedStartTime:new Date(20000).toISOString(),fromPlace:point(a),toPlace:point(b)});

test('Ticket settings default to off and discard obsolete Ruter preferences',()=>{
 for(const raw of [null,'bad','{}','{"enabled":"false","ruter":true}']){
  assert.deepEqual(ticketPreferences(raw),{enabled:false,entur:false})
 }
 assert.deepEqual(ticketPreferences('{"enabled":true,"entur":true,"ruter":true}'),{enabled:true,entur:true})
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
test('Universal links, the website and Android all receive the same Entur search',()=>{
 const back='https://sigfly.github.io/Kor-ska-vi-reis/#ticket-failed-123';
 const query=tripTicket({rides:[ride(ruter)]},1000).query;
 assert.equal(enturLink(query),'https://entur.no/reiseresultater?'+query);
 assert.equal(enturLink(query,true),'https://www.entur.no/reiseresultater?'+query);
 const url=androidEnturLink(query,back);
 assert.ok(url.startsWith('intent://entur.no/reiseresultater?'+query+'#Intent;scheme=https;package=no.entur;'));
 assert.equal(decodeURIComponent(url.split('browser_fallback_url=')[1].split(';')[0]),back)
});
test('A matching Android failure clears the checkmark and opens the same search on the web once',()=>{
 const handlers={},elements={};
 const prefs={enabled:true,entur:true};
 const query=tripTicket({rides:[ride(ruter)]},1000).query;
 let attempt=JSON.stringify({hash:'#ticket-failed-real',app:'entur',query});
 const sessionStorage={getItem:()=>attempt,removeItem(){attempt=null}};
 const localStorage={getItem:()=>JSON.stringify(prefs),setItem:(_,value)=>Object.assign(prefs,JSON.parse(value))};
 const redirects=[];
 const location={hash:'#ticket-failed-fake',assign:url=>redirects.push(url)};
 const window={addEventListener:(key,fn)=>{handlers[key]=fn}};
 require('node:vm').runInNewContext(source,{window,navigator:{userAgent:'Android'},location,
  history:{replaceState(){}},sessionStorage,localStorage,translate:s=>s,
  $:id=>elements[id]??={addEventListener(){},showModal(){this.open=true}}});
 handlers.hashchange();
 assert.equal(prefs.entur,true);
 assert.equal(redirects.length,0);
 location.hash='#ticket-failed-real';
 handlers.hashchange();
 handlers.pageshow();
 assert.deepEqual(prefs,{enabled:true,entur:false});
 assert.equal(elements.enturInstalled.checked,false);
 assert.deepEqual(redirects,[enturLink(query,true)])
});
