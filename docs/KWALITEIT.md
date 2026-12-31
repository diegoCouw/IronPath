# Hoe IronPath bewaakt wordt

Elke push en elk pull request gaat door `.github/workflows/deploy.yml`. Er wordt één keer gebouwd, en exact die bestanden worden getest én gepubliceerd.

| Stap | Wat | Blokkeert publicatie |
|---|---|---|
| Types, code en bestanden | TypeScript, lint (oxlint), geen geheimen, back-ups, vreemde of te grote bestanden | ja |
| Unit- en integratietests | Logica, database, migraties, back-up, componenten; ondergrens voor testdekking | ja |
| App bouwen en nakijken | Productieversie, offline bestandslijst met hashes, interne verwijzingen, relatieve paden, manifest, iconen, service worker, grootte | ja (grootte boven 1,1 MB: waarschuwing, boven 2 MB: fout) |
| Schermtests | Volledige scenario's in Chrome en de Safari-engine: offline, updates, back-up, reeksen, toegankelijkheid, snelheid | ja |
| Kwetsbaarheden | Ernstige lekken in de app, kritieke lekken in het gereedschap, echtheid van pakketten | ja |
| Verouderde pakketten | Lijst in de samenvatting | nee, enkel een waarschuwing |
| **Klaar voor publicatie** | Rood zodra één verplichte stap faalt of overgeslagen wordt | poort |
| Publiceren | Enkel op `main`, enkel na de poort | |
| Gepubliceerde app testen | Juiste versie online, start en werkt offline | achteraf |

**Zelf controleren voor je pusht:** `npm run check`.

**Een controle faalt?** Open op GitHub het tabblad *Actions*, klik op de rode uitvoering en dan op de rode stap. Bij schermtests staat onderaan *testresultaten* met een opname die je opent met `npx playwright show-trace <bestand>`.

## Afspraken

- Een opgeloste fout krijgt altijd een test die zonder de oplossing faalt.
- Tests gebruiken verzonnen gegevens (naam "Sam") en een eigen, lege database.
- De regels voor "volgende training" staan enkel in `src/lib/plans.ts`. Schermen rekenen dit nooit zelf uit.
- Een nieuwe oefening zonder bewegingspatroon, illustratie of volledige uitleg laat de tests falen.
- Een databasewijziging krijgt een nieuwe versie in `src/db/db.ts`, een stap in `MIGRATIONS` van `src/lib/backup.ts` en een test met gegevens uit de vorige versie.
- Acties staan vast op een exacte commit. Dependabot stelt maandelijks één gebundelde update voor.

GitHub zoekt in publieke repository's ook zelf naar uitgelekte sleutels. Wil je dat zelfs een rechtstreekse push naar `main` niet kan zonder groene controles, zet dan bij *Settings → Rules* de check **Klaar voor publicatie** als vereist.
