// Match & Bars home (/ and /es/). Uses the shared venue component in mab.js (load Leaflet and mab.js first).
// Layout: one control bar (search: city or bar · optional match · 📍 near me) → the map (main element,
// 3-colour legend on top) → one list of cards synced with the map (12-18 cards + "see more") → explorer, bars banner.
// Start: the map opens around the visitor (GPS if already allowed, else the approximate city from /api/geo, no prompt)
// and the list goes nearest first with the distance on each card; with a match selected, 🟢 confirmed first, then ⚪.
// Without any location: featured first, then the rest (all 🔵 until a match is picked).
// Colours (mab.js › state()): no match selected = every venue blue; a match selected = green (supporters clubs of
// both teams and the venues confirmed for it) or grey (no confirmation recorded yet). The legend follows (#map-legend).
(function () {
  const M = window.MAB;
  const LANG = M.LANG;

  const TX = {
    en: {
      featuredTitle: "Featured venues", confFor: (m) => `Venues for ${m}`, cityTitle: (c) => `Sports bars and supporters clubs in ${c}`,
      nearTitle: "Venues near you", nearCity: (c) => `Venues near ${c}`, resultsTitle: (q) => `Results for “${q}”`,
      teamTitle: (t, c) => `${t} clubs and bars` + (c ? ` in ${c}` : ""), sportTitle: (sp, c) => `Venues that show ${sp}` + (c ? ` in ${c}` : ""),
      geoAsk: "Asking for your location… allow it in the browser.", geoNo: "This browser cannot share your location. Here are the featured venues.",
      geoOk: "Showing the venues nearest to you.", geoBlocked: "Location not shared. Here are the featured venues.",
      geoApprox: (c) => `Approximate location${c ? ": " + c : ""}. Not there? Tap 📍 Near me.`
    },
    es: {
      featuredTitle: "Locales destacados", confFor: (m) => `Locales para el ${m}`, cityTitle: (c) => `Bares deportivos y peñas en ${c}`,
      nearTitle: "Locales cerca de ti", nearCity: (c) => `Locales cerca de ${c}`, resultsTitle: (q) => `Resultados para «${q}»`,
      teamTitle: (t, c) => `Peñas y bares del ${t}` + (c ? ` en ${c}` : ""), sportTitle: (sp, c) => `Locales que ponen ${sp}` + (c ? ` en ${c}` : ""),
      geoAsk: "Pidiendo tu ubicación… permítela en el navegador.", geoNo: "Este navegador no puede compartir la ubicación. Aquí tienes los locales destacados.",
      geoOk: "Mostrando los locales más cercanos.", geoBlocked: "No has compartido la ubicación. Aquí tienes los locales destacados.",
      geoApprox: (c) => `Ubicación aproximada${c ? ": " + c : ""}. ¿No estás ahí? Pulsa 📍 Cerca de mí.`
    }
  };
  const tx = (k, ...a) => { const v = TX[LANG][k]; return M.plural(typeof v === "function" ? v(...a) : v); };

  const CITY_CENTERS = {
    Barcelona: [41.387, 2.168], London: [51.507, -0.127], Paris: [48.857, 2.351], Madrid: [40.417, -3.703],
    Berlin: [52.52, 13.405], Rome: [41.903, 12.496], Amsterdam: [52.373, 4.89], Dublin: [53.35, -6.26],
    Munich: [48.137, 11.576], Lisbon: [38.722, -9.139], "New York": [40.758, -73.985], Sitges: [41.235, 1.812],
    Frankfurt: [50.1109, 8.6821], Düsseldorf: [51.2277, 6.7735], Stuttgart: [48.7758, 9.1829], Leipzig: [51.3397, 12.3731],
    Dortmund: [51.5136, 7.4653], Nuremberg: [49.4521, 11.0767], Hannover: [52.3759, 9.7320],
    Liverpool: [53.4084, -2.9916], Manchester: [53.4808, -2.2426],
    Milan: [45.464, 9.19], Zurich: [47.377, 8.54], Bilbao: [43.263, -2.935], Brussels: [50.847, 4.352], "Kraków": [50.062, 19.94],
    Cork: [51.8975, -8.4735], Cardiff: [51.4805, -3.1785], Prague: [50.0855, 14.4215], Ljubljana: [46.0525, 14.507],
    Charlotte: [35.2271, -80.8431], "Los Angeles": [34.0522, -118.2937], "Mexico City": [19.41, -99.166], Tokyo: [35.667, 139.71], Washington: [38.905, -77.03],
    Istanbul: [41.02, 29.0], Oslo: [59.916, 10.745], Stockholm: [59.326, 18.06], Boston: [42.361, -71.07], Copenhagen: [55.68, 12.571],
    Philadelphia: [39.95, -75.16], Benidorm: [38.5371, -0.1151], Sevilla: [37.3886, -5.9823], Athens: [37.978, 23.735], Tilburg: [51.5571, 5.0902], Luxembourg: [49.6114, 6.133],
    Pittsburgh: [40.4457, -79.985], Providence: [41.8237, -71.4156], Galway: [53.2741, -9.0529], Budapest: [47.5025, 19.056], "Cluj-Napoca": [46.7671, 23.5875],
    Tampere: [61.4978, 23.765],
    Atlanta: [33.79, -84.38], Miami: [25.774, -80.21], Jacksonville: [30.3, -81.62], Orlando: [28.5, -81.41], Tampa: [27.965, -82.47], Raleigh: [35.82, -78.67], Nashville: [36.162, -86.775], Greenville: [34.848, -82.37], Houston: [29.752, -95.4], Dallas: [32.82, -96.8], Singapore: [1.315, 103.86], Honolulu: [21.2925, -157.838], Anchorage: [61.185, -149.865], "Guadalajara (Mexico)": [20.6825, -103.365]
  };
  const CITY_ES = {
    "Addis Ababa": "Adís Abeba", Amsterdam: "Ámsterdam", Antwerp: "Amberes", Athens: "Atenas", Avignon: "Aviñón", Basel: "Basilea", Bayonne: "Bayona", Belgrade: "Belgrado", Bergamo: "Bérgamo", Berlin: "Berlín", Bern: "Berna", Bologna: "Bolonia", Bordeaux: "Burdeos", Bruges: "Brujas", Brussels: "Bruselas", Bucharest: "Bucarest", Cairo: "El Cairo", "Cape Town": "Ciudad del Cabo",
    Cologne: "Colonia", Copenhagen: "Copenhague", Corfu: "Corfú", Dublin: "Dublín", Edinburgh: "Edimburgo", Florence: "Florencia", Frankfurt: "Fráncfort", Freiburg: "Friburgo de Brisgovia", Fribourg: "Friburgo", Geneva: "Ginebra", Genoa: "Génova", Ghent: "Gante", Gothenburg: "Gotemburgo",
    Hamburg: "Hamburgo", Istanbul: "Estambul", Izmir: "Esmirna", Johannesburg: "Johannesburgo", Koblenz: "Coblenza", "Kraków": "Cracovia", Lausanne: "Lausana", Leuven: "Lovaina", "Liège": "Lieja", Lisbon: "Lisboa", Ljubljana: "Liubliana", Luxembourg: "Luxemburgo", London: "Londres", Lucerne: "Lucerna", Marseille: "Marsella", "Mexico City": "Ciudad de México", "Guadalajara (Mexico)": "Guadalajara (México)",
    Milan: "Milán", Modena: "Módena", Munich: "Múnich", Naples: "Nápoles", "New York": "Nueva York", Nice: "Niza", "Nîmes": "Nimes", Nuremberg: "Núremberg",
    Paris: "París", Perpignan: "Perpiñán", Philadelphia: "Filadelfia", "Plzeň": "Pilsen", Prague: "Praga", Reykjavik: "Reikiavik", Rhodes: "Rodas", Rome: "Roma", Seoul: "Seúl", Singapore: "Singapur", Sofia: "Sofía", "St. Gallen": "San Galo", Stockholm: "Estocolmo", Strasbourg: "Estrasburgo", "The Hague": "La Haya", Thessaloniki: "Salónica",
    Sydney: "Sídney", Tokyo: "Tokio", Tunis: "Túnez", Turin: "Turín", Venice: "Venecia", Vienna: "Viena", Warsaw: "Varsovia", "Wrocław": "Breslavia", Zurich: "Zúrich"
  };
  const cityName = (c) => LANG === "es" ? (CITY_ES[c] || c) : c;

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  // "/#city=Denver": redirects of past match pages (vercel.json) point to the canonical home and keep the city here
  const hashCity = new URLSearchParams(location.hash.slice(1)).get("city");
  if (hashCity && !params.get("city")) params.set("city", hashCity);

  let bars = [];
  let venues = [];
  let featured = new Set();   // venues written in the HTML by tools/prerender_places.py (#home-featured)
  let ctx = {};               // { match: { key, teams, date, competition, label } } or { round } (no match: filter "Confirmed this week")
  let round = null;           // current round from data/fixtures.json (mab.js › roundOf)
  let listType = params.get("confirmed") ? "round" : "all"; // type filter of the list ("round", "confirmed"), kept when the list is mounted again; ?confirmed=week starts with "Confirmed this week" on
  let scope = { kind: "all" }; // all | city {city} | near {pos, city?, approx?} | text {q}
  let userPos = null;
  let list = null;
  let mapApi = null;

  // ---------- Team names (match selector -> bars.json "team") ----------
  function normalizeTeamName(name) {
    const map = {
      "Barcelona": "Barcelona", "FC Barcelona": "Barcelona", "Barça": "Barcelona", "Barca": "Barcelona",
      "Real Madrid": "Real Madrid", "Madrid": "Real Madrid", "Real Madrid CF": "Real Madrid",
      "Atlético Madrid": "Atlético Madrid", "Atletico Madrid": "Atlético Madrid",
      "Atlético de Madrid": "Atlético Madrid", "Atletico de Madrid": "Atlético Madrid",
      "Atleti": "Atlético Madrid", "Atlético": "Atlético Madrid", "Atletico": "Atlético Madrid",
      "Arsenal": "Arsenal", "Arsenal FC": "Arsenal",
      "Liverpool": "Liverpool", "Liverpool FC": "Liverpool", "LFC": "Liverpool",
      "Manchester United": "Manchester United", "Man United": "Manchester United", "Man Utd": "Manchester United",
      "Manchester City": "Manchester City", "Man City": "Manchester City",
      "Everton": "Everton", "Everton FC": "Everton", "The Toffees": "Everton", "Toffees": "Everton",
      "Chelsea": "Chelsea", "Chelsea FC": "Chelsea",
      "Bayern": "Bayern", "Bayern Munich": "Bayern", "Bayern München": "Bayern",
      "Borussia Dortmund": "Borussia Dortmund", "Dortmund": "Borussia Dortmund", "BVB": "Borussia Dortmund",
      "Paris Saint-Germain": "Paris Saint-Germain", "PSG": "Paris Saint-Germain",
      "AS Roma": "AS Roma", "Roma": "AS Roma",
      "Aston Villa": "Aston Villa", "Leeds United": "Leeds United", "Leeds": "Leeds United",
      "Fulham": "Fulham", "Brentford": "Brentford", "Celtic": "Celtic",
      "Athletic Club": "Athletic Club", "Athletic": "Athletic Club",
      "Real Betis": "Real Betis", "Betis": "Real Betis",
      "Boca Juniors": "Boca Juniors", "Boca": "Boca Juniors",
      "River Plate": "River Plate", "River": "River Plate",
      "Pittsburgh Steelers": "Pittsburgh Steelers", "Steelers": "Pittsburgh Steelers",
      "Cincinnati Bengals": "Cincinnati Bengals", "Bengals": "Cincinnati Bengals"
    };
    return map[name] || name;
  }
  window.normalizeTeamName = normalizeTeamName;

  // ?team= from links (fixtures, team pages) may be a page slug ("barca", "liverpool") or a name in any case:
  // turn it into the "team" of bars.json, or the filter finds nothing and the map opens empty and grey
  const TEAM_SLUGS = {
    barca: "Barcelona", madrid: "Real Madrid", realmadrid: "Real Madrid", atletico: "Atlético Madrid",
    liverpool: "Liverpool", arsenal: "Arsenal", manutd: "Manchester United", "manchester-city": "Manchester City",
    mancity: "Manchester City", everton: "Everton", bayern: "Bayern", boca: "Boca Juniors", river: "River Plate",
    chelsea: "Chelsea", tottenham: "Tottenham", spurs: "Tottenham", leeds: "Leeds United", newcastle: "Newcastle", benfica: "Benfica", "fc-porto": "Porto", "sporting-cp": "Sporting CP", "borussia-dortmund": "Borussia Dortmund", "real-betis": "Real Betis", "sevilla-fc": "Sevilla", "athletic-club": "Athletic Club", "49ers": "San Francisco 49ers"
  };
  function resolveTeam(raw) {
    if (!raw) return "";
    const slug = TEAM_SLUGS[raw.toLowerCase()];
    if (slug) return slug;
    const name = normalizeTeamName(raw), low = M.norm(name);
    const known = bars.find((b) => b.team && M.norm(b.team) === low);
    return known ? known.team : name;
  }

  function setStatus(msg) { const el = $("geo-status"); if (el) el.textContent = msg || ""; }

  // ---------- What the list and the map show ----------
  function pool() {
    if (scope.kind === "city") return venues.filter((v) => v.city === scope.city);
    // From the map buttons of team, team-in-city and guide pages: ?team=, ?sport=, optionally with ?city=
    if (scope.kind === "filter") return venues.filter((v) => (!scope.city || v.city === scope.city)
      && (!scope.team || v.clubs.some((c) => c.team === scope.team)) && (!scope.sport || v.sports.has(scope.sport)));
    if (scope.kind === "text") {
      const words = M.norm(scope.q).split(/\s+/).filter(Boolean);
      return venues.filter((v) => {
        const hay = M.norm([v.name, v.city, cityName(v.city), v.address, v.barrio, ...v.clubs.map((c) => c.name)].join(" "));
        return words.every((w) => hay.includes(w));
      });
    }
    return venues;
  }

  function title() {
    if (scope.kind === "city") return tx("cityTitle", cityName(scope.city));
    if (scope.kind === "text") return tx("resultsTitle", scope.q);
    if (scope.kind === "filter") return scope.team ? tx("teamTitle", scope.team, scope.city && cityName(scope.city)) : tx("sportTitle", scope.sport.toUpperCase(), scope.city && cityName(scope.city));
    if (ctx.match) return tx("confFor", ctx.match.label);
    if (scope.kind === "near") return scope.city ? tx("nearCity", scope.city) : tx("nearTitle");
    return tx("featuredTitle");
  }

  function render(refit) {
    const items = pool();
    $("list-title").textContent = title();
    const lg = $("map-legend");
    if (lg) lg.innerHTML = M.legend(ctx, true);
    // The featured cards written in the HTML (for search engines and visitors without JavaScript) leave the page
    // as soon as the real list is drawn, so only one list is ever shown under the map
    const fixed = $("home-featured");
    if (fixed) fixed.remove();
    // Distances on the cards only from a real location (GPS), never from the approximate IP city
    const from = scope.kind === "near" && !scope.approx ? scope.pos : (userPos || null);
    list = M.mountList($("home-list"), items, {
      ctx, pageSize: 18, orderBy: "state", featured: scope.kind === "all" ? featured : null,
      search: false, near: false, areas: scope.kind === "city", type: listType, onType: (tp) => { listType = tp; },
      // c = ctx plus roundOn while "Confirmed this week" is on: the map and the legend follow the list's filter
      onChange: (shown, c) => { if (mapApi) mapApi.update(shown, c); if (lg) lg.innerHTML = M.legend(c, true); }
    });
    if (from) list.setFrom(from);
    syncView();
    if (mapApi && refit) {
      if (scope.kind === "near") fitNear();
      else if (scope.kind === "all" && !ctx.match) mapApi.map.setView([30, 0], 2);
      else mapApi.refit(items);
    }
  }

  // The cards under the map are the venues in the current map view (zoom 4 or closer; the whole world shows them all):
  // no match, nearest to the visitor (or to the map centre) first; with a match, confirmed first, then the rest
  function syncView() {
    if (!list || !mapApi) return;
    const map = mapApi.map;
    if (map.getZoom() < 4) return list.setView(null);
    const b = map.getBounds(), c = map.getCenter();
    list.setView({ inside: (v) => v.lat != null && b.contains([v.lat, v.lng]), centre: [c.lat, c.lng] });
  }

  // Around the visitor and centred on them: a radius that reaches their 3 nearest venues (at least 1.2 km, so a city
  // centre opens at neighbourhood zoom); with nothing within 30 km, their point plus the 3 nearest venues
  function fitNear() {
    const p = scope.pos, map = mapApi.map;
    const d = venues.filter((v) => v.lat != null).map((v) => [M.km(p[0], p[1], v.lat, v.lng), v]).sort((a, b) => a[0] - b[0]);
    const third = d.length > 2 ? d[2][0] : Infinity;
    map.invalidateSize();
    if (third <= 30) map.fitBounds(L.latLng(p[0], p[1]).toBounds(Math.max(1.2, third * 1.1) * 2000), { maxZoom: 15 });
    else map.fitBounds(L.latLngBounds([p, ...d.slice(0, 3).map((x) => [x[1].lat, x[1].lng])]).pad(0.15), { maxZoom: 13 });
  }

  // ---------- Map: the main element, drawn as soon as the data is here ----------
  function initMap() {
    if (typeof L === "undefined") return Promise.resolve();
    return M.loadCluster().then(() => {
      mapApi = M.drawMap($("map"), pool(), ctx, { refit: false, maxZoom: 14 });
      // Listen before the first move, so the cards follow the map from the start
      if (mapApi) mapApi.map.on("moveend", syncView);
      if (mapApi && scope.kind === "all") mapApi.map.setView([30, 0], 2);
      // A filter with no venues on the map must still show the world map, never an empty grey box
      else if (mapApi && scope.kind !== "near" && !pool().some((v) => v.lat != null)) mapApi.map.setView([30, 0], 2);
      // The location may have arrived before the map: open straight on it
      if (mapApi && scope.kind === "near") { fitNear(); if (!scope.approx) mapApi.you(scope.pos[0], scope.pos[1]); }
      syncView();
    });
  }

  // ---------- Search: a city shows that city; anything else filters by name, team, street or neighbourhood ----------
  // Search terms go to GA4 only when they look like a place or a bar (no emails, phone numbers or long text)
  function safeTerm(q) { return /@|\d{5,}/.test(q) || q.length > 40 ? "" : q.toLowerCase(); }
  let lastTracked = "";

  function search(q) {
    q = (q || "").trim();
    if (!q) { scope = { kind: "all" }; return render(true); }
    const nq = M.norm(q);
    const cities = [...new Set(venues.map((v) => v.city))];
    const hit = cities.find((c) => M.norm(c) === nq || M.norm(cityName(c)) === nq);
    scope = hit ? { kind: "city", city: hit } : { kind: "text", q };
    render(true);
    const term = safeTerm(q);
    if (term && term !== lastTracked) { lastTracked = term; M.track("search", { search_term: term, search_scope: scope.kind, results: pool().length }); }
  }

  let typing = null;
  $("q").addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => { const q = $("q").value.trim(); if (!q || q.length >= 2) search(q); }, 350);
  });
  $("search-form").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(typing); search($("q").value); });

  // ---------- 📍 Near me ----------
  $("near-btn").addEventListener("click", () => {
    if (!navigator.geolocation) { setStatus(tx("geoNo")); scope = { kind: "all" }; return render(true); }
    setStatus(tx("geoAsk"));
    navigator.geolocation.getCurrentPosition((pos) => {
      userPos = [pos.coords.latitude, pos.coords.longitude];
      remember(userPos, "", "gps");
      $("q").value = "";
      scope = { kind: "near", pos: userPos };
      setStatus(tx("geoOk"));
      render(true);
      M.track("use_location", { result: "granted" });
      if (mapApi) mapApi.you(userPos[0], userPos[1]);
    }, () => {
      M.track("use_location", { result: "denied" });
      setStatus(tx("geoBlocked"));
      scope = { kind: "all" };
      render(true);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
  });

  // ---------- Start around the visitor, without asking ----------
  // The approximate IP city (/api/geo) is asked as soon as the script runs and used as soon as it arrives. If the
  // browser already allows the location, the GPS refines it when it comes (it can take seconds or fail: nothing waits)
  const ipGeo = fetch("/api/geo").then((r) => r.ok ? r.json() : {}).catch(() => ({}));
  function gps() {
    if (!navigator.permissions || !navigator.geolocation) return Promise.resolve(null);
    return navigator.permissions.query({ name: "geolocation" }).then((perm) => perm.state !== "granted" ? null : new Promise((ok) =>
      navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { timeout: 10000, maximumAge: 600000 })
    )).catch(() => null);
  }
  // The last location is kept only in this browser (localStorage, 30 days), so the next visit opens on it at once,
  // even if the IP lookup is blocked or the GPS is slow. A GPS fix wins over the IP city; a remembered IP city is
  // only a placeholder that today's IP city replaces (mobile networks often place the IP in another city)
  function remember(pos, city, src) {
    try { localStorage.setItem("mab-pos", JSON.stringify({ lat: pos[0], lng: pos[1], city: city || "", src, t: Date.now() })); } catch (e) { /* private mode */ }
  }
  function recall() {
    try {
      const s = JSON.parse(localStorage.getItem("mab-pos") || "null");
      return s && typeof s.lat === "number" && typeof s.lng === "number" && Date.now() - s.t < 30 * 864e5 ? s : null;
    } catch (e) { return null; }
  }
  function goNear(pos, city, approx) {
    // Only while the visitor has not searched, filtered or located themselves (the GPS may replace the IP city)
    if (scope.kind !== "all" && !(scope.kind === "near" && scope.approx)) return;
    if (!approx) userPos = pos;
    scope = { kind: "near", pos, city, approx };
    setStatus(approx ? tx("geoApprox", city) : "");
    render(true);
    if (mapApi && !approx) mapApi.you(pos[0], pos[1]);
  }

  // ---------- Match selector (optional) ----------
  function initMatchSelector(fixtures) {
    const select = $("match-select");
    if (!select) return;
    while (select.options.length > 1) select.remove(1);
    (fixtures.competitions || []).forEach((comp) => {
      if (!comp.matches || !comp.matches.length) return;
      const group = document.createElement("optgroup");
      group.label = comp.name;
      comp.matches.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = JSON.stringify({ home: m.home, away: m.away, date: m.date, competition: comp.name });
        opt.textContent = m.home + " vs " + m.away;
        group.appendChild(opt);
      });
      select.appendChild(group);
    });
    // GA4: select_match (key event) only for a match the visitor picks here, once per match and visit to the page. A match that
    // comes in the URL (?match=, ads, stories and links from other pages) is match_preselected, which is not a key event
    let fromUrl = false;
    const picked = new Set();
    select.addEventListener("change", () => {
      ctx = { round };
      if (select.value) {
        try {
          const s = JSON.parse(select.value);
          ctx = { match: { key: s.date + "|" + s.home + "|" + s.away, teams: [s.home, s.away].map(normalizeTeamName), date: s.date, competition: s.competition || "", label: s.home + " vs " + s.away } };
        } catch (e) { ctx = { round }; }
      }
      // Kept for community.js and older scripts
      window.currentMatchTeams = ctx.match ? ctx.match.teams : [];
      window.currentMatchKey = ctx.match ? ctx.match.key : "";
      render(false);
      if (!ctx.match || (!fromUrl && picked.has(ctx.match.key))) return;
      if (!fromUrl) picked.add(ctx.match.key);
      M.track(fromUrl ? "match_preselected" : "select_match", { source: fromUrl ? "url" : "selector", match_key: ctx.match.key, competition: ctx.match.competition || "", confirmed_venues: pool().filter((v) => M.state(v, ctx) === "green").length });
    });
    // Preselect a match from the URL (?match=fecha|local|visitante), used by the "Where to watch" links on city and team pages
    const wanted = params.get("match");
    if (wanted) {
      const parts = wanted.split("|");
      if (parts.length === 3) {
        let found = [...select.options].find((o) => { try { const s = JSON.parse(o.value); return s.date === parts[0] && s.home === parts[1] && s.away === parts[2]; } catch (e) { return false; } });
        if (!found) {
          found = document.createElement("option");
          found.value = JSON.stringify({ home: parts[1], away: parts[2], date: parts[0] });
          found.textContent = parts[1] + " vs " + parts[2];
          select.appendChild(found);
        }
        select.value = found.value;
        fromUrl = true;
        select.dispatchEvent(new Event("change"));
        fromUrl = false;
      }
    }
  }

  // ---------- Explorer counts (unique venues per city, clubs per team) ----------
  function fillCounts() {
    const cityCounts = {}, teamCounts = {};
    venues.forEach((v) => {
      cityCounts[v.city] = (cityCounts[v.city] || 0) + 1;
      v.clubs.forEach((c) => { if (c.team) teamCounts[c.team] = (teamCounts[c.team] || 0) + 1; });
    });
    document.querySelectorAll(".xc-n[data-count]").forEach((el) => {
      const n = (el.dataset.count === "city" ? cityCounts : teamCounts)[el.dataset.key];
      if (n) el.textContent = n;
    });
  }

  // ---------- Approved bars from for-bars.html that are not in bars.json (community.js sends them) ----------
  let ownerBars = [];
  function regroup() {
    const ids = new Set(bars.map((b) => b.id));
    venues = M.groupVenues(bars.concat(ownerBars.filter((b) => !ids.has(b.id))));
  }
  window.mabAddOwnerBars = (l) => { ownerBars = l || []; if (bars.length) { regroup(); M.fillRound(venues, round); render(false); } };
  window.mabRerender = () => { if (bars.length) render(false); };

  // ---------- Start ----------
  async function load() {
    featured = new Set([...document.querySelectorAll("#home-featured [data-venue]")].map((el) => el.dataset.venue));
    const [data, fixtures] = await Promise.all([
      fetch("/data/bars.json").then((r) => r.json()),
      fetch("/data/fixtures.json").then((r) => r.json()).catch(() => ({})),
      M.loadConfirmations()
    ]);
    bars = data;
    // Matches a bar has announced itself (flyer, Instagram): "confirmedMatches" in bars.json (community.js › mabBarConfirmed)
    const staticConfirmed = {};
    bars.forEach((b) => (b.confirmedMatches || []).forEach((k) => { (staticConfirmed[k] = staticConfirmed[k] || new Set()).add(b.id); }));
    window.mabStaticConfirmed = (barId, matchKey) => !!(matchKey && staticConfirmed[matchKey] && staticConfirmed[matchKey].has(barId));
    regroup();
    fillCounts();
    const c = params.get("city");
    const cityOk = c && venues.some((v) => v.city === c);
    const team = resolveTeam((params.get("team") || "").slice(0, 40)), sport = (params.get("sport") || "").toLowerCase().slice(0, 20);
    if (team || sport) scope = { kind: "filter", city: cityOk ? c : "", team, sport };
    else if (cityOk) { scope = { kind: "city", city: c }; $("q").value = cityName(c); }
    if (scope.kind === "all") {
      const last = recall();
      if (last) goNear([last.lat, last.lng], last.city, true);
      ipGeo.then((g) => {
        if ((last && last.src === "gps") || typeof g.lat !== "number" || typeof g.lng !== "number") return;
        goNear([g.lat, g.lng], g.city || "", true);
        remember([g.lat, g.lng], g.city || "", "ip");
      });
      gps().then((p) => { if (p) { goNear(p, "", false); remember(p, "", "gps"); } });
    }
    round = M.roundOf(fixtures);
    ctx = { round };
    M.fillRound(venues, round);
    initMatchSelector(fixtures);
    if (!params.get("match")) render(false);
    await initMap();
    if (scope.kind !== "all" && scope.kind !== "near" && mapApi) mapApi.refit(pool());
  }

  load();
})();
