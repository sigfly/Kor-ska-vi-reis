// Only pass public stop IDs, time and modes to Entur. No address or GPS data.
const ticketOperators={
 'AKT:Authority:AKT_ID':{name:'AKT',modes:['bus']},
 'ATB:Authority:2':{name:'AtB',modes:['bus','tram']},
 'BRA:Authority:4':{name:'Brakar',modes:['bus']},
 'TEL:Authority:TFK_ID':{name:'Farte',modes:['bus']},
 'MOR:Authority:MOR':{name:'FRAM',modes:['bus']},
 'INN:Authority:INN_ID':{name:'Innlandstrafikk',modes:['bus']},
 'KOL:Authority:8':{name:'Kolumbus',modes:['bus']},
 'KOL:Authority:KOL':{name:'Kolumbus',modes:['bus']},
 'NOR:Authority:12':{name:'Reis Nordland',modes:['bus','water']},
 'RUT:Authority:RUT':{name:'Ruter',modes:['bus','tram','metro','water']},
 'SKY:Authority:SKY':{name:'Skyss',modes:['bus','tram','water']},
 'SOF:Authority:1':{name:'Skyss',modes:['bus']},
 'SOF:Authority:17':{name:'Skyss',modes:['bus']},
 'FIN:Authority:FIN_ID':{name:'Snelandia',modes:['bus']},
 'TRO:Authority:1':{name:'Svipper',modes:['bus','water']},
 'VKT:Authority:VKT_ID':{name:'VKT',modes:['bus']},
 'OST:Authority:1':{name:'Østfold kollektivtrafikk',modes:['bus']},
 'VYG:Authority:FLB':{name:'Flåmsbana',modes:['rail']},
 'GOA:Authority:GOA':{name:'Go-Ahead Norge',modes:['rail']},
 'SJN:Authority:SJN':{name:'SJ Nord',modes:['rail']},
 'SNT:Authority:52a66664-3548-5ce8-9ddc-a95c68fc4962':{name:'Snälltåget',modes:['rail']},
 'VYG:Authority:VY':{name:'Vy',modes:['rail']},
 'VYG:Authority:VYT':{name:'Vy',modes:['rail']},
 'VYG:Authority:TAG':{name:'Vy Tåg',modes:['rail']},
 'FLI:Authority:FlixMobility':{name:'FlixBus',modes:['bus'],coach:/^FX65[012]$/},
 'NBU:Authority:002':{name:'Flybussen Connect',modes:['bus'],airport:/^FB[135]$/},
 'NWY:Authority:d1ea7af1-3c2a-4825-893f-21408ef08480':{
  name:'NOR-WAY Bussekspress',modes:['bus'],coach:/^NW\d+$/,airport:/^FB(40|50|80|81|82|85|90|94)$/
 }
};
// The planner and boards group coaches and airport buses with buses.
// Entur needs separate search filters, and only some lines sell tickets.
function ticketMode({authority,mode,code,submode}){
 const company=ticketOperators[authority];
 if(!company?.modes?.includes(mode))return;
 if(company.coach?.test(code))return 'coach';
 if(company.airport?.test(code)||(authority==='FIN:Authority:FIN_ID'&&code==='FB94'))return 'flybuss';
 if(company.coach||company.airport||submode==='airportLinkBus'||/^FB\d/.test(code))return;
 if(mode==='water'){
  if(authority==='SKY:Authority:SKY'&&code!=='490')return;
  if(authority!=='RUT:Authority:RUT'&&authority!=='SKY:Authority:SKY'&&submode!=='highSpeedPassengerService')return
 }
 return mode
}
function ticketSearch(legs,now){
 if(!legs.length)return;
 const first=legs[0],last=legs.at(-1);
 const startId=stationId(first.from),stopId=stationId(last.to);
 if(![startId,stopId].every(id=>/^NSR:StopPlace:\d+$/.test(id))||startId===stopId)return;
 if(!first.from.name||!last.to.name||!Number.isFinite(first.expected)||first.expected<=now)return;
 const modes=legs.map(ticketMode);
 if(modes.some(mode=>!mode))return;
 // Include delayed departures without moving the search past their scheduled time.
 const time=Number.isFinite(first.scheduled)?Math.min(first.scheduled,first.expected):first.expected;
 const query=new URLSearchParams({startId,stopId,date:String(time),timepickerMode:'departAfter',
  transportModes:[...new Set(modes)].join(',')});
 const service=legs.map(l=>[ticketOperators[l.authority].name,l.code].filter(Boolean).join(' ')).join(' → ');
 return {service,stops:first.from.name+' → '+last.to.name,expires:first.expected,query:query.toString()}
}

function tripTicket(route,now){
 return ticketSearch(route.rides.map(ride=>({
  from:ride.fromPlace?.quay?.stopPlace,to:ride.toPlace?.quay?.stopPlace,
  expected:ride.start,scheduled:Date.parse(ride.aimedStartTime),
  code:ride.line?.publicCode,mode:ride.mode,submode:ride.transportSubmode,authority:ride.line?.authority?.id
 })),now)
}
function departureTicket(state,row,destination,now){
 if(!destination)return;
 const matches=row.onward.filter(q=>destination.id?stationId(q.stopPlace)===destination.id:q.name===destination.name);
 if(matches.length!==1)return;
 return ticketSearch([{from:state.place,to:matches[0].stopPlace,authority:row.authority,
  code:row.line,mode:state.mode,submode:row.submode,expected:row.expected,scheduled:row.scheduled}],now)
}

function ticketPreferences(raw){
 try{return {enabled:JSON.parse(raw)?.enabled===true}}catch{return {enabled:false}}
}
// The OS chooses the Entur app or website for this HTTPS link.
function enturLink(query){
 return 'https://entur.no/reiseresultater?'+query
}

function initTickets(){
 const key='kor.tickets',toggle=$('ticketEnabled'),dialog=$('ticketDialog');
 let current;
 function resetViews(){
  if(dialog.open)dialog.close();
  renderTrips();
  if(activeBoard?.visible)paintBoard(activeBoard,Date.now())
 }
 toggle.checked=false;
 try{toggle.checked=ticketPreferences(localStorage.getItem(key)).enabled}catch{$('ticketStorage').hidden=false}
 toggle.onchange=()=>{
  try{localStorage.setItem(key,JSON.stringify({enabled:toggle.checked}))}catch{$('ticketStorage').hidden=false}
  resetViews()
 };
 window.addEventListener('storage',e=>{
  if(e.key!==key&&e.key!==null)return;
  toggle.checked=ticketPreferences(e.newValue).enabled;
  resetViews()
 });

 function open(info){
  if(!toggle.checked||info.expires<=Date.now())return;
  current=info;
  $('ticketStops').textContent=info.stops;
  $('ticketDeparture').textContent=info.service+' · '+stamp(info.expires);
  $('ticketLink').href=enturLink(info.query);
  dialog.showModal()
 }
 function add(container,info){
  if(!info)return;
  const button=document.createElement('button');
  button.type='button';
  button.className='ticket';
  button.expires=info.expires;
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-label',[translate('Ticket'),info.service,info.stops,stamp(info.expires)].join(' · '));
  button.title=translate('Ticket');
  button.innerHTML=icon('ticketIcon')+'<span>'+translate('Ticket')+'</span>';
  button.onclick=()=>open(info);
  container.append(button)
 }
 function expire(now){
  if(!toggle.checked)return;
  for(const button of document.querySelectorAll('button.ticket')){
   if(button.expires<=now)button.remove()
  }
  if(dialog.open&&current.expires<=now)dialog.close()
 }
 return {
  trip(container,route){if(toggle.checked)add(container,tripTicket(route,Date.now()))},
  board(state,rows,destination,now){
   if(!toggle.checked||!destination)return;
   rows.forEach((row,i)=>add(departures.rows[i].cells[6],departureTicket(state,row,destination,now)))
  },
  expire
 }
}
if(typeof window!=='undefined')window.ticketActions=initTickets();
