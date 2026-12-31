#!/usr/bin/env python3
"""Rewrites the static match list of fixtures.html from data/fixtures.json.

Everything between the time zone note (<div class="tz-note" ...>) and the closing note
(<p style="margin-top:48px; ...>) is replaced: a "Highlights" section from "highlights" and one
section per competition, in SECTIONS order, then "More football" with any other competition
in the file. Times in data/fixtures.json are UTC; each match gets data-utc (the inline script
shows it in the visitor's time zone) and a Madrid-time fallback for visitors without JavaScript.

Run it from the repo root after changing data/fixtures.json:
    python3 tools/generate_fixtures_page.py
"""
import html
import json
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "fixtures.html"
START = '<div class="tz-note" id="tz-note">'
END = '<p style="margin-top:48px;'
FALLBACK_TZ = ZoneInfo("Europe/Madrid")

# Competition name in data/fixtures.json -> (section title, header class)
SECTIONS = [
    ("Champions League", "Champions League", "ucl-header"),
    ("Europa League", "Europa League", "uel-header"),
    ("Conference League", "Conference League", "uel-header"),
    ("Premier League", "Premier League", "pl-header"),
    ("Carabao Cup", "Carabao Cup", "pl-header"),
    ("FA Cup", "FA Cup", "pl-header"),
    ("Scottish Premiership", "Scottish Premiership", "pl-header"),
    ("La Liga", "La Liga", "laliga-header"),
    ("Copa del Rey", "Copa del Rey", "laliga-header"),
    ("Supercopa de España", "Supercopa de España", "laliga-header"),
    ("Liga Portugal", "Liga Portugal", "laliga-header"),
    ("Taça da Liga", "Taça da Liga", "laliga-header"),
    ("Serie A", "Serie A", "seriea-header"),
    ("Coppa Italia", "Coppa Italia", "seriea-header"),
    ("Supercoppa Italiana", "Supercoppa Italiana", "seriea-header"),
    ("Ligue 1", "Ligue 1", "ligue1-header"),
    ("Coupe de France", "Coupe de France", "ligue1-header"),
    ("Bundesliga", "Bundesliga", "bundes-header"),
    ("DFB-Pokal", "DFB-Pokal", "bundes-header"),
    ("NFL", "NFL", "nfl-header"),
    ("College Football Playoff", "College Football Playoff", "nfl-header"),
    ("NBA", "NBA", "nba-header"),
    ("Gallagher Premiership", "Gallagher Premiership", "rugby-header"),
    ("United Rugby Championship", "United Rugby Championship", "rugby-header"),
    ("Top 14", "Top 14", "rugby-header"),
    ("Rugby Champions Cup", "Rugby Champions Cup", "rugby-header"),
    ("Rugby Challenge Cup", "Rugby Challenge Cup", "rugby-header"),
    ("Six Nations", "Six Nations", "rugby-header"),
]
MORE = ("More football", "more-header")

# Team pages opened from the home map (?team=)
TEAM_PARAM = {"Barcelona": "barca", "Real Madrid": "madrid", "Liverpool": "liverpool"}


def ascii_fold(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def fixture_link(m, competition):
    utc = datetime.strptime(m["date"] + " " + m["time"], "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
    local = utc.astimezone(FALLBACK_TZ)
    label = local.strftime("%a ") + str(local.day) + local.strftime(" %b<br>%H:%M")
    name = f'{m["home"]} vs {m["away"]}'
    team = next((TEAM_PARAM[t] for t in (m["home"], m["away"]) if t in TEAM_PARAM), None)
    # Same key as the home match selector and places.js: ?match=fecha|local|visitante
    href = "/?" + (f"team={team}&amp;" if team else "") + "match=" + quote(f'{m["date"]}|{m["home"]}|{m["away"]}', safe="")
    return (
        f'      <a class="fixture" href="{href}"><div class="date" data-utc="{utc.strftime("%Y-%m-%dT%H:%M:%SZ")}">'
        f'{label}</div><div class="match"><strong>{html.escape(name, quote=False)}</strong>'
        f'<div class="comp">{html.escape(competition, quote=False)}</div></div></a>'
    )


def section(title, cls, rows):
    out = [
        f'    <div class="section-header {cls}">',
        f"      <h2>{html.escape(title, quote=False)}</h2>",
        "    </div>",
        '    <div class="fixtures">',
    ]
    out += rows
    out.append("    </div>")
    return "\n".join(out)


def by_time(m):
    return (m["date"], m["time"])


def main():
    data = json.loads((ROOT / "data" / "fixtures.json").read_text(encoding="utf-8"))
    comps = {c["name"]: c.get("matches", []) for c in data.get("competitions", [])}
    parts = []
    highlights = sorted(data.get("highlights", []), key=by_time)
    if highlights:
        parts.append(section("Highlights", "highlights-header", [fixture_link(m, m.get("competition", "")) for m in highlights]))
    known = set()
    for comp, title, cls in SECTIONS:
        known.add(comp)
        matches = sorted(comps.get(comp, []), key=by_time)
        if matches:
            parts.append(section(title, cls, [fixture_link(m, comp) for m in matches]))
    more = sorted(((m, name) for name, ms in comps.items() if name not in known for m in ms), key=lambda x: by_time(x[0]))
    if more:
        parts.append(section(MORE[0], MORE[1], [fixture_link(m, name) for m, name in more]))

    page = PAGE.read_text(encoding="utf-8")
    i = page.index(START)
    i = page.index("\n", i) + 1
    j = page.index(END, i)
    j = page.rindex("\n", 0, j) + 1
    new = page[:i] + "\n" + "\n\n".join(parts) + "\n\n" + page[j:]
    if new != page:
        PAGE.write_text(new, encoding="utf-8")
    total = sum(len(ms) for ms in comps.values())
    print(f"fixtures.html: {len(highlights)} highlights, {total} matches in {len(comps)} competitions")


if __name__ == "__main__":
    main()
