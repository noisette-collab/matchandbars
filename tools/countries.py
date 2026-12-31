#!/usr/bin/env python3
"""Single criterion to count the countries of data/bars.json (web, llms.txt and social posts).

Criterion: a venue counts for the SOVEREIGN STATE where it is (ISO 3166-1 alpha-2 code of the UN member or
observer state). England, Scotland, Wales and Northern Ireland count as one country (GB); dependent
territories count for the state they belong to (Puerto Rico -> US, Hong Kong and Macau -> CN, Gibraltar -> GB…).

Where the country comes from: data/countries.json, written from OpenStreetMap (Nominatim reverse geocoding of
the venues' coordinates) and reviewed by hand:
  "cities": {city of bars.json: code}       one code for every record of that city
  "venues": {id of bars.json: code}         only for city names shared by two countries (e.g. Lagos: PT and NG)
A city that is in neither list is reported as unknown: it is never guessed.

Use from another script:  from countries import country_of, count_countries
Command line:
  python3 tools/countries.py                      countries of all the venues, with the count per country
  python3 tools/countries.py --match "2026-12-20|Arsenal|Manchester United"
                                                  countries of the venues green for that match (bars that announce
                                                  it + supporters clubs of both teams), the same rule as the map
  python3 tools/countries.py --check              lists the cities of bars.json missing from data/countries.json
  python3 tools/countries.py --fill               adds the missing cities from OpenStreetMap (needs network;
                                                  review the result before committing)
"""
import json
import statistics
import sys
import time
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BARS = ROOT / "data" / "bars.json"
COUNTRIES = ROOT / "data" / "countries.json"

# Territories that OpenStreetMap reports with their own code -> sovereign state
SOVEREIGN = {"pr": "us", "vi": "us", "gu": "us", "hk": "cn", "mo": "cn", "gi": "gb", "im": "gb", "je": "gb",
             "gg": "gb", "bm": "gb", "ky": "gb", "aw": "nl", "cw": "nl", "sx": "nl", "re": "fr", "gp": "fr",
             "mq": "fr", "gf": "fr", "yt": "fr", "nc": "fr", "pf": "fr", "fo": "dk", "gl": "dk"}

_table = None


def load_table():
    global _table
    if _table is None:
        _table = json.loads(COUNTRIES.read_text(encoding="utf-8")) if COUNTRIES.exists() else {"cities": {}, "venues": {}}
    return _table


def country_of(record):
    """ISO code (upper case) of the sovereign state of a bars.json record, or None if unknown."""
    t = load_table()
    code = t["venues"].get(record.get("id")) or t["cities"].get(record.get("city"))
    return code.upper() if code else None


def count_countries(records):
    """(number of countries, Counter code -> records, sorted list of unknown cities)."""
    per, unknown = Counter(), set()
    for r in records:
        c = country_of(r)
        if c:
            per[c] += 1
        else:
            unknown.add(r.get("city") or "?")
    return len(per), per, sorted(unknown)


def green_for_match(records, key):
    """Records green on the map for a match: bars that announce it and supporters clubs of either team."""
    from generate_match_pages import ALIASES  # same names as the map (normalizeTeamName() in app.js)
    from prerender_places import is_closed
    day, home, away = key.split("|")
    teams = {ALIASES.get(home, home), ALIASES.get(away, away)}
    return [r for r in records if not is_closed(r, day) and (key in (r.get("confirmedMatches") or []) or (r.get("isPena") and r.get("team") in teams))]


def reverse(lat, lng):
    url = f"https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lng}&format=json&zoom=3"
    req = urllib.request.Request(url, headers={"User-Agent": "matchandbars-countries/1.0"})
    for _ in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                code = json.load(r).get("address", {}).get("country_code")
            time.sleep(1.1)  # Nominatim usage policy: at most 1 request per second
            return SOVEREIGN.get(code, code).upper() if code else None
        except Exception:
            time.sleep(3)
    return None


def fill(records):
    t = load_table()
    by_city = defaultdict(list)
    for r in records:
        if r.get("lat") is not None and r["city"] not in t["cities"] and r["id"] not in t["venues"]:
            by_city[r["city"]].append(r)
    for city, rs in sorted(by_city.items()):
        lats, lngs = [r["lat"] for r in rs], [r["lng"] for r in rs]
        if max(lats) - min(lats) > 2 or max(lngs) - min(lngs) > 2:
            # Same name, far apart: one code per venue (check the pins: a wrong pin gives a wrong country)
            for r in rs:
                t["venues"][r["id"]] = reverse(r["lat"], r["lng"])
                print(city, r["id"], t["venues"][r["id"]], "(per venue: check)")
        else:
            t["cities"][city] = reverse(statistics.median(lats), statistics.median(lngs))
            print(city, t["cities"][city])
    t["cities"] = dict(sorted(t["cities"].items()))
    t["venues"] = dict(sorted(t["venues"].items()))
    COUNTRIES.write_text(json.dumps(t, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    records = json.loads(BARS.read_text(encoding="utf-8"))
    args = sys.argv[1:]
    if "--fill" in args:
        fill(records)
        return
    if "--match" in args:
        key = args[args.index("--match") + 1]
        records = green_for_match(records, key)
        print(f"Match {key}: {len(records)} records green")
    n, per, unknown = count_countries(records)
    if "--check" in args:
        print("Cities without country:", ", ".join(unknown) if unknown else "none")
        sys.exit(1 if unknown else 0)
    print(f"{n} countries (sovereign states; England, Scotland and Wales = United Kingdom)")
    print(", ".join(f"{c} {k}" for c, k in per.most_common()))
    if unknown:
        print("Unknown (not counted, run --fill):", ", ".join(unknown))


if __name__ == "__main__":
    main()
