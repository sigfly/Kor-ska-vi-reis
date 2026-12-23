const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Oslo',timeStyle:'medium'});
const clock=t=>clockFormat.format(t);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const modeIcon=mode=>'<span class="'+mode+'">'+icon(mode+'Sign')+'</span>';
let norwegianUI=/^(nb|nn|no)\b/i.test(navigator.language);
try{
 const saved=localStorage.getItem('kor.language');
 if(saved==='nb'||saved==='en')norwegianUI=saved==='nb'
}catch{}
const bokmal={
 "Install":"Installer","Install app":"Installer appen",
 "Offline. Connect to search or see live departures.":"Du er frakoblet. Koble til nettet for å søke eller se oppdaterte avganger.",
 "Open this page in Safari and tap Share.":"Åpne denne siden i Safari og trykk på Del.",
 "Choose Add to Home Screen.":"Velg Legg til på Hjem-skjerm.",
 "Turn on Open as Web App if shown, then tap Add.":"Slå på Åpne som nettapp hvis valget vises. Trykk deretter på Legg til.",
 "Save favorites in the installed app. Safari keeps its own separate list.":"Lagre favorittene i den installerte appen. Safari har en egen favorittliste.",
 "Open this page in Chrome and tap the menu ⋮.":"Åpne denne siden i Chrome og trykk på menyen ⋮.",
 "Choose Install app or Add to Home screen. Some versions show Install and create shortcut.":"Velg Installer appen eller Legg til på startskjermen. I noen versjoner heter valget Installer og opprett snarvei.",
 "Tap Install to confirm.":"Trykk på Installer for å bekrefte.",
 "Use the install option in your browser menu.":"Velg installasjon i nettlesermenyen.",
 "Departure boards":"Avgangstavler","Closest stop":"Nærmeste stoppested",
 "Finding the closest stop…":"Finner nærmeste stoppested …",
 "No stops found nearby.":"Fant ingen stoppesteder i nærheten.",
 "Location unavailable. Search for a stop instead.":"Posisjonen er utilgjengelig. Søk etter et stoppested.",
 "Favorite route":"Favorittrute","Favorite routes":"Favorittruter",
 "Choose “Favorite route” on a direct journey to save its departure board here.":"Velg «Favorittrute» på en direktereise for å lagre avgangstavlen her.",
 "Street":"Gate","Address":"Adresse",
 "Candidate trips":"Kandidatreiser",
 "Save a journey from your search results. It stays here until the first leg starts.":"Lagre et reiseforslag fra søket. Det blir liggende her til første etappe starter.",
 "Save trip":"Lagre reise","Remove trip":"Fjern reise","Saved":"Lagret","Started":"Startet",
 "Saved times do not update automatically.":"Lagrede tider oppdateres ikke automatisk.",
 "Storage unavailable. Trips are kept only while this page is open.":"Lagring er utilgjengelig. Reisene beholdes bare mens siden er åpen.",
 "Language":"Språk",
 "Favorite stops":"Favorittstopp",
 "Favorite":"Favoritt",
 "Add to favorites":"Legg til i favoritter",
 "Remove from favorites":"Fjern fra favoritter",
 "All nine places are saved. Remove one from Favorite locations first.":"Du har ni favoritter. Fjern ett sted fra Favorittstopp først.",
 "Storage unavailable. Favorites last only while this page is open.":"Lagring er ikke tilgjengelig. Favorittene beholdes bare mens siden er åpen.",
 "Departures":"Avganger",
 "Time in Norway":"Norsk tid",
 "Change direction":"Bytt retning",
 "Upcoming departures":"Kommende avganger",
 "Departures by expected time":"Avganger etter forventet avgangstid",
 "Scheduled":"Rutetid",
 "Line":"Linje",
 "Destination":"Endestasjon",
 "Destinations":"Reisemål",
 "Search destinations":"Søk etter reisemål",
 "No matching stops":"Ingen treff på stoppesteder",
 "Apply filter":"Bruk filter",
 "Show all":"Vis alle",
 "No departures":"Ingen avganger",
 "No departures to the selected destinations.":"Ingen avganger til de valgte reisemålene.",
 "Expected":"Forventet",
 "Expected arrival":"Forventet ankomst",
 "Time to departure":"Tid til avgang",
 "Track":"Spor",
 "Platform":"Plattform",
 "Quay":"Kai",
 "Ferry / boat":"Ferge / båt",
 "Ferry":"Ferge",
 "Car ferry":"Bilferge",
 "Passenger ferry":"Passasjerbåt",
 "Ferries and passenger boats":"Ferger og hurtigbåter",
 "Provider":"Operatør",
 "* Scheduled time only":"* Kun rutetid",
 "Train":"Tog",
 "Bus":"Buss",
 "Tram":"Trikk",
 "Metro":"T-bane",
 "Eastbound":"Østover",
 "Westbound":"Vestover",
 "Northbound":"Nordover",
 "Southbound":"Sørover",
 "Inbound":"Inngående",
 "Outbound":"Utgående",
 "Clockwise":"Med klokken",
 "Anticlockwise":"Mot klokken",
 "No more departures in this direction. Try changing direction.":"Ingen flere avganger i denne retningen. Prøv å bytte retning.",
 "No departures found in the next seven days.":"Ingen avganger de neste sju dagene.",
 "Update failed · Retrying":"Oppdatering mislyktes · prøver igjen",
 "Departures unavailable. Retrying automatically.":"Kunne ikke hente avganger. Prøver igjen automatisk.",
 "Loading departures…":"Henter avganger …",

 "Where to go?":"Kor ska vi reis?",
 "Plan journey":"Planlegg reise",
 "From":"Fra","To":"Til","Towards":"Mot","Close":"Lukk","Back":"Tilbake","Clear":"Tøm",
 "Departure board":"Avgangstavle","Search stops and stations":"Søk etter stoppested eller stasjon",
 "Address, stop or place":"Adresse, stoppested eller sted",
 "Swap origin and destination":"Bytt fra og til","Travel time":"Reisetid","Date":"Dato",
 "Leave now":"Reis nå","Depart at":"Avreise","Arrive by":"Ankomst",
 "Find journeys":"Finn reiser","Transport modes":"Transportmidler",
 "Journey options":"Reiseforslag","My location":"Min posisjon",
 "Tap the star on a departure board to save a stop and direction here.":"Trykk på stjernen på avgangstavlen for å lagre stoppested og retning her.",
 "Travel data from":"Reisedata fra","Norwegian time":"Norsk tid",
 "Searching…":"Søker …","No results":"Ingen treff",
 "Search unavailable. Try again.":"Søket er utilgjengelig. Prøv igjen.",
 "Choose a place from the list.":"Velg et sted fra listen.",
 "Finding your location…":"Finner posisjonen din …",
 "Location unavailable. Enter an address or stop instead.":"Posisjonen er utilgjengelig. Skriv inn en adresse eller et stoppested.",
 "Choose different places.":"Velg ulike steder for avreise og ankomst.",
 "Select at least one mode.":"Velg minst ett transportmiddel.",
 "Enter a valid date and time in Norway.":"Velg gyldig dato og klokkeslett i Norge.",
 "Looking for journeys…":"Finner reiser …",
 "Could not load journeys. Try again.":"Kunne ikke hente reiser. Prøv igjen.",
 "Could not load more journeys.":"Kunne ikke hente flere reiser.",
 "No journeys found. Try another time or mode.":"Fant ingen reiser. Prøv et annet tidspunkt eller transportmiddel.",
 "Direct":"Direkte","change":"bytte","changes":"bytter","Walk":"Gå","Wait":"Vent",
 "Change":"Bytte","until departure":"til neste avgang","Real time":"Sanntid","Scheduled time":"Rutetid",
 "h":"t","Stop":"Stoppested","Place":"Sted"
};
function translate(en){return norwegianUI&&Object.hasOwn(bokmal,en)?bokmal[en]:en}
const translateUI=[];
for(const el of document.querySelectorAll('body *:not(script,style)')){
 for(const key of ['title','aria-label','placeholder']){
  const en=el.getAttribute(key);
  if(en&&Object.hasOwn(bokmal,en))translateUI.push(()=>el.setAttribute(key,translate(en)))
 }
 for(const node of el.childNodes){
  if(node.nodeType!==Node.TEXT_NODE)continue;
  const original=node.data,en=original.trim();
  if(Object.hasOwn(bokmal,en))translateUI.push(()=>{node.data=original.replace(en,translate(en))})
 }
}
function translatePage(){
 document.documentElement.lang=norwegianUI?'nb':'en';
 $('language').value=document.documentElement.lang;
 document.title=translate('Where to go?');
 for(const apply of translateUI)apply()
}

translatePage();
function updateClock(){$('now').textContent=clock(Date.now())}
updateClock();
setInterval(updateClock,1000);
