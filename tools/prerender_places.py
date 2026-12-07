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
import re
from pathlib import Path

from club_terms import club_word

ROOT = Path(__file__).resolve().parent.parent

TEAM_PAGES = {
    "Barcelona": "barca.html", "Atlético Madrid": "atletico.html", "Real Madrid": "realmadrid.html",
    "Boca Juniors": "boca.html", "River Plate": "river.html", "Liverpool": "liverpool.html",
    "Manchester United": "manutd.html", "Bayern": "bayern.html", "Arsenal": "arsenal.html",
    "Everton": "everton.html", "Manchester City": "mancity.html",
}

SECTION = re.compile(r'(<section class="wrap" id="mab-places" (data-[^>]*)>)(.*?)(</section>)', re.S)


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def has_coords(b):
    return isinstance(b.get("lat"), (int, float)) and isinstance(b.get("lng"), (int, float))


def maps_url(b):
    if str(b.get("maps", "")).startswith("https://"):
        return b["maps"]
    from urllib.parse import quote
    return "https://maps.google.com/?q=" + quote(f'{b.get("name", "")} {b.get("address", "")} {b.get("city", "")}')


def card(b, city_page):
    green = ' style="background:#c9f31d; color:#111; border:2px solid #111;"' if b.get("community") else ""
    tick = ' <span style="color:#111; font-weight:800;">✓</span>' if b.get("community") else ""
    meta = esc(b.get("city")) + (" · " + esc(b["address"]) if b.get("address") else "")
    if city_page and b.get("isPena") and b.get("team"):
        page = TEAM_PAGES.get(b["team"])
        label = esc(b["team"]) + " " + club_word(b["team"], False)
        extra = f'<p><a href="{page}">{label}</a></p>' if page else f"<p>{label}</p>"
    elif city_page and b.get("bestFor"):
        extra = f'<p>{esc(b["bestFor"])}</p>'
    elif not city_page and b.get("notes"):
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


def main():
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    tc_file = ROOT / "data" / "team-city.json"
    team_city = json.loads(tc_file.read_text(encoding="utf-8")) if tc_file.exists() else []
    mp_file = ROOT / "data" / "match-pages.json"
    match_pages = json.loads(mp_file.read_text(encoding="utf-8")) if mp_file.exists() else []
    for page in sorted(ROOT.glob("*.html")):
        if "base" in page.name or "patron" in page.name:
            continue
        text = page.read_text(encoding="utf-8")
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
                           key=lambda b: not b.get("community"))
            others = sorted([b for b in bars if b.get("city") == city and not (b.get("isPena") and b.get("team") == team)],
                            key=lambda b: (not b.get("community"), bool(b.get("isPena"))))
            inner = (match_links(match_pages, lambda x: x["city"] == city and team in x["teams"], False)
                     + f'\n    <div class="section-head"><h2>{esc(label)} {club_word(team)} in {esc(city)}</h2><p>{len(clubs)}</p></div>'
                     f'\n    <div class="grid">' + "".join(card(b, False) for b in clubs) + "\n    </div>"
                     + (f'\n    <div class="section-head"><h2>Other sports bars in {esc(city)}</h2><p>{len(others)}</p></div>'
                        f'\n    <div class="grid">' + "".join(card(b, True) for b in others) + "\n    </div>" if others else "")
                     + json_ld(f"{label} {club_word(team)} in {city}", clubs + others) + "\n  ")
            new = text[:m.start(3)] + inner + text[m.end(3):]
            if new != text:
                page.write_text(new, encoding="utf-8")
                print(f"{page.name}: {len(clubs)} + {len(others)}")
            continue
        if "city" in attrs:
            city = html.unescape(attrs["city"])
            items = sorted([b for b in bars if b.get("city") == city],
                           key=lambda b: (not b.get("community"), not b.get("isPena")))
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
                           key=lambda b: (not b.get("community"), str(b.get("city"))))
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
        inner = (top_html + f'\n    <div class="section-head"><h2>{title}</h2><p>{len(items)}</p></div>'
                 f'\n    <div class="grid">' + "".join(card(b, city_page) for b in items) + "\n    </div>"
                 + links_html + json_ld(ld_name, items) + "\n  ")
        new = text[:m.start(3)] + inner + text[m.end(3):]
        if new != text:
            page.write_text(new, encoding="utf-8")
            print(f"{page.name}: {len(items)}")


if __name__ == "__main__":
    main()
