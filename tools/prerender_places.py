#!/usr/bin/env python3
"""Writes the bar and supporters-club lists into the HTML of city, team and team-in-city pages,
with links to the upcoming big-match pages (data/match-pages.json, from tools/generate_match_pages.py).
Big-match pages ({home}-vs-{away}-in-{city}.html) are written whole by their own script; here they only get
the short answer (#mab-answer) and the map FAQ. It also writes /llms.txt (summary of the site for AI assistants).

Works on the English pages (*.html) and the Spanish ones (es/*.html, <html lang="es">), in each page's language.
Records of data/bars.json that share a physical bar ("venue" key) become one card with all their badges,
the same grouping as mab.js. Cards follow the 3-state colours (blue = official club, grey = sports bar;
green is only added in the browser, from the live confirmations).

mab.js + places.js still render the live version (filters, map, location) in the browser; this static copy
is what search engines and visitors without JavaScript see.

Run it from the repo root after changing data/bars.json:
    python3 tools/prerender_places.py
"""
import hashlib
import html
import json
import math
import re
import unicodedata
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

from club_terms import club_word
from generate_team_city import CITY_TZ, HOME, TEAMS, VAGUE_ZONES, team_page_file, time_sentence

ROOT = Path(__file__).resolve().parent.parent

TEAM_PAGES = {
    "Barcelona": "barca.html", "Atlético Madrid": "atletico.html", "Real Madrid": "realmadrid.html",
    "Boca Juniors": "boca.html", "River Plate": "river.html", "Liverpool": "liverpool.html",
    "Manchester United": "manutd.html", "Bayern": "bayern.html", "Arsenal": "arsenal.html",
    "Everton": "everton.html", "Manchester City": "manchester-city.html",
    "Chelsea": "chelsea.html", "Tottenham": "tottenham.html", "Leeds United": "leeds.html", "Newcastle": "newcastle.html", "Benfica": "benfica.html",
    "Porto": "fc-porto.html", "Borussia Dortmund": "borussia-dortmund.html", "Real Betis": "real-betis.html", "Sevilla": "sevilla-fc.html", "Athletic Club": "athletic-club.html", "San Francisco 49ers": "49ers.html",
}

# Other bars listed on a team-in-city page (the rest are on the city page)
OTHERS_SHOWN = 8
CITY_PAGES = {
    "Barcelona": "barcelona.html", "London": "london.html", "New York": "new-york.html", "Paris": "paris.html",
    "Madrid": "madrid.html", "Dublin": "dublin.html", "Berlin": "berlin.html", "Rome": "rome.html",
    "Amsterdam": "amsterdam.html", "Munich": "munich.html", "Lisbon": "lisbon.html",
    "Liverpool": "liverpool-city.html", "Manchester": "manchester.html",
    "Milan": "milan.html", "Zurich": "zurich.html", "Bilbao": "bilbao.html", "Brussels": "brussels.html", "Kraków": "krakow.html",
    "Cork": "cork.html", "Cardiff": "cardiff.html", "Prague": "prague.html", "Ljubljana": "ljubljana.html",
    "Charlotte": "charlotte.html", "Los Angeles": "los-angeles.html", "Mexico City": "mexico-city.html", "Tokyo": "tokyo.html", "Singapore": "singapore.html", "Washington": "washington.html",
    "Istanbul": "istanbul.html", "Oslo": "oslo.html", "Stockholm": "stockholm.html", "Boston": "boston.html", "Copenhagen": "copenhagen.html", "Philadelphia": "philadelphia.html",
    "Benidorm": "benidorm.html", "Athens": "athens.html", "Tilburg": "tilburg.html", "Luxembourg": "luxembourg.html", "Pittsburgh": "pittsburgh.html", "Providence": "providence.html",
    "Galway": "galway.html", "Budapest": "budapest.html", "Cluj-Napoca": "cluj-napoca.html", "Tampere": "tampere.html",
    "Atlanta": "atlanta.html", "Miami": "miami.html", "Jacksonville": "jacksonville.html", "Orlando": "orlando.html", "Tampa": "tampa.html", "Raleigh": "raleigh.html", "Nashville": "nashville.html", "Greenville": "greenville.html", "Houston": "houston.html", "Dallas": "dallas.html", "Honolulu": "honolulu.html", "Anchorage": "anchorage.html", "Guadalajara (Mexico)": "guadalajara-mexico.html", "Sevilla": "seville.html",
}
# Continent of each city page (header menu and home explorer); every city of CITY_PAGES must be here
CITY_CONTINENT = {
    "europe": ["Barcelona", "London", "Paris", "Madrid", "Dublin", "Berlin", "Rome", "Amsterdam", "Munich", "Lisbon", "Liverpool",
               "Manchester", "Milan", "Zurich", "Bilbao", "Brussels", "Kraków", "Cork", "Cardiff", "Prague", "Ljubljana",
               "Istanbul", "Oslo", "Stockholm", "Copenhagen", "Benidorm", "Athens", "Tilburg",
               "Luxembourg", "Galway", "Budapest", "Cluj-Napoca", "Tampere", "Sevilla"],
    "americas": ["New York", "Charlotte", "Los Angeles", "Mexico City", "Washington", "Boston", "Philadelphia", "Pittsburgh", "Providence",
                 "Atlanta", "Miami", "Jacksonville", "Orlando", "Tampa", "Raleigh", "Nashville", "Greenville", "Houston", "Dallas", "Honolulu", "Anchorage", "Guadalajara (Mexico)"],
    "asia": ["Tokyo", "Singapore"],
}
CONTINENT_NAMES = {
    "europe": {"en": "Europe", "es": "Europa"},
    "americas": {"en": "Americas", "es": "América"},
    "africa": {"en": "Africa", "es": "África"},
    "asia": {"en": "Asia", "es": "Asia"},
    "oceania": {"en": "Oceania", "es": "Oceanía"},
}
# League of each team page (header menu and home explorer) with its short name for the menu; every team of TEAMS must be here
TEAM_LEAGUE = {
    "laliga": {"Barcelona": "Barça", "Atlético Madrid": "Atlético Madrid", "Real Madrid": "Real Madrid", "Athletic Club": "Athletic Club", "Sevilla": "Sevilla FC", "Real Betis": "Real Betis"},
    "premier": {"Arsenal": "Arsenal", "Everton": "Everton", "Liverpool": "Liverpool", "Manchester City": "Manchester City",
                "Manchester United": "Manchester United", "Chelsea": "Chelsea", "Tottenham": "Tottenham", "Leeds United": "Leeds United",
                "Newcastle": "Newcastle United"},
    "bundesliga": {"Bayern": "Bayern", "Borussia Dortmund": "Borussia Dortmund"},
    "portugal": {"Benfica": "Benfica", "Porto": "FC Porto"},
    "argentina": {"Boca Juniors": "Boca Juniors", "River Plate": "River Plate"},
    "nfl": {"San Francisco 49ers": "San Francisco 49ers"},
}
TEAM_ES = {"Bayern": "Bayern de Múnich"}
LEAGUE_NAMES = {
    "laliga": {"en": "La Liga", "es": "La Liga"},
    "premier": {"en": "Premier League", "es": "Premier League"},
    "bundesliga": {"en": "Bundesliga", "es": "Bundesliga"},
    "portugal": {"en": "Portuguese league", "es": "Liga portuguesa"},
    "argentina": {"en": "Argentine league", "es": "Liga argentina"},
    "nfl": {"en": "NFL", "es": "NFL"},
}
CITY_MIN_VENUES = 15  # minimum of physical venues for a city to get its own page (see CLAUDE.md)
CITY_EN = {"Sevilla": "Seville"}  # data/bars.json uses the Spanish name
CITY_ES = {"London": "Londres", "Dublin": "Dublín", "New York": "Nueva York", "Paris": "París", "Berlin": "Berlín", "Rome": "Roma",
           "Munich": "Múnich", "Prague": "Praga", "Belgrade": "Belgrado", "Ljubljana": "Liubliana", "Athens": "Atenas", "Bucharest": "Bucarest", "Lisbon": "Lisboa", "Amsterdam": "Ámsterdam", "Düsseldorf": "Düsseldorf",
           "Frankfurt": "Fráncfort", "Milan": "Milán", "Vienna": "Viena", "Florence": "Florencia", "Zurich": "Zúrich", "Brussels": "Bruselas", "Kraków": "Cracovia",
           "Los Angeles": "Los Ángeles", "Mexico City": "Ciudad de México", "Guadalajara (Mexico)": "Guadalajara (México)", "Tokyo": "Tokio", "Singapore": "Singapur",
           "Istanbul": "Estambul", "Stockholm": "Estocolmo", "Copenhagen": "Copenhague", "Philadelphia": "Filadelfia", "Luxembourg": "Luxemburgo"}
SECTION = re.compile(r'(<section class="wrap" id="mab-places" (data-[^>]*)>)(.*?)(</section>)', re.S)
SPORT_NAMES = {
    "en": {"football": "Football", "nfl": "NFL", "college football": "College Football", "rugby": "Rugby", "nba": "NBA", "cricket": "Cricket", "tennis": "Tennis",
           "f1": "F1", "boxing": "Boxing", "golf": "Golf", "darts": "Darts", "ice hockey": "Ice hockey"},
    "es": {"football": "Fútbol", "nfl": "NFL", "college football": "College Football", "rugby": "Rugby", "nba": "NBA", "cricket": "Críquet", "tennis": "Tenis",
           "f1": "F1", "boxing": "Boxeo", "golf": "Golf", "darts": "Dardos", "ice hockey": "Hockey sobre hielo"},
}

TX = {
    "en": {
        "badgePena": "🔵 Official club", "badgeBar": "⚪ Sports bar", "badgeBarBlue": "🔵 Sports bar", "tagBar": "🍺 Sports bar", "clubsMeet": "Supporters clubs that meet here:", "map": "📍 Map",
        "claim": "Run this venue? Confirm your matches →",
        "allIn": "All sports bars and supporters clubs in {city}", "ldCity": "Sports bars in {city}",
        "bigMatches": "Big matches: where to watch", "whereTeamIn": "Where to watch your team in {city}: ",
        "inYourCity": "Where to watch {label} in your city", "clubsOf": "{label} {word}",
        "clubsOfIn": "{label} {word} in {city}", "barsNear": "Sports bars near the {label} clubs in {city}",
        "xOfY": "{x} of {y}", "seeAll": "See all {n} sports bars in {city}",
        "guide": "{city} sports bars: quick guide", "colBar": "Bar", "colArea": "Neighbourhood",
        "colSports": "Sports / atmosphere", "colFor": "Ideal for", "faq": "Frequently asked questions",
        "clubsHere": "{n} supporters clubs", "fans": "{teams} fans",
        "continent": "Continent", "allCities": "All", "venuesWord": "venues",
        "league": "Competition", "allTeams": "All", "clubsWord": "clubs",
        "cityNote": "These are the cities with their own guide: each one has at least {n} places on our map to watch football and other sports.",
        "cityNoteMap": "See every city on the map",
        "footCities": "Sports bars by city", "footTeams": "Supporters clubs by team", "footWhere": "Where to watch your team",
        "teamIn": "{label} in {city}",
        "legal": "Legal notice, privacy and cookies",
        "footGuides": "Guides", "otherFans": "Other fans in {city}: ",
        "approx": "approximate location",
        "zones": "Where home fans meet before the match in {city}",
        "zonesIntro": "On home match days, local fans gather near the stadium before kick-off. These pre-match areas are marked in purple 📣 on the map. They are meeting areas, not venues that show the match; if you support the visitors, follow your club's advice.",
        "zonesRivals": "⚠️ Home fans only: {city} has several teams. If you support a rival, please stay away from the other team's area on match days.",
        "zoneNear": "On our map, less than 1 km away:", "zoneDirections": "🧭 Directions",
        "zonesTeam": "Where {label} fans meet before a home match",
        "zonesTeamIntro": "On home match days, {label} fans gather near the stadium before kick-off. It is a meeting area, not a venue that shows the match: to watch it on TV, use the venues on the map. Supporting the visitors? Follow your club's advice.",
        "zoneSee": "📣 See the area on the map", "zoneCity": "All the pre-match areas and sports bars in {city}",
    },
    "es": {
        "badgePena": "🔵 Peña oficial", "badgeBar": "⚪ Bar deportivo", "badgeBarBlue": "🔵 Bar deportivo", "tagBar": "🍺 Bar deportivo", "clubsMeet": "Peñas que se reúnen aquí:", "map": "📍 Mapa",
        "claim": "¿Gestionas este local? Confirma tus partidos →",
        "allIn": "Todos los bares deportivos y peñas de {city}", "ldCity": "Bares deportivos en {city}",
        "bigMatches": "Grandes partidos: dónde verlos", "whereTeamIn": "Dónde ver a tu equipo en {city}: ",
        "inYourCity": "Dónde ver al {label} en tu ciudad", "clubsOf": "{Word} del {label}",
        "clubsOfIn": "{Word} del {label} en {city}", "barsNear": "Bares deportivos cerca de las peñas del {label} en {city}",
        "xOfY": "{x} de {y}", "seeAll": "Ver los {n} bares deportivos de {city}",
        "guide": "Bares deportivos de {city}: guía rápida", "colBar": "Bar", "colArea": "Barrio",
        "colSports": "Deportes / ambiente", "colFor": "Ideal para", "faq": "Preguntas frecuentes",
        "clubsHere": "{n} peñas", "fans": "aficionados del {teams}",
        "continent": "Continente", "allCities": "Todas", "venuesWord": "locales",
        "league": "Competición", "allTeams": "Todos", "clubsWord": "peñas",
        "cityNote": "Estas son las ciudades con guía propia: cada una tiene en nuestro mapa al menos {n} locales para ver el fútbol y otros deportes.",
        "cityNoteMap": "Ver todas las ciudades en el mapa",
        "footCities": "Bares deportivos por ciudad", "footTeams": "Peñas por equipo", "footWhere": "Dónde ver a tu equipo",
        "teamIn": "{label} en {city}",
        "legal": "Aviso legal, privacidad y cookies",
        "footGuides": "Guías", "otherFans": "Otras aficiones en {city}: ",
        "approx": "ubicación aproximada",
        "zones": "Dónde se reúne la afición local antes del partido en {city}",
        "zonesIntro": "Los días de partido en casa, la afición local se reúne cerca del estadio antes de empezar. En el mapa, estas zonas de previa salen en lila 📣. Son zonas de encuentro, no locales que pongan el partido; si vas con el equipo visitante, sigue las indicaciones de tu club.",
        "zonesRivals": "⚠️ Solo para la afición local: en {city} hay varios equipos. Si eres de una afición rival, abstente de ir a la zona del otro equipo los días de partido.",
        "zoneNear": "En nuestro mapa, a menos de 1 km:", "zoneDirections": "🧭 Cómo llegar",
        "zonesTeam": "Dónde se reúne la afición antes de un partido en casa: {label}",
        "zonesTeamIntro": "Cuando el equipo juega en casa, su afición se reúne cerca del estadio antes de empezar. Es una zona de encuentro, no un local que ponga el partido: para verlo por la tele, usa los locales del mapa. ¿Vas con el equipo visitante? Sigue las indicaciones de tu club.",
        "zoneSee": "📣 Ver la zona en el mapa", "zoneCity": "Todas las zonas de previa y bares deportivos de {city}",
    },
}


CTA = {
    "en": {"city": "Pick a match and see who's showing it in {city}", "team": "See every {label} club on the map",
           "teamCity": "{label} clubs and bars in {city} on the map", "sub": "Interactive map: choose a match and confirmed venues turn green"},
    "es": {"city": "Elige un partido y mira quién lo pone en {city}", "team": "Ver todas las peñas del {label} en el mapa",
           "teamCity": "Peñas y bares del {label} en {city}, en el mapa", "sub": "Mapa interactivo: elige un partido y los locales confirmados se ponen en verde"},
}


def map_cta(lang, kind, params, **kw):
    """Same markup as mab.js › mapCta(): link to the home map already filtered (?city=, ?q=)."""
    qs = "&amp;".join(f"{k}={quote(v)}" for k, v in params.items() if v)
    href = ("/es" if lang == "es" else "/") + ("?" + qs if qs else "")
    return (f'\n    <a class="map-cta" href="{href}" data-cta="map"><span class="map-cta-icon" aria-hidden="true">🗺️</span>'
            f'<span><strong>{esc(CTA[lang][kind].format(**kw))}</strong><small>{CTA[lang]["sub"]}</small></span>'
            f'<span class="map-cta-go" aria-hidden="true">→</span></a>')


def tx(lang, key, **kw):
    s = TX[lang][key]
    if "word" in kw:
        kw.setdefault("Word", kw["word"][:1].upper() + kw["word"][1:])
    return s.format(**kw) if kw else s


def city_name(city, lang):
    return (CITY_ES if lang == "es" else CITY_EN).get(city, city)


def km(a, b, c, d):
    p = math.pi / 180
    x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(x))


def is_closed(b, day):
    """True when the venue has announced it closes that day ("closed" in bars.json, same as mab.js › closedFor)."""
    c = b.get("closed")
    return bool(c) and c["from"] <= day <= c["to"]


def announced_team(v, match_pages, team):
    """True when the venue has announced a match of the team that has a big-match page."""
    keys = {x["match"] for x in match_pages if team in x.get("teams", [])}
    return any(k in keys for k in v["confirmedMatches"])


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def has_coords(b):
    return isinstance(b.get("lat"), (int, float)) and isinstance(b.get("lng"), (int, float))


def maps_url(b):
    if str(b.get("maps", "")).startswith("https://"):
        return b["maps"]
    return "https://maps.google.com/?q=" + quote(f'{b.get("name", "")} {b.get("address", "")} {b.get("city", "")}')


def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s or "")) if unicodedata.category(c) != "Mn").lower()


def ig_handle(v):
    h = re.sub(r"^https://(www\.)?instagram\.com/", "", str(v or "").strip(), flags=re.I).lstrip("@")
    h = re.split(r"[/?#]", h)[0]
    return h if re.fullmatch(r"[A-Za-z0-9._]{1,30}", h) else ""


# Boilerplate notes shared by hundreds of venues: not shown, they only repeat the same sentence on every card
GENERIC_NOTES = re.compile(r"^(Listed in public( [A-Za-z]+)? sports-bar guides|Reliable sports bar)\. Confirm the fixture with the venue\.$")


def sport_keys(b):
    out = []
    for s in b.get("sports") or []:
        k = str(s).lower()
        k = "nba" if k == "basketball" else "football" if k == "premier league" else k
        if k not in out:
            out.append(k)
    return out


def club_name(b, venue_name):
    """Club name inside a shared venue: "OLSC Catalunya (The Michael Collins)" -> "OLSC Catalunya" (same as mab.js)."""
    base = re.sub(r"\s*\(.*?\)\s*", " ", str(b.get("name") or "")).strip()
    m = re.search(r"\((.*?)\)", str(b.get("name") or ""))
    inner = m.group(1) if m else ""
    if venue_name and re.sub(r"^the ", "", norm(venue_name)) in norm(base) and inner:
        return inner
    if venue_name and norm(base) == norm(venue_name):
        return (b["team"] + " supporters") if b.get("team") else base
    return base or b.get("name")


def group_venues(records):
    """One entry per physical bar (records with the same "venue" key), like mab.js › groupVenues()."""
    out, by_key = [], {}
    for b in records:
        key = b.get("venue") or b["id"]
        v = by_key.get(key)
        if v is None:
            v = {"key": key, "name": b.get("venueName") or b.get("name"), "city": b.get("city"), "address": "", "lat": None,
                 "lng": None, "barrio": "", "sports": [], "clubs": [], "records": [], "instagram": "", "has_bar": False,
                 "maps": "", "web": "", "notes": "", "notesEs": "", "bestFor": "", "featured": False, "confirmedMatches": [],
                 "_src": None}
            by_key[key] = v
            out.append(v)
        v["records"].append(b)
        if not b.get("isPena"):
            v["has_bar"] = True
        else:
            v["clubs"].append({"team": b.get("team") or "",
                               "name": club_name(b, b.get("venueName")) if b.get("venue") else ("" if b.get("team") else b.get("name"))})
        src = v["_src"]
        better = src is None or (not b.get("isPena") and src.get("isPena")) or (
            len(str(b.get("address") or "")) > len(v["address"]) and bool(src.get("isPena")) == bool(b.get("isPena")))
        if better:
            v["_src"] = b
            v["address"] = b.get("address") or v["address"]
            v["approx"] = bool(b.get("approx"))
            if has_coords(b):
                v["lat"], v["lng"] = b["lat"], b["lng"]
            v["maps"] = maps_url(b)
        if v["lat"] is None and has_coords(b):
            v["lat"], v["lng"] = b["lat"], b["lng"]
        if not v["barrio"] and b.get("barrio"):
            v["barrio"] = b["barrio"]
        for s in sport_keys(b):
            if s not in v["sports"]:
                v["sports"].append(s)
        if not v["instagram"] and ig_handle(b.get("instagram")):
            v["instagram"] = ig_handle(b.get("instagram"))
        if not v["web"] and str(b.get("web", "")).startswith("https://"):
            v["web"] = b["web"]
        if not v["notes"] and b.get("notes") and not GENERIC_NOTES.match(b["notes"]):
            v["notes"], v["notesEs"] = b["notes"], b.get("notesEs") or ""
        if not v["bestFor"] and b.get("bestFor"):
            v["bestFor"] = b["bestFor"]
        v["featured"] = v["featured"] or bool(b.get("featured"))
        for k in b.get("confirmedMatches") or []:
            if k not in v["confirmedMatches"]:
                v["confirmedMatches"].append(k)
    for v in out:
        v.pop("_src", None)
        v["kind"] = "pena" if v["clubs"] else "bar"
        v["slug"] = re.sub(r"[^a-z0-9-]+", "-", str(v["key"]).lower())
    return out


def order_venues(venues, ref=None):
    """Static order (no live confirmations here): sports bars in the centre, then clubs and the metropolitan area."""
    pts = [v for v in venues if v["lat"] is not None]
    if ref is None and pts:
        lats, lngs = sorted(v["lat"] for v in pts), sorted(v["lng"] for v in pts)
        ref = (lats[len(lats) // 2], lngs[len(lngs) // 2])
    for v in venues:
        v["distance"] = km(ref[0], ref[1], v["lat"], v["lng"]) if ref and v["lat"] is not None else 9999
    grp = lambda v: 0 if (v["kind"] == "bar" and v["distance"] <= 8) else 1
    return sorted(venues, key=lambda v: (grp(v), not v["featured"], v["distance"]))


def club_label(c):
    if c["name"] and c["team"] and norm(c["team"]).split(" ")[0] not in norm(c["name"]):
        return f'{c["name"]} ({c["team"]})'
    return c["name"] or c["team"]


def venue_card(v, lang):
    st = "blue"  # no match selected: every venue blue (the badge says club or sports bar)
    badge = tx(lang, "badgePena") if v["kind"] == "pena" else tx(lang, "badgeBarBlue")
    tags = []
    if v["has_bar"] and v["kind"] == "pena":
        tags.append(f'<span class="mab-tag bar">{tx(lang, "tagBar")}</span>')
    # Supporters clubs that meet at the venue, as a line of the card's description
    seen, clubs = set(), []
    for c in v["clubs"]:
        label = club_label(c)
        if not label or label in seen:
            continue
        seen.add(label)
        page = TEAM_PAGES.get(c["team"])
        clubs.append(f'<a href="{page}">{esc(label)}</a>' if page else esc(label))
    tags += [f'<span class="tag">{esc(SPORT_NAMES[lang].get(s, s))}</span>' for s in v["sports"]]
    where = (f"<strong>{esc(v['barrio'])}</strong> · " if v["barrio"] else "") + esc(v["address"] or v["city"])
    if v.get("approx"):
        where += f' <span class="mab-approx">({tx(lang, "approx")})</span>'
    note = v["notesEs"] if lang == "es" else v["notes"]
    links = ([f'<a href="{esc(v["web"])}" target="_blank" rel="noopener">🌐 {"Web" if lang == "es" else "Website"}</a>'] if v["web"] else []) \
        + ([f'<a href="https://www.instagram.com/{esc(v["instagram"])}/" target="_blank" rel="noopener">@{esc(v["instagram"])}</a>'] if v["instagram"] else [])
    ig = f'\n      <p class="mab-ig">{" · ".join(links)}</p>' if links else ""
    return (f'\n    <article class="card mab-card st-{st}" data-venue="{esc(v["key"])}">'
            f'\n      <div class="mab-head"><h3>{esc(v["name"])}</h3><span class="mab-badge st-{st}">{badge}</span></div>'
            f'\n      <p class="meta">{where} · <a class="mab-maplink" href="{esc(v["maps"])}" target="_blank" rel="noopener">{tx(lang, "map")}</a></p>'
            + (f'\n      <div class="tags">{"".join(tags)}</div>' if tags else "")
            + (f'\n      <p class="mab-clubs">🛡️ {tx(lang, "clubsMeet")} {" · ".join(clubs)}</p>' if clubs else "")
            + (f'\n      <p class="mab-note">{esc(note)}</p>' if note else "")
            + ig
            + f'\n      <p class="mab-claim"><a href="for-bars.html?venue={quote(v["slug"])}">{tx(lang, "claim")}</a></p>'
            '\n    </article>')


def match_event(key, v):
    """A match the venue has announced ("date|home|away"): one SportsEvent held at the venue (the screening). The
    location is the bar itself, the only place we know; the stadium is not in our data. No nested event without a
    location: Search Console marks those as invalid ("Missing field location")."""
    day, home, away = key.split("|")
    return {"@type": "SportsEvent", "name": f"{home} vs {away}", "startDate": day,
            "eventStatus": "https://schema.org/EventScheduled",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "location": {"@type": "BarOrPub", "name": v["name"],
                         "address": {"@type": "PostalAddress", "streetAddress": v["address"], "addressLocality": v["city"]}},
            "homeTeam": {"@type": "SportsTeam", "name": home}, "awayTeam": {"@type": "SportsTeam", "name": away}}


def exact_geo(v):
    """Coordinates only when they are the venue's own: not for approximate pins or venues known only by their city."""
    street = str(v.get("address") or "").strip()
    return bool(v["lat"] is not None and not v.get("approx") and street and street.lower() != str(v.get("city", "")).lower())


def json_ld(name, venues, lang="en", description=""):
    """ItemList with one BarOrPub per physical bar (no duplicates for bars that host several clubs). Only what the card
    shows or our data holds: name, address, exact coordinates, map, website, Instagram, upcoming announced matches."""
    today = date.today().isoformat()
    data = {
        "@context": "https://schema.org", "@type": "ItemList", "name": name, **({"description": description} if description else {}),
        "numberOfItems": len(venues),
        "inLanguage": lang,
        "itemListElement": [{
            "@type": "ListItem", "position": i + 1,
            "item": {k: x for k, x in {
                "@type": "BarOrPub", "name": v["name"],
                "address": {"@type": "PostalAddress", "streetAddress": v["address"], "addressLocality": v["city"]},
                "geo": {"@type": "GeoCoordinates", "latitude": v["lat"], "longitude": v["lng"]} if exact_geo(v) else None,
                "url": v["web"] or None,
                "hasMap": v["maps"],
                "sameAs": f'https://www.instagram.com/{v["instagram"]}/' if v["instagram"] else None,
                "event": [match_event(k, v) for k in sorted(v["confirmedMatches"]) if k[:10] >= today] or None,
            }.items() if x is not None}
        } for i, v in enumerate(venues[:100])],
    }
    return '\n    <script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def match_links(pages, keep, with_city, lang):
    """Chips to the upcoming, indexable big-match pages that pass keep(). Those pages are English only, so the Spanish
    pages link to the Spanish map with the city and the match already chosen instead (same rule in places.js)."""
    today = date.today().isoformat()
    items = [x for x in pages if not x.get("noindex") and x["date"] >= today and keep(x)]
    if not items:
        return ""
    href = lambda x: esc(f'/es?city={quote(x["city"])}&match={quote(x["match"])}') if lang == "es" else x["page"]
    return (f'\n    <h2>{tx(lang, "bigMatches")}</h2>\n    <div class="filters">'
            + "".join(f'<a class="chip" href="{href(x)}">{esc(x["home"])} vs {esc(x["away"])}'
                      + (f" · {esc(city_name(x['city'], lang))}" if with_city else "") + "</a>" for x in items) + "</div>")


FAQ = re.compile(r'\n  <section class="wrap" id="mab-faq">.*?</section>', re.S)


def join_names(names, lang="en"):
    if not names:
        return ""
    if len(names) == 1:
        return names[0]
    return ", ".join(names[:-1]) + (" y " if lang == "es" else " and ") + names[-1]


def place(v):
    street = str(v.get("address") or "").split(",")[0].strip()
    return v["name"] + (f" ({street})" if street and street.lower() != str(v.get("city", "")).lower() else "")


def faq_team_city(team, label, city, clubs, shown, others, lang):
    qas, cn, word = [], city_name(city, lang), club_word(team, True, lang)
    if clubs:
        more = (f"{len(clubs) - 3} más" if lang == "es" else f"{len(clubs) - 3} more")
        names = [place(v) for v in clubs[:3]] + ([more] if len(clubs) > 3 else [])
        if lang == "es":
            qas.append((f"¿Dónde ven los partidos los aficionados del {label} en {cn}?",
                        (f"Los aficionados del {label} en {cn} se reúnen en {names[0]}." if len(clubs) == 1 else
                         f"Hay {len(clubs)} {word} del {label} en {cn}: {join_names(names, lang)}.")
                        + f" Sus locales salen en verde en el mapa siempre que juega el {label}."))
        else:
            qas.append((f"Where do {label} fans watch matches in {cn}?",
                        (f"{label} fans in {cn} meet at {names[0]}." if len(clubs) == 1 else
                         f"There are {len(clubs)} {label} {word} in {cn}: {join_names(names)}.")
                        + f" Their venues show in green on the map whenever {label} play."))
    if team in HOME and city in CITY_TZ:
        sentence = time_sentence(team, city, lang, cn).strip().replace("{label}", label)
        qas.append(((f"¿A qué hora son los partidos del {label} en {cn}?", sentence + " Confirma siempre la hora con la peña o el bar.")
                     if lang == "es" else
                     (f"What time are {label} matches in {cn}?", sentence + " Always confirm the kick-off time with the club or the bar.")))
    football = [v["name"] for v in shown if "football" in v["sports"]][:3]
    if football:
        qas.append(((f"¿Qué otros bares de {cn} ponen fútbol?",
                     f"Cerca de las peñas del {label} también puedes ver fútbol en {join_names(football, lang)}."
                     f" Match & Bars tiene {len(others)} bares deportivos más en {cn}.")
                    if lang == "es" else
                    (f"Which other bars in {cn} show football?",
                     f"Near the {label} clubs you can also watch football at {join_names(football)}."
                     f" Match & Bars lists {len(others)} other sports bars in {cn}.")))
    return qas


def count(n, one, many):
    """"1 sports bar", "15 sports bars"."""
    return f"{n} {one if n == 1 else many}"


def faq_city(city, venues, lang):
    """FAQs with unique counts: one physical bar = one venue, even when it hosts several supporters clubs."""
    qas, cn = [], city_name(city, lang)
    bars = [v for v in venues if v["kind"] == "bar"]
    club_venues = [v for v in venues if v["kind"] == "pena"]
    n_clubs = sum(len(v["clubs"]) for v in club_venues)
    shared = sum(1 for v in club_venues if v["has_bar"])
    if lang == "es":
        qas.append((f"¿Cuántos bares deportivos de {cn} hay en Match & Bars?",
                    f"Match & Bars recoge {len(venues)} locales en {cn}: {count(len(bars), 'bar deportivo', 'bares deportivos')} y {count(len(club_venues), 'sede', 'sedes')} de peñas"
                    f" ({count(n_clubs, 'peña o supporters club', 'peñas y supporters clubs')} en total"
                    + (f"; {shared} de esas sedes son también bares deportivos abiertos a todo el mundo" if shared else "") + ")."))
    else:
        qas.append((f"How many sports bars in {cn} are on Match & Bars?",
                    f"Match & Bars lists {len(venues)} venues in {cn}: {count(len(bars), 'sports bar', 'sports bars')} and {count(len(club_venues), 'supporters club venue', 'supporters club venues')}"
                    f" ({count(n_clubs, 'supporters club', 'supporters clubs')} in all"
                    + (f"; {shared} of those venues are also sports bars open to everyone" if shared else "") + ")."))
    teams = Counter(c["team"] for v in club_venues for c in v["clubs"] if c["team"]).most_common(6)
    if teams:
        lst = join_names([f"{t} ({n})" for t, n in teams], lang)
        qas.append(((f"¿Qué equipos tienen peña en {cn}?",
                     f"En {cn} hay peñas y supporters clubs de {lst}. Cada una se reúne en un bar para ver los partidos.")
                    if lang == "es" else
                    (f"Which teams have supporters clubs in {cn}?",
                     f"In {cn} there are supporters clubs of {lst}. Each one meets at a bar to watch the matches.")))
    areas = Counter(v["barrio"] for v in venues if v["barrio"])
    if not areas:
        areas = Counter(str(v["records"][0].get("zone") or "").strip() for v in venues
                        if str(v["records"][0].get("zone") or "").strip()
                        and str(v["records"][0].get("zone")).strip().lower() not in VAGUE_ZONES
                        and str(v["records"][0].get("zone")).strip().lower() != city.lower()
                        and not re.search(r"\d|,", str(v["records"][0].get("zone"))))
    top = [(z, n) for z, n in areas.most_common(3) if n >= 2]
    if top:
        lst = join_names([f"{z} ({n})" for z, n in top], lang)
        qas.append(((f"¿Qué barrios de {cn} tienen más bares deportivos?", f"Los barrios con más locales en Match & Bars son {lst}.")
                    if lang == "es" else
                    (f"Which areas of {cn} have the most sports bars?", f"The areas with the most venues on Match & Bars are {lst}.")))
    return qas


def faq_team(team, label, venues, links, lang):
    qas, word = [], club_word(team, True, lang)
    cities = Counter(v["city"] for v in venues if v["city"])
    if lang == "es":
        qas.append((f"¿Cuántas {word} del {label} hay en Match & Bars?",
                    f"Match & Bars recoge {len(venues)} {word} y bares de encuentro del {label} en {len(cities)} ciudades."
                    " Cada una es un grupo de aficionados que se reúne en un bar para ver los partidos."))
    else:
        qas.append((f"How many {label} {word} are on Match & Bars?",
                    f"Match & Bars lists {len(venues)} {label} {word} and meeting bars in {len(cities)} cities."
                    " Each one is a group of fans that meets at a bar to watch the matches."))
    top = [(city_name(c, lang), n) for c, n in cities.most_common(5) if n >= 2]
    if top:
        lst = join_names([f"{c} ({n})" for c, n in top], lang)
        qas.append(((f"¿Qué ciudades tienen más {word} del {label}?", f"Las ciudades con más peñas son {lst}.")
                    if lang == "es" else
                    (f"Which cities have the most {label} {word}?", f"The cities with the most clubs are {lst}.")))
    good = [x for x in links if not x.get("noindex")][:5]
    if good:
        lst = join_names([city_name(x["city"], lang) for x in good], lang)
        qas.append(((f"¿Dónde puedo ver al {label} con otros aficionados?",
                     f"Match & Bars tiene una guía de las {word} del {label} en {lst}, con direcciones, mapa y próximos partidos.")
                    if lang == "es" else
                    (f"Where can I watch {label} with other fans?",
                     f"Match & Bars has a guide to the {label} {word} in {lst}, with addresses, a map and the next matches.")))
    return qas


# "Ideal for" in Spanish for the most common bestFor texts of bars.json
BEST_ES = [
    (re.compile(r"^(.+) matches$", re.I), lambda m: f"Partidos del {m.group(1)}"),
    (re.compile(r"^big champions league nights$", re.I), lambda m: "Las grandes noches de Champions"),
    (re.compile(r"^premier league$", re.I), lambda m: "Premier League"),
]


def ideal_for(v, lang):
    teams = [c["team"] for c in v["clubs"] if c["team"]]
    if teams:
        uniq = list(dict.fromkeys(teams))[:2]
        return (("Partidos del " + " y del ".join(uniq)) if lang == "es" else (" and ".join(uniq) + " matches"))
    best = v["bestFor"]
    # bestFor that only repeats the sports ("football, nfl") says nothing: describe the venue from its sports instead
    if best and all(w.strip() in SPORT_NAMES["en"] or w.strip() in ("premier league", "basketball") for w in best.lower().split(",")):
        best = ""
    if best and lang == "en":
        return best
    if best:
        for rx, fn in BEST_ES:
            m = rx.match(best)
            if m:
                return fn(m)
    sp = v["sports"]
    if "nfl" in sp:
        return "NFL y fútbol internacional" if lang == "es" else "NFL and international football"
    if "rugby" in sp:
        return "Rugby y fútbol" if lang == "es" else "Rugby and football"
    return "Fútbol con ambiente de bar" if lang == "es" else "Football in a bar atmosphere"


def city_guide(city, venues, lang):
    """Comparison table (8-10 rows): Bar | Neighbourhood | Sports / atmosphere | Ideal for."""
    def score(v):
        return (-(bool(v["barrio"]) + bool(v["notes"]) + bool(v["bestFor"]) + len(v["sports"]) + (2 if v["has_bar"] and v["clubs"] else 0)),
                v["distance"] if isinstance(v.get("distance"), (int, float)) else 9999)
    rows, areas = [], Counter()
    for v in sorted([v for v in venues if v["address"]], key=score):
        area = v["barrio"] or str(v["address"]).split(",")[0]
        if areas[area] >= 2:
            continue
        areas[area] += 1
        rows.append(v)
        if len(rows) >= 10:
            break
    if len(rows) < 3:
        return ""
    sports = lambda v: ", ".join(SPORT_NAMES[lang].get(s, s) for s in v["sports"][:3])
    mood = lambda v: sports(v) + (" · " + tx(lang, "clubsHere", n=len(v["clubs"])) if len(v["clubs"]) > 1 else
                                  (" · " + tx(lang, "fans", teams=v["clubs"][0]["team"]) if v["clubs"] and v["clubs"][0]["team"] else ""))
    return (f'\n    <h2>{esc(tx(lang, "guide", city=city_name(city, lang)))}</h2>\n    <div style="overflow-x:auto;"><table class="glance guide">'
            f'<thead><tr><th>{tx(lang, "colBar")}</th><th>{tx(lang, "colArea")}</th><th>{tx(lang, "colSports")}</th><th>{tx(lang, "colFor")}</th></tr></thead><tbody>'
            + "".join(f"<tr><td>{esc(v['name'])}</td><td>{esc(v['barrio'] or str(v['address']).split(',')[0])}</td>"
                      f"<td>{esc(mood(v))}</td><td>{esc(ideal_for(v, lang))}</td></tr>" for v in rows)
            + "</tbody></table></div>")


def with_faq(text, qas, lang, table=""):
    """Writes the FAQ section (visible questions + FAQPage JSON-LD) right after #mab-places."""
    text = FAQ.sub("", text)
    if not qas and not table:
        return text
    data = {"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": lang, "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qas]}
    block = ('\n  <section class="wrap" id="mab-faq">' + table
             + (f'\n    <h2>{tx(lang, "faq")}</h2>' + "".join(f"\n    <h3>{esc(q)}</h3>\n    <p>{esc(a)}</p>" for q, a in qas)
                + '\n    <script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>" if qas else "")
             + "\n  </section>")
    end = SECTION.search(text).end()
    return text[:end] + block + text[end:]


# ---------- Pre-match areas (#mab-zones, city and team pages) ----------
# The purple areas of the map (data/fan-zones.json) as text, so that search engines can read them.
ZONES = re.compile(r'\n  <section class="wrap" id="mab-zones">.*?</section>', re.S)
ZONE_NEAR_KM, ZONE_NEAR_SHOWN = 1, 4


def zone_venues(z, venues):
    """Nearest venues to an area: sports bars and the home team's clubs, never another team's club or pre-match bar."""
    near = []
    for v in venues:
        teams = {c["team"] for c in v["clubs"]} | {b["homeTeam"] for b in v["records"] if b.get("homeTeam")}
        if v["lat"] is None or v.get("approx") or (teams and not teams & set(z["teams"])):
            continue
        d = km(z["lat"], z["lng"], v["lat"], v["lng"])
        if d < ZONE_NEAR_KM:
            near.append((d, v))
    return [v for _, v in sorted(near, key=lambda x: x[0])[:ZONE_NEAR_SHOWN]]


def with_zones(text, zones, venues, city, lang):
    """Writes the pre-match areas of the city right after #mab-places (and before the FAQ); nothing if it has none."""
    text = ZONES.sub("", text)
    if not zones:
        return text
    es = lang == "es"
    block = (f'\n  <section class="wrap" id="mab-zones">\n    <h2>{esc(tx(lang, "zones", city=city_name(city, lang)))}</h2>'
             f'\n    <p>{esc(tx(lang, "zonesIntro"))}</p>'
             + (f'\n    <p><strong>{esc(tx(lang, "zonesRivals", city=city_name(city, lang)))}</strong></p>' if any(z.get("rivals") for z in zones) else ""))
    for z in zones:
        near = zone_venues(z, venues)
        block += (f'\n    <h3>{esc(" / ".join({"Barcelona": "FC Barcelona", "Sevilla": "Sevilla FC", "Valencia": "Valencia CF"}.get(t, t) for t in z["teams"]))}: {esc(z["nameEs"] if es else z["name"])}</h3>'
                  f'\n    <p>{esc(z["notesEs"] if es else z["notes"])}'
                  + (f' {esc(tx(lang, "zoneNear"))} {esc(join_names([place(v) for v in near], lang))}.' if near else "")
                  + f' <a href="https://www.google.com/maps/dir/?api=1&amp;destination={z["lat"]},{z["lng"]}" target="_blank" rel="noopener">{tx(lang, "zoneDirections")}</a></p>')
    end = SECTION.search(text).end()
    return text[:end] + block + "\n  </section>" + text[end:]


def with_team_zones(text, zones, venues, label, lang):
    """Team pages: the team's own pre-match area, before #mab-places, with a link that zooms the page's map to it
    (places.js › mapAndList(), data-zone); nothing if it has none."""
    text = ZONES.sub("", text)
    if not zones:
        return text
    es = lang == "es"
    block = (f'\n  <section class="wrap" id="mab-zones">\n    <h2>{esc(tx(lang, "zonesTeam", label=label))}</h2>'
             f'\n    <p>{esc(tx(lang, "zonesTeamIntro", label=label))}</p>')
    for z in zones:
        near, city = zone_venues(z, venues), city_name(z["city"], lang)
        block += (f'\n    <h3>{esc(z["nameEs"] if es else z["name"])}</h3>'
                  f'\n    <p>{esc(z["notesEs"] if es else z["notes"])}'
                  + (f' {esc(tx(lang, "zoneNear"))} {esc(join_names([place(v) for v in near], lang))}.' if near else "") + "</p>"
                  + (f'\n    <p><strong>{esc(tx(lang, "zonesRivals", city=city))}</strong></p>' if z.get("rivals") else "")
                  + f'\n    <p><a href="#mab-places" data-zone="{esc(z["id"])}">{tx(lang, "zoneSee")}</a>'
                  f' · <a href="https://www.google.com/maps/dir/?api=1&amp;destination={z["lat"]},{z["lng"]}" target="_blank" rel="noopener">{tx(lang, "zoneDirections")}</a>'
                  + (f' · <a href="{CITY_PAGES[z["city"]]}">{esc(tx(lang, "zoneCity", city=city))}</a>' if z["city"] in CITY_PAGES else "") + "</p>")
    start = SECTION.search(text).start()
    start = text.rindex("\n", 0, start + 1)
    return text[:start] + block + "\n  </section>" + text[start:]


ANSWER = re.compile(r'\n  <section class="wrap" id="mab-answer">.*?</section>', re.S)


def faq_map(lang):
    """How the map works, the same on every page with a list (mab.js › state(), card(); for-bars.html)."""
    if lang == "es":
        return [
            ("¿Qué significan los colores verde, azul y gris del mapa?",
             "Sin un partido elegido, todos los locales salen en azul. Al elegir un partido, los locales confirmados para ese partido"
             " se ponen en verde: las peñas de los dos equipos (siempre, aunque no lo anuncien), los bares que lo anuncian en su web"
             " o sus redes, los que lo confirman en Match & Bars y las confirmaciones semanales que revisa Match & Bars."
             " El resto sale en gris: es posible que lo pongan, pero aún no lo han confirmado, así que pregúntales antes de ir."),
            ("¿De dónde salen las direcciones?",
             "De fuentes públicas: las webs y redes de las propias peñas, guías de bares deportivos y los bares que confirman sus datos con nosotros."
             " El pin se coloca en el edificio del local; si no podemos confirmar el punto, el local no sale en el mapa."),
            ("¿Cómo puede un bar aparecer o confirmar sus partidos?",
             "Desde la página Para bares (/es/for-bars), sin cuenta: nombre del local, WhatsApp o email y, si quieres, los partidos que pones."
             " Cada ficha tiene también el enlace «¿Gestionas este local? Confirma tus partidos». Una vez confirmado, el local sale en verde en esos partidos."
             " Para corregir o retirar un local, escribe a hello@matchandbars.com."),
        ]
    return [
        ("What do the green, blue and grey pins on the map mean?",
         "With no match selected, every venue is blue. When you pick a match, the venues confirmed for it turn green: the supporters"
         " clubs of both teams (always, announced or not), the bars that announced it on their website or social media, the ones"
         " that confirmed it on Match & Bars and the weekly confirmations checked by Match & Bars. Every other venue turns grey:"
         " it may show the match but has not confirmed it yet, so ask before you go."),
        ("Where do the addresses come from?",
         "From public sources: the supporters clubs' own websites and social profiles, sports bar guides and the bars that confirm"
         " their details with us. Pins are placed on the venue's own building; a venue whose spot we cannot confirm is left off the map."),
        ("How can a bar get listed or confirm its matches?",
         "On the For bars page (/for-bars), with no account: venue name, WhatsApp or email and, optionally, the matches it shows."
         " Every card also links to \"Run this venue? Confirm your matches\". Once confirmed, the venue shows in green for those matches."
         " To correct or remove a listing, write to hello@matchandbars.com."),
    ]


def top_places(names, lang, shown=3):
    """"Centro (16), Chamberí (6) and Tetuán (3)": where most venues are. Only names with two venues or more; "" if none."""
    top = [(n, c) for n, c in sorted(Counter(n for n in names if n).items(), key=lambda x: (-x[1], x[0])) if c > 1][:shown]
    return join_names([f"{n} ({c})" for n, c in top], lang)


def colours(lang, match, clubs):
    """The three states of the map in one sentence, for the direct answers."""
    if lang == "es":
        return (f" En el mapa, todos salen en azul hasta que eliges {match}: entonces {clubs} y los bares que lo han confirmado se ponen en"
                " verde, y el resto en gris porque aún no lo ha confirmado (pregunta antes de ir).")
    return (f" On the map every venue is blue until you pick {match}: then {clubs} and the bars that have confirmed it turn green,"
            " and the rest turn grey because they have not confirmed it yet (ask before you go).")


def answer_city(city, venues, lang):
    cn = city_name(city, lang)
    bars = sum(1 for v in venues if v["kind"] == "bar")
    clubs = sum(1 for v in venues if v["kind"] == "pena")
    top = top_places([v["barrio"] for v in venues if v["barrio"] not in (city, cn)], lang)
    if lang == "es":
        return (f"Match & Bars recoge {len(venues)} locales para ver deporte en directo en {cn}: {count(bars, 'bar deportivo', 'bares deportivos')} y"
                f" {clubs} {'sedes' if clubs != 1 else 'sede'} de peñas." + (f" Las zonas con más locales son {top}." if top else "")
                + colours(lang, "un partido", "las peñas de los dos equipos"))
    return (f"Match & Bars lists {len(venues)} places to watch live sport in {cn}: {count(bars, 'sports bar', 'sports bars')} and"
            f" {clubs} supporters club venue{'s' if clubs != 1 else ''}." + (f" The areas with most venues are {top}." if top else "")
            + colours(lang, "a match", "the supporters clubs of both teams"))


def article(word):
    # "FC" and "SL" are read letter by letter: "an FC Porto match"
    return "an" if word[:1].lower() in "aeiou" or word[:3] in ("FC ", "SL ") else "a"


def answer_team(team, label, venues, lang):
    word, cities = club_word(team, True, lang), len({v["city"] for v in venues if v["city"]})
    top = top_places([city_name(v["city"], lang) for v in venues if v["city"]], lang)
    if lang == "es":
        return (f"Match & Bars recoge {len(venues)} {word} y bares de encuentro del {label} en {cities} ciudades, cada una con su dirección."
                + (f" Donde más hay es en {top}." if top else "") + colours(lang, f"un partido del {label}", "sus peñas"))
    return (f"Match & Bars lists {len(venues)} {label} {word} and meeting bars in {cities} cities, each with its address."
            + (f" The biggest groups are in {top}." if top else "") + colours(lang, f"{article(label)} {label} match", f"the {label} {word}"))


def answer_team_city(team, label, city, clubs, others, lang):
    if not clubs:
        return ""
    cn, word = city_name(city, lang), club_word(team, True, lang)
    names = join_names([v["name"] for v in clubs[:3]] + ([f"{len(clubs) - 3} " + ("más" if lang == "es" else "more")] if len(clubs) > 3 else []), lang)
    # Neighbourhoods of the clubs, only when we know them (OpenStreetMap); never guessed
    areas = join_names(list(dict.fromkeys(v["barrio"] for v in clubs if v["barrio"] and v["barrio"] not in (city, cn)))[:8], lang)
    if lang == "es":
        first = (f"Los aficionados del {label} en {cn} se reúnen en {names}" if len(clubs) == 1 else
                 f"Hay {len(clubs)} {word} del {label} en {cn}: {names}") + (f" ({areas})." if areas else ".")
        return (first + (f" Match & Bars recoge además {len(others)} locales más en {cn}." if others else "")
                + colours(lang, f"un partido del {label}", "sus peñas"))
    first = (f"{label} fans in {cn} meet at {names}" if len(clubs) == 1 else
             f"There are {len(clubs)} {label} {word} in {cn}: {names}") + (f" ({areas})." if areas else ".")
    return (first + (f" Match & Bars also lists {len(others)} other venues in {cn}." if others else "")
            + colours(lang, f"{article(label)} {label} match", "these clubs"))


def answer_match(entry, bars):
    """Big-match pages (English only): the same venues generate_match_pages.py counts for the page."""
    city, key, teams = entry["city"], entry["match"], entry["teams"]
    recs = [b for b in bars if b.get("city") == city and not is_closed(b, entry["date"])
            and (key in (b.get("confirmedMatches") or []) or (b.get("isPena") and b.get("team") in teams))]
    venues = group_venues(recs)
    is_club = lambda v: any(c["team"] in teams for c in v["clubs"])
    clubs = sum(1 for v in venues if is_club(v))
    announced = sum(1 for v in venues if key in v["confirmedMatches"] and not is_club(v))
    parts = []
    if clubs:
        parts.append(f"{clubs} supporters club venue{'s' if clubs != 1 else ''} of {entry['home']} or {entry['away']}")
    if announced:
        parts.append(f"{announced} bar{'s' if announced != 1 else ''} that announced the match")
    if not parts:
        return ""
    return (f"For {entry['home']} vs {entry['away']} in {city}, Match & Bars marks {len(venues)} venues in green: {join_names(parts)}."
            " Other sports bars in the city show in grey: they have not confirmed it yet, so ask them before you go.")


INTRO = re.compile(r'\n  <section class="wrap">\s*<div class="intro">')


def with_answer(text, sentence, lang, cta=""):
    """Short direct answer (2-3 factual sentences from bars.json) for search engines and AI assistants. With cta (city, team
    and team-in-city pages) it goes first, right under the hero, followed by the button to the filtered map, so both are on
    the first screens of a phone; places.js updates that button with the team's next match. Else, right before #mab-places."""
    text = ANSWER.sub("", text)
    if not sentence:
        return text
    lead = "En resumen:" if lang == "es" else "In short:"
    block = f'\n  <section class="wrap" id="mab-answer">\n    <p class="mab-answer"><strong>{lead}</strong> {esc(sentence)}</p>{cta}\n  </section>'
    intro = INTRO.search(text) if cta else None
    if intro:
        return text[:intro.start()] + block + text[intro.start():]
    start = SECTION.search(text).start()
    nl = text.rfind("\n", 0, start)
    return text[:nl] + block + text[nl:]


# ---------- Coverage counter (#mab-stats) ----------
# Visible, crawlable figures computed from data/bars.json and data/fixtures.json on every run (nothing hardcoded):
# venues, cities, countries (when tools/countries.py and data/countries.json exist), supporters clubs, and the venues
# that are green for at least one match of this week still to finish, until Sunday (same rule as the "Confirmed this week"
# filter, mab.js › roundOf), with the date the figures refer to. mab.js › fillRound() refreshes .mab-round on load.
try:
    from countries import count_countries  # noqa: E402
except ImportError:
    count_countries = None

STATS = re.compile(r'\n  <section class="wrap" id="mab-stats">.*?</section>', re.S)
MONTHS = {"en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
          "es": ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]}
DAYS = {"en": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], "es": ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]}
STATS_TX = {
    "en": {"all": "Match &amp; Bars in figures", "city": "Match &amp; Bars in {city}", "team": "{label} on Match &amp; Bars",
           "data": "data of {date}", "venues": "venues", "cities": "cities", "countries": "countries", "country": "country", "clubs": "supporters clubs",
           "round": "This week ({range})", "nomatch": "no matches left in our calendar",
           "green": "{n} venue{s} confirmed in green for {of}", "ofOne": "its one remaining match", "ofMany": "at least one of its {m} remaining matches",
           "teamOff": "{label} has no match left in our calendar",
           "pending": "{p} still to confirm", "see": "See the confirmed ones on the map"},
    "es": {"all": "Match &amp; Bars en cifras", "city": "Match &amp; Bars en {city}", "team": "El {label} en Match &amp; Bars",
           "data": "datos del {date}", "venues": "locales", "cities": "ciudades", "countries": "países", "country": "país", "clubs": "peñas",
           "round": "Esta semana ({range})", "nomatch": "no quedan partidos en nuestro calendario",
           "green": "{n} local{es} confirmado{s} en verde para {of}", "ofOne": "el único partido por jugar", "ofMany": "al menos uno de sus {m} partidos por jugar",
           "teamOff": "el {label} no tiene partidos por jugar en nuestro calendario",
           "pending": "{p} por confirmar", "see": "Ver los confirmados en el mapa"},
}


def madrid_today():
    return datetime.now(ZoneInfo("Europe/Madrid")).date()


def match_open(m, now):
    """True until the match ends (approximate length per sport, same as mab.js › matchOpen); times are in UTC."""
    comp = m.get("competition") or ""
    mins = 225 if re.search(r"NFL|College Football", comp) else 165 if "NBA" in comp else 125
    if not m.get("time"):
        return m["date"] >= now.date().isoformat()
    return datetime.fromisoformat(f'{m["date"]}T{m["time"]}:00+00:00') + timedelta(minutes=mins) > now


def fmt_n(n, lang):
    if lang == "es":
        return f"{n:,}".replace(",", ".") if n >= 10000 else str(n)
    return f"{n:,}"


def fmt_day(d, lang, month=True, weekday=False):
    s = f"{d.day} {MONTHS[lang][d.month - 1]}" if month else str(d.day)
    return (DAYS[lang][d.weekday()] + " " + s) if weekday else s


def round_range(start, end, lang):
    if start == end:
        return f'<time datetime="{end.isoformat()}">{fmt_day(end, lang, True, True)}</time>'
    same = start.month == end.month
    return (f'<time datetime="{start.isoformat()}">{fmt_day(start, lang, not same, True)}</time> – '
            f'<time datetime="{end.isoformat()}">{fmt_day(end, lang, True, True)}</time>')


def coverage(records, fixtures, lang, kind="all", city="", label="", team=""):
    """(html block, plain sentence for JSON-LD) for the records in scope: all of bars.json, one city or one team's clubs."""
    from generate_match_pages import ALIASES, all_matches  # lazy: generate_match_pages imports this module
    t = STATS_TX[lang]
    today = madrid_today()
    start, end = today, today + timedelta(days=6 - today.weekday())  # until Sunday
    now = datetime.now(ZoneInfo("UTC"))
    matches = [m for m in all_matches(fixtures) if m["date"] <= end.isoformat() and match_open(m, now)]
    playing = {ALIASES.get(m[s], m[s]) for m in matches for s in ("home", "away")}
    venues = group_venues(records)
    closed = {}
    for b in records:
        if b.get("closed"):
            closed.setdefault(b.get("venue") or b["id"], b)
    green = sum(1 for v in venues if any(
        (m["key"] in v["confirmedMatches"] or any(c["team"] in (ALIASES.get(m["home"], m["home"]), ALIASES.get(m["away"], m["away"])) for c in v["clubs"]))
        and not is_closed(closed.get(v["key"], {}), m["date"]) for m in matches))
    n_cities = len({v["city"] for v in venues if v["city"]})
    n_countries = count_countries(records)[0] if count_countries and (ROOT / "data" / "countries.json").exists() else None
    n_clubs = sum(1 for b in records if b.get("isPena"))
    items = []
    if kind == "team":
        items.append(f"{fmt_n(n_clubs, lang)} {club_word(team, True, lang)}")
    else:
        items.append(f"{fmt_n(len(venues), lang)} {t['venues']}")
    if kind != "city":
        items.append(f"{fmt_n(n_cities, lang)} {t['cities']}")
    if n_countries and kind != "city":
        items.append(f"{fmt_n(n_countries, lang)} {t['country'] if n_countries == 1 else t['countries']}")
    if kind != "team":
        items.append(f"{fmt_n(n_clubs, lang)} {t['clubs']}")
    if not matches:
        round_text = t["nomatch"]
    elif kind == "team" and team not in playing and not green:
        round_text = t["teamOff"].format(label=esc(label))
    else:
        round_text = t["green"].format(n=fmt_n(green, lang), s="" if green == 1 else "s", es="" if green == 1 else "es",
                                       of=t["ofOne"] if len(matches) == 1 else t["ofMany"].format(m=len(matches)))
    # City and team pages: confirmed against still to confirm, and the home map with both filters on (same text in mab.js › fillRound)
    see = ""
    if kind != "all" and green:
        if kind == "city" and len(venues) > green:  # a team's own clubs are always green when it plays
            round_text += ", " + t["pending"].format(p=fmt_n(len(venues) - green, lang))
        query = f"city={quote(records[0]['city'])}" if kind == "city" else f"team={quote(team)}"
        see = f' <a class="mab-seeround" href="{"/es" if lang == "es" else "/"}?{query}&amp;confirmed=week">{t["see"]}</a>.'
    head = t[kind].format(city=esc(city), label=esc(label))
    date_html = f'<time datetime="{today.isoformat()}">{fmt_day(today, lang)} {today.year}</time>'
    block = (f'\n  <section class="wrap" id="mab-stats">'
             f'\n    <p class="mab-stats" style="margin:0 0 12px;font-size:.95rem;line-height:1.5">'
             f'<strong>{head}</strong> ({t["data"].format(date=date_html)}): {" · ".join(items)}.'
             f' <span class="mab-round">{t["round"].format(range=round_range(start, end, lang))}: {round_text}.{see}</span></p>'
             f'\n  </section>')
    plain = html.unescape(re.sub(r"<[^>]+>", "", block.replace(see, "") if see else block)).strip()
    return block, plain


def with_stats(text, block, before):
    """Writes the coverage counter right before the first match of the regex `before` (or the footer if it is missing)."""
    text = STATS.sub("", text)
    m = before.search(text) or FOOTER.search(text)
    if not m:
        return text
    nl = text.rfind("\n", 0, m.start())
    return text[:nl] + block + text[nl:]


LINKS = re.compile(r'\n    <nav class="wrap foot-links" id="mab-links".*?</nav>', re.S)
FOOTER = re.compile(r'<footer[^>]*>')


# Guides linked from every footer (they had very few internal links)
GUIDES = {
    "fixtures": {"en": "This week's fixtures", "es": "Partidos de esta semana"},
    "this-week": {"en": "This week's big matches", "es": "Los grandes partidos de la semana"},
    "nfl-spain": {"en": "NFL in Spain", "es": "NFL en España"},
    "nfl-france": {"en": "NFL in France", "es": "NFL en Francia"},
    "nfl-germany": {"en": "NFL in Germany", "es": "NFL en Alemania"},
    "nfl-italy": {"en": "NFL in Italy", "es": "NFL en Italia"},
    "laliga-china": {"en": "LaLiga in China", "es": "LaLiga en China"},
    "india": {"en": "Football in India", "es": "Fútbol en la India"},
}


def az(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def cities_az(lang):
    """City pages in alphabetical order of their name in that language (accents ignored: Ámsterdam goes with the A)."""
    return sorted(CITY_PAGES.items(), key=lambda x: az(city_name(x[0], lang)))


CITY_MENU = re.compile(r'<div class="team-menu city-menu city-pick">.*?</div><!-- /city-menu -->', re.S)
CITY_EXPLORER = re.compile(r'<div class="city-pick" id="cities">.*?</div><!-- /cities -->', re.S)


def picker(lang, name, label, all_label, groups, names, link, list_class, pad):
    """Filter (radio buttons) + links by group. `groups`: [(key, items)], already in order; `link` writes one item."""
    groups = [(k, items) for k, items in groups if items]
    tab = lambda value, text, on="": f'{pad}  <label><input type="radio" name="{name}" value="{value}"{on} />{text}</label>'
    out = f'{pad}<div class="cont-tabs" role="radiogroup" aria-label="{label}">'
    out += tab("all", f"{all_label} ({sum(len(items) for _, items in groups)})", " checked")
    out += "".join(tab(k, f"{names[k][lang]} ({len(items)})") for k, items in groups) + f"{pad}</div>"
    for k, items in groups:
        out += (f'{pad}<div class="cont" data-cont="{k}">{pad}  <p class="cont-name">{names[k][lang]}</p>'
                f'{pad}  <div class="{list_class}">' + "".join(f"{pad}    {link(*x)}" for x in items) + f"{pad}  </div>{pad}</div>")
    return out


def city_picker(lang, name, link, list_class, pad):
    """City pages by continent, each one in alphabetical order."""
    left = set(CITY_PAGES) - {c for cities in CITY_CONTINENT.values() for c in cities}
    if left:
        raise SystemExit(f"CITY_CONTINENT: no continent for {', '.join(sorted(left))}")
    groups = [(k, [(c, p) for c, p in cities_az(lang) if c in CITY_CONTINENT.get(k, [])]) for k in CONTINENT_NAMES]
    return picker(lang, name, tx(lang, "continent"), tx(lang, "allCities"), groups, CONTINENT_NAMES, link, list_class, pad)


def team_picker(lang, name, link, list_class, pad):
    """Team pages by league, each one in alphabetical order of the short name."""
    left = set(TEAMS) - {t for teams in TEAM_LEAGUE.values() for t in teams}
    if left:
        raise SystemExit(f"TEAM_LEAGUE: no league for {', '.join(sorted(left))}")
    groups = [(k, sorted(((t, short) for t, short in TEAM_LEAGUE[k].items() if t in TEAMS), key=lambda x: az(x[1]))) for k in LEAGUE_NAMES]
    return picker(lang, name, tx(lang, "league"), tx(lang, "allTeams"), groups, LEAGUE_NAMES, link, list_class, pad)


def city_note(lang):
    return f'<p class="city-note">{tx(lang, "cityNote", n=CITY_MIN_VENUES)} <a href="{"/es" if lang == "es" else "/"}">{tx(lang, "cityNoteMap")}</a></p>'


def city_menu(lang):
    pad = "\n            "
    link = lambda city, page: f'<a href="{page}">{esc(city_name(city, lang))}</a>'
    return ('<div class="team-menu city-menu city-pick">' + city_picker(lang, "menu-continent", link, "cont-list", pad)
            + pad + city_note(lang) + "\n          </div><!-- /city-menu -->")


def city_explorer(lang):
    """Home explorer (#cities); render_home() fills in the counts afterwards."""
    pad = "\n      "
    link = lambda city, page: (f'<a class="xtile" href="{page}"><span class="xc-name">{esc(city_name(city, lang))}</span><span class="xc-meta">'
                               f'<span class="xc-n" data-count="city" data-key="{esc(city)}">0</span> <span data-i18n="venuesWord">{tx(lang, "venuesWord")}</span></span></a>')
    return ('<div class="city-pick" id="cities">' + pad + city_note(lang)
            + city_picker(lang, "explore-continent", link, "x-grid", pad) + "\n    </div><!-- /cities -->")


TEAMS_MENU = re.compile(r'<div class="team-menu city-menu club-menu city-pick">.*?</div><!-- /club-menu -->', re.S)
TEAMS_EXPLORER = re.compile(r'<div class="city-pick" id="teams">.*?</div><!-- /teams -->', re.S)


def team_menu(lang):
    link = lambda team, short: f'<a href="{team_page_file(TEAMS[team][0])}">{esc(short)}</a>'
    return ('<div class="team-menu city-menu club-menu city-pick">' + team_picker(lang, "menu-league", link, "cont-list", "\n            ")
            + "\n          </div><!-- /club-menu -->")


def team_explorer(lang):
    """Home explorer (#teams); render_home() fills in the counts afterwards."""
    link = lambda team, short: (f'<a class="xtile" href="{team_page_file(TEAMS[team][0])}"><span class="xc-name">{esc(TEAM_ES.get(team, TEAMS[team][1]) if lang == "es" else TEAMS[team][1])}</span><span class="xc-meta">'
                                f'<span class="xc-n" data-count="team" data-key="{esc(team)}">0</span> <span data-i18n="clubsWord">{tx(lang, "clubsWord")}</span></span></a>')
    return ('<div class="city-pick" id="teams">' + team_picker(lang, "explore-league", link, "x-grid", "\n      ")
            + "\n    </div><!-- /teams -->")


def header_menus():
    """Header menus (cities and teams) of every page, in the language of the page."""
    menus = {lang: (city_menu(lang), team_menu(lang)) for lang in ("en", "es")}
    for page in sorted(ROOT.glob("*.html")) + sorted((ROOT / "es").glob("*.html")):
        text = page.read_text(encoding="utf-8")
        cities, teams = menus[page_lang(text)]
        new = TEAMS_MENU.sub(lambda m: teams, CITY_MENU.sub(lambda m: cities, text))
        if new != text:
            page.write_text(new, encoding="utf-8")


# Teams with a plural name in Spanish ("de los San Francisco 49ers"): the shared texts say "del {label}" / "al {label}".
# Same rule in mab.js › plural()
ES_PLURAL = re.compile(r"\b(del|al|el|El) (San Francisco 49ers)( no juega\b)?")
PLURAL_ARTICLE = {"del": "de los", "al": "a los", "el": "los", "El": "Los"}


def plural_teams():
    for page in sorted((ROOT / "es").glob("*.html")):
        text = page.read_text(encoding="utf-8")
        new = ES_PLURAL.sub(lambda m: PLURAL_ARTICLE[m.group(1)] + " " + m.group(2) + (" no juegan" if m.group(3) else ""), text)
        if new != text:
            page.write_text(new, encoding="utf-8")


# Team-in-city pages with few supporters clubs that are linked from every footer as well
FOOT_ALSO = {"barca-in-madrid.html"}


def footer_links(team_city, lang):
    """Crawlable links to every city page, team page and the main team-in-city pages, written into each footer."""
    popular = sorted([x for x in team_city if not x.get("noindex")], key=lambda x: (-x["clubs"], x["page"]))
    popular = popular[:12] + [x for x in popular[12:] if x["page"] in FOOT_ALSO]
    labels = {t: lab for t, (_, lab) in TEAMS.items()}
    row = lambda title, links: (f'\n      <p><strong>{title}:</strong> '
                                + " · ".join(f'<a href="{href}">{esc(text)}</a>' for href, text in links) + "</p>")
    return ('\n    <nav class="wrap foot-links" id="mab-links" aria-label="Browse Match &amp; Bars">'
            + row(tx(lang, "footCities"), [(page, city_name(city, lang)) for city, page in cities_az(lang)])
            + row(tx(lang, "footTeams"), [(team_page_file(page), label) for page, label in TEAMS.values()])
            + row(tx(lang, "footWhere"), [(x["page"], tx(lang, "teamIn", label=labels.get(x["team"], x["team"]), city=city_name(x["city"], lang))) for x in popular])
            + row(tx(lang, "footGuides"), [(f"{slug}.html", GUIDES[slug][lang]) for slug in GUIDES])
            + f'\n      <p><a href="legal.html">{tx(lang, "legal")}</a></p>'
            + "\n    </nav>")


def with_links(text, links):
    text = LINKS.sub("", text)
    m = FOOTER.search(text)
    return text if not m else text[:m.end()] + links + text[m.end():]


HOME_GRID = re.compile(r'(<div class="grid" id="home-featured">)(.*?)(</div><!-- /home-featured -->)', re.S)
HOME_LD = re.compile(r'\n    <script type="application/ld\+json" id="mab-home-ld">.*?</script>', re.S)
HOME_COUNTS = re.compile(r'(<span class="xc-n" data-count="(city|team)" data-key="([^"]+)">)\d*(</span>)')
# Featured venues on the home page (what Google sees without JavaScript): the best venue of each city page
# plus the next biggest cities, HOME_FEATURED in all. The browser replaces them with the confirmed/nearest venues.
HOME_FEATURED = 12
HOME_EXPLORE = re.compile(r'<section class="wrap" id="explore">')
FB_MAIN = re.compile(r'<section class="wrap" id="for-bars">')


def home_featured(venues):
    today = date.today().isoformat()
    upcoming = lambda v: sum(1 for k in v["confirmedMatches"] if k[:10] >= today)
    score = lambda v: (not upcoming(v), v["kind"] == "pena" and not v["has_bar"], -upcoming(v), not v["web"], not v["instagram"],
                       not v["notes"], str(v["key"]))
    counts = Counter(v["city"] for v in venues)
    cities = list(CITY_PAGES) + [c for c, _ in sorted(counts.items(), key=lambda x: (-x[1], str(x[0]))) if c and c not in CITY_PAGES]
    picked = []
    for city in cities:
        pool = sorted([v for v in venues if v["city"] == city and v["name"] and v["lat"] is not None], key=score)
        if pool:
            picked.append(pool[0])
        if len(picked) >= HOME_FEATURED:
            break
    return picked


def render_home(text, bars, lang, stats):
    venues = group_venues(bars)
    text = with_stats(text, stats[0], HOME_EXPLORE)
    m = HOME_GRID.search(text)
    if m:
        items = home_featured(venues)
        text = text[:m.start(2)] + "".join(venue_card(v, lang) for v in items) + "\n    " + text[m.end(2):]
        ld = json_ld("Featured sports bars and supporters clubs" if lang == "en" else "Bares deportivos y peñas destacados", items, lang,
                     stats[1]).replace(
            '<script type="application/ld+json">', '<script type="application/ld+json" id="mab-home-ld">', 1)
        text = HOME_LD.sub("", text)
        m = HOME_GRID.search(text)
        text = text[:m.end()] + ld + text[m.end():]
    text = CITY_EXPLORER.sub(lambda m: city_explorer(lang), text)
    text = TEAMS_EXPLORER.sub(lambda m: team_explorer(lang), text)
    # Real counts of unique venues per city and supporters clubs per team in the explorer grid
    city_counts = Counter(v["city"] for v in venues)
    team_counts = Counter(c["team"] for v in venues for c in v["clubs"] if c["team"])
    return HOME_COUNTS.sub(lambda m: m.group(1) + str((city_counts if m.group(2) == "city" else team_counts).get(html.unescape(m.group(3)), 0)) + m.group(4), text)


def other_fans(team_city, team, city, lang):
    """Links to the indexable team-in-city pages of the other teams in the same city."""
    labels = {t: lab for t, (_, lab) in TEAMS.items()}
    pages = [x for x in team_city if x["city"] == city and x["team"] != team and not x.get("noindex")]
    if not pages:
        return ""
    return (f'\n    <p class="other-fans">{esc(tx(lang, "otherFans", city=city_name(city, lang)))}'
            + " · ".join(f'<a href="{x["page"]}">{esc(labels.get(x["team"], x["team"]))}</a>' for x in sorted(pages, key=lambda x: -x["clubs"])) + "</p>")


def page_lang(text):
    m = re.search(r'<html lang="([a-z]{2})', text)
    return "es" if m and m.group(1) == "es" else "en"


def main():
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    tc_file = ROOT / "data" / "team-city.json"
    team_city = json.loads(tc_file.read_text(encoding="utf-8")) if tc_file.exists() else []
    mp_file = ROOT / "data" / "match-pages.json"
    match_pages = json.loads(mp_file.read_text(encoding="utf-8")) if mp_file.exists() else []
    fixtures = json.loads((ROOT / "data" / "fixtures.json").read_text(encoding="utf-8"))
    fan_zones = json.loads((ROOT / "data" / "fan-zones.json").read_text(encoding="utf-8"))
    all_venues = group_venues(bars)
    foot = {lang: footer_links(team_city, lang) for lang in ("en", "es")}
    totals = {lang: coverage(bars, fixtures, lang) for lang in ("en", "es")}
    pages = sorted(ROOT.glob("*.html")) + sorted((ROOT / "es").glob("*.html"))
    for page in pages:
        if "base" in page.name or "patron" in page.name or page.name in ("admin-confirm.html", "legal.html"):
            continue
        text = page.read_text(encoding="utf-8")
        lang = page_lang(text)
        # The home already links every city, team and team-in-city page in its own sections: no footer block there
        linked = LINKS.sub("", text) if page.name == "index.html" else with_links(text, foot[lang])
        if linked != text:
            page.write_text(linked, encoding="utf-8")
            text = linked
        if page.name == "index.html":
            home = render_home(text, bars, lang, totals[lang])
            if home != text:
                page.write_text(home, encoding="utf-8")
                print(f"{page.relative_to(ROOT)}: featured venues and counts")
            continue
        if page.name == "for-bars.html":
            new = with_stats(text, totals[lang][0], FB_MAIN)
            if new != text:
                page.write_text(new, encoding="utf-8")
                print(f"{page.relative_to(ROOT)}: coverage counter")
            continue
        m = SECTION.search(text)
        if not m:
            continue
        attrs = dict(re.findall(r'data-([a-z]+)="([^"]*)"', m.group(2)))
        if "match" in attrs:
            entry = next((x for x in match_pages if x["page"] == page.name), None)
            if entry and lang == "en":
                new = with_answer(with_faq(text, faq_map(lang), lang), answer_match(entry, bars), lang)
                if new != text:
                    page.write_text(new, encoding="utf-8")
                    print(f"{page.relative_to(ROOT)}: answer + FAQ")
            continue
        if "city" in attrs and "team" in attrs:
            city, team = html.unescape(attrs["city"]), html.unescape(attrs["team"])
            label = html.unescape(attrs.get("label", team))
            cn, word = city_name(city, lang), club_word(team, True, lang)
            all_v = group_venues([b for b in bars if b.get("city") == city])
            club_keys = {b.get("venue") or b["id"] for b in bars if b.get("isPena") and b.get("team") == team and b.get("city") == city}
            clubs = [v for v in all_v if v["key"] in club_keys]
            others = [v for v in all_v if v["key"] not in club_keys]
            ref = next((v for v in clubs if v["lat"] is not None), None)
            others = order_venues(others, (ref["lat"], ref["lng"]) if ref else None)
            shown = sorted(others, key=lambda v: (not announced_team(v, match_pages, team), v["distance"]))[:OTHERS_SHOWN]
            all_link = CITY_PAGES.get(city) or ("/es?city=" if lang == "es" else "/?city=") + quote(city)
            cta = map_cta(lang, "teamCity", {"city": city, "team": team}, label=label, city=cn)
            inner = (match_links(match_pages, lambda x: x["city"] == city and team in x["teams"], False, lang)
                     + f'\n    <div class="section-head"><h2>{esc(tx(lang, "clubsOfIn", label=label, word=word, city=cn))}</h2><p>{len(clubs)}</p></div>'
                     f'\n    <div class="grid">' + "".join(venue_card(v, lang) for v in clubs) + "\n    </div>"
                     + (f'\n    <div class="section-head"><h2>{esc(tx(lang, "barsNear", label=label, city=cn))}</h2><p>{tx(lang, "xOfY", x=len(shown), y=len(others))}</p></div>'
                        f'\n    <div class="grid">' + "".join(venue_card(v, lang) for v in shown) + "\n    </div>"
                        + (f'\n    <p><a href="{esc(all_link)}">{esc(tx(lang, "seeAll", n=len(others), city=cn))}</a></p>' if len(others) > len(shown) else "")
                        if others else "")
                     + other_fans(team_city, team, city, lang)
                     + json_ld(tx(lang, "clubsOfIn", label=label, word=word, city=cn), clubs + shown, lang) + "\n  ")
            new = with_faq(text[:m.start(3)] + inner + text[m.end(3):], faq_team_city(team, label, city, clubs, shown, others, lang) + faq_map(lang), lang)
            new = with_answer(new, answer_team_city(team, label, city, clubs, others, lang), lang, cta)
            if new != text:
                page.write_text(new, encoding="utf-8")
                print(f"{page.relative_to(ROOT)}: {len(clubs)} + {len(others)}")
            continue
        if "city" in attrs:
            city = html.unescape(attrs["city"])
            cn = city_name(city, lang)
            items = order_venues(group_venues([b for b in bars if b.get("city") == city]))
            stats = coverage([b for b in bars if b.get("city") == city], fixtures, lang, "city", city=cn)
            title = esc(tx(lang, "allIn", city=cn))
            ld_name, city_page = tx(lang, "ldCity", city=cn), True
            links = [x for x in team_city if x["city"] == city]
            top_html = match_links(match_pages, lambda x: x["city"] == city, False, lang)
            links_html = (f'\n    <p>{esc(tx(lang, "whereTeamIn", city=cn))}'
                          + " · ".join(f'<a href="{x["page"]}">{esc(x["team"])}</a>' for x in links) + "</p>") if links else ""
        elif "team" in attrs:
            team = html.unescape(attrs["team"])
            label = html.unescape(attrs.get("label", team))
            word = club_word(team, True, lang)
            # One card per club on team pages (a shared bar can host clubs of other teams; those are not listed here)
            recs = [dict(b, venue=None, venueName=None) for b in bars if b.get("isPena") and b.get("team") == team]
            items = sorted(group_venues(recs), key=lambda v: (not v["featured"], str(v["city"])))
            stats = coverage(recs, fixtures, lang, "team", label=label, team=team)
            title = esc(tx(lang, "clubsOf", label=label, word=word))
            ld_name, city_page = tx(lang, "clubsOf", label=label, word=word), False
            links = [x for x in team_city if x["team"] == team]
            links_html = ""
            top_html = (f'\n    <h2>{esc(tx(lang, "inYourCity", label=label))}</h2>'
                        f'\n    <div class="filters">'
                        + "".join(f'<a class="chip" href="{x["page"]}">{esc(city_name(x["city"], lang))}</a>' for x in links) + "</div>") if links else ""
            top_html += match_links(match_pages, lambda x: team in x["teams"], True, lang)
        else:
            continue
        if not items:
            continue
        listing = (f'\n    <div class="section-head"><h2>{title}</h2><p>{len(items)}</p></div>'
                   f'\n    <div class="grid">' + "".join(venue_card(v, lang) for v in items) + "\n    </div>")
        # City pages: the list goes first (right under the map), then the match pages and team links
        cta = map_cta(lang, "city", {"city": city}, city=cn) if city_page else map_cta(lang, "team", {"team": team}, label=label)
        inner = ((listing + top_html) if city_page else (top_html + listing)) + links_html + json_ld(ld_name, items, lang, stats[1]) + "\n  "
        new = text[:m.start(3)] + inner + text[m.end(3):]
        if city_page:
            new = with_faq(new, faq_city(city, items, lang) + faq_map(lang), lang, city_guide(city, items, lang))
            new = with_zones(new, [z for z in fan_zones if z["city"] == city], all_venues, city, lang)
            new = with_answer(new, answer_city(city, items, lang), lang, cta)
        else:
            new = with_faq(new, faq_team(team, label, items, links, lang) + faq_map(lang), lang)
            new = with_team_zones(new, [z for z in fan_zones if team in z["teams"]], all_venues, label, lang)
            new = with_answer(new, answer_team(team, label, items, lang), lang, cta)
        new = with_stats(new, stats[0], SECTION)
        if new != text:
            page.write_text(new, encoding="utf-8")
            print(f"{page.relative_to(ROOT)}: {len(items)}")
    write_llms(bars, team_city, totals["en"][1])
    header_menus()
    plural_teams()
    canonical_links()
    sitemap_dates()


SITE = "https://www.matchandbars.com"
LLMS_MIN_CLUBS = 3
NOINDEX = re.compile(r'<meta name="robots" content="[^"]*noindex')


def write_llms(bars, team_city, figures):
    """/llms.txt: plain summary of Match & Bars for AI assistants and crawlers, with counts from data/bars.json only."""
    venues = group_venues(bars)
    cities = Counter(v["city"] for v in venues if v["city"])
    clubs = Counter(c["team"] for v in venues for c in v["clubs"] if c["team"])
    labels = {t: lab for t, (_, lab) in TEAMS.items()}
    url = lambda page: SITE + "/" + page.replace(".html", "")
    lines = [
        "# Match & Bars",
        "",
        "> Free directory of sports bars and supporters clubs (peñas) where fans watch live football, NFL, rugby and other sports,"
        " with an interactive map. Created in Barcelona in 2026. Not a TV schedule and not linked to any club, league or broadcaster."
        " It does have confirmed matches: supporters clubs of both teams, bars that announce the match on their website or"
        " social media, and weekly confirmations checked by Match & Bars show in green. Only the venues in grey (possible but"
        " not confirmed yet) need a check before you go.",
        "",
        f"{figures} Venues are counted once per physical bar; the figures come from the site's own data."
        f" English at {SITE}/ and Spanish at {SITE}/es.",
        "",
        "## How the map works",
        "",
        "- With no match selected, every venue is blue.",
        "- When a match is selected, confirmed venues turn green: the supporters clubs of both teams (always, announced or not),"
        " the bars that announced the match or confirmed it on Match & Bars, and the weekly confirmations checked by Match & Bars."
        " Every other venue turns grey: possible but not confirmed yet, so ask before you go.",
        "- Pins are placed on the venue's own building; a venue whose spot cannot be confirmed is left off the map.",
        f"- Bars confirm their venue and the matches they show at {SITE}/for-bars, with no account.",
        "",
        "## City guides",
        "",
    ]
    lines += [f"- [Sports bars in {city}]({url(page)}): {cities.get(city, 0)} venues" for city, page in CITY_PAGES.items()]
    lines += ["", "## Supporters clubs by team", ""]
    lines += [f"- [{label}]({url(team_page_file(page))}): {clubs.get(team, 0)} supporters clubs" for team, (page, label) in TEAMS.items()]
    # Short on purpose: only the team-in-city pages with most clubs (the sitemap has the rest), and never a noindex page
    good = sorted([x for x in team_city if not x.get("noindex") and x["clubs"] >= LLMS_MIN_CLUBS], key=lambda x: (-x["clubs"], x["page"]))
    if good:
        lines += ["", "## Where to watch your team in a city", ""]
        lines += [f"- [{labels.get(x['team'], x['team'])} in {x['city']}]({url(x['page'])}): {x['clubs']} supporters clubs" for x in good]
    lines += ["", "## Other pages", "",
              f"- [This week's fixtures]({SITE}/fixtures)",
              f"- [This week's big matches]({SITE}/this-week)"]
    lines += [f"- [{GUIDES[slug]['en']}]({SITE}/{slug})" for slug in GUIDES if slug not in ("fixtures", "this-week")
              and not NOINDEX.search((ROOT / f"{slug}.html").read_text(encoding="utf-8"))]
    lines += [f"- [For bars: confirm the matches you show]({SITE}/for-bars)",
              f"- [Legal notice, privacy, cookies and data sources]({SITE}/legal)",
              f"- [Sitemap]({SITE}/sitemap.xml)",
              "",
              "## Sources",
              "",
              "- Venues and supporters clubs: public guides, the clubs' own websites and social profiles, and the bars that confirm their details with us.",
              "- Neighbourhoods: OpenStreetMap contributors (ODbL).",
              "- Fixtures: public competition calendars and TheSportsDB, checked against the official websites.",
              "- Corrections or removals: hello@matchandbars.com",
              ""]
    out = "\n".join(lines)
    f = ROOT / "llms.txt"
    if not f.exists() or f.read_text(encoding="utf-8") != out:
        f.write_text(out, encoding="utf-8")
        print("llms.txt")


# ---------- Canonical internal links ----------
# Convention (see CLAUDE.md): https://www.matchandbars.com/{slug} without .html and without a trailing slash,
# home "/"; Spanish /es/{slug}, home "/es". vercel.json redirects the other forms (cleanUrls + trailingSlash: false).
# Every generator may write "barcelona.html" style links; this last pass rewrites them on every page.
PAGE_HREF = re.compile(r'(href=")(/?)(?:(es)/)?([a-z0-9][a-z0-9-]*)\.html((?:[?#][^"]*)?)(")')
ES_HOME = re.compile(r'(href=")/es/((?:[?#][^"]*)?)(")')
ES_HOME_URL = re.compile(r'(https://www\.matchandbars\.com/es)/(?=["<\s])')


def clean_href(lang, has_es, absolute, es_prefix, slug, rest):
    """Clean URL for a link to {slug}.html written on a page in `lang`."""
    to_es = es_prefix == "es" or (lang == "es" and not absolute and has_es(slug))
    if slug == "index":
        return ("/es" if to_es else "/") + rest
    return ("/es/" if to_es else "/") + slug + rest


def canonical_links():
    en = {p.stem for p in ROOT.glob("*.html")}
    es = {p.stem for p in (ROOT / "es").glob("*.html")}
    changed = 0
    for page in sorted(ROOT.glob("*.html")) + sorted((ROOT / "es").glob("*.html")):
        if "base" in page.name or "patron" in page.name:
            continue
        text = page.read_text(encoding="utf-8")
        lang = page_lang(text)

        def fix(m):
            slug = m.group(4)
            if slug not in en and slug not in es:
                return m.group(0)
            return m.group(1) + clean_href(lang, es.__contains__, m.group(2) == "/", m.group(3), slug, m.group(5)) + m.group(6)
        new = PAGE_HREF.sub(fix, text)
        new = ES_HOME.sub(lambda m: m.group(1) + "/es" + m.group(2) + m.group(3), new)
        new = ES_HOME_URL.sub(r"\1", new)
        if new != text:
            page.write_text(new, encoding="utf-8")
            changed += 1
    print(f"canonical links: {changed} pages updated")


# ---------- Sitemap dates ----------
# Google only trusts <lastmod> when it matches real changes. The date moves only when the main content of the page
# changes (title, description, text of the page), not with the daily counters, the menus or the footer.
PAGE_DATES = ROOT / "data" / "page-dates.json"
NOT_CONTENT = re.compile(r'<(script|style|header|nav|footer)\b.*?</\1>|<section id="mab-stats".*?</section>', re.S)


def content_hash(text):
    head = re.findall(r'<title>.*?</title>|<meta name="description"[^>]*>', text, re.S)
    body = re.sub(r"<[^>]+>", " ", NOT_CONTENT.sub(" ", text[text.find("<body"):]))
    return hashlib.sha1(" ".join(" ".join(head + [body]).split()).encode("utf-8")).hexdigest()[:12]


def sitemap_dates():
    f = ROOT / "sitemap.xml"
    known = json.loads(PAGE_DATES.read_text(encoding="utf-8")) if PAGE_DATES.exists() else {}
    today = madrid_today().isoformat()
    dates = {}

    def fix(m):
        path = m.group(2).replace(SITE, "").strip("/")
        page = ROOT / f"{'es/index' if path == 'es' else path or 'index'}.html"
        if not page.exists():
            return m.group(0)
        digest = content_hash(page.read_text(encoding="utf-8"))
        old = known.get("/" + path)
        dates["/" + path] = old if old and old[0] == digest else [digest, today]
        rest = re.sub(r"\s*<lastmod>[^<]*</lastmod>", "", m.group(3))
        return f"{m.group(1)}\n    <lastmod>{dates['/' + path][1]}</lastmod>{rest}"
    text = f.read_text(encoding="utf-8")
    new = re.sub(r"(<loc>([^<]*)</loc>)(.*?</url>)", fix, text, flags=re.S)
    if new != text:
        f.write_text(new, encoding="utf-8")
    PAGE_DATES.write_text("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(dates[k])}" for k in sorted(dates)) + "\n}\n", encoding="utf-8")
    print(f"sitemap dates: {sum(d[1] == today for d in dates.values())} of {len(dates)} pages changed today")


if __name__ == "__main__":
    main()
