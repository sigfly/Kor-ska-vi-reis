const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['departures.js','journeys.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
const {localTime,timestampFor,normalizeTrip,findJourneys,candidateData,readCandidates,rideLabel,boardingLabel}=
 new Function(source+';return {localTime,timestampFor,normalizeTrip,findJourneys,candidateData,readCandidates,rideLabel,boardingLabel}')();

const now=Date.parse('2026-01-01T22:45:00Z');
assert.equal(localTime(now),'2026-01-01T23:45');
assert.equal(timestampFor('2026-01-01T23:45'),now);
assert.equal(timestampFor('2026-07-01T12:00'),Date.parse('2026-07-01T10:00:00Z'));
assert.ok(Number.isNaN(timestampFor('2026-03-29T02:15')));
assert.equal(timestampFor('2026-10-25T02:15'),Date.parse('2026-10-25T00:15:00Z'));

const at=minutes=>new Date(now+minutes*60000).toISOString();
const leg=(mode,start,end,distance)=>({
 mode,distance,expectedStartTime:at(start),expectedEndTime:at(end),
 fromPlace:{name:'A'},toPlace:{name:'B'},line:{publicCode:'1'}
});
const trip=start=>({legs:[leg('foot',start,start+3,150),leg('metro',start+3,start+14),
 leg('foot',start+14,start+17,210),leg('rail',start+23,start+40),leg('foot',start+40,start+41,55)]});
const route=normalizeTrip(trip(2));
assert.equal(route.start,now+120000);
assert.equal(route.end-route.start,41*60000);
assert.equal(route.walk,415);
assert.equal(route.walkingTime,7*60000);
assert.deepEqual(route.rides.map(r=>r.mode),['metro','rail']);
assert.equal(normalizeTrip({legs:[leg('foot',0,3,240)]}),null);
assert.equal(normalizeTrip({legs:[leg('air',2,8)]}),null);
const ferry={...leg('water',2,28),transportSubmode:'localCarFerry'};
assert.equal(rideLabel(ferry),'Car ferry');
assert.equal(rideLabel({...ferry,transportSubmode:'localPassengerFerry'}),'Passenger ferry');
assert.equal(rideLabel(leg('water',1,3)),'Ferry / boat');
assert.equal(boardingLabel('water'),'Quay');
assert.equal(boardingLabel('rail'),'Track');
assert.equal(boardingLabel('bus'),'Platform');
const transfer=normalizeTrip({legs:[ferry,leg('foot',28,32,260),leg('bus',38,45)]});
assert.deepEqual(transfer.rides.map(r=>r.mode),['water','bus']);
assert.equal(transfer.walk,260);
const restored=readCandidates(JSON.stringify([candidateData(transfer)]),now);
assert.equal(rideLabel(restored[0].rides[0]),'Car ferry');
assert.equal(normalizeTrip({legs:[leg('tram',2,8),leg('rail',7,10)]}),null);
assert.equal(normalizeTrip({legs:[{...leg('tram',2,8),fromEstimatedCall:{cancellation:true}}]}),null);
assert.equal(normalizeTrip({legs:[leg('trolleybus',2,8)]}).rides[0].mode,'bus');

const saved=JSON.stringify([candidateData(normalizeTrip(trip(3))),null,candidateData(route),candidateData(route)]);
assert.deepEqual(readCandidates(saved,now).map(r=>r.start),[route.start,route.start+60000]);
assert.equal(readCandidates(saved,route.start-1).length,2);
assert.equal(readCandidates(saved,route.start).length,1);
assert.deepEqual(readCandidates(saved,route.start+60000),[]);
assert.deepEqual(readCandidates('bad JSON',now),[]);

async function run(){
 const from={latitude:60,longitude:11},to={latitude:61,longitude:10};
 const params={from,to,time:now,arrive:false};
 const controller=new AbortController();
 const cursors=[];
 const {routes}=await findJourneys(params,controller,async(q,v)=>{
  assert.deepEqual(v.from.coordinates,from);
  assert.deepEqual(v.modes.map(m=>m.transportMode).sort(),['bus','coach','metro','rail','tram','trolleybus','water']);
  cursors.push(v.cursor);
  const times=v.cursor?[12,65,80,120,140]:[-2,2,12,2];
  return {trip:{tripPatterns:times.map(trip),nextPageCursor:'later'}}
 });
 assert.deepEqual(cursors,[null,'later']);
 const crossing=await findJourneys({...params,types:['water']},controller,async(q,v)=>{
  assert.deepEqual(v.modes,[{transportMode:'water'}]);
  return {trip:{tripPatterns:[{legs:[ferry]}]}}
 });
 assert.equal(crossing.routes[0].rides[0].mode,'water');
 assert.deepEqual(routes.map(r=>(r.start-now)/60000),[2,12,65,80,120]);
 const earlier=await findJourneys({...params,arrive:true,types:['rail','metro']},controller,async(q,v)=>{
  assert.deepEqual(v.modes,[{transportMode:'rail'},{transportMode:'metro'}]);
  assert.ok(v.arrive);
  assert.ok(v.cursor===null||v.cursor==='earlier');
  return {trip:{tripPatterns:(v.cursor?[-80,-121,-170]:[-20,-70,-41]).map(trip),previousPageCursor:'earlier'}}
 });
 assert.deepEqual(earlier.routes.map(r=>(r.end-now)/60000),[0,-29,-39,-80,-129]);
 const partial=await findJourneys(params,controller,async(q,v)=>{
  if(v.cursor)throw Error('Temporary outage');
  return {trip:{tripPatterns:[trip(4)],nextPageCursor:'later'}}
 });
 assert.equal(partial.routes.length,1);
 assert.equal(partial.partial,true);
 console.log('Journey, transfer, time zone, pagination and candidate checks passed')
}
run().catch(error=>{console.error(error);process.exitCode=1});
