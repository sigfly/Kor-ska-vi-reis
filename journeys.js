const clientName='sigfly-korskavireis';
async function journeyQuery(query,variables,controller){
 const timer=setTimeout(()=>controller.abort(),14000);
 try{
  const res=await fetch('https://api.entur.io/journey-planner/v3/graphql',{
   method:'POST',headers:{'Content-Type':'application/json','ET-Client-Name':clientName},
   body:JSON.stringify({query,variables}),signal:controller.signal
  });
  if(!res.ok)throw Error('HTTP '+res.status);
  const {data,errors}=await res.json();
  if(!data||errors?.length)throw Error(errors?.[0]?.message||'No data');
  return data
 }finally{clearTimeout(timer)}
}

const tripQuery=`query Routes($from:Location!,$to:Location!,$time:DateTime!,$arrive:Boolean!,$cursor:String,$modes:[TransportModes!]!){
 trip(from:$from,to:$to,dateTime:$time,arriveBy:$arrive,pageCursor:$cursor,numTripPatterns:7,
      modes:{accessMode:foot,egressMode:foot,directMode:foot,transportModes:$modes}){
  nextPageCursor previousPageCursor
  tripPatterns{
   legs{
    mode transportSubmode distance expectedStartTime expectedEndTime aimedStartTime aimedEndTime realtime
    fromPlace{name quay{publicCode stopPlace{id name latitude longitude parent{id name}}}}
    toPlace{name quay{publicCode stopPlace{id name parent{id name}}}}
    line{publicCode name authority{id}} serviceJourney{id}
    fromEstimatedCall{destinationDisplay{frontText} cancellation}
   }
  }
 }
}`;

const osloDate=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',
 day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// Interpret the selected wall time in Norway, including on devices in other time zones.
function localTime(timestamp){
 const p=Object.fromEntries(osloDate.formatToParts(timestamp).map(part=>[part.type,part.value]));
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute
}
function timestampFor(input){
 const utc=Date.parse(input+'Z');
 if(!Number.isFinite(utc))return NaN;
 // The earlier occurrence wins when the clock goes back. Skip nonexistent times in March.
 return [utc-7200000,utc-3600000].find(t=>localTime(t)===input)??NaN
}
function locationInput({latitude,longitude}){
 return {coordinates:{latitude,longitude}}
}
function rideLabel({mode,transportSubmode}){
 if(mode==='water'){
  if(/CarFerry$/i.test(transportSubmode))return 'Car ferry';
  if(/PassengerFerry$/i.test(transportSubmode))return 'Passenger ferry'
 }
 return modeLabels[mode]
}
function normalizeTrip(pattern){
 const legs=[],rides=[];
 let walk=0,walkingTime=0;
 for(const leg of pattern.legs||[]){
  const start=Date.parse(leg.expectedStartTime||leg.aimedStartTime);
  const end=Date.parse(leg.expectedEndTime||leg.aimedEndTime);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||start<legs.at(-1)?.end)return null;
  const mode=busModes.includes(leg.mode)?'bus':leg.mode;
  const part={...leg,start,end,mode};
  if(mode==='foot'){
   if(!Number.isFinite(leg.distance))return null;
   walk+=leg.distance;
   walkingTime+=end-start
  }else{
   if(!Object.hasOwn(modeLabels,mode)||leg.fromEstimatedCall?.cancellation)return null;
   rides.push(part)
  }
  legs.push(part)
 }
 if(!rides.length)return null;
 const start=legs[0].start,end=legs.at(-1).end;
 const key=JSON.stringify([start,end,rides.map(r=>[r.serviceJourney?.id||r.line?.publicCode,r.start,r.fromPlace.name,r.toPlace.name])]);
 return {legs,rides,key,start,end,walk,walkingTime}
}
function candidateData({origin,destination,legs}){
 return {origin,destination,legs}
}
function readCandidates(raw,now){
 const future=new Map();
 try{
  for(const item of JSON.parse(raw||'[]')){
   try{
    const route=normalizeTrip(item);
    if(route&&route.start>now){
     const {origin,destination}=item;
     future.set(route.key,{...route,origin,destination})
    }
   }catch{} // Ignore a damaged entry without losing the other trips.
  }
 }catch{}
 return [...future.values()].sort((a,b)=>a.start-b.start)
}
async function findJourneys({from,to,time,arrive,types=Object.keys(modesByType)},controller,query=journeyQuery){
 const matches=new Map(),seen=new Set();
 const modes=types.flatMap(type=>modesByType[type]).map(transportMode=>({transportMode}));
 const variables={from:locationInput(from),to:locationInput(to),time:new Date(time).toISOString(),arrive,modes};
 let cursor=null,partial=false;
 // Follow Entur's search windows, including beyond the first hour on sparse routes.
 for(let page=0;page<5;page++){
  let trip;
  try{
   ({trip}=await query(tripQuery,{...variables,cursor},controller));
   if(!trip?.tripPatterns)throw Error('No trip data')
  }catch(error){
   if(!matches.size)throw error;
   partial=true;
   break
  }
  for(const pattern of trip.tripPatterns){
   const route=normalizeTrip(pattern);
   if(!route||(arrive?route.end>time:route.start<time))continue;
   matches.set(route.key,route)
  }
  cursor=arrive?trip.previousPageCursor:trip.nextPageCursor;
  if(matches.size>=5||!cursor||seen.has(cursor)||controller.signal.aborted)break;
  seen.add(cursor)
 }
 const ranked=[...matches.values()].sort((a,b)=>arrive?b.end-a.end||b.start-a.start:a.start-b.start||a.end-b.end);
 return {routes:ranked.slice(0,5),partial}
}
