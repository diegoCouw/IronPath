# GitHub Pages inschakelen

Dit doe je één keer.

1. Open https://github.com/diegoCouw/IronPath/settings/pages
2. Kies bij **Build and deployment**, onder **Source**, de optie **GitHub Actions**. Kies niet *Deploy from a branch*.
3. Open https://github.com/diegoCouw/IronPath/actions
4. Staat er een mislukte publicatie, open ze dan en klik op **Re-run failed jobs**. Anders kies je links *Bouwen, testen en publiceren* en klik je op **Run workflow**.
5. Na enkele minuten staat de app op https://diegocouw.github.io/IronPath/

## Als het niet lukt

| Wat je ziet | Oplossing |
|---|---|
| `Get Pages site failed` of `Not Found` bij *deploy* | Stap 2 is nog niet gebeurd. |
| De workflow start niet | Settings → Actions → General → *Allow all actions and reusable workflows*. |
| *Branch is not allowed to deploy* | Settings → Environments → *github-pages* → voeg `main` toe bij de toegelaten branches. |
| `CHANGELOG.md heeft geen wijzigingen` | Voeg een stuk toe voor het versienummer uit `package.json`. |
| De app ziet een nieuwe versie nog niet | Wacht enkele minuten en kies in de app *Controleer op updates*. |

De repository moet publiek blijven, tenzij je een betaald GitHub-abonnement hebt. Je trainingsgegevens staan er nooit in.
