#!/usr/bin/env python3
"""Confirms matches for bars that publish their TV schedule on their own website.

Reads data/bar-sources.json (bar id, parser, time zone and the schedule URLs), downloads each
page, extracts the matches it lists (date, local kick-off time, home, away) and looks each one up
in data/fixtures.json (times in UTC). A listing is confirmed only when both teams match a fixture
and the kick-off is within MAX_DIFF_MIN minutes; then the fixture key "date|home|away" (the same
key the match selector uses) is added to the bar's "confirmedMatches" in data/bars.json. Nothing is
ever removed, and listings that do not match a fixture (other sports, matches missing from
data/fixtures.json, "Red Zone"...) are only reported.

Parsers:
  text      Plain text schedules: a day heading ("Saturday 19th December", "Sunday, December 20th:")
            followed by lines like "21h Barça v Real Sociedad", "Barcelona vs Real Sociedad @ 21:00",
            "Hull vs. Liverpool / 18:30" (Kennedy's) or "Leeds v Fulham 16:00" (O'Reilly's).
  belushis  Belushi's fixture cards (date "19 Dec", time, two team names). The page only carries
            the current day, so it is meant to run every day.
  cards     Match cards: a date line ("21 DEC", "Fri 25 Dec") and a time line ("21:00") with the
            "Home vs Away" line just before (Temple Bar, followed by the venues that show it) or just
            after (Dubliners). With "venue" in the source, only cards whose surrounding lines name it
            are kept (one website, several bars).
  fanzo     The Fanzo widget feed that many UK pubs embed (JSON, UTC times; use "tz": "UTC").
  events_array  A JavaScript list ['2026-12-21', '21:00', 'LaLiga — Home vs Away', 'football'] (NEXO 27).
  dnb       Dave & Buster's sports schedule (JSON per location, local times; "tz" = the location's
            time zone). Only soccer, NFL, college football, NBA and rugby are kept. URLs may use {start} and {end}
            (MM/DD/YYYY, today and today + 7 days).
  matchpint The Matchpint list that Mitchells & Butlers pubs embed (O'Neill's):
            fanzo.verseapps.co.uk/matchpint/?bun={unit}, JSON with UK local times ("tz": "Europe/London").
  triples   Weekday headings with only the day number ("Saturday 26") followed by one line per
            match: home, time ("16 00" or "16:00"), away (Paddy Reilly's). If the weekday and the day
            number disagree (a typo like "Sunday 28"), the date next to it with that weekday wins.
  goal      GOAL Bern: "Dienstag 22.12.2026", then "21:00 Bar" (time and screen) and the teams on
            two lines: "Inter Mailand", ": Lazio Rom".
  germanlist  The Lion: "Dienstag, 8. Dezember", "Um 21:00 Uhr", then "Home x Away" lines.
  mycalendar  WordPress "My Calendar" event lists (Michael Collins): an event title ("ASTON VILLA V
            LEEDS UTD") followed by its date ("December 26, 2026") and time ("4:00 pm").
  sportsyear  The Sportsyear calendar widget (Crown Perth): api.sportsyear.com.au/v1/fixtures/search
            with inCalendars={hash} and {from_iso}/{to_iso} (YYYY-MM-DD, today and today + 7 days); UTC
            times ("tz": "UTC").
  datetable  Rows of five cells: "26.12.2026", "13:30", "Football", "Home v Away", competition (Ma Nolan's).
  fanzofeed  The Fanzo cards that The Four Monkeys prints on its own page: "26 décembre 2026", "17h30",
            "Home vs Away". Its times are UTC, not local ("tz": "UTC").
  jsonld    schema.org Event objects in the page (O'Kellys, Freiburg; Kilian's and Ned Kelly's,
            Munich): "Home v Away" or "Away @ Home". In the two Munich bars the start is the booking
            time, hours before the kick-off, so they set "max_diff_min" (instead of MAX_DIFF_MIN).
  spielplan  Stadion an der Schleißheimer Straße: "Samstag 09.01.", then "15.30 Uhr, Bundesliga:
            Frankfurt-Schalke und Köln-Freiburg".
  wildrover Wild Rover (Barcelona): the two JSON feeds behind "This week's matches" on its website
            (UTC times, "tz": "UTC"). The feeds are filled automatically, so only matches that kick off
            during its opening hours count, the ones its website highlights.
  semana    The Irish Rover (Madrid): "MARTES 29" or "VIERNES 1 de ENERO", then "Home v Away - 20:30".
  mybar     My Bar (Barcelona): "Home VS Away", "29 DIC", "20:30" and the venue. Only the next match day.
  blocks    Flaherty's (Barcelona), a public Google Doc: a day heading, "16.oo Premier League" and the
            "Home v Away" lines that share that time.
  daylist   Bar 43 (New York): "Tuesday, Dec 29", then "3:15 PM", "Home vs Away" and the competition.

Usage, from the repo root:
    python3 tools/bar_schedules.py              # updates data/bars.json
    python3 tools/bar_schedules.py --dry-run    # only prints what it would confirm
    python3 tools/bar_schedules.py --report r.md
Then run the usual pipeline: generate_team_city.py → generate_match_pages.py → build_es.py →
prerender_places.py.
"""
import argparse
import difflib
import html
import json
import re
import sys
import unicodedata
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
MAX_DIFF_MIN = 20
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Safari/605.1.15")

MONTHS = {m: i + 1 for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
WEEKDAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday"
MONTH_RE = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?"

# Names bars use → name in data/fixtures.json (after norm()).
ALIASES = {
    "barca": "barcelona", "barcelone": "barcelona", "lou rugby": "lyon ou", "toulouse": "stade toulousain", "fc barcelona": "barcelona", "barcelona fc": "barcelona",
    "man city": "manchester city", "man utd": "manchester united", "man united": "manchester united",
    "man u": "manchester united", "spurs": "tottenham", "wolves": "wolverhampton",
    "atleti": "atletico madrid", "atletico": "atletico madrid", "real betis": "betis",
    "psg": "paris saint germain", "inter milan": "inter", "bayern munich": "bayern",
    "rc deportivo": "deportivo", "deportivo la coruna": "deportivo", "sociedad": "real sociedad",
    "forest": "nottingham forest", "notham forest": "nottingham forest",
    "a club": "athletic club", "r betis": "betis", "a villa": "aston villa", "c palace": "crystal palace",
    "n forest": "nottingham forest", "notts forest": "nottingham forest",
    "inter mailand": "inter", "lazio rom": "lazio", "internazionale": "inter",
    "hsv": "hamburger sv", "gladbach": "borussia monchengladbach", "b monchengladbach": "borussia monchengladbach",
    "b mgladbach": "borussia monchengladbach", "b munchen": "bayern", "bayern munchen": "bayern", "manchester utd": "manchester united",
    "ath bilbao": "athletic club", "athletic bilbao": "athletic club", "bilbao": "athletic club",
}
# Words that never identify a team on their own.
STOP = {"fc", "cf", "afc", "sc", "ac", "cd", "rc", "ud", "sd", "club", "de", "the", "real", "city",
        "united", "athletic", "atletico", "sporting", "town", "rovers", "county"}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return ALIASES.get(s, s)


def tokens(s):
    return [t for t in norm(s).split() if t not in STOP and len(t) >= 3]


def same_team(bar_name, fx_name):
    a, b = norm(bar_name), norm(fx_name)
    if a == b:
        return 1.0
    if re.search(r"\b%s\b" % re.escape(a), b) or re.search(r"\b%s\b" % re.escape(b), a):
        return 0.9
    best = 0.0
    for x in tokens(bar_name):
        for y in tokens(fx_name):
            r = difflib.SequenceMatcher(None, x, y).ratio()
            if r >= 0.85 and min(len(x), len(y)) >= 4:
                best = max(best, 0.6 + 0.2 * r)
    return best


def fetch(url):
    if url in _PAGES:
        return _PAGES[url]
    req = urllib.request.Request(url, headers={
        "User-Agent": UA, "Accept": "text/html,application/xhtml+xml,application/json",
        "Accept-Language": "en-GB,en;q=0.9"})
    with urllib.request.urlopen(req, timeout=40) as r:
        raw = r.read()
    try:
        _PAGES[url] = raw.decode("utf-8")
    except UnicodeDecodeError:  # Dave & Buster's serves ISO-8859-1
        _PAGES[url] = raw.decode("iso-8859-1")
    return _PAGES[url]


def page_lines(page):
    page = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", page)
    page = re.sub(r"(?i)<br\s*/?>|</(p|div|li|h[1-6]|tr|blockquote)>", "\n", page)
    text = html.unescape(re.sub(r"<[^>]+>", " ", page)).replace("\u200d", "")
    out = []
    for line in text.split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if not line:
            continue
        # A line holding only emojis/symbols belongs to the next one ("⚽️" then "21h Home v Away").
        if out and not re.search(r"[A-Za-z0-9]", out[-1]):
            line = out.pop() + " " + line
        out.append(line)
    return out


def guess_year(month, day, today):
    for y in (today.year, today.year + 1, today.year - 1):
        try:
            d = date(y, month, day)
        except ValueError:
            continue
        if abs((d - today).days) <= 180:
            return d
    return None


def day_heading(line, today):
    low = line.lower()
    m = re.match(r"^(?:%s),?\s+(?:(\d{1,2})(?:st|nd|rd|th|\.)?\s+%s|%s\s+(\d{1,2})(?:\s?(?:st|nd|rd|th))?)\s*:?$"
                 % (WEEKDAYS, MONTH_RE, MONTH_RE), low)
    if not m:
        return None
    if m.group(1):
        day, mon = int(m.group(1)), m.group(2)
    else:
        mon, day = m.group(3), int(m.group(4))
    return guess_year(MONTHS[mon[:3]], day, today)


def clean_time(t):
    t = t.lower().replace("h", ":").replace(".", ":")
    hh, _, mm = t.partition(":")
    return "%02d:%02d" % (int(hh), int(mm or 0))


TIME = r"(\d{1,2}(?:[:.]\d{2}|h\d{0,2}))"
LINE_A = re.compile(r"^\W*%s\s+(?:[–-]\s+(?:[A-Z0-9]{2,4}\s+[–-]\s+)?)?(.+?)\s+(?:v|vs|-)\.?\s+(.+?)\s*$" % TIME, re.I)   # 21h Home v Away, 21:00 – PL – Home vs Away
LINE_B = re.compile(r"^\W*(.+?)\s+(?:v|vs)\.?\s+(.+?)(?:\s*(?:@|-|–|/)\s*|\s+)%s\s*$" % TIME, re.I)  # Home vs Away @ 21:00, / 21:00 or 21:00


def parse_text(page, today):
    items, current = [], None
    for line in page_lines(page):
        d = day_heading(line, today) or weekday_day(line, today)
        if d:
            current = d
            continue
        if not current:
            continue
        m = LINE_A.match(line)
        if m:
            items.append((current, clean_time(m.group(1)), m.group(2), m.group(3), line))
            continue
        m = LINE_B.match(line)
        if m:
            items.append((current, clean_time(m.group(3)), m.group(1), m.group(2), line))
    return items


def parse_belushis(page, today):
    items = []
    for card in re.split(r'class="fixtures__item"', page)[1:]:
        dm = re.search(r'fixtures__item-date[^>]*>\s*<span>\s*(\d{1,2})\s+([A-Za-z]{3})[^<]*</span>\s*<span>\s*(\d{1,2}:\d{2})', card)
        teams = [html.unescape(t).strip() for t in re.findall(r'fixtures__item-team-name[^>]*>\s*([^<]+?)\s*<', card)]
        if not dm or len(teams) != 2:
            continue
        mon = MONTHS.get(dm.group(2).lower()[:3])
        d = guess_year(mon, int(dm.group(1)), today) if mon else None
        if d:
            items.append((d, dm.group(3), teams[0], teams[1], "%s %s v %s" % (d, dm.group(3), " v ".join(teams))))
    return items


def parse_cards(page, today):
    lines, items = page_lines(page), []
    vs = re.compile(r"^(.+?)\s+vs\.?\s+(.+)$", re.I)
    for i in range(len(lines) - 1):
        dm = re.match(r"^(?:(?:%s)[a-z]*\.?,?\s+)?(\d{1,2})\s+%s$" % ("mon|tue|wed|thu|fri|sat|sun", MONTH_RE), lines[i].lower())
        tm = re.match(r"^(\d{1,2}:\d{2})$", lines[i + 1])
        if not (dm and tm):
            continue
        m = vs.match(lines[i - 1]) if i > 0 else None          # Temple Bar: title, date, time, venues
        if not m and i + 2 < len(lines):
            m = vs.match(lines[i + 2])                          # Dubliners: date, time, title
        d = guess_year(MONTHS[dm.group(2)[:3]], int(dm.group(1)), today)
        if m and d:
            around = " ".join(lines[max(0, i - 1):i + 4])
            items.append((d, tm.group(1), m.group(1), m.group(2), around))
    return items


def parse_events_array(page, today):
    """NEXO 27: a JavaScript list of ['YYYY-MM-DD', 'HH:MM', 'Competition — Home vs Away', 'sport']."""
    items = []
    for d, t, title, sport in re.findall(r"\[\s*'(\d{4}-\d\d-\d\d)'\s*,\s*'(\d{1,2}:\d\d)'\s*,\s*'([^']*)'\s*,\s*'(\w+)'\s*\]", page):
        m = re.match(r"^(?:.*?\s[—–-]\s)?(.+?)\s+vs\.?\s+(.+)$", html.unescape(title), re.I)
        if m:
            items.append((date.fromisoformat(d), clean_time(t), m.group(1), m.group(2), title))
    return items


def parse_fanzo(page, today):
    """Fanzo/Matchpint widget feed (external-service.fanzo.com/venues/{id}/fixture/widget-json).
    Times are UTC, so the source must use "tz": "UTC"."""
    items = []
    for e in json.loads(page).get("result", []):
        if not (e.get("venueEvent") or {}).get("active", True):
            continue
        m = re.match(r"^(.+?)\s+vs\.?\s+(.+)$", e.get("name") or "", re.I)
        ko = datetime.fromisoformat(e.get("startTimeUtc", "").replace("Z", "+00:00")) if e.get("startTimeUtc") else None
        if m and ko:
            ko = ko.astimezone(timezone.utc)
            items.append((ko.date(), ko.strftime("%H:%M"), m.group(1), m.group(2), e["name"]))
    return items


def parse_dnb(page, today):
    """Dave & Buster's: datadetails.json?mode=sports&entityId=…&startDate=MM/DD/YYYY&endDate=…
    Times are the location's local time ("7:15 pm"). Keeps soccer, NFL, college football, NBA and rugby only."""
    items = []
    for e in json.loads(page).get("sportsList") or []:
        sport, cat = (e.get("sport") or "").lower(), (e.get("category") or "").lower()
        if not (sport == "soccer" or "rugby" in sport or cat in ("nfl", "ncaa football", "nba")):
            continue
        m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})$", e.get("date") or "")
        tm = re.match(r"^(\d{1,2}):(\d\d)\s*([ap])m$", (e.get("time") or "").strip(), re.I)
        if not (m and tm and e.get("homeTeam") and e.get("visitingTeam")):
            continue
        hh = int(tm.group(1)) % 12 + (12 if tm.group(3).lower() == "p" else 0)
        d = date(int(m.group(3)), int(m.group(1)), int(m.group(2)))
        items.append((d, "%02d:%s" % (hh, tm.group(2)), e["homeTeam"], e["visitingTeam"],
                      "%s v %s" % (e["homeTeam"], e["visitingTeam"])))
    return items


def parse_matchpint(page, today):
    """Mitchells & Butlers pubs (O'Neill's): fanzo.verseapps.co.uk/matchpint/?bun={unit}.
    A JSON list of {"title": "Home vs Away", "date": "YYYY-MM-DD HH:MM:SS", ...} in UK local time."""
    items = []
    for e in json.loads(page) or []:
        m = re.match(r"^(.+?)\s+vs\.?\s+(.+)$", e.get("title") or "", re.I)
        dt = re.match(r"^(\d{4}-\d\d-\d\d) (\d\d:\d\d)", e.get("date") or "")
        if m and dt:
            items.append((date.fromisoformat(dt.group(1)), dt.group(2), m.group(1), m.group(2), e["title"]))
    return items


def parse_sportsyear(page, today):
    """Sportsyear widget feed: result ids, with fixtures and team names under "entities".
    Times are UTC (startDateTimeUTC), so the source must use "tz": "UTC"."""
    data = json.loads(page)
    ents = data.get("entities") or {}
    fixtures = (ents.get("fixtures") or {}).get("byId") or {}
    teams = (ents.get("playersTeams") or {}).get("byId") or {}
    items = []
    for fid in data.get("results") or []:
        f = fixtures.get(str(fid)) or {}
        home = (teams.get(str(f.get("playerTeam1Id"))) or {}).get("name")
        away = (teams.get(str(f.get("playerTeam2Id"))) or {}).get("name")
        ko = f.get("startDateTimeUTC")
        if not (home and away and ko) or f.get("startTimeTBC"):
            continue
        ko = datetime.fromisoformat(ko.replace("Z", "+00:00")).astimezone(timezone.utc)
        items.append((ko.date(), ko.strftime("%H:%M"), home, away, "%s v %s" % (home, away)))
    return items


def parse_mycalendar(page, today):
    """WordPress My Calendar list view: a title line, then "Month D, YYYY" and "h:mm am/pm"."""
    lines = page_lines(page)
    items = []
    for i in range(1, len(lines) - 1):
        d = re.match(r"^(%s)\s+(\d{1,2}),\s+(\d{4})$" % MONTH_RE, lines[i], re.I)
        t = re.match(r"^(\d{1,2}):(\d\d)\s*([ap])m$", lines[i + 1], re.I)
        title = re.sub(r"^.*\(\d+ events?\)\s*", "", lines[i - 1])
        half = title[:len(title) // 2].strip()
        if half and title == "%s %s" % (half, half):  # the plugin prints each title twice
            title = half
        m = re.match(r"^(.+?)\s+(?:v|vs)\.?\s+(.+)$", title, re.I)
        if d and t and m:
            hh = int(t.group(1)) % 12 + (12 if t.group(3).lower() == "p" else 0)
            day = date(int(d.group(4)), MONTHS[d.group(2).lower()], int(d.group(3)))
            items.append((day, "%02d:%s" % (hh, t.group(2)), m.group(1), m.group(2), title))
    return items


WEEKDAY_NAMES = WEEKDAYS.split("|")


def weekday_day(line, today):
    """'Saturday 26' -> the date with that day number nearest to today; when the weekday does not
    match, the day before or after that does (sites often get one of the two wrong)."""
    m = re.match(r"^(%s)\s+(\d{1,2})(?:st|nd|rd|th)?$" % WEEKDAYS, line.strip().lower())
    if not m:
        return None
    wd, day = WEEKDAY_NAMES.index(m.group(1)), int(m.group(2))
    base = None
    for months in (0, 1, -1):
        y, mo = today.year, today.month + months
        y, mo = y + (mo - 1) // 12, (mo - 1) % 12 + 1
        try:
            d = date(y, mo, day)
        except ValueError:
            continue
        if base is None or abs((d - today).days) < abs((base - today).days):
            base = d
    if base is None:
        return None
    for shift in (0, -1, 1):
        d = base + timedelta(days=shift)
        if d.weekday() == wd:
            return d
    return None


def parse_triples(page, today):
    """Paddy Reilly's: "Saturday 26", then one line per match: "Home 16 00 Away"."""
    items, current = [], None
    for line in page_lines(page):
        d = weekday_day(line, today)
        if d:
            current = d
            continue
        m = re.match(r"^([^\d:]+?)\s+(\d{1,2})[ :.h]([0-5]\d)\s+([^\d:]+)$", line)
        if current and m and int(m.group(2)) < 24:
            items.append((current, "%02d:%s" % (int(m.group(2)), m.group(3)), m.group(1), m.group(4),
                          "%s v %s" % (m.group(1), m.group(4))))
    return items


GERMAN_MONTHS = {m: i + 1 for i, m in enumerate(
    ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober",
     "november", "dezember"])}


def parse_goal(page, today):
    """GOAL Bern: "Dienstag 22.12.2026", "21:00 Bar", "Inter Mailand", ": Lazio Rom"."""
    lines = page_lines(page)
    items, current = [], None
    for i, line in enumerate(lines):
        d = re.match(r"^[A-Za-zäöü]+,?\s+(\d{1,2})\.(\d{1,2})\.(\d{4})$", line)
        if d:
            current = date(int(d.group(3)), int(d.group(2)), int(d.group(1)))
            continue
        t = re.match(r"^(\d{1,2}):(\d\d)\s+\S+$", line)
        away = re.match(r"^:\s*(.+)$", lines[i + 2]) if i + 2 < len(lines) else None
        if current and t and away and not lines[i + 1].startswith(":"):
            home, away = lines[i + 1], away.group(1)
            items.append((current, "%02d:%s" % (int(t.group(1)), t.group(2)), home, away,
                          "%s v %s" % (home, away)))
    return items


def parse_germanlist(page, today):
    """The Lion: "Dienstag, 8. Dezember", "Um 21:00 Uhr", "Arsenal FC x Real Madrid"."""
    items, current, ko = [], None, None
    for line in page_lines(page):
        d = re.match(r"^[A-Za-zäöü]+,\s+(\d{1,2})\.\s+([A-Za-zäöü]+)$", line)
        if d and d.group(2).lower() in GERMAN_MONTHS:
            current, ko = guess_year(GERMAN_MONTHS[d.group(2).lower()], int(d.group(1)), today), None
            continue
        t = re.match(r"^Um\s+(\d{1,2})[:.](\d\d)\s+Uhr$", line, re.I)
        if t:
            ko = "%02d:%s" % (int(t.group(1)), t.group(2))
            continue
        m = re.match(r"^(.+?)\s+x\s+(.+)$", line)
        if current and ko and m:
            items.append((current, ko, m.group(1), m.group(2), line))
    return items


def parse_startingat(page, today):
    """The Highlander (Rome): "Monday 21st December 2026", "Starting at 21:00", "Home v Away".
    Matches followed by "(Upon Request)" are only shown if someone asks, so they are skipped."""
    lines, items, current, t = page_lines(page), [], None, None
    for i, line in enumerate(lines):
        d = day_heading(re.sub(r"\s+\d{4}$", "", line), today)
        if d:
            current, t = d, None
            continue
        m = re.match(r"^starting at (\d{1,2}[:.]\d{2})$", line, re.I)
        if m:
            t = clean_time(m.group(1))
            continue
        m = re.match(r"^(.+?)\s+(?:v|vs|@)\.?\s+(.+)$", line, re.I)
        if not (current and t and m):
            continue
        if i + 1 < len(lines) and "upon request" in lines[i + 1].lower():
            continue
        home, away = (m.group(2), m.group(1)) if " @ " in line else (m.group(1), m.group(2))
        items.append((current, t, home, away, line))
    return items


def parse_ics(page, today):
    """Public calendars in iCal format (Google Calendar ".../public/basic.ics", Chill Bar Barcelona).
    One event per match: "Home v Away" in SUMMARY, possibly after "Competition: "; times in UTC
    (use "tz": "UTC" in the source). All-day events are skipped."""
    page = re.sub(r"\r?\n[ \t]", "", page)
    items = []
    for ev in page.split("BEGIN:VEVENT")[1:]:
        dm = re.search(r"^DTSTART:(\d{8})T(\d{2})(\d{2})\d{2}Z\s*$", ev, re.M)
        sm = re.search(r"^SUMMARY[^:\n]*:(.*)$", ev, re.M)
        if not (dm and sm):
            continue
        title = re.sub(r"[^\w\s&'.:,-]", " ", sm.group(1).replace("\\,", ",")).split(":")[-1]
        m = re.match(r"^\s*(.+?)\s+(?:v|vs)\.?\s+(.+?)\s*$", title, re.I)
        if not m:
            continue
        d = date(int(dm.group(1)[:4]), int(dm.group(1)[4:6]), int(dm.group(1)[6:]))
        if abs((d - today).days) <= 30:
            items.append((d, "%s:%s" % (dm.group(2), dm.group(3)), m.group(1), m.group(2), sm.group(1)))
    return items


def parse_datetable(page, today):
    """Ma Nolan's: "26.12.2026", "13:30", "Football", "Aston Villa v Leeds", "Premier League"."""
    lines, items = page_lines(page), []
    for i in range(len(lines) - 3):
        d = re.match(r"^(\d{1,2})\.(\d{1,2})\.(\d{4})$", lines[i])
        t = re.match(r"^\d{1,2}:\d\d$", lines[i + 1])
        m = re.match(r"^(.+?)\s+vs?\.?\s+(.+)$", lines[i + 3], re.I)
        if d and t and m:
            day = date(int(d.group(3)), int(d.group(2)), int(d.group(1)))
            items.append((day, clean_time(lines[i + 1]), m.group(1), m.group(2), lines[i + 3]))
    return items


FRENCH_MONTHS = {m: i + 1 for i, m in enumerate(
    ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre",
     "novembre", "decembre"])}


def parse_fanzofeed(page, today):
    """The Four Monkeys: "26 décembre 2026", "17h30", "Hull City vs Liverpool". The site prints the
    Fanzo times as they come (UTC), so the source must use "tz": "UTC"."""
    lines, items = page_lines(page), []
    for i in range(len(lines) - 2):
        d = re.match(r"^(\d{1,2}) ([a-z]+) (\d{4})$", norm(lines[i]))
        t = re.match(r"^\d{1,2}h\d\d$", lines[i + 1])
        m = re.match(r"^(.+?)\s+vs\.?\s+(.+)$", lines[i + 2], re.I)
        if d and t and m and d.group(2) in FRENCH_MONTHS:
            day = date(int(d.group(3)), FRENCH_MONTHS[d.group(2)], int(d.group(1)))
            items.append((day, clean_time(lines[i + 1]), m.group(1), m.group(2), lines[i + 2]))
    return items


def parse_jsonld(page, today):
    """Kilian's / Ned Kelly's (Munich): schema.org Event objects, "Hull City v Liverpool" or
    "Packers @ Bears" (away @ home). startDate is when the booking starts, up to 4 h before the
    kick-off, so the source needs a wider "max_diff_min"."""
    items = []
    for block in re.findall(r'(?is)<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', page):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        nodes = data if isinstance(data, list) else data.get("@graph", [data])
        for e in nodes:
            if e.get("@type") not in ("Event", "SportsEvent") or "Cancelled" in e.get("eventStatus", ""):
                continue
            # O'Kellys: "Hull v Liverpool (Premier League) live at O'Kellys"
            name = re.sub(r"\s*\([^)]*\)\s*live at .*$", "", html.unescape(e.get("name", "")))
            m = re.match(r"^(.+?)\s+(vs?\.?|@)\s+(.+)$", name, re.I)
            d = re.match(r"^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)", e.get("startDate", ""))
            if m and d:
                home, away = (m.group(3), m.group(1)) if m.group(2) == "@" else (m.group(1), m.group(3))
                items.append((date.fromisoformat(d.group(1)), d.group(2), home, away, name))
    return items


def parse_spielplan(page, today):
    """Stadion an der Schleißheimer Straße: "Samstag 09.01." then "15.30 Uhr, Bundesliga: Konferenz,
    Frankfurt-Schalke und Köln-Freiburg". Matches shown only on request ("bei Interesse") are skipped."""
    items, current = [], None
    for line in page_lines(page):
        d = re.match(r"^(?:Mo|Di|Mi|Do|Fr|Sa|So)[a-z]*,? (\d{1,2})\.(\d{1,2})\.(?:\d{4})?$", line)
        if d:
            current = guess_year(int(d.group(2)), int(d.group(1)), today)
            continue
        m = re.match(r"^(\d{1,2}[.:]\d\d) Uhr, [^:]+: (.+)$", line)
        if not m or not current or "bei Interesse" in line:
            continue
        for match in re.split(r", | und ", m.group(2)):
            teams = re.match(r"^([^-–]+?)\s*[-–]\s*([^-–]+)$", match)
            if teams:
                items.append((current, clean_time(m.group(1)), teams.group(1), teams.group(2), line))
    return items


# Opening hours by weekday (Monday = 0), as in the script of barwildrover.com, in minutes from
# midnight in Madrid; a closing time after midnight goes over 24 h. Monday and Tuesday: on demand only.
WILDROVER_HOURS = {2: (1080, 1440), 3: (1080, 1440), 4: (1080, 1620), 5: (900, 1620), 6: (900, 1590)}


def parse_wildrover(page, today):
    """Wild Rover (Barcelona): {"matches": [{"utcDate": "2027-01-02T20:00:00Z", "label": "Home vs Away"}]}.
    Entries with no kick-off time (NBA) or outside the opening hours are skipped."""
    items = []
    for e in json.loads(page).get("matches") or []:
        m = re.match(r"^(.+?)\s+vs?\.?\s+(.+)$", e.get("label") or "", re.I)
        if not m or "T" not in (e.get("utcDate") or ""):
            continue
        ko = datetime.fromisoformat(e["utcDate"].replace("Z", "+00:00")).astimezone(timezone.utc)
        local = ko.astimezone(ZoneInfo("Europe/Madrid"))
        mins = local.hour * 60 + local.minute
        # The second check is for the hours after midnight, which belong to the previous day's opening.
        if any(o <= x < c for x, (o, c) in (
                (mins, WILDROVER_HOURS.get(local.weekday(), (0, 0))),
                (mins + 1440, WILDROVER_HOURS.get((local.weekday() - 1) % 7, (0, 0))))):
            items.append((ko.date(), ko.strftime("%H:%M"), m.group(1), m.group(2), e["label"]))
    return items


SPANISH_MONTHS = {m: i + 1 for i, m in enumerate(
    ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"])}
SPANISH_DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]


def parse_semana(page, today):
    """The Irish Rover: "MARTES 29" or "VIERNES 1 de ENERO", then "Home v Away - 20:30" lines."""
    items, current = [], None
    for line in page_lines(page):
        d = re.match(r"^(%s) (\d{1,2})(?: de ([a-z]+))?$" % "|".join(SPANISH_DAYS), norm(line))
        if d:
            mon = SPANISH_MONTHS.get(d.group(3) or "")
            current = (guess_year(mon, int(d.group(2)), today) if mon else
                       weekday_day("%s %s" % (WEEKDAY_NAMES[SPANISH_DAYS.index(d.group(1))], d.group(2)), today))
            continue
        m = LINE_B.match(line)
        if m and current:
            items.append((current, clean_time(m.group(3)), m.group(1), m.group(2), line))
    return items


def parse_mybar(page, today):
    """My Bar: "Home VS Away", "29 DIC", "20:30", "My Bar" (the venue of its group that shows it)."""
    lines, items = page_lines(page), []
    for title, day, ko, venue in zip(lines, lines[1:], lines[2:], lines[3:]):
        m = re.match(r"^(.+?)\s+vs\.?\s+(.+)$", title, re.I)
        d = re.match(r"^(\d{1,2}) ([a-z]{3})[a-z]*$", norm(day))
        mon = next((n for name, n in SPANISH_MONTHS.items() if d and name.startswith(d.group(2))), None)
        if m and mon and re.match(r"^\d{1,2}:\d{2}$", ko):
            when = guess_year(mon, int(d.group(1)), today)
            if when:
                items.append((when, clean_time(ko), m.group(1), m.group(2), "%s %s %s %s" % (title, day, ko, venue)))
    return items


def parse_blocks(page, today):
    """Flaherty's: "Saturday 26th December", then "16.oo Premier League" (sometimes with letters o
    for zeros) and one or more "Home v Away" lines that share that time."""
    items, current, ko = [], None, None
    for line in page_lines(page):
        d = day_heading(line, today)
        if d:
            current, ko = d, None
            continue
        t = re.match(r"^(\d{1,2})[.:]([\do]{2})\b", line, re.I)
        if t:
            ko = "%02d:%s" % (int(t.group(1)), t.group(2).lower().replace("o", "0"))
            continue
        m = re.match(r"^(.+?)\s+vs?\.?\s+(.+)$", line, re.I)
        if m and current and ko:
            items.append((current, ko, m.group(1), m.group(2), line))
    return items


def parse_daylist(page, today):
    """Bar 43: <h3>Tuesday, Dec 29</h3>, then <li><span>3:15 PM</span><span><span>Home <span>vs</span> Away</span>
    <span>Premier League</span></span></li>. Read from the HTML because the competition follows the teams."""
    items, current = [], None
    text = lambda h: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h))).strip()
    for head, li in re.findall(r"(?s)<h3[^>]*>(.*?)</h3>|<li[^>]*>(.*?)</li>", page):
        if head:
            current = day_heading(text(head), today)
            continue
        m = re.match(r"(?s)\s*<span[^>]*>\s*(\d{1,2}):(\d{2}) ([AP])M\s*</span>\s*<span[^>]*>\s*<span[^>]*>"
                     r"(.*?)<span[^>]*>\s*vs\s*</span>(.*?)</span>", li)
        if m and current:
            ko = "%02d:%s" % (int(m.group(1)) % 12 + (12 if m.group(3) == "P" else 0), m.group(2))
            home, away = text(m.group(4)), text(m.group(5))
            items.append((current, ko, home, away, "%s %s v %s" % (ko, home, away)))
    return items


PARSERS = {"daylist": parse_daylist, "semana": parse_semana, "mybar": parse_mybar, "blocks": parse_blocks, "wildrover": parse_wildrover, "spielplan": parse_spielplan, "jsonld": parse_jsonld, "datetable": parse_datetable, "fanzofeed": parse_fanzofeed, "ics": parse_ics, "startingat": parse_startingat, "goal": parse_goal, "germanlist": parse_germanlist, "triples": parse_triples, "mycalendar": parse_mycalendar, "sportsyear": parse_sportsyear, "matchpint": parse_matchpint, "dnb": parse_dnb, "fanzo": parse_fanzo, "text": parse_text, "belushis": parse_belushis, "cards": parse_cards, "events_array": parse_events_array}
_PAGES = {}


def load_fixtures():
    f = json.loads((ROOT / "data" / "fixtures.json").read_text(encoding="utf-8"))
    seen, out = set(), []
    for m in [m for c in f["competitions"] for m in c["matches"]] + f.get("highlights", []):
        key = "%s|%s|%s" % (m["date"], m["home"], m["away"])
        if key in seen or not m.get("time"):
            continue
        seen.add(key)
        ko = datetime.strptime(m["date"] + " " + m["time"], "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
        out.append({"key": key, "home": m["home"], "away": m["away"], "ko": ko})
    return out


def find_fixture(fixtures, d, t, home, away, tz, max_diff=MAX_DIFF_MIN):
    local = datetime.strptime("%s %s" % (d.isoformat(), t), "%Y-%m-%d %H:%M").replace(tzinfo=ZoneInfo(tz))
    best = []
    for fx in fixtures:
        if abs((fx["ko"] - local).total_seconds()) > max_diff * 60:
            continue
        s = min(same_team(home, fx["home"]), same_team(away, fx["away"]))
        s2 = min(same_team(home, fx["away"]), same_team(away, fx["home"]))
        score = max(s, s2)
        if score >= 0.6:
            best.append((score, fx))
    best.sort(key=lambda x: -x[0])
    if not best or (len(best) > 1 and best[1][0] == best[0][0]):
        return None
    return best[0][1]


def add_confirmed(txt, bar_id, keys):
    """Adds keys to the bar's confirmedMatches editing only that record's text."""
    k = txt.find('"id": %s,' % json.dumps(bar_id, ensure_ascii=False))
    if k < 0:
        raise SystemExit("bar id not found in data/bars.json: " + bar_id)
    # Some records are indented differently ("}" at the start of the line), so the closing brace is
    # the first one after the id, whatever its indentation (records have no nested objects).
    s, e = txt.rfind("{", 0, k), re.compile(r"\n *\}").search(txt, k).start()
    blk = txt[s:e]
    m = re.search(r'\n(\s*)"confirmedMatches": (\[[^\]]*\])', blk)
    if m:
        old = json.loads(m.group(2))
        new = old + [x for x in keys if x not in old]
        blk = blk[:m.start(2)] + json.dumps(new, ensure_ascii=False) + blk[m.end(2):]
    else:
        blk = blk + ',\n    "confirmedMatches": ' + json.dumps(keys, ensure_ascii=False)
    return txt[:s] + blk + txt[e:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report", help="write a Markdown summary to this file")
    ap.add_argument("--today", help="YYYY-MM-DD (tests)")
    args = ap.parse_args()
    today = date.fromisoformat(args.today) if args.today else datetime.now(ZoneInfo("Europe/Madrid")).date()

    sources = json.loads((ROOT / "data" / "bar-sources.json").read_text(encoding="utf-8"))
    fixtures = load_fixtures()
    bars_path = ROOT / "data" / "bars.json"
    txt = bars_path.read_text(encoding="utf-8")
    bars = {b["id"]: b for b in json.loads(txt)}
    report, total_new, errors = ["# Bar schedules %s" % today.isoformat(), ""], 0, 0

    for src in sources:
        bid = src["id"]
        bar = bars.get(bid)
        if not bar:
            print("!! unknown bar id", bid)
            errors += 1
            continue
        have = set(bar.get("confirmedMatches") or [])
        found, unmatched, warn = [], [], []
        for url in src["urls"]:
            try:
                url = url.format(start=today.strftime("%m/%d/%Y"),
                                 end=(today + timedelta(days=7)).strftime("%m/%d/%Y"),
                                 from_iso=today.isoformat(),
                                 to_iso=(today + timedelta(days=7)).isoformat())
                items = PARSERS[src["parser"]](fetch(url), today)
            except Exception as exc:  # one broken site must not stop the others
                print("!! %s: %s" % (url, exc))
                warn.append("- ⚠️ could not read %s (%s)" % (url, exc))
                errors += 1
                continue
            if not items:
                warn.append("- ⚠️ no matches found in %s" % url)
            for d, t, home, away, raw in items:
                if d < today:
                    continue
                if src.get("venue") and norm(src["venue"]) not in norm(raw):
                    continue
                fx = find_fixture(fixtures, d, t, home, away, src.get("tz", "Europe/Madrid"),
                                  src.get("max_diff_min", MAX_DIFF_MIN))
                if fx:
                    if fx["key"] not in found:
                        found.append(fx["key"])
                else:
                    miss = "%s %s %s v %s" % (d.isoformat(), t, home, away)
                    if miss not in unmatched:
                        unmatched.append(miss)
        new = [k for k in found if k not in have]
        total_new += len(new)
        report.append("## %s (%s)" % (bar.get("name", bid), bid))
        report.append("")
        report.extend(warn)
        for k in found:
            report.append("- %s %s" % ("🆕" if k in new else "✓", k))
        for u in unmatched:
            report.append("- ✗ not in fixtures.json: %s" % u)
        report.append("")
        print("%s: %d listed, %d new, %d unmatched" % (bid, len(found), len(new), len(unmatched)))
        if new and not args.dry_run:
            txt = add_confirmed(txt, bid, new)

    if total_new and not args.dry_run:
        json.loads(txt)
        bars_path.write_text(txt, encoding="utf-8")
    report.insert(1, "%d new confirmations%s." % (total_new, " (dry run)" if args.dry_run else ""))
    if args.report:
        Path(args.report).write_text("\n".join(report) + "\n", encoding="utf-8")
    print("new confirmations:", total_new)
    return 1 if errors and not total_new and errors == len(sources) else 0


if __name__ == "__main__":
    sys.exit(main())
