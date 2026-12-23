const refreshMs=15000;
const board=$('board'),departures=$('departures');
const dayFormats=['en-GB','nb-NO'].map(locale=>new Intl.DateTimeFormat(locale,{timeZone:'Europe/Oslo',weekday:'short',day:'numeric'}));
const osloDay=t=>dayFormats[Number(norwegianUI)].format(t);
let activeBoard;
function timeCell(t,now,live=true){
 if(!Number.isFinite(t))return '—';
 const day=osloDay(t),time=clock(t);
 const seconds=time.endsWith(':00')?'':'<span class="seconds">'+time.slice(5)+'</span>';
 return time.slice(0,5)+seconds+(live?'':'<sup>*</sup>')+(day===osloDay(now)?'':'<span class="day">'+day+'</span>')
}
function stopCell(row,rail,selected,destination){
 if(destination){
  const stop=destinationStop(row,destination);
  const arrival=Date.parse(stop?.arrival);
  const time=Number.isFinite(arrival)?clock(arrival).slice(0,5)+(stop.arrivalLive?'':'<sup>*</sup>'):'—';
  return '<td class="arrival"><span>'+translate('Expected arrival')+' </span>'+
   esc(destination.name)+' <strong>'+time+'</strong></td>'
 }
 const stops=displayedVia(row,selected);
 const via=rail?stops.map(name=>name.replace(/ stasjon$/i,'')):stops;
 return '<td class="via">'+esc(via.join(' · ')||'—')+'</td>'
}
function boardRow(row,now,rail,selected,destination){
 const delay=row.expected-row.scheduled;
 const style=delay>0?'late':delay<0?'early':'';
 return '<tr><td>'+timeCell(row.scheduled,now)+'</td><td>'+
  '<span class="service'+(row.line.length>4?' longCode':'')+'">'+esc(row.line)+'</span></td>'+
  '<td>'+esc(row.end)+'</td><td class="'+style+'">'+timeCell(row.expected,now,row.live)+'</td>'+
  '<td class="'+(row.expected<=now?'elapsed':'')+'">'+countdown(row.expected,now)+'</td><td>'+esc(row.track)+'</td>'+
  stopCell(row,rail,selected,destination)+'<td>'+esc(row.provider)+'</td></tr>'
}
function sizeBoard(){
 const scroll=$('boardScroll');
 board.style.setProperty('--row-height',Math.floor((scroll.clientHeight-scroll.querySelector('thead').offsetHeight)/9)+'px')
}
new ResizeObserver(sizeBoard).observe($('boardScroll'));
const destinationFilter=$('destinationFilter'),destinationList=$('destinationList');
function searchDestinations(){
 const query=$('destinationSearch').value.trim().toLowerCase();
 let count=0;
 for(const label of destinationList.children){
  label.hidden=!label.firstChild.value.toLowerCase().includes(query);
  if(!label.hidden)count++
 }
 $('destinationEmpty').hidden=count>0
}
$('destinationSearch').oninput=searchDestinations;
function checkedDestinations(){
 return new Set([...destinationList.querySelectorAll('input:checked')].map(input=>input.value))
}
function populateDestinations(state,available,selected){
 $('destinationContext').textContent=state.place.name+' · '+directionText(available,state.axis,state.side);
 const options=destinationOptions(available,selected);
 const focused=document.activeElement;
 // Reuse existing checkboxes so a live update doesn't discard edits or keyboard focus.
 const existing=new Map([...destinationList.querySelectorAll('input')].map(input=>[input.value,input.parentElement]));
 const labels=options.map(({name,available})=>{
  const label=existing.get(name)||document.createElement('label');
  if(!label.firstChild){
   const input=document.createElement('input');
   input.type='checkbox';input.value=name;input.checked=selected.has(name);
   label.append(input,name)
  }
  if(available)label.querySelector('small')?.remove();
  else if(!label.querySelector('small')){
   const note=document.createElement('small');
   note.textContent=translate('No departures');
   label.append(note)
  }
  return label
 });
 if(labels.length!==destinationList.children.length||labels.some((label,i)=>label!==destinationList.children[i])){
  destinationList.replaceChildren(...labels);
  searchDestinations();
  if(destinationList.contains(focused))focused.focus({preventScroll:true})
 }
}
$('filterDestinations').onclick=()=>{
 const state=activeBoard,now=Date.now();
 $('destinationSearch').value='';
 destinationList.replaceChildren();
 populateDestinations(state,state.groups[state.side].filter(r=>onBoard(r.expected,now)),state.filters[state.side]);
 destinationFilter.showModal();
 destinationList.scrollTop=0;
 // A busy stop may have branches beyond the first 48 calls.
 if(state.hasMore&&state.limit<144){
  state.limit=144;
  refreshBoard(state)
 }
};
function applyDestinations(selected){
 const state=activeBoard;
 if(state.routeSide===state.side){
  state.destination=null;
  state.routeSide=null;
  state.findDirection=false
 }
 state.filters[state.side]=selected;
 destinationFilter.close();
 $('boardScroll').scrollTop=0;
 paintBoard(state,Date.now())
}
$('closeDestinations').onclick=()=>destinationFilter.close();
$('applyDestinations').onclick=()=>applyDestinations(checkedDestinations());
$('allDestinations').onclick=()=>applyDestinations(new Set());
function paintBoard(state,now){
 const available=state.groups[state.side].filter(r=>onBoard(r.expected,now));
 const target=state.routeSide===state.side?state.destination:null;
 const selected=state.filters[state.side],rows=matchingDepartures(available,selected,target);
 const destination=selected.size===1?(target||{name:selected.values().next().value}):null;
 const canReverse=state.groups[1-state.side].some(r=>onBoard(r.expected,now));
 state.visible=rows;
 state.day=osloDay(now);
 departures.innerHTML=rows.map(r=>boardRow(r,now,state.rail,selected,destination)).join('');
 window.ticketActions?.board(state,rows,destination,now);
 $('stopColumn').textContent=destination?translate('Expected arrival'):'Via';
 $('direction').textContent=destination?translate('To')+' '+destination.name:directionText(available,state.axis,state.side);
 const button=$('filterDestinations');
 button.disabled=!selected.size&&!available.some(r=>r.destinations.length);
 button.classList.toggle('active',!!selected.size);
 button.title=selected.size?[...selected].join(', '):translate('Destinations');
 $('destinationCount').textContent=selected.size||'';
 if(destinationFilter.open)populateDestinations(state,available,checkedDestinations());
 $('reverse').disabled=!canReverse;
 $('boardMessage').textContent=rows.length?'':selected.size?translate('No departures to the selected destinations.'):canReverse?
  translate('No more departures in this direction. Try changing direction.'):translate('No departures found in the next seven days.')
}
function tickBoard(state){
 const now=Date.now();
 $('boardClock').textContent=clock(now);
 if(state.visible){
  if((state.visible.length&&!onBoard(state.visible[0].expected,now))||state.day!==osloDay(now))paintBoard(state,now);
  else{
   state.visible.forEach((r,i)=>{
    const cell=departures.rows[i].cells[4];
    cell.textContent=countdown(r.expected,now);
    cell.classList.toggle('elapsed',r.expected<=now)
   });
   $('reverse').disabled=!state.groups[1-state.side].some(r=>onBoard(r.expected,now));
  }
 }
}
async function refreshBoard(state){
 if(state!==activeBoard||state.pending||document.hidden)return;
 clearTimeout(state.refresh);
 const {place,rail,mode}=state;
 const id=place.id;
 const modes=modesByType[mode].map(transportMode=>({transportMode}));
 state.pending=new AbortController();
 let wait=refreshMs;
 try{
  const start=new Date(Date.now()-(graceSeconds+1)*1000).toISOString();
  const limit=state.limit;
  const {stopPlace}=await journeyQuery(departureQuery,{id,modes,limit,start},state.pending);
  if(state!==activeBoard)return;
  const calls=stopPlace.estimatedCalls,now=Date.now();
  const rows=departureRows(calls,place,now,state.groups?.flat());
  const {axis,groups}=splitDirections(rows,rail,state.axis);
  if(state.findDirection){
   const side=routeSide(groups,state.destination,now);
   state.side=state.routeSide=side??0;
   state.findDirection=side===null;
   state.filters=[new Set(),new Set()];
   state.filters[state.side].add(state.destination.name)
  }else if(!state.axis&&rows.length){
   const next=rows.find(r=>r.expected>=now)||rows[0];
   state.side=groups[0].includes(next)?0:1
  }
  state.axis=axis;state.groups=groups;state.side??=0;
  state.hasMore=calls.length===limit;
  paintBoard(state,now);
  $('boardStatus').className='';
  $('boardStatus').textContent=(norwegianUI?'Entur · Oppdatert ':'Entur · Updated ')+clock(now);
  // Widen the sample at stops where one direction runs much less often.
  if(state.hasMore&&limit<144&&(state.limit>limit||groups.some(g=>g.length<10))){
   state.limit=144;
   wait=0
  }
 }catch{
  if(state!==activeBoard)return;
  $('boardStatus').className='stale';
  $('boardStatus').textContent=translate('Update failed · Retrying');
  if(!state.visible?.length)$('boardMessage').textContent=translate('Departures unavailable. Retrying automatically.')
 }finally{
  if(state===activeBoard){
   state.pending=null;
   state.refresh=setTimeout(()=>refreshBoard(state),wait)
  }
 }
}
let favorites=[],temporary=false;
try{favorites=parseFavorites(localStorage.getItem(favoriteKey))}catch{temporary=true}
function saveFavorites(){
 try{localStorage.setItem(favoriteKey,JSON.stringify(favorites));temporary=false}catch{temporary=true}
}
function updateStar(){
 const saved=favoriteIndex(favorites,activeBoard)>=0,button=$('favorite');
 button.setAttribute('aria-pressed',saved);
 button.title=translate(saved?'Remove from favorites':'Add to favorites');
 button.setAttribute('aria-label',button.title)
}
$('favorite').onclick=()=>{
 const {place,mode,axis,side}=activeBoard,index=favoriteIndex(favorites,activeBoard);
 if(index>=0)favorites.splice(index,1);
 else if(favorites.length<maxFavorites)favorites.push({place,mode,axis,side});
 else{
  $('favoriteNotice').textContent=translate('All nine places are saved. Remove one from Favorite locations first.');
  return
 }
 saveFavorites();updateStar();listFavorites();
 $('favoriteNotice').textContent=temporary?translate('Storage unavailable. Favorites last only while this page is open.'):''
};

function listFavorites(){
 $('favoriteCount').textContent=favorites.length?favorites.length+' / '+maxFavorites:'';
 $('favoriteEmpty').hidden=!!favorites.length;
 $('storageNote').hidden=!temporary;
 $('favoriteList').replaceChildren(...favorites.map((item,i)=>{
  const {place,mode}=item;
  const row=document.createElement('div');
  row.innerHTML='<button class="favoriteLink">'+modeIcon(mode)+'<span><b>'+esc(place.name)+'</b><small>'+
   esc([translate(modeLabels[mode]),place.region].filter(Boolean).join(' · '))+'</small></span>'+icon('chevron')+'</button>'+
   '<button class="unstar">'+icon('starIcon')+'</button>';
  row.firstElementChild.onclick=()=>openBoard(item);
  const remove=row.lastElementChild;
  remove.title=translate('Remove from favorites');
  remove.setAttribute('aria-label',remove.title+' · '+place.name+' · '+translate(modeLabels[mode]));
  remove.onclick=()=>{
   favorites.splice(i,1);saveFavorites();listFavorites();
   ($('favoriteList').children[Math.min(i,favorites.length-1)]?.firstElementChild||$('boardTab')).focus()
  };
  return row
 }))
}
window.addEventListener('storage',event=>{
 if(event.key!==favoriteKey&&event.key!==null)return;
 favorites=parseFavorites(event.newValue);
 if(activeBoard)updateStar();
 listFavorites()
});
function openBoard(item){
 cancelNearby();
 const previous=item.destination?null:favorites[favoriteIndex(favorites,item)];
 const {place,mode,destination}=item,rail=mode==='rail';
 const state=activeBoard={place,mode,rail,destination,limit:destination?144:48,axis:previous?.axis,side:previous?.side,
  findDirection:!!destination,filters:[new Set(),new Set()]};
 $('favoriteNotice').textContent='';
 updateStar();
 board.className=mode;
 $('boardSign').setAttribute('href','#'+mode+'Sign');
 $('stopName').textContent=place.name;
 $('trackTitle').textContent=translate(boardingLabel(mode));
 $('stopColumn').textContent='Via';
 $('boardMessage').textContent=translate('Loading departures…');
 $('boardStatus').textContent='Entur';
 $('boardStatus').className='';
 $('direction').textContent='';
 $('filterDestinations').disabled=true;
 $('filterDestinations').classList.remove('active');
 $('filterDestinations').title=translate('Destinations');
 $('destinationCount').textContent='';
 $('reverse').disabled=true;
 departures.replaceChildren();
 board.showModal();
 $('boardScroll').scrollTop=0;
 sizeBoard();tickBoard(state);
 state.tick=setInterval(()=>tickBoard(state),1000);
 refreshBoard(state)
}
$('reverse').onclick=()=>{
 const state=activeBoard;
 state.findDirection=false;
 state.side=1-state.side;
 $('boardScroll').scrollTop=0;
 paintBoard(state,Date.now())
};
$('closeBoard').onclick=()=>board.close();
board.addEventListener('close',()=>{
 if(board.open)return;
 const state=activeBoard;
 activeBoard=null;
 clearInterval(state.tick);clearTimeout(state.refresh);state.pending?.abort()
});

document.addEventListener('visibilitychange',()=>{
 if(activeBoard&&!document.hidden){tickBoard(activeBoard);refreshBoard(activeBoard)}
});
listFavorites();
