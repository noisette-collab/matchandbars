// Match & Bars: city and team pages fed from data/bars.json and data/fixtures.json.
// City page: <section id="mab-places" data-city="Madrid"></section>
// Team page: <section id="mab-places" data-team="Everton" data-label="Everton"></section>
// Team in a city: <section id="mab-places" data-team="Arsenal" data-label="Arsenal" data-city="London"></section> (pages listed in data/team-city.json)
// Big match in a city: <section id="mab-places" data-match="2026-12-02|Barcelona|Atlético Madrid" data-city="Madrid">…</section> (written by tools/generate_match_pages.py, listed in data/match-pages.json); here only the map is added
// Team pages can add clubs that are not in bars.json yet with window.mabExtraClubs = [...] (kept only for cities bars.json does not cover).
(function () {
  const TEAM_PAGES = {
    "Barcelona": "barca.html",
    "Atlético Madrid": "atletico.html",
    "Real Madrid": "realmadrid.html",
    "Boca Juniors": "boca.html",
    "River Plate": "river.html",
    "Liverpool": "liverpool.html",
    "Manchester United": "manutd.html",
    "Bayern": "bayern.html",
    "Arsenal": "arsenal.html",
    "Everton": "everton.html",
    "Manchester City": "mancity.html"
  };
  // Names used for the same team in data/fixtures.json
  const FIXTURE_NAMES = {
    "Bayern": ["Bayern München", "Bayern"]
  };
  // Other bars listed on a team-in-city page (the rest are on the city page)
  const OTHERS_SHOWN = 8;
  const CITY_PAGES = {
    "Barcelona": "barcelona.html", "London": "london.html", "New York": "new-york.html", "Paris": "paris.html",
    "Madrid": "madrid.html", "Dublin": "dublin.html", "Berlin": "berlin.html", "Rome": "rome.html",
    "Amsterdam": "amsterdam.html", "Munich": "munich.html", "Lisbon": "lisbon.html",
    "Liverpool": "liverpool-city.html", "Manchester": "manchester-city.html"
  };

  let barsPromise = null;
  function loadBars() {
    if (!barsPromise) barsPromise = fetch("data/bars.json").then(r => r.json());
    return barsPromise;
  }

  // Pages "Where to watch {team} in {city}": [{ team, city, page }]
  let teamCityPromise = null;
  function loadTeamCity() {
    if (!teamCityPromise) teamCityPromise = fetch("data/team-city.json").then(r => r.json()).catch(() => []);
    return teamCityPromise;
  }

  // Pages "Where to watch {home} vs {away} in {city}": [{ match, home, away, teams, date, city, page, noindex? }]
  let matchPagesPromise = null;
  function loadMatchPages() {
    if (!matchPagesPromise) matchPagesPromise = fetch("data/match-pages.json").then(r => r.json()).catch(() => []);
    return matchPagesPromise;
  }

  // Links to the upcoming big-match pages that pass the filter
  function matchPageChips(pages, filter, withCity) {
    const today = new Date().toISOString().slice(0, 10);
    const list = pages.filter(x => !x.noindex && x.date >= today && filter(x));
    if (!list.length) return "";
    return `<h2>Big matches: where to watch</h2>
        <div class="filters">${list.map(x => `<a class="chip" href="${x.page}">${esc(x.home)} vs ${esc(x.away)}${withCity ? " · " + esc(x.city) : ""}</a>`).join("")}</div>`;
  }

  // Word for a team's fan clubs (same in English and Spanish); keep in sync with tools/club_terms.py
  const SPANISH_TEAMS = ["Barcelona", "Real Madrid", "Atlético Madrid", "Athletic Club", "Real Betis", "Real Sociedad", "Sevilla", "Valencia", "Villarreal"];
  const ARGENTINE_TEAMS = ["Boca Juniors", "River Plate"];
  function clubWord(team, plural = true) {
    if (team === "Barcelona") return plural ? "penyes" : "penya";
    if (SPANISH_TEAMS.includes(team)) return plural ? "peñas" : "peña";
    if (ARGENTINE_TEAMS.includes(team)) return plural ? "consulados" : "consulado";
    return plural ? "supporters clubs" : "supporters club";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function hasCoords(b) {
    return typeof b.lat === "number" && typeof b.lng === "number";
  }

  function mapsUrl(b) {
    if (b.maps && /^https:\/\//.test(b.maps)) return b.maps;
    return "https://maps.google.com/?q=" + encodeURIComponent((b.name || "") + " " + (b.address || "") + " " + (b.city || ""));
  }

  function igUrl(handle) {
    return "https://instagram.com/" + encodeURIComponent(String(handle).replace("@", ""));
  }

  // Clubs from bars.json first; extra clubs only for cities that bars.json does not cover yet.
  function mergeClubs(fromData, extra) {
    const cities = new Set(fromData.map(b => b.city));
    const names = new Set(fromData.map(b => String(b.name).toLowerCase()));
    return fromData.concat((extra || []).filter(p => !cities.has(p.city) && !names.has(String(p.name).toLowerCase())));
  }

  function km(a, b, c, d) {
    const R = 6371, p = Math.PI / 180, dLat = (c - a) * p, dLng = (d - b) * p;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function upcoming(fixtures, filter, days) {
    const today = new Date();
    const from = today.toISOString().slice(0, 10);
    const to = new Date(today.getTime() + days * 86400000).toISOString().slice(0, 10);
    const all = [];
    (fixtures.highlights || []).forEach(m => all.push({ ...m, highlight: true }));
    (fixtures.competitions || []).forEach(c => (c.matches || []).forEach(m => all.push({ ...m, competition: m.competition || c.name })));
    const seen = new Set();
    return all
      .filter(m => m.date >= from && m.date <= to && filter(m))
      .filter(m => { const k = m.date + "|" + m.home + "|" + m.away; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  }

  function niceDate(iso) {
    const d = new Date(iso + "T12:00:00");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  }

  function matchLink(m, city) {
    return "/?" + (city ? "city=" + encodeURIComponent(city) + "&" : "") + "match=" + encodeURIComponent(m.date + "|" + m.home + "|" + m.away);
  }

  function matchList(list, city) {
    if (!list.length) return "";
    return `<div style="margin:0 0 32px; border-top:1px solid #ddd;">` + list.map(m => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid #ddd;">
        <div><strong>${esc(m.home)} vs ${esc(m.away)}</strong><br><span style="color:#555; font-size:0.9rem;">${esc(m.competition || "")} · ${esc(niceDate(m.date))}${m.time ? " · " + esc(m.time) : ""}</span></div>
        <a href="${matchLink(m, city)}" style="color:#111; font-weight:600; white-space:nowrap;">Where to watch</a>
      </div>`).join("") + `</div>`;
  }

  // Boilerplate notes shared by hundreds of venues: not shown, they only repeat the same sentence on every card
  const GENERIC_NOTES = /^(Listed in public( [A-Za-z]+)? sports-bar guides|Reliable sports bar)\. Confirm the fixture with the venue\.$/;

  // Only venues that sign up with Match & Bars ("featured": true in bars.json, none yet) are highlighted and listed first;
  // the rest are not framed and are ordered by distance to the visitor when the browser shares the location
  function byFeatured(a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); }

  function nearestFirst(list, lat, lng) {
    const d = b => typeof b.distance === "number" ? b.distance : 1e9;
    return list.map(b => hasCoords(b) ? { ...b, distance: km(lat, lng, b.lat, b.lng) } : b)
      .sort((a, b) => byFeatured(a, b) || d(a) - d(b));
  }

  // Re-sorts a list grid by distance to the visitor (asked on load and again with the button)
  function sortByLocation(gridId, list, showTeamLink, onPos) {
    const grid = document.getElementById(gridId), btn = document.getElementById("mab-near"), note = document.getElementById("mab-geo");
    if (!grid || !navigator.geolocation) { if (btn) btn.style.display = "none"; return; }
    const ask = () => navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      grid.innerHTML = nearestFirst(list, lat, lng).map(b => card(b, showTeamLink)).join("");
      if (note) note.textContent = "Nearest first";
      if (onPos) onPos(lat, lng);
    }, () => {}, { maximumAge: 600000, timeout: 15000 });
    if (btn) btn.onclick = ask;
    ask();
  }

  const NEAR_BTN = `<p><button type="button" id="mab-near" style="background:#000; color:#c8f54a; border:1px solid #000; padding:10px 18px; border-radius:999px; font: inherit; font-weight:600; cursor:pointer;">Use my location</button> <span id="mab-geo" style="color:#555;"></span></p>`;

  function card(b, showTeamLink) {
    const teamPage = b.isPena && b.team && TEAM_PAGES[b.team];
    const green = b.featured ? "background:#c9f31d; color:#111; border:2px solid #111;" : "";
    return `
      <article class="card" style="${green}">
        <h3>${esc(b.name)}${b.featured ? ' <span style="color:#111; font-weight:800;" title="Registered with Match & Bars">✓</span>' : ""}</h3>
        <p class="meta">${esc(b.city)}${b.address ? " · " + esc(b.address) : ""}${typeof b.distance === "number" ? " · " + b.distance.toFixed(1) + " km" : ""}</p>
        ${showTeamLink ? (b.isPena && b.team ? `<p>${teamPage ? `<a href="${teamPage}">${esc(b.team)} ${clubWord(b.team, false)}</a>` : esc(b.team) + " " + clubWord(b.team, false)}</p>` : (b.bestFor ? `<p>${esc(b.bestFor)}</p>` : "")) : (b.notes && !GENERIC_NOTES.test(b.notes) ? `<p>${esc(b.notes)}</p>` : "")}
        ${b.instagram ? `<p style="margin:4px 0;"><a href="${igUrl(b.instagram)}" target="_blank" rel="noopener">${esc(b.instagram)}</a></p>` : ""}
        <a class="maps" href="${esc(mapsUrl(b))}" target="_blank" rel="noopener">Map</a>
      </article>`;
  }

  // SportsEvent for a match a venue has announced ("date|home|away" in confirmedMatches)
  function matchEvent(key) {
    const [day, home, away] = String(key).split("|");
    return {
      "@type": "SportsEvent", "name": home + " vs " + away, "startDate": day,
      "eventStatus": "https://schema.org/EventScheduled",
      "homeTeam": { "@type": "SportsTeam", "name": home }, "awayTeam": { "@type": "SportsTeam", "name": away }
    };
  }

  function addJsonLd(name, list) {
    const data = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": name,
      "numberOfItems": list.length,
      "itemListElement": list.slice(0, 100).map((b, i) => ({
        "@type": "ListItem",
        "position": i + 1,
        "item": {
          "@type": "BarOrPub",
          "name": b.name,
          "address": { "@type": "PostalAddress", "streetAddress": b.address || "", "addressLocality": b.city },
          "geo": hasCoords(b) ? { "@type": "GeoCoordinates", "latitude": b.lat, "longitude": b.lng } : undefined,
          "url": /^https:\/\//.test(b.web || "") ? b.web : undefined,
          "hasMap": mapsUrl(b),
          "sameAs": b.instagram ? igUrl(b.instagram) : undefined,
          "event": (b.confirmedMatches || []).length ? b.confirmedMatches.map(matchEvent) : undefined
        }
      }))
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  // schema.org SportsEvent for the matches listed on the page. data/fixtures.json has no time zone,
  // so startDate is the match day only.
  function addEventsJsonLd(matches) {
    if (!matches.length) return;
    const data = {
      "@context": "https://schema.org",
      "@graph": matches.map(m => ({
        "@type": "SportsEvent",
        "name": m.home + " vs " + m.away,
        "startDate": m.date,
        "eventStatus": "https://schema.org/EventScheduled",
        "sport": m.competition === "NFL" ? "American football" : "Football",
        "description": (m.competition ? m.competition + ": " : "") + m.home + " vs " + m.away,
        "homeTeam": { "@type": "SportsTeam", "name": m.home },
        "awayTeam": { "@type": "SportsTeam", "name": m.away },
        "competitor": [{ "@type": "SportsTeam", "name": m.home }, { "@type": "SportsTeam", "name": m.away }]
      }))
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  // Same marker images as the home map: green = shows this team, grey = other bars
  function pin(color) {
    return L.icon({
      iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-" + color + ".png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
      iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
    });
  }

  function drawMap(el, list, isGreen) {
    if (typeof L === "undefined" || !el) return null;
    const pts = list.filter(hasCoords);
    if (!pts.length) { el.style.display = "none"; return null; }
    const map = L.map(el);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(map);
    const icons = isGreen ? { green: pin("green"), grey: pin("grey") } : null;
    const markers = pts.map(b => L.marker([b.lat, b.lng], icons ? { icon: isGreen(b) ? icons.green : icons.grey, zIndexOffset: isGreen(b) ? 1000 : 0 } : {}).addTo(map).bindPopup(`<strong>${esc(b.name)}</strong><br>${esc(b.address || b.city)}`));
    map.mabMarkers = markers;
    map.fitBounds(L.featureGroup(markers).getBounds().pad(0.15), { maxZoom: 14 });
    setTimeout(() => map.invalidateSize(), 200);
    return map;
  }

  function youMarker(map, lat, lng) {
    L.circleMarker([lat, lng], { radius: 8, color: "#111", fillColor: "#c9f31d", fillOpacity: 0.9 }).addTo(map).bindPopup("You");
  }

  // City pages: the map goes right under the hero, above the city intro and the lists
  function cityMapBox(box, count, city) {
    let top = document.getElementById("mab-top-map");
    if (!top) {
      top = document.createElement("section");
      top.className = "wrap";
      top.id = "mab-top-map";
      const hero = box.parentNode.querySelector("[class^='hero']");
      const anchor = hero ? hero.nextElementSibling : box;
      anchor.parentNode.insertBefore(top, anchor);
    }
    top.innerHTML = `<div class="section-head"><h2>Map of sports bars and supporters clubs in ${esc(city)}</h2><p>${count}</p></div>
      ${NEAR_BTN}
      <div id="mab-map" class="map"></div>`;
    return document.getElementById("mab-map");
  }

  function renderCity(box, city) {
    Promise.all([loadBars(), fetch("data/fixtures.json").then(r => r.json()).catch(() => ({})), loadTeamCity(), loadMatchPages()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const list = bars.filter(b => b.city === city)
        .sort((a, b) => byFeatured(a, b) || (b.isPena ? 1 : 0) - (a.isPena ? 1 : 0));
      if (!list.length) return;
      const teams = [...new Set(list.filter(b => b.isPena && b.team).map(b => b.team))];
      const matches = upcoming(fixtures, m => m.highlight || teams.includes(m.home) || teams.includes(m.away), 7).slice(0, 8);
      const cityLink = "/?city=" + encodeURIComponent(city);
      box.innerHTML = `
        ${matchPageChips(matchPages, x => x.city === city, false)}
        ${matches.length ? `<h2>Matches this week in ${esc(city)}</h2>${matchList(matches, city)}` : ""}
        ${teams.length ? `<h2>Supporters clubs in ${esc(city)}</h2>
          <p>${teams.map(t => {
            const tc = teamCity.find(x => x.team === t && x.city === city);
            const href = tc ? tc.page : TEAM_PAGES[t];
            return href ? `<a href="${href}">${esc(t)}</a>` : esc(t);
          }).join(" · ")}</p>` : ""}
        <div class="section-head"><h2>All sports bars and supporters clubs in ${esc(city)}</h2><p>${list.length}</p></div>
        <div class="grid" id="mab-grid">${list.map(b => card(b, true)).join("")}</div>
        <p><a href="${cityLink}">Open ${esc(city)} on the full map</a></p>`;
      const map = drawMap(cityMapBox(box, list.length, city), list);
      sortByLocation("mab-grid", list, true, (lat, lng) => { if (map) youMarker(map, lat, lng); });
      addJsonLd("Sports bars in " + city, list);
      addEventsJsonLd(matches);
    }).catch(() => {});
  }

  function renderTeam(box, team, label) {
    Promise.all([loadBars(), fetch("data/fixtures.json").then(r => r.json()).catch(() => ({})), loadTeamCity(), loadMatchPages()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const list = mergeClubs(bars.filter(b => b.isPena && b.team === team), window.mabExtraClubs)
        .sort((a, b) => byFeatured(a, b) || String(a.city).localeCompare(String(b.city)));
      const names = FIXTURE_NAMES[team] || [team];
      const matches = upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21).slice(0, 5);
      const cities = [...new Set(list.map(b => b.city))].filter(c => CITY_PAGES[c]);
      box.innerHTML = `
        ${teamCityChips(teamCity, team, label)}
        ${matchPageChips(matchPages, x => (x.teams || []).includes(team), true)}
        ${matches.length ? `<h2>Next ${esc(label)} matches</h2>${matchList(matches, "")}` : ""}
        <div class="section-head"><h2>${esc(label)} ${clubWord(team)}</h2><p>${list.length}</p></div>
        ${NEAR_BTN}
        <div id="mab-map" class="map"></div>
        <div class="grid" id="mab-grid">${list.map(b => card(b, false)).join("")}</div>
        ${cities.length ? `<p>City guides: ${cities.map(c => `<a href="${CITY_PAGES[c]}">${esc(c)}</a>`).join(" · ")}</p>` : ""}`;
      // No city chosen yet: default blue markers, as on the home map with no match selected
      const map = drawMap(document.getElementById("mab-map"), list);
      cityView(map, bars, list, names, fixtures);
      addJsonLd(label + " " + clubWord(team), list);
      addEventsJsonLd(matches);
      sortByLocation("mab-grid", list, false, (lat, lng) => {
        if (map) {
          youMarker(map, lat, lng);
          map.setView([lat, lng], 8);
        }
      });
    }).catch(() => {});
  }

  // Team page map zoomed into a city: same colours as {team}-in-{city} pages.
  // Green = supporters club of the team or bar that has announced one of its upcoming matches; grey = every other bar in view. Zoomed out: default blue.
  const CITY_ZOOM = 10;
  function cityView(map, bars, clubs, names, fixtures) {
    if (!map) return;
    const teamKeys = new Set(upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21).map(m => m.date + "|" + m.home + "|" + m.away));
    const announced = b => (b.confirmedMatches || []).some(k => teamKeys.has(k));
    const clubNames = new Set(clubs.map(b => String(b.name).toLowerCase()));
    const icons = { green: pin("green"), grey: pin("grey"), blue: new L.Icon.Default() };
    let others = null, inCity = null;
    const update = () => {
      const zoomed = map.getZoom() >= CITY_ZOOM;
      if (zoomed === inCity) return;
      inCity = zoomed;
      map.mabMarkers.forEach(m => m.setIcon(zoomed ? icons.green : icons.blue).setZIndexOffset(zoomed ? 1000 : 0));
      if (!zoomed) { if (others) map.removeLayer(others); return; }
      if (!others) {
        others = L.layerGroup(bars.filter(b => hasCoords(b) && !clubNames.has(String(b.name).toLowerCase()))
          .map(b => L.marker([b.lat, b.lng], { icon: announced(b) ? icons.green : icons.grey, zIndexOffset: announced(b) ? 1000 : 0 })
            .bindPopup(`<strong>${esc(b.name)}</strong><br>${esc(b.address || b.city)}`)));
      }
      others.addTo(map);
    };
    map.on("zoomend", update);
    update();
  }

  function teamCityChips(teamCity, team, label) {
    const pages = teamCity.filter(x => x.team === team);
    if (!pages.length) return "";
    return `<h2>Where to watch ${esc(label)} in your city</h2>
        <div class="filters">${pages.map(x => `<a class="chip" href="${x.page}">${esc(x.city)}</a>`).join("")}</div>`;
  }

  function teamCityLinks(teamCity, team, label) {
    const pages = teamCity.filter(x => x.team === team);
    if (!pages.length) return "";
    return `<p>Where to watch ${esc(label)} in: ${pages.map(x => `<a href="${x.page}">${esc(x.city)}</a>`).join(" · ")}</p>`;
  }

  function renderTeamCity(box, team, label, city) {
    Promise.all([loadBars(), fetch("data/fixtures.json").then(r => r.json()).catch(() => ({})), loadTeamCity(), loadMatchPages()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const clubs = bars.filter(b => b.isPena && b.team === team && b.city === city)
        .sort(byFeatured);
      const names = FIXTURE_NAMES[team] || [team];
      const teamMatches = upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21);
      const matches = teamMatches.slice(0, 5);
      // Green = supporters club of the team or bar that has announced one of its upcoming matches ("confirmedMatches"); grey = every other bar in the city
      const teamKeys = new Set(teamMatches.map(m => m.date + "|" + m.home + "|" + m.away));
      const announced = b => (b.confirmedMatches || []).some(k => teamKeys.has(k));
      const showsTeam = b => (b.isPena && b.team === team) || announced(b);
      const others = bars.filter(b => b.city === city && !(b.isPena && b.team === team))
        .sort((a, b) => (announced(b) ? 1 : 0) - (announced(a) ? 1 : 0) || byFeatured(a, b) || (a.isPena ? 1 : 0) - (b.isPena ? 1 : 0));
      const teamPage = TEAM_PAGES[team], cityPage = CITY_PAGES[city];
      // The list shows the OTHERS_SHOWN bars nearest to the club (announced ones first); the map keeps all of them
      const ref = clubs.find(hasCoords);
      const near = b => ref && hasCoords(b) ? km(ref.lat, ref.lng, b.lat, b.lng) : 9999;
      const shown = others.slice().sort((a, b) => (announced(b) ? 1 : 0) - (announced(a) ? 1 : 0) || near(a) - near(b)).slice(0, OTHERS_SHOWN);
      const allLink = cityPage || "/?city=" + encodeURIComponent(city);
      box.innerHTML = `
        ${matchPageChips(matchPages, x => x.city === city && (x.teams || []).includes(team), false)}
        ${matches.length ? `<h2>Next ${esc(label)} matches</h2>${matchList(matches, city)}` : ""}
        <div class="section-head"><h2>${esc(label)} ${clubWord(team)} in ${esc(city)}</h2><p>${clubs.length}</p></div>
        ${clubs.length > 1 ? NEAR_BTN : ""}
        <div id="mab-map" class="map"></div>
        <div class="grid" id="mab-grid">${clubs.map(b => card(b, false)).join("")}</div>
        ${others.length ? `<div class="section-head"><h2>Sports bars near the ${esc(label)} clubs in ${esc(city)}</h2><p>${shown.length} of ${others.length}</p></div>
        <div class="grid">${shown.map(b => card(b, true)).join("")}</div>
        ${others.length > shown.length ? `<p><a href="${allLink}">See all ${others.length} sports bars in ${esc(city)}</a></p>` : ""}` : ""}
        <p>${teamPage ? `<a href="${teamPage}">All ${esc(label)} ${clubWord(team)}</a>` : ""}${teamPage && cityPage ? " · " : ""}${cityPage ? `<a href="${cityPage}">Sports bars in ${esc(city)}</a>` : ""}</p>
        ${teamCityLinks(teamCity.filter(x => x.city !== city), team, label)}`;
      const map = drawMap(document.getElementById("mab-map"), clubs.concat(others), showsTeam);
      if (clubs.length > 1) sortByLocation("mab-grid", clubs, false, (lat, lng) => { if (map) youMarker(map, lat, lng); });
      addJsonLd(label + " " + clubWord(team) + " in " + city, clubs.concat(shown));
      addEventsJsonLd(matches);
    }).catch(() => {});
  }

  // Big-match page: the lists are already in the HTML, add the map (green = announced the match or supporters club of either team)
  function renderMatch(box, key, city) {
    Promise.all([loadBars(), loadMatchPages()]).then(([bars, matchPages]) => {
      const info = matchPages.find(x => x.match === key && x.city === city);
      const teams = info ? info.teams : key.split("|").slice(1);
      const showsIt = b => (b.confirmedMatches || []).includes(key) || (b.isPena && teams.includes(b.team));
      const list = bars.filter(b => b.city === city);
      drawMap(document.getElementById("mab-map"), list.filter(showsIt).concat(list.filter(b => !showsIt(b)).sort((a, b) => (b.community ? 1 : 0) - (a.community ? 1 : 0) || (a.isPena ? 1 : 0) - (b.isPena ? 1 : 0)).slice(0, 12)), showsIt);
    }).catch(() => {});
  }

  function init() {
    const box = document.getElementById("mab-places");
    if (!box) return;
    if (box.dataset.match && box.dataset.city) renderMatch(box, box.dataset.match, box.dataset.city);
    else if (box.dataset.city && box.dataset.team) renderTeamCity(box, box.dataset.team, box.dataset.label || box.dataset.team, box.dataset.city);
    else if (box.dataset.city) { cityMapBox(box, "", box.dataset.city); renderCity(box, box.dataset.city); }
    else if (box.dataset.team) renderTeam(box, box.dataset.team, box.dataset.label || box.dataset.team);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
