// Only pass public stop IDs, time and modes to Entur. No address or GPS data.
const ticketOperators={
 'AKT:Authority:AKT_ID':{name:'AKT',modes:['bus']},
 'RUT:Authority:RUT':{name:'Ruter',modes:['bus','tram','metro','water']},
 'VYG:Authority:VY':{name:'Vy',modes:['rail']},
 'SJN:Authority:SJN':{name:'SJ Nord',modes:['rail']}
};
function ticketSearch(legs,now){
 if(!legs.length)return;
 const first=legs[0],last=legs.at(-1);
 const startId=stationId(first.from),stopId=stationId(last.to);
 if(![startId,stopId].every(id=>/^NSR:StopPlace:\d+$/.test(id))||startId===stopId)return;
 if(!first.from.name||!last.to.name||!Number.isFinite(first.expected)||first.expected<=now)return;
 if(!legs.every(leg=>ticketOperators[leg.authority]?.modes?.includes(leg.mode)))return;
 // Include delayed departures without moving the search past their scheduled time.
 const time=Number.isFinite(first.scheduled)?Math.min(first.scheduled,first.expected):first.expected;
 const query=new URLSearchParams({startId,stopId,date:String(time),timepickerMode:'departAfter',
  transportModes:[...new Set(legs.map(l=>l.mode))].join(',')});
 const service=legs.map(l=>[ticketOperators[l.authority].name,l.code].filter(Boolean).join(' ')).join(' → ');
 return {service,stops:first.from.name+' → '+last.to.name,expires:first.expected,
  ruter:legs.every(l=>l.authority==='RUT:Authority:RUT'),query:query.toString()}
}

function tripTicket(route,now){
 return ticketSearch(route.rides.map(ride=>({
  from:ride.fromPlace?.quay?.stopPlace,to:ride.toPlace?.quay?.stopPlace,
  expected:ride.start,scheduled:Date.parse(ride.aimedStartTime),
  code:ride.line?.publicCode,mode:ride.mode,authority:ride.line?.authority?.id
 })),now)
}
function departureTicket(state,row,destination,now){
 if(!destination)return;
 const matches=row.onward.filter(q=>destination.id?stationId(q.stopPlace)===destination.id:q.name===destination.name);
 if(matches.length!==1)return;
 return ticketSearch([{from:state.place,to:matches[0].stopPlace,authority:row.authority,
  code:row.line,mode:state.mode,expected:row.expected,scheduled:row.scheduled}],now)
}

function ticketPreferences(raw){
 let data;
 try{data=JSON.parse(raw)}catch{}
 return {enabled:data?.enabled===true,entur:data?.entur===true,ruter:data?.ruter===true}
}
function nativeTicketLink(app,query,android,back){
 const dest=app==='entur'?'entur.no/reiseresultater?'+query:'app.ruter.no/';
 if(!android)return 'https://'+dest;
 const pkg=app==='entur'?'no.entur':'no.ruter.reise';
 return 'intent://'+dest+'#Intent;scheme=https;package='+pkg+';S.browser_fallback_url='+encodeURIComponent(back)+';end'
}

function initTickets(){
 const key='kor.tickets',failureKey='kor.ticketAttempt';
 const dialog=$('ticketDialog'),error=$('ticketError');
 const android=/Android/i.test(navigator.userAgent);
 const mobile=android||/iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const controls={enabled:$('ticketEnabled'),entur:$('enturInstalled'),ruter:$('ruterInstalled')};
 let prefs=ticketPreferences(),current,attempt;
 function sync(){
  for(const [name,control] of Object.entries(controls))control.checked=prefs[name];
  $('ticketApps').hidden=!mobile||!prefs.enabled
 }
 function save(){
  sync();
  try{localStorage.setItem(key,JSON.stringify(prefs))}catch{$('ticketStorage').hidden=false}
 }
 function resetViews(){
  if(dialog.open)dialog.close();
  renderTrips();
  if(activeBoard?.visible)paintBoard(activeBoard,Date.now())
 }
 for(const [name,control] of Object.entries(controls)){
  control.onchange=()=>{
   prefs[name]=control.checked;
   save();
   if(name==='enabled')resetViews()
  }
 }
 try{prefs=ticketPreferences(localStorage.getItem(key))}catch{$('ticketStorage').hidden=false}
 sync();
 window.addEventListener('storage',e=>{
  if(e.key!==key&&e.key!==null)return;
  prefs=ticketPreferences(e.newValue);
  sync();resetViews()
 });

 // Only consume a fallback from a link clicked in this tab. A timer or a
 // visibility change cannot distinguish app launch, cancellation and failure.
 function onFallback(){
  if(!location.hash.startsWith('#ticket-failed-'))return;
  try{attempt=attempt||JSON.parse(sessionStorage.getItem(failureKey))}catch{}
  if(!attempt||location.hash!==attempt.hash||!['entur','ruter'].includes(attempt.app))return;
  history.replaceState(history.state,'',location.pathname+location.search);
  prefs[attempt.app]=false;
  attempt=null;
  try{sessionStorage.removeItem(failureKey)}catch{}
  save();
  if(dialog.open)showLinks();
  else $('settings').showModal();
  const msg=translate('The app could not open and has been unchecked in Settings.');
  if(dialog.open)error.textContent=msg;
  else $('settingsError').textContent=msg
 }
 window.addEventListener('hashchange',onFallback);
 window.addEventListener('pageshow',onFallback);
 $('settings').addEventListener('close',()=>{$('settingsError').textContent=''});
 function link(label,url,app){
  const a=document.createElement('a');
  a.textContent=translate(label);
  a.rel='noopener noreferrer';
  if(app){
   const hash='#ticket-failed-'+crypto.getRandomValues(new Uint32Array(3)).join('-');
   const back=new URL(location.href);
   back.hash=hash;
   a.href=nativeTicketLink(app,current.query,android,back.href);
   if(android)a.onclick=()=>{
    attempt={hash,app};
    try{sessionStorage.setItem(failureKey,JSON.stringify(attempt))}catch{}
   }
  }else a.href=url;
  if(!app||!android)a.target='_blank';
  return a
 }
 function showLinks(){
  const links=[];
  if(mobile&&prefs.entur)links.push(link('Open Entur app',null,'entur'));
  links.push(link('View on Entur.no','https://www.entur.no/reiseresultater?'+current.query));
  if(mobile&&prefs.ruter&&current.ruter)links.push(link('Open Ruter without journey details',null,'ruter'));
  $('ticketLinks').replaceChildren(...links)
 }
 function open(info){
  if(!prefs.enabled||info.expires<=Date.now())return;
  current=info;
  $('ticketStops').textContent=info.stops;
  $('ticketDeparture').textContent=info.service+' · '+stamp(info.expires);
  error.textContent='';
  showLinks();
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
  if(!prefs.enabled)return;
  for(const button of document.querySelectorAll('button.ticket')){
   if(button.expires<=now)button.remove()
  }
  if(dialog.open&&current.expires<=now)dialog.close()
 }
 return {
  trip(container,route){if(prefs.enabled)add(container,tripTicket(route,Date.now()))},
  board(state,rows,destination,now){
   if(!prefs.enabled||!destination)return;
   rows.forEach((row,i)=>add(departures.rows[i].cells[6],departureTicket(state,row,destination,now)))
  },
  expire
 }
}
if(typeof window!=='undefined')window.ticketActions=initTickets();
