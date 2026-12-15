# CLAUDE.md – petermalling.dk

Hjemmeside for Peter Malling, autoriseret psykolog i Gl. Holte og online. Skriv altid til Peter på dansk, varmt og uformelt. Al tekst på siden er på dansk.

## Mål
Siden skal skaffe selvbetalende klienter. De to primære knapper er "Book samtale i Gl. Holte" og "Book videosamtale". Den gratis afklaringssamtale er kun en diskret, sekundær mulighed og må ikke konkurrere visuelt med de to.

## Struktur
- `src/config.json` – ALLE booking-links, pris, varighed, afbud, adresse, telefon osv. Ret kun disse ting her, aldrig direkte i sidernes HTML. Tomme felter (`""`) vises ikke på siden.
- `src/pages/*.html` – sidernes indhold. Første linje er en `<!--meta {...} -->`-blok med title og description (unikke pr. side).
- `src/partials/layout.html` – fælles head, menu, footer, bookingvalg og mobilmenu.
- `src/assets/` – `site.css`, `site.js` og billeder (webp).
- `build.py` – bygger `dist/` (ignoreres af git). Kør `python3 build.py` efter hver ændring og tjek, at der ikke står `{{` tilbage i `dist/`.
- `arkiv/` – gamle filer, udgives ikke.

Skabelonsyntaks: `{{site.email}}`, `{{cta:clinic}}`, `{{cta:online:Egen tekst}}`, `{{intro_link}}`, `{{email_link}}`, `{{phone_link}}`, `{{if felt}}…{{/if}}`. Se toppen af `build.py`.

## Regler
- Opfind aldrig priser, credentials, ventetider, anmeldelser eller klienthistorier. Mangler en oplysning, så spørg Peter.
- Ingen kursiv i overskrifter, ingen stockfotos, ingen popups, ingen sliders. Roligt, voksent design.
- Bevar: én H1 pr. side, korrekt heading-hierarki, alt-tekster, synligt keyboard-fokus, `data-event` på bookinglinks (click_book_clinic, click_book_online, click_free_intro, click_phone, click_email).
- Billeder: komprimér til webp (max ca. 1200 px bredt) og angiv width/height.

## Udgivelse
- `master` er det, der ligger live. Et push til `master` bygger siden og uploader `dist/` til cPanel automatisk (`.github/workflows/deploy.yml`).
- Arbejd derfor på en branch og lav en pull request. Peter godkender (merger), og så går det live efter et minuts tid.
- Skriv commit-beskeder på dansk, så Peter kan følge med.
