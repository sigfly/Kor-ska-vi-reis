# Kor ska vi reis?

«Where to go?» på engelsk. En kartfri reiseplanlegger for Norge med avgangstavle fra [Norway Live Transit](https://github.com/sigfly/norway-live-transit/tree/d0da40d). Grensesnittet følger nettleserens språk. Velg Norsk eller English øverst på siden for å overstyre dette.

## Kom i gang

Trykk på **ⓘ** til høyre for språkvalget for å åpne «Slik bruker du appen». Nederst kan du trykke på et spørsmål for å lese svaret. Lukk med krysset for å komme tilbake der du var.

Åpne [Kor ska vi reis?](https://sigfly.github.io/Kor-ska-vi-reis/) på telefonen og trykk på **Installer** øverst.

- På Android åpner knappen installasjonsvalget når nettleseren tilbyr det. Ellers får du veiledning for Chrome-menyen.
- På iPhone og iPad velger du **Del** i Safari og deretter **Legg til på Hjem-skjerm**. Slå på **Åpne som nettapp** hvis valget vises. Lagre favoritter fra appikonet, siden Safari har en egen liste.

Versjonsnummeret står nederst på siden. Appen kan åpnes uten nett etter første innlasting og mellomlagring. Stedssøk, reisesøk og oppdaterte avganger trenger nettilgang. Bare appfilene lagres av tjenestearbeideren i [sw.js](sw.js). Ved nye versjoner oppdateres versjonsnummeret i både [index.html](index.html) og [sw.js](sw.js).

For lokal testing kan du kjøre `python -m http.server 8000 --bind 127.0.0.1` i prosjektmappen og åpne [appen lokalt](http://127.0.0.1:8000/). Åpner du [index.html](index.html) direkte som fil, er installasjon og frakoblet bruk via tjenestearbeideren utilgjengelig. Det er ingen byggetrinn eller API-nøkler.

## Avgangstavler

Appen starter på **Avgangstavler**. Trykk på søkefeltet for å søke etter en holdeplass, stasjon eller kai, eller velg **Nærmeste stoppested**. Knappen vises når nettleseren støtter posisjon og tilgangen ikke er blokkert. Appen ber om posisjon når du trykker. Den åpner tavlen for transportmiddelet ved nærmeste plattform eller kai innen 50 km, målt i luftlinje. Nettleseren kan bruke GPS, Wi-Fi eller andre posisjonskilder.

Velg **Ferge / båt** for å se avganger med ferge og hurtigbåt. Tavlen viser kainummer eller bokstav når Entur oppgir det. På knutepunkter som Nesoddtangen kan du lagre egne favoritter for båt og buss.

**Favorittstopp** lagrer et stoppested, et transportmiddel og en retning. Trykk på stjernen på tavlen for å lagre inntil ni stopp.

**Favorittruter** lagrer strekningen mellom to stopp med samme transportmiddel. Velg **Favorittrute** ved siden av **Lagre reise** på et reiseforslag uten bytter. Gange til og fra stoppene er tillatt. Trykk på ruten på startsiden for å åpne påstigningstavlen med filter for avstigningsstedet. Alle linjer med samme transportmiddel som betjener strekningen kan vises, også når reisen fortsetter forbi stoppet ditt. Trykk på den fylte stjernen for å fjerne ruten. Ruter beholdes uavhengig av kandidatreiser.

Tavlen viser inntil ni avganger i valgt retning og henter nye estimater hvert 15. sekund mens den vises. Velg **Reisemål** for å filtrere på ett eller flere stopp underveis. Hver retning har et eget filter.

Med ett valgt reisemål, også for en favorittrute, står **Til** og navnet på stoppet øverst. **Forventet ankomst** viser Enturs prognose for dette stoppet på hver avgang. En stjerne markerer rutetid når sanntidsprognosen mangler. En strek betyr at ankomsttiden er ukjent. Uten filter eller med flere valgte stopp viser tavlen **Via**.

Gult viser forsinkelse, blått viser tidligere avgang og en stjerne ved tidspunktet betyr kun rutetid. Nedtellingen blir rød ved null og vises i inntil ett minutt etter forventet avgang. Negativ tid bekrefter ikke at kjøretøyet har kjørt.

## Planlegg en reise

I **Fra** og **Til** kan du søke etter «Oslo S», «Kristiansand togstasjon» eller «Bergen train station». Togstasjoner vises med togikon og teksten **Togstasjon**, også når stasjonen har bussholdeplass.

1. Behold **Min posisjon** eller velg et treff for avreisestedet. Søk etter en adresse, et sted eller en holdeplass i **Til**. Sjekk kommunen og husnummeret. Et treff merket **Gate** viser til et punkt på gaten.
2. Velg **Reis nå**, **Avreise** eller **Ankomst**. Dato og tid følger norsk tid. Buss, trikk, T-bane, tog og ferge er valgt fra start. **Ferge** dekker både bilferger og passasjerbåter, inkludert hurtigbåter. Reisesøket gjelder passasjerer til fots. Trykk på et transportmiddel for å ta det ut av søket.
3. Trykk **Finn reiser**. Appen velger inntil fem forslag fra Entur. Ved få avganger går søket utover den første timen, eller bakover i tid ved valgt ankomst. Søket følger inntil fem resultatsider. Det kan komme færre enn fem forslag.
4. Åpne en rad for å se gange, avgang, bytter, ventetid og ankomst. Tidene gjelder hele reisen, inkludert gange. Rutetider og sanntidsanslag kan endre seg.
5. Velg **Lagre reise** for å beholde et forslag i **Kandidatreiser**. Tider er lagret slik de var ved søket. Reisen fjernes ved starten av første etappe, også når den er til fots. Hvis appen er lukket, ryddes listen neste gang den åpnes.

## Billetter (v11)

Åpne tannhjulet og slå på **Vis knapp for billettbestilling**. Valget er av som standard. Velg **Billett** på en kommende reise eller en kandidatreise. På en tavle må du først velge ett reisemål eller åpne en favorittrute.

- **Gå til Entur for billettkjøp** åpner et [reisesøk hos Entur](https://developer.entur.org/pages-deep-links/) fra første påstigning til siste avstigning. Telefonen håndterer lenken og kan åpne den i Entur-appen eller på nett. Du trenger ikke oppgi om appen er installert.
- Innstillinger viser merkenavnene til [Enturs transportører](https://om.entur.no/transportorer/), Ruter og nyere samarbeid med [fly- og ekspressbusser](https://om.entur.no/aktuelle-saker/enda-flere-flybusser-i-entur-appen/) og [Snälltåget](https://om.entur.no/aktuelle-saker/na-kan-du-kjope-togbilletter-til-berlin-i-entur-appen-og-pa-entur-no/).
- Utvalgte buss- og [båtruter](https://om.entur.no/aktuelle-saker/na-kan-du-forhands-booke-plass-pa-bat/) har billettsalg. Vy Buss står på Enturs liste, men vi viser ingen knapp for Vy express uten bekreftet salg. Ved bytter må alle kollektivstrekningene være støttet. Velg riktig avgang i Entur og sjekk at billetten dekker hele reisen før du betaler.
- Bryteren lagres lokalt i `kor.tickets`. Lenken inneholder stopp-ID-er, tid og transportmidler. GPS-posisjon og privatadresse er utelatt.

Billettfunksjonen ligger i [tickets.js](tickets.js). Den registrerer valgfrie funksjoner i `window.ticketActions`. Reiseplanleggeren og tavlen kan kjøre uten modulen. Ved fjerning må innstilling, hjelpetekster og mellomlagring oppdateres samtidig.

## Data og personvern

[Entur Geocoder](https://developer.entur.org/pages-geocoder-api/) mottar søketekst etter en kort skrivepause. [Entur Journey Planner](https://developer.entur.org/pages-journeyplanner-journeyplanner/) mottar koordinatene for reisesøket eller nærmeste stoppested, eller stoppesteds-ID for avgangstavlen. Appen ber om posisjon når du søker med **Min posisjon** eller bruker **Nærmeste stoppested**.

Nettleseren lagrer språkvalg, favorittstopp, favorittruter og kandidatreiser lokalt i `localStorage`. De som deler en nettleserprofil, deler også listene. Listene synkroniseres ikke mellom enheter og forsvinner hvis du sletter nettstedsdata. Kandidatreiser kan inneholde valgte adresser, holdeplasser og tider. Appen lagrer ikke GPS-koordinatene dine. Ved blokkert lagring virker favoritter og kandidatreiser så lenge siden er åpen.

## Tester

Kjør `node --test test-departures.cjs test-journeys.cjs test-install.cjs test-tickets.cjs` med Node.js 20 eller nyere. Testene kjører lokalt uten nettverk og dekker blant annet billettlenker, installasjon, appikoner, mellomlagring, retningsvalg, favoritter, tidsvinduer, sommertid, bytter og utløp av kandidatreiser.
