# Kor ska vi reis?

«Where to go?» på engelsk. En kartfri reiseplanlegger for Norge med avgangstavle fra [Norway Live Transit](https://github.com/sigfly/norway-live-transit/tree/d0da40d). Grensesnittet følger nettleserens språk. Velg Norsk eller English øverst på siden for å overstyre dette.

## Kom i gang

Åpne [index.html](index.html) med de øvrige filene i samme mappe. For posisjonstilgang anbefales HTTPS eller localhost. Har du Python, kan du kjøre `python -m http.server 8000 --bind 127.0.0.1` i prosjektmappen og åpne [appen lokalt](http://127.0.0.1:8000/). Appen trenger internettilgang. Det er ingen byggetrinn eller API-nøkler.

## Planlegg en reise

1. Behold **Min posisjon** eller velg et treff for avreisestedet. Søk etter en adresse, et sted eller en holdeplass i **Til**. Sjekk kommunen og husnummeret. Et treff merket **Gate** viser til et punkt på gaten.
2. Velg **Reis nå**, **Avreise** eller **Ankomst**. Dato og tid følger norsk tid. Buss, trikk, T-bane og tog er valgt fra start. Trykk på et transportmiddel for å ta det ut av søket.
3. Trykk **Finn reiser**. Appen velger inntil fem forslag fra Entur. Ved få avganger går søket utover den første timen, eller bakover i tid ved valgt ankomst. Søket følger inntil fem resultatsider. Det kan komme færre enn fem forslag.
4. Åpne en rad for å se gange, avgang, bytter, ventetid og ankomst. Tidene gjelder hele reisen, inkludert gange. Rutetider og sanntidsanslag kan endre seg.
5. Velg **Lagre reise** for å beholde et forslag i **Kandidatreiser**. Tider er lagret slik de var ved søket. Reisen fjernes ved starten av første etappe, også når den er til fots. Hvis appen er lukket, ryddes listen neste gang den åpnes.

## Avganger

Søk etter et stoppested og velg transportmiddel. Tavlen viser inntil ni avganger i valgt retning og henter nye estimater hvert 15. sekund mens den vises. Stjernen lagrer stoppested, transportmiddel og retning blant inntil ni favoritter. Velg **Reisemål** for å filtrere på ett eller flere stopp underveis. Hver retning har et eget filter.

Gult viser forsinkelse, blått viser tidligere avgang og en stjerne ved tidspunktet betyr kun rutetid. Nedtellingen blir rød ved null og vises i inntil ett minutt etter forventet avgang. Negativ tid bekrefter ikke at kjøretøyet har kjørt.

## Data og personvern

[Entur Geocoder](https://developer.entur.org/pages-geocoder-api/) mottar søketekst etter en kort skrivepause. [Entur Journey Planner](https://developer.entur.org/pages-journeyplanner-journeyplanner/) mottar koordinatene for reisesøket eller stoppesteds-ID for avgangstavlen. Appen ber om posisjon først når du søker med **Min posisjon**.

Nettleseren lagrer språkvalg, favorittstopp og kandidatreiser lokalt. Kandidatreiser kan inneholde valgte adresser, holdeplasser og tider. Appen lagrer ikke GPS-koordinatene til **Min posisjon**. Ved blokkert lagring virker favoritter og kandidatreiser så lenge siden er åpen.

## Tester

Kjør `node test-departures.cjs` og `node test-journeys.cjs` med Node.js 20 eller nyere. Testene kjører lokalt uten nettverk og dekker blant annet retningsvalg, favoritter, tidsvinduer, sommertid, bytter og utløp av kandidatreiser.
