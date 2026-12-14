# petermalling.dk

Kildekoden til petermalling.dk. Ændringer laves i `src/`, og siden bygges og uploades automatisk, når de lander på `master`.

## Sådan ændrer du siden
1. Åbn Claude Code (claude.ai/code eller Code-fanen i Claude-appen) og vælg repoet `PeterMalling/petermallingdk`.
2. Skriv, hvad der skal ændres, fx "Ret afbudsreglen til …" eller "Tilføj parkering: …".
3. Claude retter, bygger og laver en pull request.
4. Kig ændringen igennem på GitHub og tryk **Merge**. Efter et minuts tid er den live.

## Engangsopsætning (GitHub → cPanel)
1. I cPanel → **FTP Accounts**: opret en FTP-konto, fx `deploy@petermalling.dk`, med mappen `public_html/petermalling.dk`.
2. I GitHub → repoet → **Settings → Secrets and variables → Actions** → **New repository secret**. Opret tre secrets:
   - `FTP_SERVER` – fx `ftp.petermalling.dk` (står i cPanel under FTP Accounts → "Configure FTP Client")
   - `FTP_USERNAME` – fx `deploy@petermalling.dk`
   - `FTP_PASSWORD` – kodeordet til FTP-kontoen
3. Tag en backup af den nuværende `index.html` i cPanel.
4. Merge pull requesten med den nye hjemmeside til `master`. Fanen **Actions** viser, om uploaden lykkedes.

Uploaden sletter kun filer, den selv har lagt op. Andre filer i mappen (fx `.htaccess`) røres ikke.

## Byg lokalt (valgfrit)
```
python3 build.py      # skriver færdige filer til dist/
```
