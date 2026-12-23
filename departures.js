const departureQuery=`query Board($id:String!,$modes:[TransportModes!]!,$limit:Int!,$start:DateTime!){
 stopPlace(id:$id){
  estimatedCalls(startTime:$start,numberOfDepartures:$limit,numberOfDeparturesPerLineAndDestinationDisplay:24,
                 timeRange:604800,arrivalDeparture:departures,
                 includeCancelledTrips:true,filters:[{select:[{transportModes:$modes}]}]){
   aimedDepartureTime expectedDepartureTime actualDepartureTime realtime forBoarding cancellation
   destinationDisplay{frontText via} quay{id publicCode}
   datedServiceJourney{id}
   serviceJourney{id directionType publicCode operator{name} line{publicCode name transportSubmode authority{id name}}}
   serviceJourneyEstimatedCalls{next{
    cancellation forAlighting expectedArrivalTime aimedArrivalTime realtime
    quay{name latitude longitude stopPlace{id name parent{id name} stopInterchangePriority}}
   }}
  }
 }
}`;
const busModes=['bus','coach','trolleybus'];

const modesByType={bus:busModes,rail:['rail'],tram:['tram'],metro:['metro'],water:['water']};
const modeLabels={bus:'Bus',rail:'Train',tram:'Tram',metro:'Metro',water:'Ferry / boat'};
function boardingLabel(mode){
 return mode==='rail'?'Track':mode==='water'?'Quay':'Platform'
}
const nearestQuery=`query Nearby($latitude:Float!,$longitude:Float!,$modes:[TransportMode!]!){
 nearest(latitude:$latitude,longitude:$longitude,maximumDistance:50000,maximumResults:10,
         filterByPlaceTypes:[quay],filterByModes:$modes){
  edges{node{distance place{... on Quay{
   stopPlace{id name latitude longitude transportMode parent{id name}}
  }}}}
 }
}`;
// A station can have separate child stops for individual platforms.
function stationId(stop){
 return stop?.parent?.name===stop?.name&&stop?.parent?.id?stop.parent.id:stop?.id
}
function stationPlace(stop){
 const id=stationId(stop);
 if(!/^NSR:StopPlace:\d+$/.test(id)||!stop?.name||typeof stop.name!=='string'||
    !Number.isFinite(stop.latitude)||!Number.isFinite(stop.longitude))return null;
 return {id,name:stop.name,latitude:stop.latitude,longitude:stop.longitude}
}
function closestBoard(edges){
 let closest=null,distance=Infinity;
 for(const {node} of edges){
  const stop=node?.place?.stopPlace,place=stationPlace(stop);
  if(!place||!Number.isFinite(node.distance)||node.distance>=distance)continue;
  const mode=Object.keys(modesByType).find(type=>modesByType[type].some(m=>stop.transportMode?.includes(m)));
  if(mode){
   closest={place,mode};
   distance=node.distance
  }
 }
 return closest
}

const routeKey='kor.favoriteRoutes';
function directRoute({rides}){
 if(rides.length!==1)return null;
 const {fromPlace,toPlace,mode}=rides[0];
 const place=stationPlace(fromPlace.quay?.stopPlace);
 const id=stationId(toPlace.quay?.stopPlace);
 if(!place||!id||!toPlace.name)return null;
 return {place,mode,destination:{id,name:toPlace.name}}
}
function routeIndex(items,{place,mode,destination}){
 return items.findIndex(item=>item.place.id===place.id&&item.mode===mode&&item.destination.id===destination.id)
}
function parseRoutes(raw){
 const routes=[];
 try{
  for(const item of JSON.parse(raw||'[]')){
   const place=stationPlace(item?.place),destination=item?.destination;
   if(!place||!Object.hasOwn(modesByType,item.mode)||!/^NSR:StopPlace:\d+$/.test(destination?.id)||
      typeof destination.name!=='string'||!destination.name||routeIndex(routes,item)>=0)continue;
   routes.push({place,mode:item.mode,destination})
  }
 }catch{}
 return routes
}
// Entur indexes names like "Oslo S" but can return no results for "Oslo togstasjon".
async function plannerChoices(text,lookup){
 const railTerm=/(?:^|\s)(?:(?:tog|jernbane)stasjon(?:en)?|(?:train|railway|rail) station|tog|train)(?:$|\s)/i;
 const railName=text.replace(railTerm,' ').trim();
 const name=railName.replace(/\s+(?:stasjon|station)$/i,'').trim();
 const queries=[];
 if(!name||railName===text)queries.push({text});
 // A generic "station" may also refer to a metro or bus stop. Keep both searches.
 if(name&&name!==text)queries.push({text:name,layers:'venue',categories:'railStation'});
 const results=await Promise.allSettled(queries.map(lookup));
 const available=results.filter(r=>r.status==='fulfilled');
 if(!available.length)throw results[0].reason;
 const items=placeChoices(available.flatMap(r=>r.value));
 // Keep exact place names, then the matching station ahead of partial matches.
 const key=name.toLowerCase();
 function rank(item){
  const title=item.place.name.toLowerCase();
  if(title===text.toLowerCase())return 0;
  if(item.types.includes('rail')&&(title===key||title===key+' stasjon'||title===key+' s'))return 1;
  return 2
 }
 return items.sort((a,b)=>rank(a)-rank(b)).slice(0,10)
}
function placeChoices(features,boards=false){
 const choices=[],seen=new Set();
 for(const feature of features){
  const p=feature?.properties,[longitude,latitude]=feature?.geometry?.coordinates||[];
  if(!p?.name||!Number.isFinite(latitude)||!Number.isFinite(longitude))continue;
  const region=[...new Set([p.locality,p.county].filter(Boolean))].join(', ');
  const place={id:p.id,name:p.name,latitude,longitude,region,label:p.label||p.name};
  const stop=/^NSR:StopPlace:\d+$/.test(p.id);
  const categories={bus:/^(onstreetBus|busStation|coachStation)$/i,rail:/^railStation$/i,
   metro:/^metroStation$/i,tram:/^(onstreetTram|tramStation)$/i,water:/^(ferryStop|ferryPort|harbourPort)$/i};
  const types=Object.keys(modesByType).filter(type=>
   p.mode?.some(m=>modesByType[type].some(key=>Object.hasOwn(m,key)))||
   p.category?.some(c=>categories[type].test(c)));
  if(boards&&!stop)continue;
  for(const mode of boards?types:[null]){
   const key=[p.name,latitude,longitude,mode].join('|');
   if(seen.has(key))continue;
   seen.add(key);
   const kind=types.includes('rail')?'Train station':stop?'Stop':p.category?.includes('street')?'Street':p.category?.includes('vegadresse')?'Address':'Place';
   choices.push({place,mode,types,kind})
  }
 }
 return choices
}

function viaStops(stops,displayVia,origin,lines){
 const end=stops.at(-1)?.name,seen=new Set([origin,end]),choices=[];
 stops.slice(0,-1).forEach(({name,stopPlace},index)=>{
  if(!name||seen.has(name))return;
  seen.add(name);
  const priority=stopPlace?.stopInterchangePriority;
  const score=displayVia.includes(name)?4:priority==='preferred'?3:priority==='recommended'?2:
   /\b(stasjon|terminal|sentrum|knutepunkt|lufthavn)\b|terminal$/i.test(name)?1:0;
  choices.push({name,score,index,connections:lines.get(name).size})
 });
 // Spread equally important stops across the journey, then restore travel order.
 const picks=[];
 for(let i=1;i<=3&&choices.length;i++){
  const target=(stops.length*i/4)-1;
  choices.sort((a,b)=>b.score-a.score||b.connections-a.connections||Math.abs(a.index-target)-Math.abs(b.index-target));
  picks.push(choices.shift())
 }
 return picks.sort((a,b)=>a.index-b.index).map(s=>s.name)
}
const graceSeconds=60;
function secondsLeft(expected,now){return Math.ceil((expected-now)/1000)}
function onBoard(expected,now){return secondsLeft(expected,now)>=-graceSeconds}
function departureRows(calls,place,now,previous=[]){
 const rows=[],lines=new Map(),reported=new Set();
 for(const c of calls){
  const scheduled=Date.parse(c.aimedDepartureTime),expected=Date.parse(c.expectedDepartureTime||c.aimedDepartureTime);
  const journey=c.serviceJourney||{},line=journey.line||{},display=c.destinationDisplay||{};
  const key=JSON.stringify([journey.id||c.datedServiceJourney?.id||line.publicCode,scheduled]);
  reported.add(key);
  if(c.cancellation||c.forBoarding===false||(c.actualDepartureTime&&expected>now)||!onBoard(expected,now))continue;
  const callsAhead=c.serviceJourneyEstimatedCalls?.next||[];
  const onward=callsAhead.filter(n=>!n.cancellation&&n.forAlighting!==false&&n.quay?.name).map(n=>({
   ...n.quay,arrival:n.expectedArrivalTime||n.aimedArrivalTime,arrivalLive:!!(n.realtime&&n.expectedArrivalTime)
  }));
  const end=onward.at(-1)?.name||display.frontText||'—';
  const destinations=[...new Set(onward.map(q=>q.name).filter(name=>name!==place.name||name===end))];
  if(!callsAhead.length&&end!=='—'&&end!==place.name)destinations.push(end);
  for(const {name} of onward){
   if(!lines.has(name))lines.set(name,new Set());
   lines.get(name).add(line.publicCode||line.name)
  }
  const next=onward.find(q=>q.name!==place.name) || onward[0];
  const dx=(next?.longitude-place.longitude)*Math.cos(place.latitude*Math.PI/180),dy=next?.latitude-place.latitude;
  const length=Math.hypot(dx,dy);
  rows.push({key,scheduled,expected,live:!!(c.realtime&&c.expectedDepartureTime),track:c.quay?.publicCode||'—',

   line:line.publicCode||journey.publicCode||line.name||'—',provider:journey.operator?.name||line.authority?.name||'—',
   authority:line.authority?.id,submode:line.transportSubmode,
   end,destinations,onward,displayVia:display.via||[],
   direction:journey.directionType,quay:c.quay?.id,next:next?.name,x:length?dx/length:0,y:length?dy/length:0})
 }
 for(const row of rows)row.via=viaStops(row.onward,row.displayVia,place.name,lines);
 // A feed can drop a departure at zero. Keep its last estimate for the
 // remaining minute unless a newer call (including a cancellation) supersedes it.
 for(const row of previous){
  if(row.expected<=now&&onBoard(row.expected,now)&&!reported.has(row.key))rows.push(row)
 }
 return rows.sort((a,b)=>a.expected-b.expected||a.scheduled-b.scheduled)
}
// A route's inbound label can point the other way on a different line.
// Use boarding sides at two-quay bus stops, and the main onward axis for trains.
function splitDirections(rows,rail,axis){
 if(!axis&&rows.length){
  const quays=new Set(rows.map(r=>r.quay));
  const named=rows.every(r=>['inbound','outbound','clockwise','anticlockwise'].includes(r.direction));
  const horizontal=rows.reduce((s,r)=>s+Math.abs(r.x)-Math.abs(r.y),0)>0;
  if(!rail&&quays.size===2&&!quays.has(undefined))axis={firstQuay:rows[0].quay};
  else axis=!rail&&named?'route':horizontal?'x':'y'
 }
 const groups=[[],[]];
 for(const row of rows){
  const reverse=axis.firstQuay?row.quay!==axis.firstQuay:
   axis==='route'?['outbound','anticlockwise'].includes(row.direction):row[axis]<0;
  groups[Number(reverse)].push(row)
 }
 return {axis,groups}
}
function destinationOptions(rows,selected){
 const available=new Set(rows.flatMap(r=>r.destinations));
 // Keep an unavailable selection removable if its last departure expires.
 return [...new Set([...available,...selected])].sort((a,b)=>a.localeCompare(b,'nb'))
  .map(name=>({name,available:available.has(name)}))
}
function destinationStop(row,destination){
 // Favorite routes identify the station even when two stops share a name.
 return row.onward.find(q=>destination.id?stationId(q.stopPlace)===destination.id:q.name===destination.name)
}
function servesDestination(row,destination){
 return !!destinationStop(row,destination)
}
function routeSide(groups,destination,now){
 // Prefer the next upcoming match over a departure still in its grace minute.
 const matches=groups.map(group=>group.filter(row=>servesDestination(row,destination)));
 const next=matches.map(group=>group.find(r=>r.expected>=now)?.expected??Infinity);
 if(next[0]===Infinity&&next[1]===Infinity)return matches[0].length?0:matches[1].length?1:null;
 return next[0]<=next[1]?0:1
}
function matchingDepartures(rows,selected,destination){
 if(destination)return rows.filter(row=>servesDestination(row,destination)).slice(0,9);
 return (selected.size?rows.filter(r=>r.destinations.some(name=>selected.has(name))):rows).slice(0,9)
}
function displayedVia(row,selected){
 if(!selected.size)return row.via;
 const matches=row.destinations.filter(name=>name!==row.end&&selected.has(name));
 if(!matches.length)return row.via;
 const picks=new Set(matches.slice(0,3));
 for(const name of row.via)if(picks.size<3)picks.add(name);
 return row.destinations.filter(name=>picks.has(name))
}
function directionText(rows,axis,side){
 if(!rows.length)return '';
 const labels={x:['Eastbound','Westbound'],y:['Northbound','Southbound'],route:['Inbound','Outbound']};
 const loop=rows.every(r=>['clockwise','anticlockwise'].includes(r.direction));
 const label=axis.firstQuay?'':axis==='route'&&loop?['Clockwise','Anticlockwise'][side]:labels[axis][side];
 const destinations=[...new Set(rows.map(r=>r.end))];
 const common=axis!=='route'&&destinations.length>1&&rows.every(r=>r.next===rows[0].next)?rows[0].next:null;
 const towards=common||destinations.slice(0,2).join(' / ')+(destinations.length>2?' …':'');
 return (label?translate(label)+' · ':'')+translate('Towards')+' '+towards
}
function countdown(expected,now){
 const remaining=secondsLeft(expected,now),seconds=Math.abs(remaining);
 const hours=Math.floor(seconds/3600);
 const mm=String(Math.floor(seconds/60)%60).padStart(2,'0');
 return (remaining<0?'-':'')+(hours?hours+':':'')+mm+':'+String(seconds%60).padStart(2,'0')
}

const favoriteKey='kor.favorites',maxFavorites=9;
function favoriteIndex(items,{place,mode}){
 return items.findIndex(f=>f.place.id===place.id&&f.mode===mode)
}
function parseFavorites(raw){
 const valid=[];
 try{
  for(const item of JSON.parse(raw||'[]')){
   const p=item?.place;
   if(!/^NSR:StopPlace:\d+$/.test(p?.id)||typeof p.name!=='string'||!Object.hasOwn(modesByType,item.mode)||
      !Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||favoriteIndex(valid,item)>=0)continue;
   const {mode,axis,side}=item;
   const known=['route','x','y'].includes(axis)||typeof axis?.firstQuay==='string';
   valid.push({place:p,mode,...(known&&(side===0||side===1)?{axis,side}:{})});
   if(valid.length===maxFavorites)break
  }
 }catch{}
 return valid
}
