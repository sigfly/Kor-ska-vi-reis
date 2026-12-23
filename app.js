const current={gps:true};
const placeLabel=p=>p.gps?translate('My location'):p.label||p.name;
const statusLine=$('status');
let request,answer,message='';
function showStatus(key){
 message=key;
 statusLine.textContent=translate(key)
}
function resetSearch(){
 request?.abort();
 request=null;
 answer=null;
 $('results').hidden=true;
 $('routes').replaceChildren();
 showStatus('')
}

function makeField(id,initial=null){
 const input=$(id),container=input.parentElement,clear=container.querySelector('.clear');
 const list=$(id+'Options'),boards=id==='stop';
 let place=initial,choices=[],timer,pending,highlight=-1;
 function hide(){
  clearTimeout(timer);
  pending?.abort();
  pending=null;
  list.hidden=true;
  input.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant');
  highlight=-1;
  choices=[]
 }
 function paint(){
  clear.hidden=!input.value;
  container.classList.toggle('current',!!place?.gps)
 }
 function set(p,value=''){
  hide();
  place=p;
  input.value=p?placeLabel(p):value;
  paint()
 }
 function select(choice){
  if(boards){
   set(choice.place);
   input.blur();
   openBoard(choice)
  }else{
   resetSearch();
   set(choice.place);
   input.blur();
   if(id==='from'&&!$('to').value)$('to').focus()
  }
 }
 function show(items,note=''){
  choices=items;
  highlight=-1;
  input.removeAttribute('aria-activedescendant');
  list.replaceChildren(...choices.map((item,i)=>{
   const {place:p,mode,types}=item;
   const option=document.createElement('div');
   option.id=id+'Choice'+i;
   option.setAttribute('role','option');
   option.setAttribute('aria-selected','false');
   const kind=translate(mode?modeLabels[mode]:item.kind);
   const primary=mode||(types?.includes('rail')?'rail':types?.[0]);
   const symbol=p.gps?icon('gps'):primary?modeIcon(primary):icon('pin');
   option.innerHTML=symbol+'<span>'+esc(p.gps?placeLabel(p):p.name)+(p.gps?'':'<small>'+esc([kind,p.region].filter(Boolean).join(' · '))+'</small>')+'</span>';
   option.onmousedown=e=>e.preventDefault();
   option.onclick=()=>select(item);
   return option
  }));
  if(note){
   const hint=document.createElement('p');
   hint.setAttribute('role','status');
   hint.textContent=translate(note);
   list.append(hint)
  }
  list.hidden=!items.length&&!note;
  input.setAttribute('aria-expanded',String(!list.hidden))
 }
 async function search(text){
  const controller=pending=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),10000);
  async function lookup(query){
   const params=new URLSearchParams({...query,lang:'no','boundary.country':'NOR',multiModal:'parent',size:20});
   const response=await fetch('https://api.entur.io/geocoder/v1/autocomplete?'+params,{
    headers:{'ET-Client-Name':clientName},signal:controller.signal
   });
   if(!response.ok)throw Error('HTTP '+response.status);
   const {features}=await response.json();
   return features
  }
  try{
   const items=boards?placeChoices(await lookup({text,layers:'venue'}),true):await plannerChoices(text,lookup);
   if(controller!==pending)return;
   show(items,items.length?'':'No results')
  }catch{
   if(controller===pending)show([],'Search unavailable. Try again.')
  }finally{clearTimeout(timeout)}
 }
 function suggest(){
  hide();
  const text=input.value.trim();
  if(place)return;
  if(!text&&!boards)show([{place:current}]);
  if(text){
   show([],'Searching…');
   timer=setTimeout(()=>search(text),260)
  }
 }
 input.oninput=()=>{
  place=null;
  if(!boards)resetSearch();
  paint();suggest()
 };
 input.onfocus=()=>{
  if(boards)cancelNearby();
  if(place)input.select();
  suggest()
 };
 input.onclick=()=>{if(place)input.select()};
 input.onblur=hide;
 input.onkeydown=e=>{
  if(e.key==='Escape')hide();
  if(!choices.length)return;
  if(e.key==='Enter'&&(highlight>=0||input.value.trim())){
   e.preventDefault();
   select(choices[Math.max(0,highlight)]);
   return
  }
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  highlight=e.key==='ArrowDown'?(highlight+1)%choices.length:highlight<=0?choices.length-1:highlight-1;
  choices.forEach((_,i)=>list.children[i].setAttribute('aria-selected',i===highlight));
  const item=list.children[highlight];
  input.setAttribute('aria-activedescendant',item.id);
  item.scrollIntoView({block:'nearest'})
 };
 clear.onclick=()=>{
  set(null);
  if(!boards)resetSearch();
  input.focus();suggest()
 };
 set(initial);
 return {get place(){return place},input,set,hide}
}
const fromField=makeField('from',current),toField=makeField('to'),stopField=makeField('stop');
function view(stations,candidates=false){
 $('plannerTab').setAttribute('aria-pressed',!stations&&!candidates);
 $('boardTab').setAttribute('aria-pressed',stations);
 $('candidateTab').setAttribute('aria-pressed',candidates);
 $('candidates').hidden=!candidates;
 $('stations').hidden=!stations;
 $('planner').hidden=stations||candidates;
 if(!stations)cancelNearby()
}
$('plannerTab').onclick=$('findRoute').onclick=()=>view(false);
$('candidateTab').onclick=()=>{pruneTrips();view(false,true)};
$('boardTab').onclick=()=>view(true);
$('swap').onclick=()=>{
 const previous=fromField.place,value=$('from').value;
 fromField.set(toField.place,$('to').value);
 toField.set(previous,value);
 resetSearch()
};
$('when').onchange=()=>{
 const scheduled=$('when').value!=='now';
 $('schedule').hidden=!scheduled;
 if(scheduled&&!$('date').value){
  const [date,hour]=localTime(Date.now()+600000).split('T');
  $('date').value=date;
  $('hour').value=hour
 }
 resetSearch()
};
$('date').oninput=$('hour').oninput=resetSearch;
const modeButtons=[...$('modes').children];
const selectedModes=()=>modeButtons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.mode);
for(const button of modeButtons)button.onclick=()=>{
 resetSearch();
 button.setAttribute('aria-pressed',!selectedModes().includes(button.dataset.mode));
 if(!selectedModes().length)showStatus('Select at least one mode.')
};

function locate(){
 return new Promise((resolve,reject)=>{
  navigator.geolocation.getCurrentPosition(({coords})=>{
   resolve({latitude:coords.latitude,longitude:coords.longitude})
  },reject,{enableHighAccuracy:true,maximumAge:30000,timeout:12000})
 })
}

const closest=$('closest');
let nearbyRequest,nearbyMessage='';
function nearbyStatus(message){
 nearbyMessage=message;
 $('nearbyStatus').textContent=translate(message)
}
function cancelNearby(){
 nearbyRequest?.abort();
 nearbyRequest=null;
 closest.disabled=false;
 nearbyStatus('')
}
if(window.isSecureContext&&navigator.geolocation){
 closest.hidden=false;
 // A permission check does not prompt. Request a position only on a tap.
 navigator.permissions?.query({name:'geolocation'}).then(permission=>{
  const update=()=>{closest.hidden=permission.state==='denied'};
  permission.onchange=update;
  update()
 }).catch(()=>{})
}
closest.onclick=async()=>{
 const controller=nearbyRequest=new AbortController();
 closest.disabled=true;
 nearbyStatus('Finding your location…');
 let point;
 try{
  point=await locate();
  if(controller!==nearbyRequest)return;
  nearbyStatus('Finding the closest stop…');
  const modes=Object.values(modesByType).flat();
  const {nearest}=await journeyQuery(nearestQuery,{...point,modes},controller);
  if(controller!==nearbyRequest)return;
  const item=closestBoard(nearest.edges);
  if(!item)return nearbyStatus('No stops found nearby.');
  stopField.set(item.place);
  openBoard(item)
 }catch{
  if(controller===nearbyRequest)nearbyStatus(point?'Search unavailable. Try again.':'Location unavailable. Search for a stop instead.')
 }finally{
  if(controller===nearbyRequest){
   nearbyRequest=null;
   closest.disabled=false
  }
 }
};
$('journey').onsubmit=async event=>{
 event.preventDefault();
 resetSearch();
 for(const field of [fromField,toField]){
  if(!field.place){
   showStatus('Choose a place from the list.');
   field.input.focus();
   return
  }
 }
 const types=selectedModes();
 if(!types.length)return showStatus('Select at least one mode.');
 const when=$('when').value,arrive=when==='arrive';
 let time=timestampFor($('date').value+'T'+$('hour').value);
 if(when!=='now'&&!Number.isFinite(time))return showStatus('Enter a valid date and time in Norway.');
 let from=fromField.place,to=toField.place;
 if(from===to)return showStatus('Choose different places.');
 const controller=request=new AbortController();
 if(from.gps||to.gps){
  showStatus('Finding your location…');
  try{
   const point=await locate();
   if(from.gps)from=point;
   else to=point
  }catch{
   if(request===controller)showStatus('Location unavailable. Enter an address or stop instead.');
   return
  }
 }
 if(request!==controller)return;
 if(from.latitude===to.latitude&&from.longitude===to.longitude)return showStatus('Choose different places.');
 if(when==='now')time=Date.now();
 showStatus('Looking for journeys…');
 try{
  const data=await findJourneys({from,to,time,arrive,types},controller);
  if(request!==controller)return;
  if(!data.routes.length)return showStatus('No journeys found. Try another time or mode.');
  answer=data;
  for(const route of answer.routes){
   route.origin=fromField.place.gps?null:placeLabel(fromField.place);
   route.destination=toField.place.gps?null:placeLabel(toField.place)
  }
  showStatus(data.partial?'Could not load more journeys.':'');
  renderTrips();
  $('resultTitle').focus({preventScroll:true});
  if($('routes').getBoundingClientRect().top>innerHeight-170)$('results').scrollIntoView({block:'start'})
 }catch(error){
  if(request===controller)showStatus('Could not load journeys. Try again.')
 }
};

function duration(ms){
 if(ms>0&&ms<60000)return '<1 min';
 const minutes=Math.round(ms/60000);
 return minutes>=60?Math.floor(minutes/60)+' '+translate('h')+(minutes%60?' '+minutes%60+' min':''):minutes+' min'
}
function transferTime(ms){
 const minutes=Math.floor(ms/60000),seconds=Math.floor(ms/1000)%60;
 return (minutes?duration(minutes*60000):'')+(seconds?' '+seconds+' s':'')
}
function distance(m){
 return m<1000?Math.round(m)+' m':(m/1000).toLocaleString(document.documentElement.lang,{maximumFractionDigits:1})+' km'
}
function stamp(time,reference=Date.now(),precise=false){
 const day=localTime(time).slice(0,10),value=clock(time);
 const prefix=day===localTime(reference).slice(0,10)?'':day.slice(8)+'.'+day.slice(5,7)+' ';
 return prefix+(precise&&!value.endsWith(':00')?value:value.slice(0,5))
}
function badge(ride){
 const label=translate(rideLabel(ride));
 const code=ride.line?.publicCode||ride.line?.name||label;
 return '<span class="badge '+ride.mode+'" title="'+label+'">'+icon(ride.mode+'Sign')+esc(code)+'</span>'
}
function stopLabel(point,mode){
 const code=point?.quay?.publicCode;
 return esc(point?.name||'—')+(code?' · '+translate(boardingLabel(mode))+' '+esc(code):'')
}
function tripDetails(route){
 const steps=[];
 for(const [i,leg] of route.legs.entries()){
  const prev=route.legs[i-1];
  if(prev&&prev.mode!=='foot'&&leg.mode==='foot'){
   const next=route.rides.find(r=>r.start>=leg.end&&r!==prev);
   if(next)steps.push('<li class="transfer">'+icon('swapIcon')+translate('Change')+' · '+transferTime(next.start-prev.end)+' '+translate('until departure')+'</li>')
  }
  if(prev&&leg.start-prev.end>=1000){
   steps.push('<li class="wait">'+icon('clockIcon')+translate('Wait')+' '+transferTime(leg.start-prev.end)+'</li>')
  }
  const walking=leg.mode==='foot',next=route.legs[i+1];
  const to=walking&&!next?esc(route.destination||translate('My location')):stopLabel(leg.toPlace,walking?next.mode:leg.mode);
  const headsign=leg.fromEstimatedCall?.destinationDisplay?.frontText;
  const heading=walking?icon('walk')+translate('Walk')+' '+distance(leg.distance):
   badge(leg)+' '+translate(rideLabel(leg))+(headsign?' '+translate('Towards').toLowerCase()+' '+esc(headsign):'');
  const start=walking&&!prev?esc(route.origin||translate('My location')):stopLabel(leg.fromPlace,walking?prev.mode:leg.mode);
  const live=walking?'':' · '+translate(leg.realtime?'Real time':'Scheduled time');
  steps.push('<li><div class="legHeading">'+heading+'</div><div class="legTime">'+duration(leg.end-leg.start)+live+'</div>'+
   '<div class="point"><time>'+stamp(leg.start,route.start,true)+'</time>'+start+'</div>'+
   '<div class="point"><time>'+stamp(leg.end,route.start,true)+'</time>'+to+'</div></li>')
 }
 return '<ol>'+steps.join('')+'</ol>'
}
function renderList(list,routes,saved){
 const expanded=new Set([...list.querySelectorAll('details[open]')].map(el=>el.routeKey));
 list.innerHTML=routes.map(r=>{
  const n=r.rides.length-1;
  const changes=n?n+' '+translate(n===1?'change':'changes'):translate('Direct');
  const heading=saved?'<h3>'+esc(r.origin||translate('My location'))+' → '+esc(r.destination||translate('My location'))+'</h3>':'';
  return '<article>'+heading+'<details'+(expanded.has(r.key)?' open':'')+'><summary>'+
   '<strong>'+stamp(r.start)+' '+icon('go')+' '+stamp(r.end,r.start)+'</strong>'+
   '<span class="duration">'+duration(r.end-r.start)+'</span>'+
   '<span class="lines">'+r.rides.map(badge).join(icon('chevron'))+'</span>'+
   '<span class="changes">'+changes+'</span>'+
   '<span class="walking">'+icon('walk')+distance(r.walk)+' · '+duration(r.walkingTime)+'</span>'+
   icon('chevron')+'</summary>'+tripDetails(r)+'</details><div class="tripActions"><button class="storeTrip"></button></div></article>'
 }).join('');
 routes.forEach((route,i)=>{
  const row=list.children[i],button=row.querySelector('button');
  row.querySelector('details').routeKey=route.key;
  button.onclick=()=>toggleTrip(route);
  button.route=route;
  setButton(button,saved);
  const direct=!saved&&directRoute(route);
  if(direct){
   const star=document.createElement('button');
   star.className='storeRoute';
   star.route=direct;
   star.onclick=()=>toggleRoute(direct);
   updateRouteButton(star);
   button.after(star)
  }
  window.ticketActions?.trip(button.parentElement,route)
 })
}
let favoriteRoutes=[],routesTemporary=false;
function updateRouteButton(button){
 const active=routeIndex(favoriteRoutes,button.route)>=0;
 button.setAttribute('aria-pressed',active);
 button.innerHTML=icon('starIcon')+translate('Favorite route');
 button.title=translate(active?'Remove from favorites':'Favorite route')
}
function toggleRoute(route){
 const index=routeIndex(favoriteRoutes,route);
 if(index>=0)favoriteRoutes.splice(index,1);
 else favoriteRoutes.push(route);
 try{
  localStorage.setItem(routeKey,JSON.stringify(favoriteRoutes));
  routesTemporary=false
 }catch{routesTemporary=true}
 listRoutes()
}
function listRoutes(){
 $('routeEmpty').hidden=!!favoriteRoutes.length;
 $('routeNote').textContent=routesTemporary?translate('Storage unavailable. Favorites last only while this page is open.'):'';
 $('routeList').replaceChildren(...favoriteRoutes.map((route,i)=>{
  const {place,mode,destination}=route;
  const label=place.name+' → '+destination.name;
  const row=document.createElement('div');
  row.innerHTML='<button class="favoriteLink">'+modeIcon(mode)+'<span><b>'+esc(label)+'</b><small>'+
   translate(modeLabels[mode])+'</small></span>'+icon('chevron')+'</button>'+
   '<button class="unstar">'+icon('starIcon')+'</button>';
  row.firstElementChild.onclick=()=>openBoard(route);
  const remove=row.lastElementChild;
  remove.title=translate('Remove from favorites');
  remove.setAttribute('aria-label',remove.title+' · '+label+' · '+translate(modeLabels[mode]));
  remove.onclick=()=>{
   toggleRoute(route);
   ($('routeList').children[Math.min(i,favoriteRoutes.length-1)]?.firstElementChild||$('findRoute')).focus()
  };
  return row
 }));
 for(const button of $('routes').querySelectorAll('.storeRoute'))updateRouteButton(button)
}
try{favoriteRoutes=parseRoutes(localStorage.getItem(routeKey))}catch{routesTemporary=true}
listRoutes();
window.addEventListener('storage',event=>{
 if(event.key!==routeKey&&event.key!==null)return;
 favoriteRoutes=parseRoutes(event.newValue);
 listRoutes()
});
function renderTrips(){
 renderCandidates();
 if(!answer)return;
 $('results').hidden=false;
 renderList($('routes'),answer.routes,false)
}
const candidateKey='kor.candidates';
let candidates=[],unsaved=false;
function persistTrips(){
 try{
  localStorage.setItem(candidateKey,JSON.stringify(candidates.map(candidateData)));
  unsaved=false
 }catch{unsaved=true}
}
function setButton(button,saved){
 const route=button.route;
 const picked=candidates.some(r=>r.key===route.key);
 const past=route.start<=Date.now();
 button.disabled=past;
 button.setAttribute('aria-pressed',picked);
 button.innerHTML=icon('bookmark')+translate(past?'Started':saved?'Remove trip':picked?'Saved':'Save trip');
 button.title=translate(picked?'Remove trip':'Save trip')
}
function renderCandidates(){
 $('candidateEmpty').hidden=!!candidates.length;
 $('candidateCount').textContent=candidates.length||'';
 $('candidateNote').textContent=unsaved?translate('Storage unavailable. Trips are kept only while this page is open.'):'';
 renderList($('candidateList'),candidates,true);
 if(candidates.length){
  const note=document.createElement('p');
  note.textContent=translate('Saved times do not update automatically.');
  $('candidateList').append(note)
 }
 for(const button of $('routes').querySelectorAll('.storeTrip'))setButton(button,false)
}
function toggleTrip(route){
 const index=candidates.findIndex(r=>r.key===route.key);
 if(index!==-1)candidates.splice(index,1);
 else if(route.start>Date.now()){
  candidates.push(route);
  candidates.sort((a,b)=>a.start-b.start)
 }
 persistTrips();
 renderCandidates()
}
function pruneTrips(){
 const now=Date.now();
 window.ticketActions?.expire(now);
 if(candidates[0]?.start<=now){
  candidates=candidates.filter(r=>r.start>now);
  persistTrips();
  renderCandidates()
 }
 for(const button of $('routes').querySelectorAll('.storeTrip:enabled')){
  if(button.route.start<=now)setButton(button,false)
 }
}
function loadTrips(){
 try{
  const raw=localStorage.getItem(candidateKey);
  candidates=readCandidates(raw,Date.now());
  if(raw&&raw!==JSON.stringify(candidates.map(candidateData)))persistTrips()
 }catch{unsaved=true}
 renderCandidates()
}
loadTrips();
window.addEventListener('storage',e=>{if(e.key===candidateKey||e.key===null)loadTrips()});
document.addEventListener('visibilitychange',pruneTrips);
setInterval(pruneTrips,1000);
$('language').onchange=()=>{
 norwegianUI=$('language').value==='nb';
 try{localStorage.setItem('kor.language',$('language').value)}catch{}
 translatePage();
 for(const field of [fromField,toField,stopField]){
  if(field.place)field.set(field.place);
  else field.hide()
 }
 showStatus(message);
 nearbyStatus(nearbyMessage);
 listFavorites();
 listRoutes();
 renderTrips()
};
