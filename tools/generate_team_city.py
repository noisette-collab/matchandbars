#!/usr/bin/env python3
"""Creates the "Where to watch {team} in {city}" pages for every team with a team page
and at least MIN_CLUBS supporters clubs (peñas or meeting-point bars) in the same city in data/bars.json.

A page is indexable when its city has at least MIN_CITY_BARS bars on the site and the team has clubs in at
least MIN_INDEX_CLUBS of them (pages with a single club are near-duplicates of each other). Both limits count
physical bars (venue_key), not records: a bar and the clubs that meet there are one.
Pages with too few clubs are still created; pages in small cities are only kept if they already
exist (or CREATE_NOINDEX is True). Non-indexable pages get
<meta name="robots" content="noindex, follow"> and stay out of the sitemap.

Writes {team}-in-{city}.html, data/team-city.json (used by places.js for links) and the
sitemap entries. Run from the repo root after changing data/bars.json, then run
tools/prerender_places.py:
    python3 tools/generate_team_city.py && python3 tools/prerender_places.py
"""
import html
import json
import re
import unicodedata
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from club_terms import club_word

ROOT = Path(__file__).resolve().parent.parent
MIN_CLUBS = 1
MIN_INDEX_CLUBS = 3  # with 2, 22 more pages per language and Google had not shown any (Search Console, Dec 2026)
MIN_CITY_BARS = 10
CREATE_NOINDEX = False
# Exceptions to the rule above, decided with Search Console data (28 days to 22 Dec 2026). Review them with new data.
FORCE_NOINDEX = {"realmadrid-in-new-york"}   # 1 impression at position 50, no clicks (asked by Alvar)
FORCE_INDEX = {
    "arsenal-in-barcelona",    # one club only, but already shown by Google at position 14.5; arsenalspain.es links to it
    "barca-in-madrid",         # shown by Google (4 impressions)
    "arsenal-in-houston",      # Houston Gooners are asked to link to it
    "arsenal-in-los-angeles",  # people search for "arsenal bar los angeles"
}


def venue_key(b):
    """Records with the same "venue" are one physical bar (same key as prerender_places.py › group_venues())."""
    return b.get("venue") or b["id"]


# team in bars.json -> (team page, label used on the pages)
TEAMS = {
    "Barcelona": ("barca", "FC Barcelona"), "Atlético Madrid": ("atletico", "Atlético de Madrid"),
    "Real Madrid": ("realmadrid", "Real Madrid"), "Boca Juniors": ("boca", "Boca Juniors"),
    "River Plate": ("river", "River Plate"), "Liverpool": ("liverpool", "Liverpool FC"),
    "Manchester United": ("manutd", "Manchester United"), "Bayern": ("bayern", "Bayern Munich"),
    "Arsenal": ("arsenal", "Arsenal"), "Everton": ("everton", "Everton"),
    "Manchester City": ("manchester-city", "Manchester City"), "Chelsea": ("chelsea", "Chelsea"),
    "Tottenham": ("tottenham", "Tottenham"), "Leeds United": ("leeds", "Leeds United"),
    "Newcastle": ("newcastle", "Newcastle United"), "Benfica": ("benfica", "SL Benfica"),
    "Porto": ("fc-porto", "FC Porto"), "Borussia Dortmund": ("borussia-dortmund", "Borussia Dortmund"),
    "Real Betis": ("real-betis", "Real Betis"),
    "Sevilla": ("sevilla-fc", "Sevilla FC"),
    "Athletic Club": ("athletic-club", "Athletic Club"),
    "San Francisco 49ers": ("49ers", "San Francisco 49ers"),
}

# Team pages whose file differs from the {prefix}-in-{city} prefix above (none at the moment)
TEAM_PAGE_FILE = {}


def team_page_file(prefix):
    return f"{TEAM_PAGE_FILE.get(prefix, prefix)}.html"

# Where each team plays: (country, time zone, typical kick-off used in the example sentence)
HOME = {
    "Barcelona": ("Spain", "Europe/Madrid", "21:00"), "Atlético Madrid": ("Spain", "Europe/Madrid", "21:00"),
    "Real Madrid": ("Spain", "Europe/Madrid", "21:00"), "Boca Juniors": ("Argentina", "America/Argentina/Buenos_Aires", "21:00"),
    "River Plate": ("Argentina", "America/Argentina/Buenos_Aires", "21:00"), "Liverpool": ("England", "Europe/London", "15:00"),
    "Manchester United": ("England", "Europe/London", "15:00"), "Bayern": ("Germany", "Europe/Berlin", "15:30"),
    "Arsenal": ("England", "Europe/London", "15:00"), "Everton": ("England", "Europe/London", "15:00"),
    "Manchester City": ("England", "Europe/London", "15:00"), "Chelsea": ("England", "Europe/London", "15:00"),
    "Tottenham": ("England", "Europe/London", "15:00"), "Leeds United": ("England", "Europe/London", "15:00"),
    "Newcastle": ("England", "Europe/London", "15:00"), "Benfica": ("Portugal", "Europe/Lisbon", "20:15"),
    "Porto": ("Portugal", "Europe/Lisbon", "20:15"), "Sporting CP": ("Portugal", "Europe/Lisbon", "20:15"), "Borussia Dortmund": ("Germany", "Europe/Berlin", "15:30"), "Real Betis": ("Spain", "Europe/Madrid", "21:00"), "Sevilla": ("Spain", "Europe/Madrid", "21:00"), "Athletic Club": ("Spain", "Europe/Madrid", "21:00"), "San Francisco 49ers": ("California", "America/Los_Angeles", "13:25"),
}

CITY_TZ = {
    "Madrid": "Europe/Madrid", "Barcelona": "Europe/Madrid", "Málaga": "Europe/Madrid", "London": "Europe/London",
    "Liverpool": "Europe/London", "Manchester": "Europe/London", "Dublin": "Europe/Dublin", "Lisbon": "Europe/Lisbon",
    "Paris": "Europe/Paris", "Berlin": "Europe/Berlin", "Munich": "Europe/Berlin", "Frankfurt": "Europe/Berlin",
    "Düsseldorf": "Europe/Berlin", "Rome": "Europe/Rome", "Milan": "Europe/Rome", "Amsterdam": "Europe/Amsterdam",
    "Vienna": "Europe/Vienna", "New York": "America/New_York", "Chicago": "America/Chicago",
}

# Hand-written title and description for priority pages (the rest use the template below)
META_OVERRIDES = {
    "atletico-in-london": ("Watch Atlético de Madrid in London | Match & Bars",
                           "Find pubs, sports bars, and fan spots in London for Atlético de Madrid matches. Check locations and filter the live map."),
}

# short names people search with, added to the page title
CITY_ALIAS = {"New York": "NYC"}

# zone values in bars.json that do not name a neighbourhood
VAGUE_ZONES = {"europe", "usa", "spain", "north america", "germany", "central", "centro", "uk", "south america"}

TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <meta name="description" content="{desc}" />
  <link rel="canonical" href="https://www.matchandbars.com/{slug}" />{robots}
  <meta property="og:type" content="website" />
  <meta property="og:title" content="{title}" />
  <meta property="og:description" content="{desc}" />
  <meta property="og:url" content="https://www.matchandbars.com/{slug}" />
  <meta property="og:image" content="{og_image}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <link rel="icon" href="favicon.png" type="image/png" />
  <script src="/consent.js" defer></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    try{{var q=location.search;if(/[?&]mab_internal=1/.test(q))localStorage.setItem('mab_internal','1');if(/[?&]mab_internal=0/.test(q))localStorage.removeItem('mab_internal');if(localStorage.getItem('mab_internal'))window['ga-disable-G-ZQZB8737SY']=true;}}catch(e){{}}gtag('config', 'G-ZQZB8737SY');
  </script>
</head>
<body>
{header}
  <section class="hero" style="{hero_style}">
    <div class="wrap" style="color: #fff;">
      <p class="kicker" style="color:#eee;">Your Team · {label} · {city}</p>
      <h1 style="color: #fff; margin: 0 0 8px;">Where to watch {label} in {city}</h1>
      <p class="lead" style="color: #eee; font-size: 1.15rem;">{label} {clubs_word} and sports bars in {city}.</p>
    </div>
  </section>
  <section class="wrap">
    <div class="intro">
      <h2>{label} fans in {city}</h2>
      <p>{intro}</p>
      <p>Below you will find their meeting venues on the map, the next {label} matches and other sports bars in {city}. On the map, {label} supporters clubs are always green when {label} play, and so are the bars that have confirmed the match. Only the venues in grey are not confirmed yet: ask them before you go. Want your club listed? <a href="for-bars.html">Add it here</a>.</p>
    </div>
  </section>
  <section class="wrap" id="mab-places" data-team="{team}" data-label="{label}" data-city="{city}"></section>
  <footer><div class="wrap foot"><span>© 2026 Match &amp; Bars. All rights reserved. · Project made in 2026 · Made in Barcelona</span><span>Created in Barcelona in 2026 to help people find the best place to watch their match and enjoy sport in good company.</span></div></footer>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="/mab.js"></script>
  <script src="/places.js"></script>
  <script src="/nav.js" defer></script>
  <script src="/track.js" defer></script>
</body>
</html>
"""


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def area(b, city):
    """Neighbourhood or street of a venue, from its zone or its address."""
    zone = str(b.get("zone") or "").strip()
    if zone and zone.lower() not in VAGUE_ZONES and not re.search(r"\d|,", zone) and zone.lower() != city.lower():
        return "in " + zone
    street = str(b.get("address") or "").split(",")[0].strip()
    if street and street.lower() != city.lower() and city.lower() not in street.lower():
        return "at " + street
    return ""


COUNTRY_ES = {"Spain": "España", "England": "Inglaterra", "Germany": "Alemania", "Argentina": "Argentina"}


def time_sentence(team, city, lang="en", city_label=None):
    country, home_tz, kickoff = HOME[team]
    if city not in CITY_TZ:
        return ""
    name = city_label or city
    now = datetime.now()
    diff = (now.astimezone(ZoneInfo(CITY_TZ[city])).utcoffset() - now.astimezone(ZoneInfo(home_tz)).utcoffset()).total_seconds() / 3600
    h, m = map(int, kickoff.split(":"))
    local = (h * 60 + m + int(diff * 60)) % (24 * 60)
    hours = abs(int(diff))
    if lang == "es":
        pais = COUNTRY_ES.get(country, country)
        if diff == 0:
            return f" {name} tiene la misma hora que {pais}, así que los horarios del {{label}} no cambian."
        return (f" {name} suele ir {hours} hora{'s' if hours != 1 else ''} {'por delante de' if diff > 0 else 'por detrás de'} {pais},"
                f" así que un partido a las {kickoff} allí empieza a las {local // 60:02d}:{local % 60:02d} en {name}.")
    if diff == 0:
        return f" {name} is on the same clock as {country}, so {{label}} kick-off times need no conversion."
    return (f" {name} is usually {hours} hour{'s' if hours != 1 else ''} {'ahead of' if diff > 0 else 'behind'} {country},"
            f" so a {kickoff} kick-off there is at {local // 60:02d}:{local % 60:02d} in {name}.")


def intro_text(team, city, label, clubs, others):
    n = len(clubs)
    places = []
    for b in clubs[:3]:
        where = area(b, city)
        places.append(html.escape(b["name"]) + (" " + html.escape(where) if where else ""))
    if n > 3:
        places.append(f"{n - 3} more")
    listed = places[0] if len(places) == 1 else ", ".join(places[:-1]) + " and " + places[-1]
    first = (f"{label} fans in {city} meet at {listed}." if n == 1 else
             f"{city} has {n} {label} {club_word(team)} and meeting points: {listed}.")
    text = first + time_sentence(team, city).replace("{label}", label)
    if others:
        names = [html.escape(b["name"]) for b in others if not b.get("isPena")][:2]
        text += (f" If you can't make it, {city} has {len(others)} other sports bars on the map"
                 + (f", such as {' and '.join(names)}." if names else "."))
    return text


def main():
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    pairs = Counter((b["team"], b["city"]) for b in bars if b.get("isPena") and b.get("team") in TEAMS)
    city_venues, club_venues = {}, {}  # physical bars per city, and per team and city
    for b in bars:
        city_venues.setdefault(b["city"], set()).add(venue_key(b))
        if b.get("isPena") and b.get("team") in TEAMS:
            club_venues.setdefault((b["team"], b["city"]), set()).add(venue_key(b))
    header_src = (ROOT / "everton.html").read_text(encoding="utf-8")
    header = header_src[header_src.index('  <header class="top">'):header_src.index("  </header>") + len("  </header>")]
    pages = []
    for (team, city), n in sorted(pairs.items(), key=lambda x: (-x[1], x[0])):
        if n < MIN_CLUBS:
            continue
        team_page, label = TEAMS[team]
        slug = f"{team_page}-in-{slugify(city)}"
        big_city = len(city_venues[city]) >= MIN_CITY_BARS
        indexable = slug not in FORCE_NOINDEX and (slug in FORCE_INDEX or (big_city and len(club_venues[(team, city)]) >= MIN_INDEX_CLUBS))
        if not big_city and not CREATE_NOINDEX and not (ROOT / f"{slug}.html").exists():
            continue
        src = (ROOT / team_page_file(team_page)).read_text(encoding="utf-8")
        hero = re.search(r'<section class="hero" style="([^"]*)"', src).group(1)
        og = re.search(r'<meta property="og:image" content="([^"]*)"', src)
        alias = f" ({CITY_ALIAS[city]})" if city in CITY_ALIAS else ""
        # One stable title template for every team-in-city page
        title = f"Where to Watch {label} in {city}{alias} | Match & Bars"
        override = META_OVERRIDES.get(slug)
        clubs = sorted([b for b in bars if b.get("isPena") and b.get("team") == team and b.get("city") == city],
                       key=lambda b: not b.get("featured"))
        others = sorted([b for b in bars if b.get("city") == city and not (b.get("isPena") and b.get("team") == team)],
                        key=lambda b: (not b.get("featured"), bool(b.get("isPena"))))
        if n == 1:
            where = area(clubs[0], city)
            desc = f"{label} fans in {city} meet at {clubs[0]['name']}{' ' + where if where else ''}."
        else:
            names = " and ".join(b["name"] for b in clubs[:2])
            if len(names) > 70:
                names = clubs[0]["name"]
            desc = f"{n} {label} {club_word(team)} in {city}, including {names}."
        desc += f" Map, next fixtures and {len(others)} more sports bars." if others else " Map, addresses and next fixtures."
        if override:
            title, desc = override
        out = TEMPLATE.format(
            title=html.escape(title), desc=html.escape(desc), slug=slug, header=header, hero_style=hero,
            og_image=og.group(1) if og else "https://www.matchandbars.com/logo.jpg",
            label=html.escape(label), city=html.escape(city), team=html.escape(team), clubs_word=club_word(team),
            intro=intro_text(team, city, html.escape(label), clubs, others),
            robots="" if indexable else '\n  <meta name="robots" content="noindex, follow" />')
        (ROOT / f"{slug}.html").write_text(out, encoding="utf-8")
        entry = {"team": team, "city": city, "page": f"{slug}.html", "clubs": n}
        if not indexable:
            entry["noindex"] = True
        pages.append(entry)
        print(f"{slug}.html ({n}){'' if indexable else ' noindex'}")
    # A page that exists again must lose its redirect in vercel.json, which would otherwise hide it
    vf = ROOT / "vercel.json"
    conf = json.loads(vf.read_text(encoding="utf-8"))
    live = {f"{prefix}/{p['page'][:-5]}" for p in pages for prefix in ("", "/es")}
    kept = [r for r in conf.get("redirects", []) if r["source"] not in live]
    if len(kept) != len(conf.get("redirects", [])):
        conf["redirects"] = kept
        vf.write_text(json.dumps(conf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (ROOT / "data" / "team-city.json").write_text(json.dumps(pages, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    today = date.today().isoformat()
    for p in pages:
        loc = f"https://www.matchandbars.com/{p['page'][:-5]}"
        if p.get("noindex"):
            sitemap = re.sub(r"  <url>\n    <loc>" + re.escape(loc) + r"</loc>\n.*?</url>\n", "", sitemap, flags=re.S)
            continue
        if f"<loc>{loc}</loc>" not in sitemap:
            sitemap = sitemap.replace("</urlset>", f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>")
    (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")


if __name__ == "__main__":
    main()
