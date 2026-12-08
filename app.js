// Match & Bars home (/ and /es/). Uses the shared venue component in mab.js (load it first).
// Blocks: 1 hero (search, quick chips, match + city selectors) · 2 "Confirmed for this round" (also the results
// area for a search, a city, a match or "near me") · lazy-loaded map · 3 explorer by city and team · 4 bars banner.
// Map colours (mab.js): blue = official supporters club, grey = sports bar, green = confirmed for the selected
// match or with a valid round confirmation. Picking a match turns green the clubs of both teams and the bars that
// confirmed it.
(function () {
  const M = window.MAB;
  const LANG = M.LANG;

  const TX = {
    en: {
      confTitle: "Confirmed for this round", featuredTitle: "Featured venues", nearTitle: "Featured venues near you",
      confFor: (m) => `Confirmed for ${m}`, resultsTitle: "Results", todayTitle: "Confirmed for today's matches",
      cityTitle: (c) => `Sports bars and supporters clubs in ${c}`, nearResults: "Venues near you",
      noneConfirmed: "No venue has confirmed this yet. Here are the official clubs and sports bars to check:",
      confNote: "Venues in green have confirmed they show this round's matches. Until confirmations come in, here are featured venues; always check with the bar.",
      geoAsk: "Asking for your location… allow it in the browser.", geoNo: "This browser cannot share your location. Pick a city.",
      geoOk: "Showing the venues nearest to you.", geoBlocked: "Location blocked. Pick a city or try again.",
      anyCity: "All cities", topCities: "Main cities", otherCities: "Other cities", seeCity: (c) => `See the ${c} guide →`
    },
    es: {
      confTitle: "Confirmados para esta jornada", featuredTitle: "Locales destacados", nearTitle: "Locales destacados cerca de ti",
      confFor: (m) => `Confirmados para el ${m}`, resultsTitle: "Resultados", todayTitle: "Confirmados para los partidos de hoy",
      cityTitle: (c) => `Bares deportivos y peñas en ${c}`, nearResults: "Locales cerca de ti",
      noneConfirmed: "Todavía ningún local lo ha confirmado. Estas son las peñas y bares deportivos que conviene consultar:",
      confNote: "Los locales en verde han confirmado que ponen los partidos de esta jornada. Mientras llegan las confirmaciones, aquí tienes locales destacados; confirma siempre con el bar.",
      geoAsk: "Pidiendo tu ubicación… permítela en el navegador.", geoNo: "Este navegador no puede compartir la ubicación. Elige una ciudad.",
      geoOk: "Mostrando los locales más cercanos.", geoBlocked: "Ubicación bloqueada. Elige una ciudad o vuelve a intentarlo.",
      anyCity: "Todas las ciudades", topCities: "Ciudades principales", otherCities: "Otras ciudades", seeCity: (c) => `Ver la guía de ${c} →`
    }
  };
  const tx = (k, ...a) => { const v = TX[LANG][k]; return typeof v === "function" ? v(...a) : v; };

  const CITY_CENTERS = {
    Barcelona: [41.387, 2.168], London: [51.507, -0.127], Paris: [48.857, 2.351], Madrid: [40.417, -3.703],
    Berlin: [52.52, 13.405], Rome: [41.903, 12.496], Amsterdam: [52.373, 4.89], Dublin: [53.35, -6.26],
    Munich: [48.137, 11.576], Lisbon: [38.722, -9.139], "New York": [40.758, -73.985], Sitges: [41.235, 1.812],
    Frankfurt: [50.1109, 8.6821], Düsseldorf: [51.2277, 6.7735], Stuttgart: [48.7758, 9.1829], Leipzig: [51.3397, 12.3731],
    Dortmund: [51.5136, 7.4653], Nuremberg: [49.4521, 11.0767], Hannover: [52.3759, 9.7320],
    Liverpool: [53.4084, -2.9916], Manchester: [53.4808, -2.2426]
  };
  const CITY_PAGES = {
    "Barcelona": "barcelona", "London": "london", "New York": "new-york", "Paris": "paris", "Madrid": "madrid",
    "Dublin": "dublin", "Berlin": "berlin", "Rome": "rome", "Amsterdam": "amsterdam", "Munich": "munich",
    "Lisbon": "lisbon", "Liverpool": "liverpool-city", "Manchester": "manchester"
  };
  const CITY_ES = {
    Amsterdam: "Ámsterdam", Athens: "Atenas", Berlin: "Berlín", Bordeaux: "Burdeos", "Cape Town": "Ciudad del Cabo",
    Copenhagen: "Copenhague", Dublin: "Dublín", Edinburgh: "Edimburgo", Florence: "Florencia", Frankfurt: "Fráncfort",
    Hamburg: "Hamburgo", Lisbon: "Lisboa", London: "Londres", Marseille: "Marsella", "Mexico City": "Ciudad de México",
    Milan: "Milán", Munich: "Múnich", Naples: "Nápoles", "New York": "Nueva York", Nice: "Niza", Nuremberg: "Núremberg",
    Paris: "París", Philadelphia: "Filadelfia", Rome: "Roma", Seoul: "Seúl", Singapore: "Singapur", Stockholm: "Estocolmo",
    Sydney: "Sídney", Tokyo: "Tokio", Turin: "Turín", Vienna: "Viena", Warsaw: "Varsovia", Zurich: "Zúrich"
  };
  const cityName = (c) => LANG === "es" ? (CITY_ES[c] || c) : c;

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  let bars = [];
  let venues = [];
  let ctx = {};             // { match: { key, teams, date, competition, label } }
  let city = params.get("city") || "";
  let userPos = null;       // [lat, lng]
  let mode = "featured";    // featured | results
  let list = null;          // mab.js list controller (results)
  let mapApi = null;
  let shown = [];           // venues on the map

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

  // ---------- Static texts (data-i18n): the HTML is already in its language; only the dynamic ones change ----------
  function setStatus(msg) { const el = $("geo-status"); if (el) el.textContent = msg || ""; }

  // ---------- Block 2: confirmed / featured / results ----------
  function nearSort(arr) {
    if (!userPos) return arr;
    return arr.map((v) => { v.distance = v.lat != null ? M.km(userPos[0], userPos[1], v.lat, v.lng) : 9999; return v; })
      .sort((a, b) => a.distance - b.distance);
  }

  function setTitle(text, count) {
    $("conf-title").textContent = text;
    $("conf-count").textContent = count != null ? M.t("count", count) : "";
  }

  function renderFeatured() {
    mode = "featured";
    $("home-results").hidden = true;
    const grid = $("home-featured");
    grid.hidden = false;
    let pool = venues.filter((v) => M.state(v, ctx) === "green");
    if (ctx.match) {
      pool = nearSort(pool).slice(0, 12);
      setTitle(tx("confFor", ctx.match.label), pool.length);
      if (!pool.length) {
        // Nobody confirmed yet: the clubs and bars that are worth asking (nearest first when we know where you are)
        const alt = nearSort(M.order(venues.slice(), ctx)).slice(0, 12);
        $("conf-note").textContent = tx("noneConfirmed");
        grid.innerHTML = alt.map((v) => M.card(v, ctx)).join("");
        return syncMap(alt);
      }
      $("conf-note").textContent = tx("confNote");
      grid.innerHTML = pool.map((v) => M.card(v, ctx)).join("");
      return syncMap(pool);
    }
    $("conf-note").textContent = tx("confNote");
    if (pool.length) {
      pool = nearSort(pool).slice(0, 12);
      setTitle(tx("confTitle"), pool.length);
      grid.innerHTML = pool.map((v) => M.card(v, ctx)).join("");
      return syncMap(pool);
    }
    // No confirmations yet: keep the featured venues written in the HTML, or the nearest ones once we know where you are
    if (userPos) {
      const near = nearSort(venues.filter((v) => v.lat != null)).slice(0, 12);
      setTitle(tx("nearTitle"), null);
      grid.innerHTML = near.map((v) => M.card(v, ctx)).join("");
      return syncMap(near);
    }
    setTitle(tx("featuredTitle"), null);
    syncMap(venues);
  }

  function renderResults(title, pool, opts) {
    mode = "results";
    $("home-featured").hidden = true;
    const box = $("home-results");
    box.hidden = false;
    setTitle(title, null);
    const page = city && CITY_PAGES[city] ? `<p class="city-guide-link"><a href="${M.link(CITY_PAGES[city])}">${tx("seeCity", M.esc(cityName(city)))}</a></p>` : "";
    box.innerHTML = page + '<div id="home-list"></div>';
    list = M.mountList($("home-list"), pool, Object.assign({ ctx, pageSize: 12, near: false, onChange: (l) => syncMap(l) }, opts || {}));
    if (opts && opts.type) list.setType(opts.type);
    if (opts && opts.from) list.setFrom(opts.from);
  }

  function refresh() {
    if (city) {
      return renderResults(tx("cityTitle", cityName(city)), venues.filter((v) => v.city === city));
    }
    const q = ($("q").value || "").trim();
    if (q) return search(q);
    if (mode === "results" && list) { list.setContext(ctx); return; }
    renderFeatured();
  }

  function search(q) {
    const nq = M.norm(q);
    // A city name (English or Spanish) shows that city
    const hit = Object.keys(CITY_PAGES).concat([...new Set(venues.map((v) => v.city))])
      .find((c) => M.norm(c) === nq || M.norm(cityName(c)) === nq);
    if (hit) { city = hit; $("city").value = hit; $("q").value = ""; return refresh(); }
    renderResults(tx("resultsTitle"), venues, {});
    list.setQuery(q);
  }

  // ---------- Map (lazy: Leaflet loads when the map is near the screen or when you ask for it) ----------
  let leafletPromise = null;
  function loadLeaflet() {
    if (typeof L !== "undefined") return Promise.resolve();
    if (leafletPromise) return leafletPromise;
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    leafletPromise = new Promise((res) => {
      const s = document.createElement("script");
      s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    }).then(() => M.loadCluster());
    return leafletPromise;
  }

  function showMap() {
    if (mapApi) return Promise.resolve();
    return loadLeaflet().then(() => {
      if (mapApi || typeof L === "undefined") return;
      const el = $("map");
      el.innerHTML = "";
      el.classList.remove("map-lazy");
      mapApi = M.drawMap(el, shown.length ? shown : venues, ctx, { refit: true, maxZoom: 14 });
      if (userPos) mapApi.you(userPos[0], userPos[1]);
    });
  }

  function syncMap(l) {
    shown = l || venues;
    if (!mapApi) return;
    mapApi.update(shown, ctx);
    if (userPos) mapApi.you(userPos[0], userPos[1]);
  }

  function lazyMap() {
    const el = $("map");
    const btn = $("map-load");
    if (btn) btn.addEventListener("click", showMap);
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); showMap(); }
      }, { rootMargin: "200px" });
      io.observe(el);
    }
  }

  // ---------- Location ----------
  function locate() {
    if (!navigator.geolocation) { setStatus(tx("geoNo")); return; }
    setStatus(tx("geoAsk"));
    navigator.geolocation.getCurrentPosition((pos) => {
      userPos = [pos.coords.latitude, pos.coords.longitude];
      city = ""; $("city").value = "";
      setStatus(tx("geoOk"));
      const near = venues.filter((v) => v.lat != null && M.km(userPos[0], userPos[1], v.lat, v.lng) <= 30);
      if (near.length) renderResults(tx("nearResults"), near, { from: userPos });
      else renderFeatured();
      showMap().then(() => { if (mapApi) { mapApi.you(userPos[0], userPos[1]); mapApi.map.setView(userPos, 13); } });
    }, (err) => {
      setStatus(tx("geoBlocked") + (err && err.message ? " (" + err.message + ")" : ""));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
  }

  // ---------- Selectors ----------
  function fillCities() {
    const counts = {};
    venues.forEach((v) => { counts[v.city] = (counts[v.city] || 0) + 1; });
    const top = Object.keys(CITY_PAGES).filter((c) => counts[c]);
    const rest = Object.keys(counts).filter((c) => !CITY_PAGES[c]).sort((a, b) => cityName(a).localeCompare(cityName(b)));
    const opt = (c) => `<option value="${M.esc(c)}">${M.esc(cityName(c))} (${counts[c]})</option>`;
    $("city").innerHTML = `<option value="">${tx("anyCity")}</option>`
      + `<optgroup label="${tx("topCities")}">${top.map(opt).join("")}</optgroup>`
      + `<optgroup label="${tx("otherCities")}">${rest.map(opt).join("")}</optgroup>`;
    $("city").value = city;
  }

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
    select.addEventListener("change", () => {
      ctx = {};
      if (select.value) {
        try {
          const s = JSON.parse(select.value);
          ctx = { match: { key: s.date + "|" + s.home + "|" + s.away, teams: [s.home, s.away].map(normalizeTeamName), date: s.date, competition: s.competition || "", label: s.home + " vs " + s.away } };
        } catch (e) { ctx = {}; }
      }
      // Kept for community.js and older scripts
      window.currentMatchTeams = ctx.match ? ctx.match.teams : [];
      window.currentMatchKey = ctx.match ? ctx.match.key : "";
      if (mode === "results" && list) { list.setContext(ctx); syncMap(shown); }
      else refresh();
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
        select.dispatchEvent(new Event("change"));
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
  window.mabAddOwnerBars = (l) => { ownerBars = l || []; if (bars.length) { regroup(); fillCities(); refresh(); } };
  window.mabRerender = () => { if (bars.length) refresh(); };

  // ---------- Start ----------
  async function load() {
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
    fillCities();
    fillCounts();
    initMatchSelector(fixtures);
    if (!params.get("match")) refresh();
    lazyMap();
    if (city) showMap();
  }

  $("city").addEventListener("change", () => {
    city = $("city").value;
    userPos = null; setStatus("");
    if (!city) { mode = "featured"; renderFeatured(); return; }
    refresh();
    showMap().then(() => { if (mapApi) mapApi.refit(shown); });
  });
  $("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = ($("q").value || "").trim();
    city = ""; $("city").value = "";
    if (q) search(q); else renderFeatured();
    $("confirmed").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("near-btn").addEventListener("click", locate);
  $("today-btn").addEventListener("click", () => {
    city = ""; $("city").value = ""; $("q").value = "";
    renderResults(tx("todayTitle"), venues, { type: "confirmed", from: userPos });
    $("confirmed").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  load();
})();
