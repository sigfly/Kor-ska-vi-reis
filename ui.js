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
 "Settings":"Innstillinger","Show ticket booking button":"Vis knapp for billettbestilling",
 "Search Entur for AKT and Ruter journeys, and trains run by Vy and SJ Nord. Choose the departure in Entur.":"Finn billetter i Entur for AKT, Ruter, Vy-tog og SJ Nord. Velg avgangen i Entur.",
 "I have the Entur app":"Jeg har Entur-appen installert",
 "Your phone normally opens Entur in the app or on the web. Tick this box for separate app and website buttons.":"Telefonen velger vanligvis selv om Entur åpnes i appen eller på nett. Kryss av for å få egne knapper for app og nett.",
 "Settings only last while this page is open.":"Innstillingene beholdes bare så lenge siden er åpen.",
 "Tickets":"Billetter","Ticket":"Billett","Open Entur app":"Åpne Entur-appen","View on Entur.no":"Vis på Entur.no",
 "View in Entur":"Vis i Entur",
 "Check the departure, stops and ticket validity before paying. Entur shows a new search.":"Sjekk avgang, stopp og gyldighet før du betaler. Entur viser et nytt søk.",
 "Entur could not open. The app option was unchecked.":"Entur-appen kunne ikke åpnes. Krysset er fjernet i Innstillinger.",
 "Turn on the ticket button in Settings (the gear). On a departure board, select one destination first.":"Slå på billettknappen under Innstillinger (tannhjulet). På en avgangstavle må du først velge ett reisemål.",
 "Why is there no ticket button?":"Hvorfor ser jeg ingen billettknapp?",
 "It is off by default. Once enabled, it appears for upcoming journeys with supported services and known stops. For a departure board, choose one destination or open a favorite route.":"Knappen er av som standard. Når den er på, vises den for kommende reiser med støttede selskaper og kjente stopp. På avgangstavlen velger du ett reisemål eller åpner en favorittrute.",
 "Does the ticket button buy a ticket?":"Kjøper jeg billett når jeg trykker på knappen?",
 "No. Select your departure in Entur and check the price. Not every departure has tickets available.":"Nei. Velg avgang i Entur og sjekk prisen. Noen avganger mangler billettilbud.",
 "Do I need the Entur app?":"Må jeg ha Entur-appen?",
 "No. Tap View in Entur. Your phone can open the app if installed or use the website. For separate buttons, tick “I have the Entur app” in Settings. If Android reports a failed launch, the box is cleared and the search opens on the web.":"Nei. Trykk på «Vis i Entur». Telefonen kan åpne appen hvis du har den, eller vise søket på nett. Vil du ha separate knapper, kryss av for «Jeg har Entur-appen installert» i Innstillinger. Melder Android at appen ikke kan åpnes, fjernes krysset og søket åpnes på nett.",
 "How to use the app":"Slik bruker du appen",
 "Search for a stop or allow location access and tap Closest stop.":"Søk etter et stoppested, eller trykk på Nærmeste stoppested og tillat bruk av posisjonen din.",
 "Check the direction. Tap Change direction to see departures going the other way.":"Sjekk retningen. Trykk på Bytt retning for å se avganger motsatt vei.",
 "Use Destinations to filter departures. Select just one stop to see when you’ll arrive there.":"Filtrer avgangene under Reisemål. Velg ett stopp for å se forventet ankomst dit.",
 "Delayed":"Forsinket","Early":"Før tiden","Scheduled time only":"Kun rutetid",
 "Use My location or choose a starting point. In the To field, search for an address, place or stop.":"Bruk Min posisjon eller velg hvor du vil reise fra. Søk etter en adresse, et sted eller et stoppested i Til-feltet.",
 "Leave now or set a departure or arrival time. Tap a transport mode to include or exclude it.":"Reis nå eller velg tid for avreise eller ankomst. Trykk på et transportmiddel for å velge det bort eller ta det med.",
 "Tap Find journeys for up to five options. Open one to see walking distances, transfers and waiting times.":"Trykk på Finn reiser for å få opptil fem forslag. Åpne et forslag for å se gangavstander, bytter og ventetid.",
 "What can I save?":"Hva kan jeg lagre?",
 "Tap the star on a board to save the stop, transport mode and direction.":"Trykk på stjernen på tavlen for å lagre stoppested, transportmiddel og retning.",
 "Tap Favorite route on a direct journey. Reopen it under Departure boards to see departures to your stop.":"Velg Favorittrute på en reise uten bytter. Åpne ruten under Avgangstavler for å se avganger til stoppet ditt.",
 "Tap Save trip to keep a specific journey until its first leg starts. Saved times stay as they were when you searched.":"Trykk på Lagre reise for å beholde et forslag til første etappe starter. Tidene oppdateres ikke etter søket.",
 "On your device":"På enheten din",
 "Use the language menu at the top. If Install is available, tap it to add the app to your home screen.":"Bytt språk øverst. Hvis du ser Installer, kan du trykke der for å legge appen på hjemskjermen.",
 "Favorites stay on this device. On iPhone, save them in the installed app.":"Favoritter lagres på denne enheten. På iPhone bør du lagre dem i den installerte appen.",
 "Search and live departures need an internet connection. All times are Norwegian local time.":"Søk og oppdaterte avganger krever nett. Alle klokkeslett er i norsk tid.",
 "Questions and answers":"Spørsmål og svar",
 "How do I find a train station?":"Hvordan finner jeg en togstasjon?",
 "In From or To, try “Oslo S” or “Kristiansand train station”. Look for the train icon and the label “Train station”, even if buses also stop there.":"Skriv for eksempel «Oslo S» eller «Kristiansand togstasjon» i Fra eller Til. Se etter togikonet og teksten «Togstasjon», også der det går busser.",
 "Why is there an asterisk next to a time?":"Hvorfor står det en stjerne ved klokkeslettet?",
 "Entur has no live estimate for this stop yet. The board shows the scheduled time and checks for updates every 15 seconds.":"Entur har foreløpig ingen sanntidsprognose for dette stoppet. Tavlen viser rutetiden og sjekker om det har kommet nye tider hvert 15. sekund.",
 "Does a red countdown mean I missed my departure?":"Betyr rød nedtelling at jeg er for sent ute?",
 "A red −00:30 means the expected departure time passed 30 seconds ago. The countdown alone cannot confirm whether the vehicle has left.":"Rød −00:30 betyr at det er gått 30 sekunder siden forventet avgang. Nedtellingen alene forteller ikke om kjøretøyet har gått.",
 "Why does the board show a different destination?":"Hvorfor står det et annet sted på tavlen enn dit jeg skal?",
 "Destination is the last stop on the line. If you select just one stop under Destinations, Expected arrival shows when you reach your stop, even if the service continues.":"Endestasjon er siste stopp på linjen. Velger du ett stopp under Reisemål, viser Forventet ankomst når du kommer dit, selv om turen fortsetter videre.",
 "Why can’t I save this route as a favorite?":"Hvorfor kan jeg ikke lagre ruten som favoritt?",
 "Favorite route is available for journeys with one vehicle, including walks at either end. For journeys with transfers, use Save trip.":"Favorittrute er tilgjengelig for reiser uten bytter. Du kan gå til og fra stoppene. Har reisen bytter, kan du bruke Lagre reise.",
 "Where did my saved trip go?":"Hvor ble det av reisen jeg lagret?",
 "Check Candidate trips. If your walk starts at 08:10 and the bus leaves at 08:20, the trip disappears at 08:10. Your favorites stay saved.":"Se under Kandidatreiser. Skal du begynne å gå kl. 08:10 for å rekke bussen kl. 08:20, forsvinner reisen kl. 08:10. Favorittene dine blir liggende.",
 "Why are my favorites missing on another phone?":"Hvorfor ser jeg ikke favorittene mine på en annen telefon?",
 "Each browser profile keeps its own list. Favorites do not sync between devices. Clearing site data removes them. On iPhone, Safari and the installed app have separate lists.":"Favorittene lagres i nettleserprofilen på én enhet. De forsvinner hvis du sletter nettstedsdata. På iPhone har Safari og den installerte appen hver sin liste.",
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
 "Train":"Tog","Train station":"Togstasjon",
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
$('showSettings').onclick=()=>$('settings').showModal();
$('showHelp').onclick=()=>{
 for(const item of $('questions').querySelectorAll('details[open]'))item.open=false;
 $('appHelp').showModal();
 $('helpContent').scrollTop=0
};
function updateClock(){$('now').textContent=clock(Date.now())}
updateClock();
setInterval(updateClock,1000);
