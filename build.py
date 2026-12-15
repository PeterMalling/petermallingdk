#!/usr/bin/env python3
"""
Bygger petermalling.dk som statiske HTML-filer.

  python3 build.py        -> skriver færdige filer til ./dist (uploades til public_html/petermalling.dk/)

Alt indhold der kan ændre sig (booking-links, pris, varighed, afbud, adresse m.m.)
ligger ét sted: src/config.json.

Skabelon-syntaks i src/pages/*.html og src/partials/*.html:
  {{site.email}}                 -> værdi fra config.json (HTML-escapet)
  {{cta:clinic}} / {{cta:online}} -> bookingknap (primær). Valgfri label: {{cta:clinic:Se ledige tider i Gl. Holte}}
  {{cta:clinic:Label:light}}     -> variant (primary | light)
  {{intro_link}}                 -> diskret link til gratis afklaringssamtale (med valgfri tekst: {{intro_link:Tekst}})
  {{email_link}} {{phone_link}}  -> kontaktlinks med analytics-event
  {{if session.payment}} ... {{/if}}  -> vises kun hvis feltet ikke er tomt
  {{ifnot felt}} ... {{/ifnot}}        -> vises kun hvis feltet er tomt
"""
import hashlib, html, json, re, shutil
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
CFG = json.loads((SRC / "config.json").read_text(encoding="utf-8"))

# slug -> (fil, nav-label). Sider med nav-label None vises ikke i hovedmenuen.
PAGES = [
    ("", "index.html", None),
    ("det-hjaelper-jeg-med/", "det-hjaelper-jeg-med.html", "Psykologhjælp"),
    ("om-mig/", "om-mig.html", "Om mig"),
    ("online-psykolog/", "online-psykolog.html", "Online"),
    ("gl-holte/", "gl-holte.html", "Psykolog i Gl. Holte"),
    ("priser-og-booking/", "priser-og-booking.html", "Priser"),
    ("kontakt/", "kontakt.html", "Kontakt"),
    ("tankemylder/", "tankemylder.html", None),
    ("stress/", "stress.html", None),
    ("arbejdsrelateret-stress/", "arbejdsrelateret-stress.html", None),
    ("ledercoaching/", "ledercoaching.html", None),
    ("angst/", "angst.html", None),
    ("livskrise/", "livskrise.html", None),
    ("metakognitiv-terapi/", "metakognitiv-terapi.html", None),
    ("narrativ-terapi/", "narrativ-terapi.html", None),
    ("foerste-samtale/", "foerste-samtale.html", None),
    ("kontakt/tak/", "kontakt-tak.html", None),
    ("privatlivspolitik/", "privatlivspolitik.html", None),
    ("404/", "404.html", None),
]


def get(path, data=CFG):
    for part in path.split("."):
        data = data[part]
    return data


def esc(v):
    return html.escape(str(v), quote=True)


def cta(kind, label=None, variant="primary"):
    b = CFG["booking"][kind]
    cls = "text-link" if variant == "link" else f"btn btn-{esc(variant)}"
    return (f'<a class="{cls}" href="{esc(b["url"])}" '
            f'data-event="{esc(b["event"])}" data-location="{esc(kind)}">{esc(label or b["label"])}</a>')


def intro_link(text=None):
    b = CFG["booking"]["intro"]
    return (f'<a class="text-link" href="{esc(b["url"])}" data-event="{esc(b["event"])}">'
            f'{esc(text or b["label"])}</a>')


def email_link():
    e = CFG["site"]["email"]
    return f'<a href="mailto:{esc(e)}" data-event="click_email">{esc(e)}</a>'


def phone_link():
    """Telefonnummeret modtager kun sms, så linket åbner en sms (ikke et opkald)."""
    p = CFG["site"]["phone"]
    if not p:
        return ""
    tel = re.sub(r"[^\d+]", "", p)
    if not tel.startswith("+"):
        tel = "+45" + tel
    note = CFG["site"].get("phoneNote", "")
    note_html = f' <span class="phone-note">({esc(note)})</span>' if note else ""
    return f'<a href="sms:{esc(tel)}" data-event="click_phone">{esc(p)}</a>{note_html}'


def render(text):
    # conditionals first
    def cond(m):
        try:
            val = get(m.group(1).strip())
        except KeyError:
            val = ""
        return m.group(2) if val else ""
    prev = None
    while prev != text:
        prev = text
        text = re.sub(r"\{\{if ([\w.]+)\}\}((?:(?!\{\{if ).)*?)\{\{/if\}\}", cond, text, flags=re.S)

    def notcond(m):
        try:
            val = get(m.group(1).strip())
        except KeyError:
            val = ""
        return "" if val else m.group(2)
    # {{ifnot felt}} ... {{/ifnot}} -> vises kun hvis feltet ER tomt
    text = re.sub(r"\{\{ifnot ([\w.]+)\}\}(.*?)\{\{/ifnot\}\}", notcond, text, flags=re.S)

    def tag(m):
        t = m.group(1).strip()
        if t.startswith("cta:"):
            parts = t.split(":")
            return cta(parts[1], parts[2] if len(parts) > 2 and parts[2] else None,
                       parts[3] if len(parts) > 3 else "primary")
        if t.startswith("intro_link"):
            parts = t.split(":", 1)
            return intro_link(parts[1] if len(parts) > 1 else None)
        if t == "email_link":
            return email_link()
        if t == "phone_link":
            return phone_link()
        val = get(t)
        if isinstance(val, list):
            return esc(", ".join(val))
        return esc(val)
    return re.sub(r"\{\{([^{}]+)\}\}", tag, text)


def jsonld(page_url, page_title, page_desc):
    s = CFG["site"]
    base = s["url"].rstrip("/")
    biz = {
        "@type": ["LocalBusiness", "MedicalBusiness"],
        "@id": base + "/#praksis",
        "name": f'Psykolog {s["name"]}',
        "description": "Autoriseret psykolog med samtaler for voksne online på video og i samtalerummet på Egebækgård i Gl. Holte.",
        "url": base + "/",
        "email": s["email"],
        "image": base + "/assets/img/klinikbygning-1200.webp",
        "logo": base + "/assets/img/peter-portraet.jpg",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": s["street"],
            "addressLocality": s["city"],
            "addressRegion": "Rudersdal",
            "postalCode": s["postalCode"],
            "addressCountry": "DK",
        },
        "areaServed": [{"@type": "Place", "name": n} for n in s["areaServed"]],
        "geo": {"@type": "GeoCoordinates", "latitude": s["geo"]["lat"], "longitude": s["geo"]["lon"]},
        "hasMap": s["mapsUrl"],
        "taxID": s["cvr"],
        "founder": {"@id": base + "/#peter"},
        "priceRange": CFG["session"]["price"],
        "makesOffer": [
            {"@type": "Offer", "name": "Psykologsamtale på Egebækgård i Gl. Holte",
             "price": CFG["session"]["priceNumber"], "priceCurrency": "DKK",
             "url": CFG["booking"]["clinic"]["url"]},
            {"@type": "Offer", "name": "Online psykologsamtale (video)",
             "price": CFG["session"]["priceNumber"], "priceCurrency": "DKK",
             "url": CFG["booking"]["online"]["url"]},
        ],
    }
    # Telefonen modtager kun sms, så nummeret lægges ikke i structured data (Google viser det som "Ring").
    person = {
        "@type": "Person",
        "@id": base + "/#peter",
        "name": s["name"],
        "jobTitle": "Autoriseret psykolog",
        "image": base + "/assets/img/peter-portraet.jpg",
        "url": base + "/om-mig/",
        "worksFor": {"@id": base + "/#praksis"},
        "hasCredential": {
            "@type": "EducationalOccupationalCredential",
            "credentialCategory": "Autorisation som psykolog",
            "identifier": s["authId"],
            "recognizedBy": {"@type": "GovernmentOrganization", "name": "Styrelsen for Patientsikkerhed"},
        },
    }
    website = {"@type": "WebSite", "@id": base + "/#website", "url": base + "/",
               "name": f'Psykolog {s["name"]}', "inLanguage": "da-DK", "publisher": {"@id": base + "/#praksis"}}
    webpage = {"@type": "WebPage", "@id": page_url + "#webside", "url": page_url, "name": page_title,
               "description": page_desc, "inLanguage": "da-DK", "isPartOf": {"@id": base + "/#website"},
               "about": {"@id": base + "/#praksis"}}
    graph = {"@context": "https://schema.org", "@graph": [biz, person, website, webpage]}
    return json.dumps(graph, ensure_ascii=False, indent=2)


def build():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SRC / "assets", DIST / "assets")
    layout = (SRC / "partials" / "layout.html").read_text(encoding="utf-8")
    # Giv ændrede filer en ny URL, også når telefonen har gemt den gamle udgave.
    for name in ("site.css", "site.js"):
        digest = hashlib.sha256((DIST / "assets" / name).read_bytes()).hexdigest()[:12]
        layout = layout.replace(f'/assets/{name}"', f'/assets/{name}?v={digest}"')
    base = CFG["site"]["url"].rstrip("/")
    urls = []
    for slug, fname, navlabel in PAGES:
        raw = (SRC / "pages" / fname).read_text(encoding="utf-8")
        m = re.match(r"\s*<!--meta\s*(\{.*?\})\s*-->", raw, re.S)
        meta = json.loads(m.group(1))
        body = raw[m.end():]
        # Mobilens faste "Book tid" vises først, når sidens første bookingknapper er scrollet ud af syne
        if "data-sticky-anchor" not in body:
            body = re.sub(r'<div class="btn-row">', '<div class="btn-row" data-sticky-anchor>', body, count=1)
        for partial in ("topics", "booking", "price"):
            token = "{{partial:" + partial + "}}"
            if token in body:
                body = body.replace(token, (SRC / "partials" / (partial + ".html")).read_text(encoding="utf-8").strip())
        meta["description"] = render(meta["description"])
        url = f"{base}/{slug}"
        nav = []
        for s2, _, label in PAGES:
            if label is None:
                continue
            cur = ' aria-current="page"' if s2 == slug else ""
            nav.append(f'<li><a href="/{s2}"{cur}>{esc(label)}</a></li>')
            if s2 == "det-hjaelper-jeg-med/":
                nav.append('<li><a href="/det-hjaelper-jeg-med/#tilgang">Min tilgang</a></li>')
        out = layout
        out = out.replace("%%TITLE%%", esc(meta["title"]))
        out = out.replace("%%DESC%%", esc(meta["description"]))
        out = out.replace("%%CANONICAL%%", esc(url))
        out = out.replace("%%NAV%%", "\n        ".join(nav))
        out = out.replace("%%PRELOAD%%", meta.get("preload", ""))
        out = out.replace("%%JSONLD%%", jsonld(url, meta["title"], meta["description"]))
        out = out.replace("%%BODYCLASS%%", esc(meta.get("bodyClass", "")))
        robots = meta.get("robots", "")
        out = out.replace("%%ROBOTS%%", f'<meta name="robots" content="{esc(robots)}">' if robots else "")
        out = out.replace("%%CONTENT%%", body)
        out = render(out)
        if "{{" in out or "%%" in out:
            raise ValueError(f"Uafsluttet skabelon i {fname}")
        dest = DIST / slug / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(out, encoding="utf-8")
        if not meta.get("robots"):
            urls.append(url)
        print("skrev", dest.relative_to(ROOT))
    # Kontaktformularens PHP-script (adresser fra config.json)
    php = (SRC / "php" / "kontakt.php").read_text(encoding="utf-8")
    php = php.replace("%%TO%%", CFG["contact"]["to"]).replace("%%FROM%%", CFG["contact"]["from"])
    (DIST / "kontakt.php").write_text(php, encoding="utf-8")
    print("skrev kontakt.php")
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"  <url><loc>{u}</loc></url>" for u in urls]
    sm.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(sm) + "\n", encoding="utf-8")
    (DIST / ".htaccess").write_text((SRC / "server" / "htaccess").read_text(encoding="utf-8"), encoding="utf-8")
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {base}/sitemap.xml\n", encoding="utf-8")
    print("skrev sitemap.xml og robots.txt")


if __name__ == "__main__":
    build()
