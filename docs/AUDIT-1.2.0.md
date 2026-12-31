# Audit van versie 1.1.2 en verbeteringen in 1.2.0

31 december 2026. P0 = kritisch, P1 = belangrijk, P2 = nuttig, P3 = optioneel. Er zijn geen P0-problemen gevonden.

## Gevonden en opgelost

| | Probleem | Gevolg | Oplossing | Waar |
|---|---|---|---|---|
| P1 | Elke tik tijdens een training las de hele historiek opnieuw | Met 1.000 trainingen blokkeerde één tik de app ongeveer 1 seconde (processor 4x vertraagd) | Gerichte zoekopdrachten; de historiek wordt één keer gelezen | `lib/store.ts`, `pages/Session.tsx` |
| P1 | Een fout in een scherm of bij het openen van de database gaf een leeg scherm, zonder toegang tot back-up of update | Gegevens onbereikbaar | Noodscherm met back-up en update, los van de rest van de app | `ui/Rescue.tsx`, `lib/rescue.ts` |
| P1 | Een mislukte bewaring (bv. volle opslag) bleef onzichtbaar | Je denkt dat een set bewaard is | Duidelijke melding | `main.tsx` |
| P1 | Een getypte notitie verdween als je zonder "bewaren" verderging | Tekstverlies | Wordt automatisch bewaard | `pages/Session.tsx` |
| P1 | Assisted pull-up: meer tegengewicht telde als vooruitgang | Verkeerde vergelijking | Omgekeerde vergelijking | `lib/session.ts` |
| P1 | Pull B (deadlift) werd in de standaardreeks gevolgd door Legs B (Romanian deadlift) | Onderrug twee trainingen na elkaar zwaar belast | Legs B en Legs C gewisseld, zonder je plaats te verspringen | `db/migrate.ts` |
| P1 | Legs C had geen oefening voor de hamstrings | Onevenwicht | Standing leg curl in plaats van back extension | `data/exercises.ts` |
| P1 | Een verwijzing naar een verdwenen training (na import of samenvoegen) toonde "geen actieve reeks" | Volgende training onbekend | Automatisch herstel, regels op één plaats | `lib/plans.ts` |
| P1 | Een lege training kon starten en, buiten het scherm om, als afgerond tellen | Reeks schuift onterecht door | Controle in de databaselaag | `db/repo.ts` |
| P1 | Een ouder `version.json` (tussenstation) kon als update verschijnen | Terug naar een oudere versie | Enkel echt nieuwere versies | `lib/update.ts` |
| P1 | Publicatie hing aan één grote stap; geen lint, dekking, beveiligings- of buildcontrole | Fouten konden live gaan | Nieuwe pipeline, zie [KWALITEIT.md](KWALITEIT.md) | `.github/workflows` |
| P2 | Een nog niet gestarte reeks herschikken begon bij de oude eerste training | Onverwachte start | Begint bij de nieuwe eerste | `lib/plans.ts` |
| P2 | Vergeten af te ronden gaf een duur van uren of dagen | Foute statistiek | Einde = laatste registratie, na 2 uur stilte | `lib/session.ts` |
| P2 | Een oude training aanpassen en teruggaan verloor de wijzigingen zonder waarschuwing | Werk kwijt | Bevestiging | `pages/Session.tsx` |
| P2 | Import kon onderbroken worden vóór de standaardinhoud aangevuld was | Ontbrekende oefeningen | Volgende start vult aan | `lib/backup.ts` |
| P2 | Meerdere actieve reeksen of open trainingen in een back-up | Onvoorspelbare keuze | Hoogstens één van elk | `lib/backup.ts`, `lib/plans.ts` |
| P2 | Bescherming tegen automatisch opruimen werd enkel in de wizard gevraagd | Hogere kans op dataverlies na herstel | Bij elke start | `App.tsx` |
| P2 | Weerstandsband-oefeningen vroegen verplicht een gewicht in kg | Onlogische invoer | Kg is optioneel | `data/library.ts` |
| P2 | Lange historiek werd volledig getekend | Traag scherm | Per 40, de rest bij het scrollen | `pages/History.tsx` |
| P2 | Geen inhoudsbeveiliging (CSP) | Vreemde code zou kunnen draaien of versturen | Enkel eigen code en verbindingen | `vite.config.ts` |
| P2 | Offline cache kwam niet terug als het toestel ze opruimde | Niet meer offline | Herstelt zich | `public/sw.js` |
| P2 | Contrast van keuzeknoppen (licht thema), koppen en knopnamen voor schermlezers | Minder toegankelijk | Aangepast; automatische controle op 21 schermen in 2 thema's | `styles.css` |

## Oefeningen en schema's

173 oefeningen nagekeken op spieren, categorie, materiaal, niveau, soort, waarschuwingen en vormen. Nieuw per oefening: bewegingspatroon, alternatieven, richtlijn, en welke gewrichten de oefening relatief zwaar belast. Voor elke belastende oefening bestaat minstens één alternatief dat dat gewricht spaart. Dit is algemene trainingskennis, geen medisch advies.

Sets per volledige cyclus, bij 3 sets per oefening. Een ondersteunende spier telt half.

| | Borst | Rug | Schouders | Quadriceps | Hamstrings | Billen | Core | Duur per training |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Push Pull Legs (9 trainingen) | 25,5 | 28,5 | 40,5 | 15 | 15 | 13,5 | 16,5 | 45 tot 65 min |
| Full Body (3 trainingen) | 9 | 12 | 13,5 | 9 | 10,5 | 9 | 7,5 | 60 tot 85 min |
| Calisthenics (3 trainingen) | 9 | 7,5 | 12 | 10,5 | 6 | 10,5 | 15 | 50 tot 70 min |

De American College of Sports Medicine raadt in haar richtlijn van 2026 aan om elke grote spiergroep minstens twee keer per week te trainen, met ongeveer 10 sets per week voor spiergroei ([ACSM](https://acsm.org/resistance-training-guidelines-update-2026/)). Daarom staat nu bij de reeksen: Push Pull Legs past bij 4 tot 6 trainingen per week, Full Body bij 2 of 3.

## Snelheid

Gemeten met 1.000 trainingen, processor 4x vertraagd, dezelfde testcomputer.

| | Voor | Na |
|---|---:|---:|
| Blokkering na één tik tijdens een training | 1.014 ms | 0 ms |
| Historiek openen | 1.423 ms | 442 ms |
| Hoofdbestand van de app | 801 kB | 724 kB |

## Bewust niet gedaan

- **P3** Extra oefeningen zoals Copenhagen plank, plate pinch en cable crossover: elk vraagt een eigen illustratie.
- **P3** Pull-volume in Calisthenics ligt iets lager dan ideaal; een extra set per rugoefening volstaat.
- **P3** Push C bevat twee oefeningen die veel van je ellebogen vragen. De alternatieven staan in de app; het schema blijft zoals het was.
- **P3** Hoofdbestand verder opsplitsen: het laadt uit de opslag van het toestel, dus de winst is klein.
- Niet getest: een fysieke iPhone. De Safari-engine draait wel in GitHub Actions, maar bootst installatie, deelvenster en scrollen van iOS niet volledig na.
