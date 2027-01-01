#!/usr/bin/env python3
"""Builds the Spanish version of the site under es/ (URLs /es/...) from the English pages.

For every English page that has a Spanish version (hand-written pages, cities, teams, guides and the
"{team}-in-{city}" pages of data/team-city.json):
  - translates the visible text and the text attributes (title, meta description, og/twitter, alt,
    placeholder, aria-label) with the translation memory i18n/es.json ({"English text": "Spanish text"};
    a value of null keeps the English text, e.g. proper names). The sections written by
    tools/prerender_places.py (#mab-places, #mab-answer, #mab-stats, #mab-zones, #mab-faq, footer links) are skipped: run that script afterwards
    and it writes them in Spanish;
  - rebuilds the hero and intro of the team-in-city pages in Spanish from data/bars.json;
  - makes assets absolute (/styles.css, /logo.jpg…), points internal links to /es/… (or to the English page
    when there is no Spanish one), sets <html lang="es">, canonical and og:url;
  - adds <link rel="alternate" hreflang="en|es|x-default"> to BOTH versions and the EN | ES switcher in the header.

Missing translations stop the build (nothing is written) so no page mixes languages:
    python3 tools/build_es.py --dump    # lists the missing strings in i18n/es-missing.json
    python3 tools/build_es.py           # writes es/*.html, updates the English pages and sitemap.xml
    python3 tools/prerender_places.py   # Spanish lists, FAQs and footer links
"""
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from club_terms import club_word  # noqa: E402
from generate_team_city import CITY_TZ, TEAMS, area, time_sentence  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ES = ROOT / "es"
SITE = "https://www.matchandbars.com"
MEMORY = ROOT / "i18n" / "es.json"

HAND = ["index", "barcelona", "london", "new-york", "paris", "madrid", "dublin", "berlin", "rome", "amsterdam",
        "munich", "lisbon", "liverpool-city", "manchester", "milan", "zurich", "bilbao", "brussels", "krakow", "cork", "cardiff", "prague", "ljubljana", "charlotte", "los-angeles", "mexico-city", "tokyo", "singapore", "washington",
        "istanbul", "oslo", "stockholm", "boston", "copenhagen", "philadelphia", "benidorm", "athens", "tilburg", "luxembourg", "pittsburgh", "providence", "galway", "budapest", "cluj-napoca", "tampere",
        "atlanta", "miami", "jacksonville", "orlando", "tampa", "raleigh", "nashville", "greenville", "houston", "dallas", "honolulu", "anchorage", "guadalajara-mexico", "seville",
        "barca", "realmadrid", "atletico", "boca", "river",
        "liverpool", "manutd", "manchester-city", "bayern", "arsenal", "everton", "chelsea", "tottenham", "leeds", "newcastle", "benfica", "fc-porto", "borussia-dortmund", "real-betis", "sevilla-fc", "athletic-club", "49ers", "nfl-spain", "nfl-france",
        "nfl-germany", "nfl-italy", "laliga-china", "india", "this-week", "fixtures", "for-bars", "legal"]
CITY_ES = {"London": "Londres", "New York": "Nueva York", "Paris": "París", "Berlin": "Berlín", "Rome": "Roma",
           "Munich": "Múnich", "Prague": "Praga", "Belgrade": "Belgrado", "Ljubljana": "Liubliana", "Athens": "Atenas", "Bucharest": "Bucarest", "Lisbon": "Lisboa", "Amsterdam": "Ámsterdam", "Frankfurt": "Fráncfort", "Milan": "Milán",
           "Vienna": "Viena", "Florence": "Florencia", "Dublin": "Dublín", "Zurich": "Zúrich", "Brussels": "Bruselas", "Kraków": "Cracovia",
           "Los Angeles": "Los Ángeles", "Mexico City": "Ciudad de México", "Guadalajara (Mexico)": "Guadalajara (México)", "Tokyo": "Tokio", "Singapore": "Singapur",
           "Istanbul": "Estambul", "Stockholm": "Estocolmo", "Copenhagen": "Copenhague", "Philadelphia": "Filadelfia", "Luxembourg": "Luxemburgo"}

# Generated blocks: prerender_places.py rewrites them in the page language
SKIP_BLOCKS = [
    re.compile(r"<!--es-->.*?<!--/es-->", re.S),
    re.compile(r"<title>\x01.*?</title>|<meta (?:name|property)=\"[^\"]*\" content=\"\x01[^\"]*\" />", re.S),
    re.compile(r'<section class="wrap" id="mab-places".*?</section>', re.S),
    re.compile(r'\n  <section class="wrap" id="mab-faq">.*?</section>', re.S),
    re.compile(r'\n  <section class="wrap" id="mab-zones">.*?</section>', re.S),
    re.compile(r'\n  <section class="wrap" id="mab-answer">.*?</section>', re.S),
    re.compile(r'\n  <section class="wrap" id="mab-stats">.*?</section>', re.S),
    re.compile(r'<nav class="wrap foot-links" id="mab-links".*?</nav>', re.S),
    re.compile(r'<div class="team-menu city-menu city-pick">.*?</div><!-- /city-menu -->', re.S),
    re.compile(r'<div class="team-menu city-menu club-menu city-pick">.*?</div><!-- /club-menu -->', re.S),
    re.compile(r'<div class="city-pick" id="teams">.*?</div><!-- /teams -->', re.S),
    re.compile(r'<div class="city-pick" id="cities">.*?</div><!-- /cities -->', re.S),
    re.compile(r'<div class="grid" id="home-featured">.*?</div><!-- /home-featured -->', re.S),
    re.compile(r'<script\b.*?</script>', re.S),
    re.compile(r'<style\b.*?</style>', re.S),
    re.compile(r'<div class="fixtures">.*?\n    </div>', re.S),
]
ANSWER = re.compile(r'\n  <section class="wrap" id="mab-answer">.*?</section>', re.S)
TEXT_ATTRS = re.compile(r'(\s(?:alt|placeholder|aria-label|title)=")([^"]*)(")')
META = re.compile(r'(<meta (?:name="(?:description|twitter:title|twitter:description)"|property="og:(?:title|description)") content=")([^"]*)(")')
LETTERS = re.compile(r"[A-Za-zÀ-ÿ]")


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def es_pages():
    tc = json.loads((ROOT / "data" / "team-city.json").read_text(encoding="utf-8"))
    team_city = [x["page"][:-5] for x in tc if (ROOT / x["page"]).exists()]
    return HAND + team_city, {x["page"][:-5]: x for x in tc}


def protect(text):
    """Replaces the skipped blocks with placeholders; returns (text, blocks)."""
    blocks = []
    def keep(m):
        blocks.append(m.group(0))
        return f"\x00{len(blocks) - 1}\x00"
    for rx in SKIP_BLOCKS:
        text = rx.sub(keep, text)
    return text, blocks


def restore(text, blocks):
    while "\x00" in text:
        text = re.sub(r"\x00(\d+)\x00", lambda m: blocks[int(m.group(1))], text)
    return text


def translate_page(text, mem, missing, page):
    body, blocks = protect(text)

    def tr(raw, kind):
        val = html.unescape(raw)
        key = norm(val)
        if not key or not LETTERS.search(key):
            return raw
        if key in mem:
            out = mem[key]
            if out is None:
                return raw
            lead = raw[:len(raw) - len(raw.lstrip())]
            trail = raw[len(raw.rstrip()):]
            return lead + html.escape(out, quote=(kind == "attr")) + trail
        missing.setdefault(key, page)
        return raw

    def tag_attrs(tag):
        tag = META.sub(lambda m: m.group(1) + tr(m.group(2), "attr") + m.group(3), tag)
        if tag.startswith("<meta"):
            return tag
        return TEXT_ATTRS.sub(lambda m: m.group(1) + tr(m.group(2), "attr") + m.group(3), tag)

    parts = re.split(r"(<[^>]+>)", body)
    out = []
    for p in parts:
        if p.startswith("<"):
            out.append(tag_attrs(p))
        else:
            # keep placeholders of skipped blocks untouched
            out.append(re.sub(r"([^\x00]+)(?=\x00|$)", lambda m: tr(m.group(1), "text") if not re.fullmatch(r"\d+", m.group(1)) else m.group(1), p)
                       if "\x00" in p else tr(p, "text"))
    return restore("".join(out), blocks)


def es_url(slug):
    return f"{SITE}/es" + ("" if slug == "index" else "/" + slug)


def en_url(slug):
    return f"{SITE}/" + ("" if slug == "index" else slug)


def alternates(slug):
    return (f'\n  <link rel="alternate" hreflang="en" href="{en_url(slug)}" />'
            f'\n  <link rel="alternate" hreflang="es" href="{es_url(slug)}" />'
            f'\n  <link rel="alternate" hreflang="x-default" href="{en_url(slug)}" />')


ALT = re.compile(r'\n  <link rel="alternate" hreflang="[^"]+" href="[^"]*" />')
SWITCH = re.compile(r'\s*<div class="langs"[^>]*>.*?</div>', re.S)


def map_query(text):
    """"?city=…&team=…&match=…" of a page's #mab-places: where the language link goes when the page has no Spanish version."""
    m = re.search(r'<section[^>]*id="mab-places"[^>]*>', text)
    attrs = {k: html.unescape(v) for k, v in re.findall(r'data-(city|team|match)="([^"]*)"', m.group(0))} if m else {}
    return html.escape("?" + "&".join(f"{k}={quote(attrs[k])}" for k in ("city", "team", "match") if attrs.get(k))) if attrs else ""


def switcher(slug, lang, has_es, query=""):
    en = "/" + ("" if slug == "index" else slug)
    es = "/es" + ("" if slug == "index" else "/" + slug if has_es else query)
    on = ' class="active" aria-current="true"'
    label = "Idioma" if lang == "es" else "Language"
    return (f'\n        <div class="langs" aria-label="{label}">'
            f'<a href="{en}" hreflang="en" lang="en"{on if lang == "en" else ""}>EN</a>'
            f'<a href="{es}" hreflang="es" lang="es"{on if lang == "es" else ""}>ES</a></div>')


def with_switcher(text, slug, lang, has_es):
    head = re.search(r'<header class="top">.*?</header>', text, re.S)
    if not head:
        return text
    h = SWITCH.sub("", head.group(0))
    query = "" if has_es else map_query(text)
    h = h.replace("\n      </nav>", switcher(slug, lang, has_es, query) + "\n      </nav>", 1) if "\n      </nav>" in h else \
        re.sub(r"</nav>", switcher(slug, lang, has_es, query) + "</nav>", h, count=1)
    return text[:head.start()] + h + text[head.end():]


def with_alternates(text, slug):
    text = ALT.sub("", text)
    m = re.search(r'<link rel="canonical" href="[^"]*"\s*/?>', text)
    return text if not m else text[:m.end()] + alternates(slug) + text[m.end():]


ASSET = re.compile(r'((?:href|src)=")(?!https?:|/|#|mailto:|tel:|data:)([^"]+\.(?:css|js|png|jpg|jpeg|svg|webp|ico))(")')


def localize_links(text, es_set):
    text = ASSET.sub(lambda m: m.group(1) + "/" + m.group(2) + m.group(3), text)
    text = re.sub(r'((?:href|src)=")(images/)', r"\1/images/", text)

    def page_link(m):
        name, rest = m.group(2), m.group(3) or ""
        return m.group(1) + (("/es" if name == "index" else f"/es/{name}") if name in es_set else ("/" if name == "index" else f"/{name}")) + rest + '"'
    text = re.sub(r'(href=")([a-z0-9-]+)\.html([?#][^"]*)?"', page_link, text)
    # clean root links of the English source (/for-bars, /barca?x) → their Spanish page when there is one
    text = re.sub(r'(href=")/([a-z0-9-]+)([?#][^"]*)?"',
                  lambda m: m.group(1) + (f"/es/{m.group(2)}" if m.group(2) in es_set else f"/{m.group(2)}") + (m.group(3) or "") + '"', text)
    text = re.sub(r'href="/(\?[^"]*|#[^"]*)?"', lambda m: f'href="/es{m.group(1) or ""}"', text)
    text = re.sub(r'(fetch\(\s*["\'])(data/)', r"\1/data/", text)
    return text


def team_city_es(text, info, bars):
    """Hero + intro of a {team}-in-{city} page, rebuilt in Spanish (the English ones come from generate_team_city.py)."""
    team, city = info["team"], info["city"]
    label = TEAMS.get(team, (None, team))[1]
    cn = CITY_ES.get(city, city)
    word = club_word(team, True, "es")
    clubs = [b for b in bars if b.get("isPena") and b.get("team") == team and b.get("city") == city]
    others = [b for b in bars if b.get("city") == city and not (b.get("isPena") and b.get("team") == team)]
    n = len(clubs)
    places = []
    for b in clubs[:3]:
        where = re.sub(r"^(in|at) ", "en ", area(b, city))
        places.append(html.escape(b["name"]) + (" " + html.escape(where) if where else ""))
    if n > 3:
        places.append(f"{n - 3} más")
    listed = places[0] if len(places) == 1 else ", ".join(places[:-1]) + " y " + places[-1]
    intro = (f"Los aficionados del {label} en {cn} se reúnen en {listed}." if n == 1 else
             f"{cn} tiene {n} {word} y puntos de encuentro del {label}: {listed}.")
    intro += time_sentence(team, city, "es", cn).replace("{label}", label) if team in TEAMS and city in CITY_TZ else ""
    if others:
        names = [html.escape(b["name"]) for b in others if not b.get("isPena")][:2]
        intro += (f" Si no puedes ir, {cn} tiene {len(others)} bares deportivos más en el mapa"
                  + (f", como {' y '.join(names)}." if names else "."))
    title = f"Dónde ver al {label} en {cn} | Match & Bars"
    desc = (f"{n} {word} del {label} en {cn}" if n != 1 else f"La peña del {label} en {cn}") \
        + (f" y {len(others)} bares deportivos más. Mapa, direcciones y próximos partidos." if others else ". Mapa, direcciones y próximos partidos.")
    m = re.search(r'(<section class="hero"[^>]*>\s*<div class="wrap"[^>]*>).*?(</div>\s*</section>\s*<section class="wrap">\s*<div class="intro">).*?(</div>\s*</section>)', text, re.S)
    if not m:
        return text, title, desc
    hero = (f'\n      <p class="kicker" style="color:#eee;">Tu equipo · {html.escape(label)} · {html.escape(cn)}</p>'
            f'\n      <h1 style="color: #fff; margin: 0 0 8px;">Dónde ver al {html.escape(label)} en {html.escape(cn)}</h1>'
            f'\n      <p class="lead" style="color: #eee; font-size: 1.15rem;">{word[:1].upper() + word[1:]} del {html.escape(label)} y bares deportivos en {html.escape(cn)}.</p>\n    ')
    body = (f'\n      <h2>Aficionados del {html.escape(label)} en {html.escape(cn)}</h2>'
            f'\n      <p>{intro}</p>'
            f'\n      <p>Debajo tienes sus locales en el mapa, los próximos partidos del {html.escape(label)} y otros bares deportivos de {html.escape(cn)}. '
            f'En el mapa, las peñas del {html.escape(label)} salen siempre en verde cuando juega su equipo, igual que los bares que han confirmado el partido. Solo los locales en gris están sin confirmar: pregúntales antes de ir. ¿Quieres que salga tu peña o tu bar? <a href="for-bars.html">Escríbenos aquí</a>.</p>\n    ')
    text = text[:m.start()] + "<!--es-->" + text[m.start():m.end(1)] + hero + m.group(2) + body + m.group(3) + "<!--/es-->" + text[m.end():]
    return text, title, desc


def set_meta(text, title, desc, mark=""):
    text = re.sub(r"<title>[^<]*</title>", lambda m: f"<title>{mark}{html.escape(title, quote=False)}</title>", text, count=1)
    for rx in (r'(<meta name="description" content=")[^"]*(")', r'(<meta property="og:title" content=")[^"]*(")',
               r'(<meta property="og:description" content=")[^"]*(")'):
        val = desc if "description" in rx else title
        text = re.sub(rx, lambda m: m.group(1) + mark + html.escape(val) + m.group(2), text, count=1)
    return text


def build(dump=False):
    mem = json.loads(MEMORY.read_text(encoding="utf-8")) if MEMORY.exists() else {}
    mem = {norm(k): v for k, v in mem.items()}
    pages, tc = es_pages()
    es_set = set(pages)
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    missing, out = {}, {}
    for slug in pages:
        src = (ROOT / f"{slug}.html").read_text(encoding="utf-8")
        # The direct answer sits between the hero and the intro: prerender_places.py writes it again in Spanish
        text = ANSWER.sub("", src)
        tc_info = tc.get(slug)
        if tc_info:
            text, title, desc = team_city_es(text, tc_info, bars)
            text = set_meta(text, title, desc, mark="\x01")
        text = translate_page(text, mem, missing, slug)
        text = text.replace("<!--es-->", "").replace("<!--/es-->", "").replace("\x01", "")
        text = re.sub(r'<html lang="[^"]*"', '<html lang="es"', text, count=1)
        text = re.sub(r'(<link rel="canonical" href=")[^"]*(")', lambda m: m.group(1) + es_url(slug) + m.group(2), text, count=1)
        text = re.sub(r'(<meta property="og:url" content=")[^"]*(")', lambda m: m.group(1) + es_url(slug) + m.group(2), text, count=1)
        text = text.replace('"inLanguage":"en"', '"inLanguage":"es"')
        if '<meta property="og:locale"' not in text:
            text = text.replace('<meta property="og:type"', '<meta property="og:locale" content="es_ES" />\n  <meta property="og:type"', 1)
        text = localize_links(text, es_set)
        text = with_alternates(text, slug)
        text = with_switcher(text, slug, "es", True)
        out[slug] = text
    if missing:
        (ROOT / "i18n").mkdir(exist_ok=True)
        (ROOT / "i18n" / "es-missing.json").write_text(json.dumps(missing, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{len(missing)} strings without translation: see i18n/es-missing.json")
        if not dump:
            sys.exit(1)
        return
    if dump:
        print("All strings translated.")
        return
    stale = ROOT / "i18n" / "es-missing.json"
    if stale.exists():
        stale.unlink()
    ES.mkdir(exist_ok=True)
    for slug, text in out.items():
        (ES / f"{slug}.html").write_text(text, encoding="utf-8")
    # Spanish pages that no longer have an English one
    for f in ES.glob("*.html"):
        if f.stem not in es_set:
            f.unlink()
            print("removed", f.relative_to(ROOT))
    # English pages: hreflang + switcher (pages without a Spanish version get only the switcher, to /es/)
    for f in sorted(ROOT.glob("*.html")):
        if "base" in f.name or "patron" in f.name or f.name == "admin-confirm.html":
            continue
        slug = f.stem
        text = f.read_text(encoding="utf-8")
        new = with_alternates(text, slug) if slug in es_set else ALT.sub("", text)
        new = with_switcher(new, slug, "en", slug in es_set)
        if new != text:
            f.write_text(new, encoding="utf-8")
    write_sitemap(es_set)
    print(f"es/: {len(out)} pages")


def write_sitemap(es_set):
    p = ROOT / "sitemap.xml"
    text = p.read_text(encoding="utf-8")
    text = re.sub(r"\s*<url>\s*<loc>https://www\.matchandbars\.com/es(?:/[^<]*)?</loc>.*?</url>", "", text, flags=re.S)
    locs = re.findall(r"<loc>https://www\.matchandbars\.com/([^<]*)</loc>", text)
    add = ""
    for loc in locs:
        slug = loc or "index"
        if slug in es_set:
            add += f"\n  <url>\n    <loc>{es_url(slug)}</loc>\n  </url>"
    text = text.replace("</urlset>", add.lstrip("\n") + "\n</urlset>" if add else "</urlset>")
    p.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    build(dump="--dump" in sys.argv)
