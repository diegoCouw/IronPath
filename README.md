# IronPath

Persoonlijk fitness- en progressielogboek als Progressive Web App, gemaakt voor de iPhone.
Alles wordt lokaal op je toestel bewaard: geen account, geen cloud, geen tracking.

**App:** https://diegocouw.github.io/IronPath/

## Wat kan de app?

- **Metingen:** gewicht, vetpercentage en taille, met vetmassa, vetvrije massa, BMI, verschillen en grafieken.
- **Fysieke status:** indicatieve beoordeling volgens leeftijd en referentiecategorie, met bronvermelding.
- **Vijftien standaardtrainingen:** Push, Pull, Legs (6 oefeningen), Full Body (8) en Calisthenics (6), telkens A, B en C.
- **Bibliotheek met 173 oefeningen**, elk met een bewegende illustratie, stappen, aandachtspunten, fouten en makkelijkere of moeilijkere vormen. Met alternatieven, richtlijnen, zoeken, filteren, favorieten en eigen oefeningen met foto.
- **Mijn trainingen:** eigen trainingen samenstellen, dupliceren en uitvoeren zoals een standaardtraining.
- **Trainingsreeksen:** je eigen volgorde van standaard- en eigen trainingen. Het dashboard toont altijd de volgende.
- **Registreren:** sets, gewicht, herhalingen of seconden, varianten, cardio, notities en klachten.
- **Historiek** met filters, evolutie per oefening en vergelijking met de vorige keer.
- **Back-ups** als JSON, met controle, samenvoegen of vervangen, en automatische herstelpunten.
- **Updates** die je zelf bevestigt. De app werkt volledig offline.

## Op je iPhone installeren

1. Open https://diegocouw.github.io/IronPath/ in **Safari**.
2. Tik op **Deel**. Zie je die knop niet, tik dan eerst op de drie puntjes.
3. Kies **Zet op beginscherm** en tik op **Voeg toe**.
4. Open IronPath vanaf je beginscherm en stel daar je profiel in.

De app op je beginscherm heeft een eigen opslag, los van Safari. Voer je gegevens dus pas in na het installeren.

## Hoe een trainingsreeks doorschuift

- Er is hoogstens één reeks actief. De volgende training hangt alleen af van je plaats in die reeks, niet van je historiek.
- De reeks schuift één plaats op als je de training die aan de beurt is **afrondt**. Oefeningen overslaan mag.
- Een afgebroken of weggegooide training, of een andere training die je zelf kiest, verandert niets aan je plaats.
- Na de laatste training begint de reeks opnieuw. Met *Hierheen* zet je de plaats zelf.
- Elke reeks onthoudt haar plaats als je wisselt, pauzeert, hernoemt of de volgorde aanpast.

## Back-up en herstellen

- **Maken:** Instellingen → *Back-up maken / Exporteren* → *Bewaar in Bestanden*. Het bestand heet bijvoorbeeld `Naam-31-12-2026.json`.
- **Terugzetten:** Instellingen → *Back-up herstellen / Importeren*. Op een nieuw toestel kan het meteen in het startscherm via *Ik heb al een back-up*.
- **Samenvoegen** voegt toe wat ontbreekt. Bestaat hetzelfde item in twee versies, dan blijft de laatst gewijzigde. Iets wat je na de back-up verwijderde, komt bij samenvoegen terug.
- **Vervangen** zet alles terug zoals in de back-up.
- Vóór elke import maakt de app een herstelpunt. De laatste drie blijven bewaard.
- Na 30 dagen zonder back-up krijg je een herinnering. De eerste komt ten vroegste een maand nadat je de app in gebruik nam.

Zet nooit een back-upbestand in deze repository: die is publiek.

## Een nieuwe versie publiceren

1. Pas de code aan.
2. Verhoog `version` in `package.json`: MAJOR voor grote wijzigingen, MINOR voor nieuwe functies, PATCH voor verbeteringen.
3. Zet bovenaan in `CHANGELOG.md` een nieuw stuk `## [x.y.z] - JJJJ-MM-DD` met regels in gewone taal. Dat is wat je in het updatevenster ziet.
4. Commit en push naar `main`.

GitHub Actions controleert, test, bouwt en publiceert. Faalt er één verplichte controle, dan wordt er niets gepubliceerd en blijft de vorige versie online. Wat er gecontroleerd wordt, staat in [docs/KWALITEIT.md](docs/KWALITEIT.md). De commitcode in het versienummer (`1.2.3+abc1234`) wordt automatisch toegevoegd. Push je zonder het versienummer te verhogen, dan meldt de app een kleine onderhoudsupdate.

Meer uitleg over GitHub Pages staat in [docs/GITHUB-PAGES.md](docs/GITHUB-PAGES.md).

## Oefeningen toevoegen

Eigen oefeningen maak je gewoon in de app. Een nieuwe standaardoefening bestaat uit:

1. een regel in `src/data/library.ts` (kenmerken en uitleg);
2. een tekening met hetzelfde id in `src/art/library-scenes.ts`; controleer ze met `npx vite-node scripts/contact-sheet.ts`;
3. een hogere `SEED_VERSION` in `src/data/exercises.ts`.

Voeg de oefening ook toe aan een bewegingspatroon in `src/data/coach.ts`; daar komen de alternatieven vandaan.

Bestaande id's verander je nooit: historiek, trainingen en back-ups verwijzen ernaar. Bij een update krijgen alleen onaangepaste standaardoefeningen de nieuwe tekst. Eigen en aangepaste oefeningen blijven zoals ze zijn. De tests controleren of elke oefening volledig is.

## Lokaal werken

Je hebt [Node.js](https://nodejs.org) 22 of nieuwer nodig. Op Windows kan je dubbelklikken op `start-lokaal.cmd`: dat bouwt de app en opent ze in je browser. Of via de terminal:

```bash
npm install
npm run dev        # ontwikkelen op http://localhost:5173
npm test           # unit-, integratie- en componenttests
npm run check      # alle controles zoals op GitHub, voor je pusht
npm run build      # productieversie in dist/
npm run preview    # productieversie lokaal bekijken
npx playwright install chromium webkit   # eenmalig, voor de schermtests
npm run e2e        # schermtests
npm run icons      # app-iconen opnieuw genereren
```

## Techniek

React, TypeScript, Vite, Dexie (IndexedDB), Zod, d3-scale en d3-shape.

| Map | Inhoud |
|---|---|
| `src/data` | Oefeningenbibliotheek, schema's, trainingskennis (`coach.ts`), checklist en referentiewaarden |
| `src/art` | Tekenrig en houdingen van de illustraties |
| `src/db` | Databaseschema (overzicht van alle entiteiten in `types.ts`), migraties en opslag |
| `src/lib` | Berekeningen, vergelijkingen, trainingsreeksen (`plans.ts`), back-up en updates |
| `src/pages`, `src/ui` | Schermen en bouwstenen |
| `public/sw.js` | Service worker |
| `tests` | `unit`, `integration` (database, migraties, back-up) en `components` |
| `e2e`, `live` | Schermtests, en de controle van de gepubliceerde app |
| `scripts` | Versie, changelog, iconen, controles van repository en build, en `contact-sheet.ts` om alle illustraties samen te bekijken |

**Waarom een eigen service worker?** Een standaard-PWA activeert een nieuwe versie vanzelf zodra alle vensters dicht zijn. Hier wijst de service worker naar één actieve versie. Een nieuwe versie wordt pas na *Update nu* apart gedownload, bestand per bestand gecontroleerd en dan in één stap geactiveerd. Mislukt er iets, dan blijft de oude versie staan.

**Gegevens uitbreiden:** voeg in `src/db/db.ts` een nieuwe Dexie-versie met `upgrade()` toe, en in `src/lib/backup.ts` een stap in `MIGRATIONS` als het back-upformaat verandert. Elke training bewaart een momentopname van haar oefeningen, dus oude trainingen blijven kloppen.

**Referentiewaarden** staan met bron in `src/data/references.ts`. Ze zijn indicatief en geen medische diagnose.

Lettertype: [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License).
