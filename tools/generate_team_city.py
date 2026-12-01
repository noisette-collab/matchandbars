#!/usr/bin/env python3
"""Creates the "Where to watch {team} in {city}" pages for every team with a team page
and at least MIN_CLUBS supporters clubs in the same city in data/bars.json.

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
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIN_CLUBS = 3

# team in bars.json -> (team page, label used on the pages)
TEAMS = {
    "Barcelona": ("barca", "FC Barcelona"), "Atlético Madrid": ("atletico", "Atlético de Madrid"),
    "Real Madrid": ("realmadrid", "Real Madrid"), "Boca Juniors": ("boca", "Boca Juniors"),
    "River Plate": ("river", "River Plate"), "Liverpool": ("liverpool", "Liverpool FC"),
    "Manchester United": ("manutd", "Manchester United"), "Bayern": ("bayern", "Bayern Munich"),
    "Arsenal": ("arsenal", "Arsenal"), "Everton": ("everton", "Everton"),
    "Manchester City": ("mancity", "Manchester City"),
}

TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <meta name="description" content="{desc}" />
  <link rel="canonical" href="https://www.matchandbars.com/{slug}" />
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
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-ZQZB8737SY"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-ZQZB8737SY');
  </script>
</head>
<body>
{header}
  <section class="hero" style="{hero_style}">
    <div class="wrap" style="color: #fff;">
      <p class="kicker" style="color:#eee;">Your Team · {label} · {city}</p>
      <h1 style="color: #fff; margin: 0 0 8px;">Where to watch {label} in {city}</h1>
      <p class="lead" style="color: #eee; font-size: 1.15rem;">{label} supporters clubs and sports bars in {city}.</p>
    </div>
  </section>
  <section class="wrap">
    <div class="intro">
      <h2>{label} fans in {city}</h2>
      <p>{city} has {n} {label} supporters clubs listed on Match &amp; Bars{others_text}. Supporters clubs meet at a fixed bar or venue to watch every match together, so they are a good place to find fellow fans and a real matchday atmosphere.</p>
      <p>Below you will find their meeting venues on the map, the next {label} matches and other sports bars in {city}. Always confirm the match with the club or the venue before you go. Want your club listed? <a href="for-bars.html">Add it here</a>.</p>
    </div>
  </section>
  <section class="wrap" id="mab-places" data-team="{team}" data-label="{label}" data-city="{city}"></section>
  <footer><div class="wrap foot"><span>© 2026 Match &amp; Bars</span></div></footer>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="places.js"></script>
</body>
</html>
"""


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    bars = json.loads((ROOT / "data" / "bars.json").read_text(encoding="utf-8"))
    pairs = Counter((b["team"], b["city"]) for b in bars if b.get("isPena") and b.get("team") in TEAMS)
    city_count = Counter(b["city"] for b in bars)
    header_src = (ROOT / "everton.html").read_text(encoding="utf-8")
    header = header_src[header_src.index('  <header class="top">'):header_src.index("  </header>") + len("  </header>")]
    pages = []
    for (team, city), n in sorted(pairs.items(), key=lambda x: (-x[1], x[0])):
        if n < MIN_CLUBS:
            continue
        team_page, label = TEAMS[team]
        slug = f"{team_page}-in-{slugify(city)}"
        src = (ROOT / f"{team_page}.html").read_text(encoding="utf-8")
        hero = re.search(r'<section class="hero" style="([^"]*)"', src).group(1)
        og = re.search(r'<meta property="og:image" content="([^"]*)"', src)
        title = f"Where to Watch {label} in {city} | Match & Bars"
        if len(title) > 65:
            title = f"Where to Watch {label} in {city}"
        others = city_count[city] - n
        desc = f"{n} {label} supporters clubs in {city} where fans meet to watch every match, plus other sports bars. Map, addresses and next fixtures."
        out = TEMPLATE.format(
            title=html.escape(title), desc=html.escape(desc), slug=slug, header=header, hero_style=hero,
            og_image=og.group(1) if og else "https://www.matchandbars.com/logo.jpg",
            label=html.escape(label), city=html.escape(city), team=html.escape(team), n=n,
            others_text=f", plus {others} other sports bars" if others > 0 else "")
        (ROOT / f"{slug}.html").write_text(out, encoding="utf-8")
        pages.append({"team": team, "city": city, "page": f"{slug}.html", "clubs": n})
        print(f"{slug}.html ({n})")
    (ROOT / "data" / "team-city.json").write_text(json.dumps(pages, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    today = date.today().isoformat()
    for p in pages:
        loc = f"https://www.matchandbars.com/{p['page'][:-5]}"
        if f"<loc>{loc}</loc>" not in sitemap:
            sitemap = sitemap.replace("</urlset>", f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>")
    (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")


if __name__ == "__main__":
    main()
