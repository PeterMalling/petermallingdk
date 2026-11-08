# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Static website for psychologist Peter Malling (petermalling.dk) plus a standalone Tic Tac Toe game. No build tools, no package manager, no dependencies — plain HTML/CSS/JS served as-is.

Business goal of the site: get self-paying clients to book sessions, either in the clinic (Egebækgård, Gl. Holte) or online. The two primary CTAs everywhere are "Book tid i Gl. Holte" and "Book online". There is deliberately NO free intro call anywhere; the secondary path is a discreet "Skriv til mig" link to the contact form.

## Site structure

Clean URLs via folders with `index.html`:

- `/` – forside (hero, trust bar, "Kan du genkende dette?", fagområder, Gl. Holte/online, forløb, om, metoder, pris)
- `/det-hjaelper-jeg-med/`, `/stress/`, `/angst/`, `/depression/`, `/livskriser/`
- `/om-mig/`, `/priser-og-booking/`, `/klinik-gl-holte/`, `/online-psykolog/`, `/kontakt/`
- `kontakt.php` – contact form handler (PHP `mail()` on the Nordicway cPanel host) → info@petermalling.dk. JSON for fetch, plain HTML receipt without JS. Honeypot field `website` + per-IP rate limit.
- `sitemap.xml`, `robots.txt`
- `assets/site.css` – all styles (design tokens in `:root`)
- `assets/site.js` – booking config, analytics events, nav, mobile "Book tid" chooser, lazy Tidio chat
- `assets/img/` – optimized WebP images

Header, footer and JSON-LD are duplicated in each page; when changing them, change every page.

## Booking

- All booking URLs live ONLY in `CONFIG.booking` at the top of `assets/site.js` (Terapeut Booking / EasyPractice service IDs).
- Links use `<a href="/priser-og-booking/#booking" data-booking="clinic|online|phone|all" data-cta="placement">`; JS fills in href and `data-track`.
- `data-book-chooser` opens the Gl. Holte / Online dialog. `data-hide-sticky` hides the mobile sticky button while that element is visible.

## Analytics

No analytics platform installed. `pmTrack()` pushes to `dataLayer`/`gtag`/Plausible/Umami if present and always dispatches a `pm:track` DOM event. Events: `click_book_clinic`, `click_book_online`, `click_phone`, `click_email`, `click_contact`, `submit_contact_form` (+ `click_book_all`, `open_book_chooser`).

## Content rules

Never invent prices, credentials, waiting times, reviews or client stories. Facts in use: 1.200 kr./50 min, aut.-ID 0GY1Q, CVR 30753100, Egebækvej 98 bygning J, 2850 Nærum, tlf. 42 44 44 50, peter@petermalling.dk, afbud senest kl. 12 dagen før. `TODO Peter` HTML comments mark content Peter must supply.

## Deploy

`.github/workflows/deploy.yml` uploads changed files to `public_html/` via FTPS on push to master (secrets `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`).

## Tic Tac Toe

`tictactoe.html` is a self-contained game: `board` array, `current` player, `gameOver`; Minimax AI in `minimax()`/`checkWinnerOn()`; `vsComputer` toggle; `renderBoard()` rebuilds the DOM.

## Git & GitHub

- Remote: https://github.com/PeterMalling/petermallingdk
- Always commit and push after making changes
- Use descriptive commit messages explaining *why*, not just *what*
