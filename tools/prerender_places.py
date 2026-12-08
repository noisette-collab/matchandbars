#!/usr/bin/env python3
"""Writes the bar and supporters-club lists into the HTML of city, team and team-in-city pages,
with links to the upcoming big-match pages (data/match-pages.json, from tools/generate_match_pages.py).
Big-match pages ({home}-vs-{away}-in-{city}.html) are written whole by their own script and skipped here.

places.js still renders the live version (map, matches, location button) in the
browser; this static copy is what search engines and visitors without JavaScript see.

Run it from the repo root after changing data/bars.json:
    python3 tools/prerender_places.py
"""
import html
import json
from collections import Counter
from datetime import date
import math
import re
from pathlib import Path

from club_terms import club_word
from urllib.parse import quote

from generate_team_city import CITY_TZ, HOME, TEAMS, VAGUE_ZONES, team_page_file, time_sentence

ROOT = Path(__file__).resolve().parent.parent

TEAM_PAGES = {
    "Barcelona": "barca.html", "Atlético Madrid": "atletico.html", "Real Madrid": "realmadrid.html",
    "Boca Juniors": "boca.html", "River Plate": "river.html", "Liverpool": "liverpool.html",
    "Manchester United": "manutd.html", "Bayern": "bayern.html", "Arsenal": "arsenal.html",
    "Everton": "everton.html", "Manchester City": "manchester-city.html",
}

# Other bars listed on a team-in-city page (the rest are on the city page)
OTHERS_SHOWN = 8
CITY_PAGES = {
    "Barcelona": "barcelona.html", "London": "london.html", "New York": "new-york.html", "Paris": "paris.html",
    "Madrid": "madrid.html", "Dublin": "dublin.html", "Berlin": "berlin.html", "Rome": "rome.html",
    "Amsterdam": "amsterdam.html", "Munich": "munich.html", "Lisbon": "lisbon.html",
    "Liverpool": "liverpool-city.html", "Manchester": "manchester.html",
}
SECTION = re.compile(r'(<section class="wrap" id="mab-places" (data-[^>]*)>)(.*?)(</section>)', re.S)


def km(a, b, c, d):
    p = math.pi / 180
    x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(x))


def announced_team(b, match_pages, team):
    """True when the bar has announced a match of the team that has a big-match page."""
    keys = {x["match"] for x in match_pages if team in x.get("teams", [])}
    return any(k in keys for k in b.get("confirmedMatches") or [])


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def has_coords(b):
    return isinstance(b.get("lat"), (int, float)) and isinstance(b.get("lng"), (int, float))


def maps_url(b):
    if str(b.get("maps", "")).startswith("https://"):
        return b["maps"]
    from urllib.parse import quote
    return "https://maps.google.com/?q=" + quote(f'{b.get("name", "")} {b.get("address", "")} {b.get("city", "")}')


# Boilerplate notes shared by hundreds of venues: not shown, they only repeat the same sentence on every card
GENERIC_NOTES = re.compile(r"^(Listed in public( [A-Za-z]+)? sports-bar guides|Reliable sports bar)\. Confirm the fixture with the venue\.$")


def card(b, city_page):
    # Only venues registered with Match & Bars ("featured": true in bars.json, none yet) are highlighted and listed first
    green = ' style="background:#c9f31d; color:#111; border:2px solid #111;"' if b.get("featured") else ""
    tick = ' <span style="color:#111; font-weight:800;">✓</span>' if b.get("featured") else ""
    meta = esc(b.get("city")) + (" · " + esc(b["address"]) if b.get("address") else "")
    if city_page and b.get("isPena") and b.get("team"):
        page = TEAM_PAGES.get(b["team"])
        label = esc(b["team"]) + " " + club_word(b["team"], False)
        extra = f'<p><a href="{page}">{label}</a></p>' if page else f"<p>{label}</p>"
    elif city_page and b.get("bestFor"):
        extra = f'<p>{esc(b["bestFor"])}</p>'
    elif not city_page and b.get("notes") and not GENERIC_NOTES.match(b["notes"]):
        extra = f'<p>{esc(b["notes"])}</p>'
    else:
        extra = ""
    ig = ""
    if b.get("instagram"):
        handle = str(b["instagram"]).replace("@", "")
        ig = f'<p style="margin:4px 0;"><a href="https://instagram.com/{esc(handle)}" target="_blank" rel="noopener">{esc(b["instagram"])}</a></p>'
    return (f'\n    <article class="card"{green}>\n      <h3>{esc(b.get("name"))}{tick}</h3>\n'
            f'      <p class="meta">{meta}</p>\n      {extra}{ig}\n'
            f'      <a class="maps" href="{esc(maps_url(b))}" target="_blank" rel="noopener">Map</a>\n    </article>')


def match_event(key):
    """SportsEvent for a match the venue has announced ("date|home|away")."""
    day, home, away = key.split("|")
    return {"@type": "SportsEvent", "name": f"{home} vs {away}", "startDate": day,
            "eventStatus": "https://schema.org/EventScheduled",
            "homeTeam": {"@type": "SportsTeam", "name": home}, "awayTeam": {"@type": "SportsTeam", "name": away}}


def json_ld(name, items):
    data = {
        "@context": "https://schema.org", "@type": "ItemList", "name": name, "numberOfItems": len(items),
        "itemListElement": [{
            "@type": "ListItem", "position": i + 1,
            "item": {k: v for k, v in {
                "@type": "BarOrPub", "name": b.get("name"),
                "address": {"@type": "PostalAddress", "streetAddress": b.get("address", ""), "addressLocality": b.get("city")},
                "geo": {"@type": "GeoCoordinates", "latitude": b["lat"], "longitude": b["lng"]} if has_coords(b) else None,
                "url": b["web"] if str(b.get("web", "")).startswith("https://") else None,
                "hasMap": maps_url(b),
                "sameAs": "https://instagram.com/" + str(b["instagram"]).replace("@", "") if b.get("instagram") else None,
                "event": [match_event(k) for k in b["confirmedMatches"]] if b.get("confirmedMatches") else None,
            }.items() if v is not None}
        } for i, b in enumerate(items[:100])],
    }
    return '\n    <script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def match_links(pages, keep, with_city):
    """Chips to the upcoming, indexable big-match pages that pass keep()."""
    from datetime import date
    today = date.today().isoformat()
    items = [x for x in pages if not x.get("noindex") and x["date"] >= today and keep(x)]
    if not items:
        return ""
    return ('\n    <h2>Big matches: where to watch</h2>\n    <div class="filters">'
            + "".join(f'<a class="chip" href="{x["page"]}">{esc(x["home"])} vs {esc(x["away"])}'
                      + (f" · {esc(x['city'])}" if with_city else "") + "</a>" for x in items) + "</div>")


FAQ = re.compile(r'\n  <section class="wrap" id="mab-faq">.*?</section>', re.S)


def join_names(names):
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def place(b):
    street = str(b.get("address") or "").split(",")[0].strip()
    return b.get("name", "") + (f" ({street})" if street and street.lower() != str(b.get("city", "")).lower() else "")


def faq_team_city(team, label, city, clubs, shown, others):
    qas = []
    if clubs:
        names = [place(b) for b in clubs[:3]] + ([f"{len(clubs) - 3} more"] if len(clubs) > 3 else [])
        qas.append((f"Where do {label} fans watch matches in {city}?",
                    (f"{label} fans in {city} meet at {names[0]}." if len(clubs) == 1 else
                     f"There are {len(clubs)} {label} {club_word(team)} in {city}: {join_names(names)}.")
                    + " Confirm the match with the club before you go."))
    if team in HOME and city in CITY_TZ:
        qas.append((f"What time are {label} matches in {city}?",
                    time_sentence(team, city).strip().replace("{label}", label)
                    + " Always confirm the kick-off time with the club or the bar."))
    football = [b["name"] for b in shown if "football" in (b.get("sports") or [])][:3]
    if football:
        qas.append((f"Which other bars in {city} show football?",
                    f"Near the {label} clubs you can also watch football at {join_names(football)}."
                    f" Match & Bars lists {len(others)} other sports bars in {city}."))
    return qas


def faq_city(city, items):
    qas = []
    clubs = [b for b in items if b.get("isPena")]
    qas.append((f"How many sports bars in {city} are on Match & Bars?",
                f"Match & Bars lists {len(items)} venues in {city}: {len(items) - len(clubs)} sports bars"
                f" and {len(clubs)} supporters clubs where fans meet to watch their team."))
    teams = Counter(b["team"] for b in clubs if b.get("team")).most_common(6)
    if teams:
        qas.append((f"Which teams have supporters clubs in {city}?",
                    f"In {city} there are supporters clubs of " + join_names([f"{t} ({n})" for t, n in teams])
                    + ". Each one meets at a bar to watch the matches."))
    zones = Counter(str(b.get("zone") or "").strip() for b in items
                    if str(b.get("zone") or "").strip() and str(b.get("zone")).strip().lower() not in VAGUE_ZONES
                    and str(b.get("zone")).strip().lower() != city.lower() and not re.search(r"\d|,", str(b.get("zone"))))
    top = [(z, n) for z, n in zones.most_common(3) if n >= 2]
    if top:
        qas.append((f"Which areas of {city} have the most sports bars?",
                    "The areas with the most venues on Match & Bars are "
                    + join_names([f"{z} ({n})" for z, n in top]) + "."))
    return qas


def faq_team(label, items, links, team=None):
    qas = []
    word = club_word(team)
    cities = Counter(b.get("city") for b in items if b.get("city"))
    qas.append((f"How many {label} {word} are on Match & Bars?",
                f"Match & Bars lists {len(items)} {label} {word} and meeting bars in {len(cities)} cities."
                " Each one is a group of fans that meets at a bar to watch the matches."))
    top = [(c, n) for c, n in cities.most_common(5) if n >= 2]
    if top:
        qas.append((f"Which cities have the most {label} {word}?",
                    "The cities with the most clubs are " + join_names([f"{c} ({n})" for c, n in top]) + "."))
    good = [x for x in links if not x.get("noindex")][:5]
    if good:
        qas.append((f"Where can I watch {label} with other fans?",
                    f"Match & Bars has a guide to the {label} {word} in "
                    + join_names([x["city"] for x in good]) + ", with addresses, a map and the next matches."))
    return qas


def city_table(city, items):
    rows = sorted([b for b in items if b.get("address")], key=lambda b: (not b.get("featured"), not b.get("isPena")))[:15]
    if not rows:
        return ""
    sport = lambda b: ", ".join((b.get("sports") or [])[:3])
    club = lambda b: f'{b["team"]} {club_word(b["team"], False)}' if b.get("isPena") and b.get("team") else "Sports bar"
    return (f'\n    <h2>{esc(city)} sports bars at a glance</h2>\n    <div style="overflow-x:auto;"><table class="glance">'
            '<thead><tr><th>Venue</th><th>Address</th><th>Shows</th><th>Type</th></tr></thead><tbody>'
            + "".join(f"<tr><td>{esc(b.get('name'))}</td><td>{esc(b.get('address'))}</td><td>{esc(sport(b))}</td><td>{esc(club(b))}</td></tr>" for b in rows)
            + "</tbody></table></div>")


def with_faq(text, qas, table=""):
    """Writes the FAQ section (visible questions + FAQPage JSON-LD) right after #mab-places."""
    text = FAQ.sub("", text)
    if not qas:
        return text
    data = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qas]}
    block = ('\n  <section class="wrap" id="mab-faq">' + table + '\n    <h2>Frequently asked questions</h2>'
             + "".join(f"\n    <h3>{esc(q)}</h3>\n    <p>{esc(a)}</p>" for q, a in qas)
             + '\n    <script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>\n  </section>")
    end = SECTION.search(text).end()
    return text[:end] + block + text[end:]


LINKS = re.compile(r'\n    <nav class="wrap foot-links" id="mab-links".*?</nav>', re.S)
FOOTER = re.compile(r'<footer[^>]*>')


def footer_links(team_city):
    """Crawlable links to every city page, team page and the main team-in-city pages, written into each footer."""
    popular = sorted([x for x in team_city if not x.get("noindex")], key=lambda x: (-x["clubs"], x["page"]))[:12]
    labels = {t: lab for t, (_, lab) in TEAMS.items()}
    row = lambda title, links: (f'\n      <p><strong>{title}:</strong> '
                                + " · ".join(f'<a href="{href}">{esc(text)}</a>' for href, text in links) + "</p>")
    return ('\n    <nav class="wrap foot-links" id="mab-links" aria-label="Browse Match &amp; Bars">'
            + row("Sports bars by city", [(page, city) for city, page in CITY_PAGES.items()])
            + row("Supporters clubs by team", [(team_page_file(page), label) for page, label in TEAMS.values()])
            + row("Where to watch your team", [(x["page"], f'{labels.get(x["team"], x["team"])} in {x["city"]}') for x in popular])
            + "\n    </nav>")


def with_links(text, links):
    text = LINKS.sub("", text)
    m = FOOTER.search(text)
    return text if not m else text[:m.end()] + links + text[m.end():]


HOME_GRID = re.compile(r'(<div class="grid" id="grid">)(.*?)(</div>\n    <p style="text-align:center; margin:-40px 0 48px;"><button type="button" id="dir-more")', re.S)
HOME_LD = re.compile(r'\n    <script type="application/ld\+json" id="mab-home-ld">.*?</script>', re.S)
# Featured venues on the home page (what Google sees without JavaScript): the best bar of each city page
# plus the next biggest cities, HOME_FEATURED in all. app.js replaces them with the nearest venues on load.
HOME_FEATURED = 18


def home_featured(bars):
    today = date.today().isoformat()
    upcoming = lambda b: sum(1 for k in b.get("confirmedMatches") or [] if k[:10] >= today)
    score = lambda b: (not upcoming(b), bool(b.get("isPena")), -upcoming(b), not str(b.get("web", "")).startswith("https://"), not b.get("instagram"),
                       not (b.get("notes") and not GENERIC_NOTES.match(b["notes"])), str(b.get("id")))
    counts = {}
    for b in bars:
        counts[b.get("city")] = counts.get(b.get("city"), 0) + 1
    cities = list(CITY_PAGES) + [c for c, _ in sorted(counts.items(), key=lambda x: (-x[1], str(x[0]))) if c and c not in CITY_PAGES]
    picked = []
    for city in cities:
        pool = sorted([b for b in bars if b.get("city") == city and b.get("name") and has_coords(b)], key=score)
        if pool:
            picked.append(pool[0])
        if len(picked) >= HOME_FEATURED:
            break
    return picked


def render_home(text, bars):
    m = HOME_GRID.search(text)
    if not m:
        return text
    items = home_featured(bars)
    grid = "".join(card(b, True) for b in items) + "\n    "
    text = text[:m.start(2)] + grid + text[m.end(2):]
    ld = json_ld("Featured sports bars and supporters clubs", items).replace(
        '<script type="application/ld+json">', '<script type="application/ld+json" id="mab-home-ld">', 1)
    text = HOME_LD.sub("", text)
    m = HOME_GRID.search(text)
    end = text.index("</p>", m.end()) + len("</p>")
    return text[:end] + ld + text[end:]


def main():
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    tc_file = ROOT / "data" / "team-city.json"
    team_city = json.loads(tc_file.read_text(encoding="utf-8")) if tc_file.exists() else []
    mp_file = ROOT / "data" / "match-pages.json"
    match_pages = json.loads(mp_file.read_text(encoding="utf-8")) if mp_file.exists() else []
    foot_html = footer_links(team_city)
    for page in sorted(ROOT.glob("*.html")):
        if "base" in page.name or "patron" in page.name:
            continue
        text = page.read_text(encoding="utf-8")
        # The home already links every city, team and team-in-city page in its own sections: no footer block there
        linked = LINKS.sub("", text) if page.name == "index.html" else with_links(text, foot_html)
        if linked != text:
            page.write_text(linked, encoding="utf-8")
            text = linked
        if page.name == "index.html":
            home = render_home(text, bars)
            if home != text:
                page.write_text(home, encoding="utf-8")
                print("index.html: featured venues")
            continue
        m = SECTION.search(text)
        if not m:
            continue
        attrs = dict(re.findall(r'data-([a-z]+)="([^"]*)"', m.group(2)))
        if "match" in attrs:
            continue
        if "city" in attrs and "team" in attrs:
            city, team = html.unescape(attrs["city"]), html.unescape(attrs["team"])
            label = html.unescape(attrs.get("label", team))
            clubs = sorted([b for b in bars if b.get("isPena") and b.get("team") == team and b.get("city") == city],
                           key=lambda b: not b.get("featured"))
            others = [b for b in bars if b.get("city") == city and not (b.get("isPena") and b.get("team") == team)]
            ref = next((b for b in clubs if has_coords(b)), None)
            near = lambda b: km(ref["lat"], ref["lng"], b["lat"], b["lng"]) if ref and has_coords(b) else 9999
            shown = sorted(others, key=lambda b: (not announced_team(b, match_pages, team), near(b)))[:OTHERS_SHOWN]
            all_link = CITY_PAGES.get(city) or "/?city=" + quote(city)
            inner = (match_links(match_pages, lambda x: x["city"] == city and team in x["teams"], False)
                     + f'\n    <div class="section-head"><h2>{esc(label)} {club_word(team)} in {esc(city)}</h2><p>{len(clubs)}</p></div>'
                     f'\n    <div class="grid">' + "".join(card(b, False) for b in clubs) + "\n    </div>"
                     + (f'\n    <div class="section-head"><h2>Sports bars near the {esc(label)} clubs in {esc(city)}</h2><p>{len(shown)} of {len(others)}</p></div>'
                        f'\n    <div class="grid">' + "".join(card(b, True) for b in shown) + "\n    </div>"
                        + (f'\n    <p><a href="{esc(all_link)}">See all {len(others)} sports bars in {esc(city)}</a></p>' if len(others) > len(shown) else "")
                        if others else "")
                     + json_ld(f"{label} {club_word(team)} in {city}", clubs + shown) + "\n  ")
            new = with_faq(text[:m.start(3)] + inner + text[m.end(3):], faq_team_city(team, label, city, clubs, shown, others))
            if new != text:
                page.write_text(new, encoding="utf-8")
                print(f"{page.name}: {len(clubs)} + {len(others)}")
            continue
        if "city" in attrs:
            city = html.unescape(attrs["city"])
            items = sorted([b for b in bars if b.get("city") == city],
                           key=lambda b: (not b.get("featured"), not b.get("isPena")))
            title = f"All sports bars and supporters clubs in {esc(city)}"
            ld_name, city_page = f"Sports bars in {city}", True
            links = [x for x in team_city if x["city"] == city]
            top_html = match_links(match_pages, lambda x: x["city"] == city, False)
            links_html = (f'\n    <p>Where to watch your team in {esc(city)}: '
                          + " · ".join(f'<a href="{x["page"]}">{esc(x["team"])}</a>' for x in links) + "</p>") if links else ""
        elif "team" in attrs:
            team = html.unescape(attrs["team"])
            label = html.unescape(attrs.get("label", team))
            items = sorted([b for b in bars if b.get("isPena") and b.get("team") == team],
                           key=lambda b: (not b.get("featured"), str(b.get("city"))))
            title = f"{esc(label)} {club_word(team)}"
            ld_name, city_page = f"{label} {club_word(team)}", False
            links = [x for x in team_city if x["team"] == team]
            links_html = ""
            top_html = (f'\n    <h2>Where to watch {esc(label)} in your city</h2>'
                        f'\n    <div class="filters">'
                        + "".join(f'<a class="chip" href="{x["page"]}">{esc(x["city"])}</a>' for x in links) + "</div>") if links else ""
            top_html += match_links(match_pages, lambda x: team in x["teams"], True)
        else:
            continue
        if not items:
            continue
        listing = (f'\n    <div class="section-head"><h2>{title}</h2><p>{len(items)}</p></div>'
                   f'\n    <div class="grid">' + "".join(card(b, city_page) for b in items) + "\n    </div>")
        # City pages: the list goes first (right under the map), then the match pages and team links
        inner = ((listing + top_html) if city_page else (top_html + listing)) + links_html + json_ld(ld_name, items) + "\n  "
        new = text[:m.start(3)] + inner + text[m.end(3):]
        if city_page:
            new = with_faq(new, faq_city(city, items), city_table(city, items))
        else:
            new = with_faq(new, faq_team(label, items, links, team))
        if new != text:
            page.write_text(new, encoding="utf-8")
            print(f"{page.name}: {len(items)}")


if __name__ == "__main__":
    main()
