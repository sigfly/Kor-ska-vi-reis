const assert=require('node:assert/strict');
const {test}=require('node:test');
const source=require('node:fs').readFileSync('departures.js','utf8');
const load=new Function('translate',source+
 ';return {departureRows,splitDirections,directionText,countdown,destinationOptions,matchingDepartures,displayedVia,parseFavorites,favoriteIndex,placeChoices,plannerChoices,closestBoard,directRoute,routeIndex,parseRoutes,routeSide,destinationStop}');
const {departureRows,splitDirections,directionText,countdown,destinationOptions,matchingDepartures,displayedVia,parseFavorites,favoriteIndex,placeChoices}=load(s=>s);

const now=Date.parse('2026-01-01T23:55:00+01:00');
const at=seconds=>new Date(now+seconds*1000).toISOString();
const place={name:'Centre',latitude:60,longitude:10};
function call(seconds,lat=61){
 return {
  aimedDepartureTime:at(seconds),expectedDepartureTime:at(seconds),realtime:true,forBoarding:true,
  quay:{id:'A',publicCode:'4'},serviceJourney:{directionType:'unknown',operator:{name:'VY'},line:{publicCode:'L1'}},
  serviceJourneyEstimatedCalls:{next:['North','Centre','Local','Hub','Junction','Skipped','Last'].map(name=>({
   cancellation:name==='Skipped',quay:{name,latitude:lat,longitude:10,
    stopPlace:{stopInterchangePriority:name==='Hub'?'preferred':name==='Junction'?'recommended':'allowed'}}
  }))},
  destinationDisplay:{frontText:'Different headsign',via:['North']}
 }
}
const delayed={...call(-60),expectedDepartureTime:at(330)};
const rows=departureRows([delayed,call(250),call(-61),
 {...call(80),forBoarding:false},{...call(70),cancellation:true},{...call(60),actualDepartureTime:at(-2)},
 {...call(500,59),expectedDepartureTime:null,realtime:false}],place,now);
assert.deepEqual(rows.map(r=>r.expected-now),[250000,330000,500000]);
assert.equal(rows[1].scheduled,now-60000);
assert.equal(rows[2].live,false);
assert.deepEqual(rows[0].via,['North','Hub','Junction']);
assert.equal(rows[0].end,'Last');
assert.equal(rows[0].line,'L1');
assert.equal(rows[0].provider,'VY');
assert.equal(rows[0].track,'4');
const rail=splitDirections(rows,true);
assert.equal(rail.axis,'y');
assert.deepEqual(rail.groups.map(g=>g.length),[2,1]);
assert.match(directionText(rail.groups[1],rail.axis,1),/Southbound/);
assert.match(load(s=>({Southbound:'Sørover',Towards:'Mot'}[s])).directionText(rail.groups[1],rail.axis,1),/^Sørover · Mot Last$/);

const short=call(90);
short.serviceJourneyEstimatedCalls.next=short.serviceJourneyEstimatedCalls.next.slice(-1);
assert.deepEqual(departureRows([short],place,now)[0].via,[]);
const buses=rows.map((r,i)=>({...r,quay:i===1?'B':'A',direction:'inbound'}));
const split=splitDirections(buses,false);
assert.deepEqual(split.groups.map(g=>g.length),[2,1]);
assert.deepEqual(splitDirections(buses.slice(1),false,split.axis).groups,[[buses[2]],[buses[1]]]);
const terminal=buses.map((r,i)=>({...r,quay:String(i),direction:i?'outbound':'inbound'}));
assert.deepEqual(splitDirections(terminal,false).groups.map(g=>g.length),[1,2]);
assert.deepEqual(splitDirections([],false).groups,[[],[]]);

// The options and the nine filtered rows both come from the whole direction.
const branches=Array.from({length:30},(_,i)=>({
 expected:now+i*1000,end:i<10?'Oslo S':i%2?'Ås':'Ski',y:1
}));
for(const row of branches)row.destinations=[row.end];
const [north,south]=splitDirections([...branches,{end:'Moss',destinations:['Moss'],y:-1}],true,'y').groups;
const all=new Set(),selected=new Set(['Ski','Ås']);
assert.deepEqual(destinationOptions(north,all).map(o=>o.name),['Oslo S','Ski','Ås']);
assert.deepEqual(destinationOptions(south,all),[{name:'Moss',available:true}]);
assert.deepEqual(matchingDepartures(north,all),branches.slice(0,9));
assert.deepEqual(matchingDepartures(north,selected),branches.slice(10,19));
assert.deepEqual(matchingDepartures(north,new Set(['Ski'])),branches.filter(r=>r.end==='Ski').slice(0,9));
assert.deepEqual(matchingDepartures(south,selected),[]);
assert.deepEqual(destinationOptions([{end:'—',destinations:[]}],new Set(['Ski'])),[{name:'Ski',available:false}]);
assert.deepEqual(matchingDepartures(rows,new Set(['Last'])).map(r=>r.expected-now),[250000,330000,500000]);
const express=call(80);
express.serviceJourneyEstimatedCalls.next[2].forAlighting=false;
const mixed=departureRows([express,call(110)],place,now);
assert.deepEqual(destinationOptions(mixed,all).map(o=>o.name),['Hub','Junction','Last','Local','North']);
assert.deepEqual(matchingDepartures(mixed,new Set(['Local'])),[mixed[1]]);
assert.deepEqual(matchingDepartures(mixed,new Set(['Local','Last'])),mixed);
assert.deepEqual(matchingDepartures(mixed,new Set(['Skipped','Centre'])),[]);
assert.ok(displayedVia(mixed[1],new Set(['Local'])).includes('Local'));
assert.equal(displayedVia(mixed[1],new Set(['Local'])).length,3);
assert.deepEqual(departureRows([{...call(90),serviceJourneyEstimatedCalls:null}],place,now)[0].destinations,['Different headsign']);

for(const [seconds,text] of [[-60,'-01:00'],[-59,'-00:59'],[-1,'-00:01'],[0,'00:00'],[0.1,'00:01'],[65,'01:05'],[3599,'59:59'],
 [3600,'1:00:00'],[3661,'1:01:01'],[90000,'25:00:00']]){
 assert.equal(countdown(now+seconds*1000,now),text)
}
const recent=departureRows([call(-61),call(-60),{...call(-1),actualDepartureTime:at(-1)},call(0)],place,now);
assert.deepEqual(recent.map(r=>r.expected-now),[-60000,-1000,0]);
const held=departureRows([],place,now+15000,recent);
assert.deepEqual(held,recent.slice(1));
assert.equal(departureRows([],place,now+60999,held).length,1);
assert.equal(departureRows([],place,now+61000,held).length,0);
const updated=departureRows([{...call(-1),cancellation:true},{...call(0),expectedDepartureTime:at(90)}],place,now+15000,held);
assert.deepEqual(updated.map(r=>r.expected-now),[90000]);
console.log('Departure checks passed');

const station={...place,id:'NSR:StopPlace:1'};
const bus={place:station,mode:'bus',axis:{firstQuay:'A'},side:1};
const train={place:station,mode:'rail'};
assert.deepEqual(parseFavorites('oops'),[]);
assert.deepEqual(parseFavorites(JSON.stringify([null,{},bus,train,bus,{...bus,mode:'car'}])),[bus,train]);
assert.equal(favoriteIndex([bus,train],{...train,side:1}),1);
const stops=Array.from({length:10},(_,i)=>({...bus,place:{...station,id:'NSR:StopPlace:'+i}}));
assert.deepEqual(parseFavorites(JSON.stringify(stops)),stops.slice(0,9));
const feature={properties:{...station,mode:[{tram:null},{bus:null},{metro:null},{rail:null}]},geometry:{coordinates:[10,60]}};
const address={...feature,properties:{id:'KVE:1',name:'Gate 2'}};
assert.deepEqual(placeChoices([feature,feature,address],true).map(c=>c.mode),['bus','rail','tram','metro']);
assert.equal(placeChoices([feature,feature,address]).length,2);
for(const category of ['ferryStop','ferryPort','harbourPort']){
 const port={...feature,properties:{...station,category:[category]}};
 assert.deepEqual(placeChoices([port],true).map(c=>c.mode),['water'])
}
const interchange={...feature,properties:{...station,mode:[{water:null},{bus:null}]}};
assert.deepEqual(placeChoices([interchange],true).map(c=>c.mode),['bus','water']);
const harbor={place:station,mode:'water'};
assert.deepEqual(parseFavorites(JSON.stringify([bus,harbor,harbor])),[bus,harbor]);
console.log('Stop and favorite checks passed');

const {plannerChoices}=load(s=>s);
const osloS={...feature,properties:{...station,name:'Oslo S',mode:[{bus:'railReplacementBus'},{rail:null}]}};
test('Planner finds train stations by Norwegian and English names',async()=>{
 for(const text of ['Oslo togstasjon','Oslo jernbanestasjon','Oslo train station','Railway station Oslo','Train station Oslo']){
  const results=await plannerChoices(text,async query=>{
   assert.deepEqual(query,{text:'Oslo',layers:'venue',categories:'railStation'});
   return [osloS]
  });
  assert.equal(results[0].kind,'Train station');
  assert.equal(results[0].place.name,'Oslo S')
 }
 assert.deepEqual(placeChoices([osloS],true).map(c=>c.mode),['bus','rail'])
});
test('Generic station searches keep other modes and deduplicate shared results',async()=>{
 const metro={...feature,properties:{...station,name:'Other station',category:['metroStation']}};
 const results=await plannerChoices('Oslo stasjon',async query=>query.categories?[osloS]:[metro,osloS]);
 assert.deepEqual(results.map(c=>c.place.name),['Oslo S','Other station']);
 const partial=await plannerChoices('Oslo station',async query=>{
  if(query.categories)throw Error('Unavailable');
  return [metro]
 });
 assert.deepEqual(partial.map(c=>c.place.name),['Other station']);
 await assert.rejects(plannerChoices('Oslo station',async()=>{throw Error('Offline')}),/Offline/)
});
test('Planner surfaces an exact station match without filtering out addresses',async()=>{
 const ski={...feature,properties:{...station,name:'Ski stasjon',category:['railStation']}};
 const results=await plannerChoices('Ski',async query=>{
  assert.deepEqual(query,{text:'Ski'});
  return [...Array.from({length:12},(_,i)=>({...address,properties:{name:'Skiveien '+i,category:['vegadresse']}})),ski]
 });
 assert.equal(results.length,10);
 assert.equal(results[0].kind,'Train station');
 assert.equal(results[1].kind,'Address')
});

const {closestBoard,directRoute,routeIndex,parseRoutes,routeSide}=load(s=>s);
const platform={...station,id:'NSR:StopPlace:10',parent:station};
const edge=(distance,mode)=>({node:{distance,place:{stopPlace:{...platform,transportMode:[mode]}}}});
assert.deepEqual(closestBoard([edge(30,'metro'),edge(10,'water'),edge(20,'tram')]),harbor);
assert.deepEqual(closestBoard([edge(30,'metro'),edge(10,'air'),edge(20,'tram')]),{place:station,mode:'tram'});
assert.deepEqual(closestBoard([edge(3,'coach')]),{place:station,mode:'bus'});
assert.equal(closestBoard([]),null);
const destination={id:'NSR:StopPlace:2',name:'Hub'};
const ride={mode:'rail',fromPlace:{quay:{stopPlace:platform}},toPlace:{name:'Hub',quay:{stopPlace:destination}}};
const route=directRoute({rides:[ride]});
assert.deepEqual(route,{place:station,mode:'rail',destination});
assert.equal(directRoute({rides:[ride,ride]}),null);
assert.equal(directRoute({rides:[]}),null);
assert.equal(directRoute({rides:[{...ride,fromPlace:{name:'Centre'}}]}),null);
assert.equal(routeIndex([route],{...route,mode:'bus'}),-1);
assert.equal(routeIndex([route],{...route,destination:{...destination,id:'NSR:StopPlace:3'}}),-1);
const sailing=directRoute({rides:[{...ride,mode:'water'}]});
assert.deepEqual(sailing,{...harbor,destination});
assert.deepEqual(parseRoutes(JSON.stringify([null,{},route,route,sailing,{...route,mode:'air'}])),[route,sailing]);
assert.deepEqual(parseRoutes('bad JSON'),[]);

// An intermediate stop is valid, a namesake or a skipped stop is not.
const throughCall=call(300);
const hub=throughCall.serviceJourneyEstimatedCalls.next[3];
hub.quay.stopPlace={...destination,id:'NSR:StopPlace:20',parent:destination};
const [through]=departureRows([throughCall],place,now);
const [namesake]=departureRows([call(100)],place,now);
hub.forAlighting=false;
const [skipping]=departureRows([throughCall],place,now);
assert.equal(routeSide([[namesake],[through]],destination,now),1);
assert.equal(routeSide([[{...through,expected:now-1}],[through]],destination,now),1);
assert.equal(routeSide([[skipping],[namesake]],destination,now),null);
assert.deepEqual(matchingDepartures([namesake,through,skipping],new Set(['Hub']),destination),[through]);
console.log('Closest stop and favorite route checks passed');

// Arrival predictions belong to the chosen stop, independently of the origin's delay.
const {destinationStop}=load(s=>s);
const predicted=call(90);
predicted.expectedDepartureTime=at(120);
const callsAhead=predicted.serviceJourneyEstimatedCalls.next;
Object.assign(callsAhead[3],{aimedArrivalTime:at(600),expectedArrivalTime:at(784),realtime:true});
callsAhead[3].quay.stopPlace=destination;
Object.assign(callsAhead[6],{aimedArrivalTime:at(960),realtime:false});
const [predictedRow]=departureRows([predicted],place,now);
for(const choice of [destination,{name:'Hub'}]){
 const stop=destinationStop(predictedRow,choice);
 assert.equal(stop.arrival,at(784));
 assert.equal(stop.arrivalLive,true)
}
const last=destinationStop(predictedRow,{name:'Last'});
assert.equal(last.arrival,at(960));
assert.equal(last.arrivalLive,false);
assert.equal(destinationStop(predictedRow,{name:'Skipped'}),undefined);
assert.equal(destinationStop(skipping,destination),undefined);
assert.equal(destinationStop(namesake,destination),undefined);
callsAhead[3].expectedArrivalTime=at(813);
const [refreshed]=departureRows([predicted],place,now,[predictedRow]);
assert.equal(destinationStop(refreshed,destination).arrival,at(813));
console.log('Arrival predictions, scheduled fallback and refresh checks passed');
