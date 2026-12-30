#!/usr/bin/env python3
"""Creates the "Where to watch {home} vs {away} in {city}" pages for the big matches of the next few days.

A match is big when both teams are top clubs, when it is a derby, when it is a Champions League
match with a top club, or when at least MIN_CONFIRMED_BIG bars have announced it (confirmedMatches
in data/bars.json). Fixtures come from data/fixtures.json (dates and times in UTC); only matches
from today to DAYS_AHEAD days ahead get a page.

For every big match there is one page per city with at least MIN_VENUES relevant venues:
bars that announced the match plus supporters clubs (peñas) of either team. All limits count physical bars
(venue_key), not records: a bar and the clubs that meet there are one. A page is indexable
(and listed in sitemap.xml) with at least MIN_INDEX_VENUES relevant venues and while the match has
not been played; otherwise it gets <meta name="robots" content="noindex, follow">. Pages are
deleted KEEP_DAYS days after the match.

Writes {home}-vs-{away}-in-{city}.html, data/match-pages.json (used by places.js and
prerender_places.py for internal links) and the sitemap entries. Run it from the repo root after
changing data/bars.json or data/fixtures.json, before tools/prerender_places.py:
    python3 tools/generate_team_city.py && python3 tools/generate_match_pages.py && python3 tools/prerender_places.py
"""
import html
import json
import re
import sys
from urllib.parse import quote
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate_team_city import CITY_TZ, TEAMS, slugify, team_page_file, venue_key  # noqa: E402
from prerender_places import esc, group_venues, json_ld, venue_card  # noqa: E402
from club_terms import club_word  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DAYS_AHEAD = 4
KEEP_DAYS = 7
MIN_VENUES = 2
MIN_INDEX_VENUES = 5  # with 3, 85 match pages filled the sitemap and Google had not crawled or shown any (Search Console, Dec 2026)
MIN_CONFIRMED_BIG = 2
MAX_OTHERS = 12
# Shown in the fixtures and on the map only: about 150 Dave & Buster's list these games, which would create a page per city
NO_MATCH_PAGES = {"College Football Playoff", "NBA"}

# Names in data/fixtures.json -> names used in data/bars.json (same as normalizeTeamName() in index.html)
ALIASES = {
    "FC Barcelona": "Barcelona", "Barça": "Barcelona", "Real Madrid CF": "Real Madrid",
    "Atletico Madrid": "Atlético Madrid", "Atlético de Madrid": "Atlético Madrid", "Atletico de Madrid": "Atlético Madrid",
    "Man United": "Manchester United", "Man Utd": "Manchester United", "Man City": "Manchester City",
    "Bayern München": "Bayern", "Bayern Munich": "Bayern", "Dortmund": "Borussia Dortmund",
    "PSG": "Paris Saint-Germain", "Roma": "AS Roma", "Leeds": "Leeds United", "Athletic": "Athletic Club",
    "Betis": "Real Betis", "Boca": "Boca Juniors", "River": "River Plate", "Spurs": "Tottenham",
    "Inter Milan": "Inter", "Internazionale": "Inter", "Milan": "AC Milan",
}

TOP = {
    "Barcelona", "Real Madrid", "Atlético Madrid", "Liverpool", "Manchester United", "Manchester City",
    "Arsenal", "Chelsea", "Tottenham", "Bayern", "Borussia Dortmund", "Paris Saint-Germain",
    "Juventus", "Inter", "AC Milan", "Napoli", "Boca Juniors", "River Plate",
}

DERBIES = [frozenset(p) for p in [
    ("Liverpool", "Everton"), ("Schalke", "Borussia Dortmund"), ("Real Betis", "Sevilla"),
    ("Athletic Club", "Real Sociedad"), ("Barcelona", "Espanyol"), ("Real Madrid", "Getafe"),
    ("AS Roma", "Lazio"), ("Juventus", "Torino"), ("Newcastle", "Sunderland"), ("Celtic", "Rangers"),
    ("Paris Saint-Germain", "Marseille"), ("Lyon", "Marseille"), ("Benfica", "Porto"), ("Benfica", "Sporting CP"),
    ("Porto", "Sporting CP"), ("Ajax", "Feyenoord"), ("Galatasaray", "Fenerbahçe"),
    ("Boca Juniors", "San Lorenzo"), ("River Plate", "Racing Club"), ("Flamengo", "Fluminense"),
    ("Palmeiras", "Corinthians"), ("Grêmio", "Internacional"), ("Tottenham", "Chelsea"),
    ("Arsenal", "Chelsea"), ("Liverpool", "Manchester United"),
]]

CITY_PAGES = {
    "Barcelona": "barcelona.html", "London": "london.html", "New York": "new-york.html", "Paris": "paris.html",
    "Madrid": "madrid.html", "Dublin": "dublin.html", "Berlin": "berlin.html", "Rome": "rome.html",
    "Amsterdam": "amsterdam.html", "Munich": "munich.html", "Lisbon": "lisbon.html",
    "Liverpool": "liverpool-city.html", "Manchester": "manchester.html",
    "Milan": "milan.html", "Zurich": "zurich.html", "Bilbao": "bilbao.html", "Brussels": "brussels.html", "Kraków": "krakow.html",
    "Cork": "cork.html", "Cardiff": "cardiff.html", "Prague": "prague.html", "Ljubljana": "ljubljana.html",
    "Charlotte": "charlotte.html", "Los Angeles": "los-angeles.html", "Mexico City": "mexico-city.html", "Tokyo": "tokyo.html", "Washington": "washington.html",
    "Istanbul": "istanbul.html", "Oslo": "oslo.html", "Stockholm": "stockholm.html", "Boston": "boston.html", "Copenhagen": "copenhagen.html", "Philadelphia": "philadelphia.html",
    "Benidorm": "benidorm.html", "Athens": "athens.html", "Tilburg": "tilburg.html", "Luxembourg": "luxembourg.html", "Pittsburgh": "pittsburgh.html", "Providence": "providence.html",
    "Galway": "galway.html", "Budapest": "budapest.html", "Cluj-Napoca": "cluj-napoca.html", "Tampere": "tampere.html",
    "Atlanta": "atlanta.html", "Miami": "miami.html", "Jacksonville": "jacksonville.html", "Orlando": "orlando.html", "Tampa": "tampa.html", "Raleigh": "raleigh.html", "Nashville": "nashville.html", "Greenville": "greenville.html", "Houston": "houston.html", "Honolulu": "honolulu.html", "Anchorage": "anchorage.html", "Guadalajara (Mexico)": "guadalajara-mexico.html",
}

def redirect_gone(slug, city):
    """A deleted match page may still be linked from Instagram or Facebook: 301 it to its city.
    Cities without a page go to the home, the canonical URL, with the city in the fragment (app.js reads it; Google ignores it).
    With city=None (the page is being written again) the redirect is removed."""
    vf = ROOT / "vercel.json"
    conf = json.loads(vf.read_text(encoding="utf-8"))
    redirects = conf.setdefault("redirects", [])
    if city is None:
        # the page exists again: drop its redirect, which would otherwise hide it
        kept = [r for r in redirects if r["source"] != f"/{slug}"]
        if len(kept) != len(redirects):
            conf["redirects"] = kept
            vf.write_text(json.dumps(conf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return
    if any(r["source"] == f"/{slug}" for r in redirects):
        return
    page = CITY_PAGES.get(city)
    redirects.append({"source": f"/{slug}", "destination": f"/{page[:-5]}" if page else "/#city=" + quote(city), "permanent": True})
    vf.write_text(json.dumps(conf, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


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
  <meta property="og:image" content="https://www.matchandbars.com/logo.jpg" />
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
  <script type="application/ld+json">{event_ld}</script>
</head>
<body>
{header}
  <section class="hero" style="background: #111;">
    <div class="wrap" style="color: #fff;">
      <p class="kicker" style="color:#eee;">{competition} · {when}</p>
      <h1 style="color: #fff; margin: 0 0 8px;">Where to watch {home} vs {away} in {city}</h1>
      <p class="lead" style="color: #eee; font-size: 1.15rem;">{lead}</p>
    </div>
  </section>
  <section class="wrap">
    <div class="intro">
      <h2>{home} vs {away}: bars and supporters clubs in {city}</h2>
      <p>{intro}</p>{played}
      <p>Venues in green are confirmed: supporters clubs of both teams and bars that announced the match. Grey ones have not confirmed it yet, so ask before you go. Showing the match? <a href="for-bars.html">Tell us here</a>.</p>
    </div>
  </section>
  <section class="wrap" id="mab-places" data-match="{key}" data-city="{city}">{body}
  </section>
  <footer><div class="wrap foot"><span>© 2026 Match &amp; Bars. All rights reserved. · Project made in 2026 · Made in Barcelona</span><span>Created in Barcelona in 2026 to help people find the best place to watch their match and enjoy sport in good company.</span></div></footer>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="/mab.js"></script>
  <script src="/places.js"></script>
  <script src="/nav.js" defer></script>
  <script src="/track.js" defer></script>
</body>
</html>
"""


def norm(name):
    return ALIASES.get(name, name)


def all_matches(fixtures):
    seen, out = set(), []
    for m in fixtures.get("highlights", []):
        out.append(dict(m))
    for c in fixtures.get("competitions", []):
        for m in c.get("matches", []):
            out.append({**m, "competition": m.get("competition") or c["name"]})
    result = []
    for m in out:
        key = f'{m["date"]}|{m["home"]}|{m["away"]}'
        if key not in seen:
            seen.add(key)
            result.append({**m, "key": key})
    return result


def is_big(m, confirmed_count):
    h, a = norm(m["home"]), norm(m["away"])
    if m.get("competition") in NO_MATCH_PAGES:
        return False
    if m.get("competition") == "NFL":
        return confirmed_count >= MIN_CONFIRMED_BIG
    return ((h in TOP and a in TOP) or frozenset((h, a)) in DERBIES
            or (m.get("competition") == "Champions League" and (h in TOP or a in TOP))
            or confirmed_count >= MIN_CONFIRMED_BIG)


def kickoff(m):
    t = m.get("time") or "00:00"
    return datetime.fromisoformat(f'{m["date"]}T{t}:00').replace(tzinfo=timezone.utc)


def local_when(m, city):
    k = kickoff(m)
    if city in CITY_TZ:
        loc = k.astimezone(ZoneInfo(CITY_TZ[city]))
        return loc.strftime("%a %-d %b, %H:%M") + f" {city} time"
    return k.strftime("%a %-d %b, %H:%M") + " UTC"


def team_link(team, city, team_city):
    tc = next((x for x in team_city if x["team"] == team and x["city"] == city and not x.get("noindex")), None)
    if tc:
        return f'<a href="{tc["page"]}">{esc(team)} fans in {esc(city)}</a>'
    if team in TEAMS:
        return f'<a href="{team_page_file(TEAMS[team][0])}">{esc(TEAMS[team][1])} {club_word(team)}</a>'
    return ""


def section(title, items, city_page):
    if not items:
        return ""
    return (f'\n    <div class="section-head"><h2>{title}</h2><p>{len(group_venues(items))}</p></div>'
            f'\n    <div class="grid">' + "".join(venue_card(v, "en") for v in group_venues(items)) + "\n    </div>")


def build(m, city, confirmed, home_clubs, away_clubs, others, team_city, played, indexable):
    home, away, comp = m["home"], m["away"], m.get("competition", "")
    h, a = norm(home), norm(away)
    slug = f"{slugify(home)}-vs-{slugify(away)}-in-{slugify(city)}"
    announced = group_venues(confirmed)
    n_conf = len(announced)
    parts = []
    if n_conf:
        names = [esc(v["name"]) for v in announced[:3]]
        parts.append(f"{n_conf} bar{'s' if n_conf != 1 else ''} in {esc(city)} {'have' if n_conf != 1 else 'has'} announced "
                     f"{esc(home)} vs {esc(away)}: " + ", ".join(names) + (f" and {n_conf - 3} more" if n_conf > 3 else "") + ".")
    for team, t, clubs in ((home, h, home_clubs), (away, a, away_clubs)):
        if clubs:
            names = [esc(b["name"]) for b in clubs[:2]]
            n_venues = len({venue_key(b) for b in clubs})
            parts.append(f"{esc(team)} fans meet at {n_venues} {club_word(t, False)} venue{'s' if n_venues != 1 else ''}"
                         f" ({' and '.join(names)}{' and more' if len(clubs) > 2 else ''}).")
    parts.append(f"Kick-off is {esc(local_when(m, city))}" + (f" ({esc(comp)})." if comp else "."))
    venues = len({venue_key(b) for b in confirmed + home_clubs + away_clubs})
    lead = f"{venues} bars and supporters clubs showing the match{', ' + str(n_conf) + ' announced by the bar itself' if n_conf else ''}."
    links = [l for l in (team_link(h, city, team_city), team_link(a, city, team_city)) if l]
    if city in CITY_PAGES:
        links.append(f'<a href="{CITY_PAGES[city]}">All sports bars in {esc(city)}</a>')
    from urllib.parse import quote
    links.append(f'<a href="/?city={quote(city)}&amp;match={quote(m["key"])}">Open the match on the full map</a>')
    body = (section(f"Bars showing {esc(home)} vs {esc(away)}", confirmed, True)
            + section(f"{esc(home)} {club_word(h)} in {esc(city)}", home_clubs, False)
            + section(f"{esc(away)} {club_word(a)} in {esc(city)}", away_clubs, False)
            + '\n    <div id="mab-map" class="map"></div>'
            + section(f"Other sports bars in {esc(city)}", others[:MAX_OTHERS], True)
            + "\n    <p>" + " · ".join(links) + "</p>"
            + json_ld(f"Where to watch {home} vs {away} in {city}", group_venues(confirmed + home_clubs + away_clubs)))
    event = {
        "@context": "https://schema.org", "@type": "SportsEvent", "name": f"{home} vs {away}",
        "startDate": kickoff(m).isoformat().replace("+00:00", "Z"),
        "eventStatus": "https://schema.org/EventScheduled",
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "sport": "American football" if comp == "NFL" else "Football",
        "description": (f"{comp}: " if comp else "") + f"{home} vs {away}. Where to watch it in {city}.",
        "url": f"https://www.matchandbars.com/{slug}",
        "homeTeam": {"@type": "SportsTeam", "name": home}, "awayTeam": {"@type": "SportsTeam", "name": away},
        "competitor": [{"@type": "SportsTeam", "name": home}, {"@type": "SportsTeam", "name": away}],
        # Required by Google for events: the bars and clubs in this city showing the match (the stadium is not in our data).
        "location": [{"@type": "BarOrPub", "name": v["name"],
                      "address": {"@type": "PostalAddress", "streetAddress": v["address"] or v["city"], "addressLocality": v["city"]}}
                     for v in group_venues(confirmed + home_clubs + away_clubs)[:10]]
                    or {"@type": "Place", "name": city, "address": {"@type": "PostalAddress", "addressLocality": city}},
    }
    title = f"Where to Watch {home} vs {away} in {city}"
    desc = (f"{home} vs {away} ({comp}, {local_when(m, city)}): {venues} bars and supporters clubs in {city} "
            f"showing the match. Map and addresses.")
    played_html = ("\n      <p><strong>This match has already been played.</strong> Check the links below for the next one.</p>"
                   if played else "")
    out = TEMPLATE.format(
        title=esc(title), desc=esc(desc), slug=slug,
        header=re.sub(r'<div class="langs"[^>]*>.*?</div>', f'<div class="langs" aria-label="Language"><a href="/{slug}" hreflang="en" lang="en" class="active" aria-current="true">EN</a><a href="/es" hreflang="es" lang="es">ES</a></div>', HEADER, flags=re.S),
        robots="" if indexable else '\n  <meta name="robots" content="noindex, follow" />',
        event_ld=json.dumps(event, ensure_ascii=False).replace("</", "<\\/"),
        competition=esc(comp), when=esc(local_when(m, city)), home=esc(home), away=esc(away), city=esc(city),
        lead=esc(lead), intro=" ".join(parts), played=played_html, key=esc(m["key"]), body=body)
    return slug, out, venues


def main():
    global HEADER
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    fixtures = json.loads((ROOT / "data" / "fixtures.json").read_text(encoding="utf-8"))
    tc_file = ROOT / "data" / "team-city.json"
    team_city = json.loads(tc_file.read_text(encoding="utf-8")) if tc_file.exists() else []
    mp_file = ROOT / "data" / "match-pages.json"
    previous = json.loads(mp_file.read_text(encoding="utf-8")) if mp_file.exists() else []
    src = (ROOT / "everton.html").read_text(encoding="utf-8")
    HEADER = src[src.index('  <header class="top">'):src.index("  </header>") + len("  </header>")]

    today = datetime.now(timezone.utc).date()
    pages = {}
    for m in sorted(all_matches(fixtures), key=lambda m: (m["date"], m.get("time", ""))):
        d = date.fromisoformat(m["date"])
        if d < today - timedelta(days=KEEP_DAYS) or d > today + timedelta(days=DAYS_AHEAD):
            continue
        confirmed_all = [b for b in bars if m["key"] in (b.get("confirmedMatches") or [])]
        if not is_big(m, len({venue_key(b) for b in confirmed_all})):
            continue
        h, a = norm(m["home"]), norm(m["away"])
        played = kickoff(m) + timedelta(hours=3) < datetime.now(timezone.utc)
        cities = sorted({b["city"] for b in confirmed_all}
                        | {b["city"] for b in bars if b.get("isPena") and b.get("team") in (h, a)})
        for city in cities:
            confirmed = sorted([b for b in confirmed_all if b["city"] == city], key=lambda b: not b.get("featured"))
            ids = {b["id"] for b in confirmed}
            home_clubs = [b for b in bars if b["city"] == city and b.get("isPena") and b.get("team") == h and b["id"] not in ids]
            away_clubs = [b for b in bars if b["city"] == city and b.get("isPena") and b.get("team") == a and b["id"] not in ids]
            venues = len({venue_key(b) for b in confirmed + home_clubs + away_clubs})
            if venues < MIN_VENUES:
                continue
            used = ids | {b["id"] for b in home_clubs + away_clubs}
            used_venues = {b.get("venue") for b in confirmed + home_clubs + away_clubs if b.get("venue")}
            others = sorted([b for b in bars if b["city"] == city and b["id"] not in used
                             and b.get("venue", b["id"]) not in used_venues],
                            key=lambda b: (not b.get("featured"), bool(b.get("isPena"))))
            indexable = venues >= MIN_INDEX_VENUES and not played
            slug, out, venues = build(m, city, confirmed, home_clubs, away_clubs, others, team_city, played, indexable)
            if slug in pages:  # same pairing twice in the window: keep the first one
                continue
            (ROOT / f"{slug}.html").write_text(out, encoding="utf-8")
            redirect_gone(slug, None)
            entry = {"match": m["key"], "home": m["home"], "away": m["away"], "teams": [h, a], "date": m["date"],
                     "time": m.get("time", ""), "competition": m.get("competition", ""), "city": city,
                     "page": f"{slug}.html", "venues": venues, "confirmed": len({venue_key(b) for b in confirmed})}
            if not indexable:
                entry["noindex"] = True
            pages[slug] = entry
            print(f"{slug}.html ({venues} venues, {entry['confirmed']} announced){'' if indexable else ' noindex'}")

    for p in previous:
        slug = p["page"][:-5]
        if slug not in pages and (ROOT / p["page"]).exists():
            (ROOT / p["page"]).unlink()
            redirect_gone(slug, p["city"])
            print(f"deleted {p['page']} (301 to its city)")
    result = sorted(pages.values(), key=lambda p: (p["date"], p["time"], -p["venues"]))
    mp_file.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    keep = {f"https://www.matchandbars.com/{p['page'][:-5]}" for p in result if not p.get("noindex")}
    for p in previous + result:
        loc = f"https://www.matchandbars.com/{p['page'][:-5]}"
        if loc not in keep:
            sitemap = re.sub(r"  <url>\n    <loc>" + re.escape(loc) + r"</loc>\n.*?</url>\n", "", sitemap, flags=re.S)
    for loc in sorted(keep):
        if f"<loc>{loc}</loc>" not in sitemap:
            sitemap = sitemap.replace("</urlset>", f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{today.isoformat()}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>")
    (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    print(f"{len(result)} pages, {len(keep)} indexable")


if __name__ == "__main__":
    main()
