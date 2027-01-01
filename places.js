// Match & Bars: city and team pages fed from data/bars.json and data/fixtures.json, drawn with the shared
// venue component in mab.js (one card per physical bar; colours: blue with no match, green / grey for a match;
// team pages use the team's next match). Load mab.js before this file.
// City page: <section id="mab-places" data-city="Madrid"></section>
// Team page: <section id="mab-places" data-team="Everton" data-label="Everton"></section>
// Team in a city: <section id="mab-places" data-team="Arsenal" data-label="Arsenal" data-city="London"></section> (pages listed in data/team-city.json)
// Big match in a city: <section id="mab-places" data-match="2026-12-02|Barcelona|Atlético Madrid" data-city="Madrid">…</section> (written by tools/generate_match_pages.py, listed in data/match-pages.json); here only the map is added
// Team pages can add clubs that are not in bars.json yet with window.mabExtraClubs = [...] (kept only for cities bars.json does not cover).
(function () {
  const M = window.MAB;
  if (!M) return;
  const LANG = M.LANG;
  const esc = M.esc;

  // Names used for the same team in data/fixtures.json
  const FIXTURE_NAMES = {
    "Bayern": ["Bayern München", "Bayern"], "Leeds United": ["Leeds", "Leeds United"]
  };
  // Other bars listed on a team-in-city page (the rest are on the city page)
  const OTHERS_SHOWN = 8;
  const CITY_PAGES = {
    "Barcelona": "barcelona", "London": "london", "New York": "new-york", "Paris": "paris",
    "Madrid": "madrid", "Dublin": "dublin", "Berlin": "berlin", "Rome": "rome",
    "Amsterdam": "amsterdam", "Munich": "munich", "Lisbon": "lisbon",
    "Liverpool": "liverpool-city", "Manchester": "manchester",
    "Milan": "milan", "Zurich": "zurich", "Bilbao": "bilbao", "Brussels": "brussels", "Kraków": "krakow",
    "Cork": "cork", "Cardiff": "cardiff", "Prague": "prague", "Ljubljana": "ljubljana",
    "Charlotte": "charlotte", "Los Angeles": "los-angeles", "Mexico City": "mexico-city", "Tokyo": "tokyo", "Singapore": "singapore", "Washington": "washington",
    "Istanbul": "istanbul", "Oslo": "oslo", "Stockholm": "stockholm", "Boston": "boston", "Copenhagen": "copenhagen", "Philadelphia": "philadelphia",
    "Benidorm": "benidorm", "Athens": "athens", "Tilburg": "tilburg", "Luxembourg": "luxembourg", "Pittsburgh": "pittsburgh", "Providence": "providence",
    "Galway": "galway", "Budapest": "budapest", "Cluj-Napoca": "cluj-napoca", "Tampere": "tampere",
    "Atlanta": "atlanta", "Miami": "miami", "Jacksonville": "jacksonville", "Orlando": "orlando", "Tampa": "tampa", "Raleigh": "raleigh", "Nashville": "nashville", "Greenville": "greenville", "Houston": "houston", "Dallas": "dallas", "Honolulu": "honolulu", "Anchorage": "anchorage", "Guadalajara (Mexico)": "guadalajara-mexico", "Sevilla": "seville"
  };
  const CITY_ES = { "Guadalajara (Mexico)": "Guadalajara (México)", "London": "Londres", "Dublin": "Dublín", "New York": "Nueva York", "Paris": "París", "Berlin": "Berlín", "Rome": "Roma", "Munich": "Múnich", "Prague": "Praga", "Belgrade": "Belgrado", "Ljubljana": "Liubliana", "Athens": "Atenas", "Bucharest": "Bucarest", "Lisbon": "Lisboa", "Amsterdam": "Ámsterdam", "Milan": "Milán", "Zurich": "Zúrich", "Brussels": "Bruselas", "Kraków": "Cracovia", "Los Angeles": "Los Ángeles", "Mexico City": "Ciudad de México", "Tokyo": "Tokio", "Singapore": "Singapur", "Istanbul": "Estambul", "Stockholm": "Estocolmo", "Copenhagen": "Copenhague", "Philadelphia": "Filadelfia", "Luxembourg": "Luxemburgo" };
  const CITY_EN = { "Sevilla": "Seville" };
  const cityName = (c) => (LANG === "es" ? CITY_ES : CITY_EN)[c] || c;

  const TX = {
    en: {
      bigMatches: "Big matches: where to watch",
      allIn: (c) => `All sports bars and supporters clubs in ${c}`,
      matchesWeek: (c) => `Matches this week in ${c}`,
      clubsIn: (c) => `Supporters clubs in ${c}`,
      nextMatches: (l) => `Next ${l} matches`,
      clubsOf: (l, w) => `${l} ${w}`,
      clubsOfIn: (l, w, c) => `${l} ${w} in ${c}`,
      cityGuides: "City guides: ",
      inYourCity: (l) => `Where to watch ${l} in your city`,
      whereIn: (l) => `Where to watch ${l} in: `,
      otherFans: (c) => `Other fans in ${c}: `,
      barsNear: (l, c) => `Sports bars near the ${l} clubs in ${c}`,
      xOfY: (x, y) => `${x} of ${y}`,
      seeAll: (n, c) => `See all ${n} sports bars in ${c}`,
      allClubs: (l, w) => `All ${l} ${w}`,
      barsIn: (c) => `Sports bars in ${c}`,
      whereToWatch: "Where to watch",
      ldCity: (c) => `Sports bars in ${c}`,
      dateLocale: "en-GB"
    },
    es: {
      bigMatches: "Grandes partidos: dónde verlos",
      allIn: (c) => `Todos los bares deportivos y peñas de ${c}`,
      matchesWeek: (c) => `Partidos de esta semana en ${c}`,
      clubsIn: (c) => `Peñas y supporters clubs en ${c}`,
      nextMatches: (l) => `Próximos partidos del ${l}`,
      clubsOf: (l, w) => `${w.charAt(0).toUpperCase() + w.slice(1)} del ${l}`,
      clubsOfIn: (l, w, c) => `${w.charAt(0).toUpperCase() + w.slice(1)} del ${l} en ${c}`,
      cityGuides: "Guías de ciudad: ",
      inYourCity: (l) => `Dónde ver al ${l} en tu ciudad`,
      whereIn: (l) => `Dónde ver al ${l} en: `,
      otherFans: (c) => `Otras aficiones en ${c}: `,
      barsNear: (l, c) => `Bares deportivos cerca de las peñas del ${l} en ${c}`,
      xOfY: (x, y) => `${x} de ${y}`,
      seeAll: (n, c) => `Ver los ${n} bares deportivos de ${c}`,
      allClubs: (l, w) => `Todas las ${w} del ${l}`,
      barsIn: (c) => `Bares deportivos en ${c}`,
      whereToWatch: "Dónde verlo",
      ldCity: (c) => `Bares deportivos en ${c}`,
      dateLocale: "es-ES"
    }
  };
  const tx = (k, ...a) => { const v = TX[LANG][k]; return M.plural(typeof v === "function" ? v(...a) : v); };

  let barsPromise = null;
  function loadBars() {
    if (!barsPromise) barsPromise = fetch("/data/bars.json").then(r => r.json());
    return barsPromise;
  }

  // Pages "Where to watch {team} in {city}": [{ team, city, page }]
  let teamCityPromise = null;
  function loadTeamCity() {
    if (!teamCityPromise) teamCityPromise = fetch("/data/team-city.json").then(r => r.json()).catch(() => []);
    return teamCityPromise;
  }

  // Pages "Where to watch {home} vs {away} in {city}": [{ match, home, away, teams, date, city, page, noindex? }]
  let matchPagesPromise = null;
  function loadMatchPages() {
    if (!matchPagesPromise) matchPagesPromise = fetch("/data/match-pages.json").then(r => r.json()).catch(() => []);
    return matchPagesPromise;
  }

  function loadFixtures() {
    return fetch("/data/fixtures.json").then(r => r.json()).catch(() => ({}));
  }

  // Big-match pages only exist in English: Spanish pages go to the Spanish map with the city and the match already chosen
  const matchPageHref = (x) => LANG === "es" ? M.mapHref({ city: x.city, match: x.match }) : "/" + String(x.page).replace(/\.html$/, "");

  // Button to the filtered map: the page has it under the hero (#mab-answer, tools/prerender_places.py); it is updated there
  // with the team's next match. Pages without that block get the button at the top of #mab-places
  function topCta(params, text) {
    const old = document.querySelector("#mab-answer .map-cta");
    if (!old) return M.mapCta(params, text);
    old.outerHTML = M.mapCta(params, text);
    return "";
  }

  // Links to the upcoming big-match pages that pass the filter
  function matchPageChips(pages, filter, withCity) {
    const today = new Date().toISOString().slice(0, 10);
    const list = pages.filter(x => !x.noindex && x.date >= today && filter(x));
    if (!list.length) return "";
    return `<h2>${tx("bigMatches")}</h2>
        <div class="filters">${list.map(x => `<a class="chip" href="${M.esc(matchPageHref(x))}">${esc(x.home)} vs ${esc(x.away)}${withCity ? " · " + esc(cityName(x.city)) : ""}</a>`).join("")}</div>`;
  }

  // Word for a team's fan clubs; keep in sync with tools/club_terms.py
  const SPANISH_TEAMS = ["Barcelona", "Real Madrid", "Atlético Madrid", "Athletic Club", "Real Betis", "Real Sociedad", "Rayo Vallecano", "Sevilla", "Valencia", "Villarreal", "Espanyol"];
  const ARGENTINE_TEAMS = ["Boca Juniors", "River Plate"];
  function clubWord(team, plural = true) {
    if (team === "Barcelona" || team === "Espanyol") return plural ? "penyes" : "penya";
    if (SPANISH_TEAMS.includes(team)) return plural ? "peñas" : "peña";
    if (ARGENTINE_TEAMS.includes(team)) return plural ? "consulados" : "consulado";
    if (LANG === "es") return plural ? "peñas" : "peña";
    return plural ? "supporters clubs" : "supporters club";
  }

  // Clubs from bars.json first; extra clubs only for cities that bars.json does not cover yet.
  function mergeClubs(fromData, extra) {
    const cities = new Set(fromData.map(b => b.city));
    const names = new Set(fromData.map(b => String(b.name).toLowerCase()));
    return fromData.concat((extra || []).filter(p => !cities.has(p.city) && !names.has(String(p.name).toLowerCase()))
      .map((p, i) => ({ ...p, isPena: true, id: p.id || "extra-" + i + "-" + String(p.name).toLowerCase().replace(/[^a-z0-9]+/g, "-") })));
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
    return d.toLocaleDateString(tx("dateLocale"), { weekday: "short", day: "numeric", month: "short" });
  }

  function matchLink(m, city) {
    return (LANG === "es" ? "/es?" : "/?") + (city ? "city=" + encodeURIComponent(city) + "&" : "") + "match=" + encodeURIComponent(m.date + "|" + m.home + "|" + m.away);
  }

  function matchList(list, city) {
    if (!list.length) return "";
    return `<div style="margin:0 0 32px; border-top:1px solid #ddd;">` + list.map(m => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid #ddd;">
        <div><strong>${esc(m.home)} vs ${esc(m.away)}</strong><br><span style="color:#555; font-size:0.9rem;">${esc(m.competition || "")} · ${esc(niceDate(m.date))}${m.time ? " · " + esc(m.time) : ""}</span></div>
        <a href="${matchLink(m, city)}" style="color:#111; font-weight:600; white-space:nowrap;">${tx("whereToWatch")}</a>
      </div>`).join("") + `</div>`;
  }

  // schema.org data is written into the HTML by tools/prerender_places.py; only add it here when the page has none
  function hasStaticItemList() {
    return [...document.querySelectorAll('script[type="application/ld+json"]')].some(s => /"ItemList"/.test(s.textContent));
  }

  function addJsonLd(name, venues) {
    if (hasStaticItemList()) return;
    const data = {
      "@context": "https://schema.org", "@type": "ItemList", "name": name, "numberOfItems": venues.length,
      "itemListElement": venues.slice(0, 100).map((v, i) => ({
        "@type": "ListItem", "position": i + 1,
        "item": {
          "@type": "BarOrPub", "name": v.name,
          "address": { "@type": "PostalAddress", "streetAddress": v.address || "", "addressLocality": v.city },
          "geo": v.lat != null ? { "@type": "GeoCoordinates", "latitude": v.lat, "longitude": v.lng } : undefined,
          "url": v.web || undefined, "hasMap": v.maps || undefined,
          "sameAs": v.instagram ? M.igUrl(v.instagram) : undefined
        }
      }))
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  // Team pages: the colours follow the team's next match (same rule as a match picked on the map): green for the
  // team's supporters clubs (always, announced or not) and the venues confirmed for it, grey for the rest.
  // With no upcoming match, every venue stays blue.
  function nextMatchCtx(matches, team) {
    const m = matches[0];
    if (!m) return {};
    const names = FIXTURE_NAMES[team] || [team];
    const teams = [m.home, m.away].map(x => names.includes(x) ? team : x);
    return { match: { key: m.date + "|" + m.home + "|" + m.away, teams, date: m.date, competition: m.competition || "", label: m.home + " vs " + m.away }, fixture: m };
  }

  // Line above the map of team pages: which match the colours refer to, with the legend for it
  function nextMatchNote(ctx) {
    const m = ctx.fixture;
    return `<p class="mab-next">${m ? M.t("nextMatch", esc(ctx.match.label), esc(niceDate(m.date))) : esc(M.t("noMatchSoon"))}</p>`;
  }

  function mapAndList(box, venues, ctx, listOpts) {
    const mapEl = box.querySelector("#mab-map");
    const listEl = box.querySelector("#mab-list");
    let mapApi = null;
    const list = M.mountList(listEl, venues, Object.assign({ ctx }, listOpts || {}, {
      onChange: (shown, c) => {
        if (mapApi) mapApi.update(shown, c);
        // City pages: the legend follows the "Confirmed this week" filter
        const lg = box.querySelector(".mab-legend");
        if (lg && !(c.match && c.match.key)) lg.outerHTML = M.legend(c);
      },
      onLocate: (p) => { if (mapApi) { mapApi.you(p[0], p[1]); mapApi.map.setView(p, 13); } }
    }));
    M.loadCluster().then(() => {
      mapApi = M.drawMap(mapEl, venues, ctx);
      list.redraw();
      // Team pages: "See the area on the map" (#mab-zones, written by prerender_places.py › with_team_zones())
      if (mapApi) document.querySelectorAll("#mab-zones [data-zone]").forEach((a) => a.addEventListener("click", (e) => {
        e.preventDefault();
        mapEl.scrollIntoView({ block: "center" });
        mapApi.zone(a.dataset.zone);
      }));
    });
    return list;
  }

  function renderCity(box, city) {
    Promise.all([loadBars(), loadFixtures(), loadTeamCity(), loadMatchPages(), M.loadConfirmations()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const records = bars.filter(b => b.city === city);
      if (!records.length) return;
      const venues = M.groupVenues(records);
      const teams = [...new Set(records.filter(b => b.isPena && b.team).map(b => b.team))];
      const matches = upcoming(fixtures, m => m.highlight || teams.includes(m.home) || teams.includes(m.away), 7).slice(0, 8);
      box.innerHTML = `
        ${topCta({ city }, M.t("ctaCity", cityName(city)))}
        <div class="section-head"><h2>${tx("allIn", esc(cityName(city)))}</h2><p>${venues.length}</p></div>
        <div id="mab-map" class="map"></div>
        ${M.legend()}
        <div id="mab-list"></div>
        ${M.mapCta({ city }, M.t("ctaCity", cityName(city)))}
        ${matchPageChips(matchPages, x => x.city === city, false)}
        ${matches.length ? `<h2>${tx("matchesWeek", esc(cityName(city)))}</h2>${matchList(matches, city)}` : ""}
        ${teams.length ? `<h2>${tx("clubsIn", esc(cityName(city)))}</h2>
          <p>${teams.map(t => {
            const tc = teamCity.find(x => x.team === t && x.city === city);
            const href = tc ? M.link(tc.page) : (M.TEAM_PAGES[t] ? M.link(M.TEAM_PAGES[t]) : "");
            return href ? `<a href="${href}">${esc(t)}</a>` : esc(t);
          }).join(" · ")}</p>` : ""}`;
      const round = M.roundOf(fixtures);
      M.fillRound(venues, round, "", { city });
      mapAndList(box, venues, { round }, { pageSize: 18 });
      addJsonLd(tx("ldCity", city), venues);
    }).catch(() => {});
  }

  function renderTeam(box, team, label) {
    Promise.all([loadBars(), loadFixtures(), loadTeamCity(), loadMatchPages(), M.loadConfirmations()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const records = mergeClubs(bars.filter(b => b.isPena && b.team === team), window.mabExtraClubs);
      // One card per club on team pages (a shared bar can host clubs of other teams; those are not listed here)
      const venues = M.groupVenues(records.map(b => ({ ...b, team: b.team || team, venue: undefined, venueName: undefined })));
      const names = FIXTURE_NAMES[team] || [team];
      const teamMatches = upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21);
      const matches = teamMatches.slice(0, 5);
      const ctx = nextMatchCtx(teamMatches, team);
      const cities = [...new Set(records.map(b => b.city))].filter(c => CITY_PAGES[c]);
      box.innerHTML = `
        ${topCta({ team, match: ctx.match && ctx.match.key }, M.t("ctaTeam", label))}
        ${teamCityChips(teamCity, team, label)}
        ${matchPageChips(matchPages, x => (x.teams || []).includes(team), true)}
        ${matches.length ? `<h2>${tx("nextMatches", esc(label))}</h2>${matchList(matches, "")}` : ""}
        <div class="section-head"><h2>${tx("clubsOf", esc(label), clubWord(team))}</h2><p>${venues.length}</p></div>
        ${nextMatchNote(ctx)}
        <div id="mab-map" class="map"></div>
        ${M.legend(ctx)}
        <div id="mab-list"></div>
        ${M.mapCta({ team, match: ctx.match && ctx.match.key }, M.t("ctaTeam", label))}
        ${cities.length ? `<p>${tx("cityGuides")}${cities.map(c => `<a href="${M.link(CITY_PAGES[c])}">${esc(cityName(c))}</a>`).join(" · ")}</p>` : ""}`;
      // The counter counts the clubs of bars.json only (as its total does), not window.mabExtraClubs
      const inData = new Set(bars.map(b => b.id));
      M.fillRound(venues.filter(v => v.records.some(b => inData.has(b.id))), M.roundOf(fixtures), label, { team });
      mapAndList(box, venues, ctx, { pageSize: 24, types: false });
      addJsonLd(label + " " + clubWord(team), venues);
    }).catch(() => {});
  }

  function teamCityChips(teamCity, team, label) {
    const pages = teamCity.filter(x => x.team === team);
    if (!pages.length) return "";
    return `<h2>${tx("inYourCity", esc(label))}</h2>
        <div class="filters">${pages.map(x => `<a class="chip" href="${M.link(x.page)}">${esc(cityName(x.city))}</a>`).join("")}</div>`;
  }

  function teamCityLinks(teamCity, team, label) {
    const pages = teamCity.filter(x => x.team === team);
    if (!pages.length) return "";
    return `<p>${tx("whereIn", esc(label))}${pages.map(x => `<a href="${M.link(x.page)}">${esc(cityName(x.city))}</a>`).join(" · ")}</p>`;
  }

  // Indexable pages of the other teams in the same city (same block as tools/prerender_places.py › other_fans)
  function otherFans(teamCity, team, city) {
    const pages = teamCity.filter(x => x.city === city && x.team !== team && !x.noindex).sort((a, b) => b.clubs - a.clubs);
    if (!pages.length) return "";
    return `<p class="other-fans">${tx("otherFans", esc(cityName(city)))}${pages.map(x => `<a href="${M.link(x.page)}">${esc(x.team)}</a>`).join(" · ")}</p>`;
  }

  function renderTeamCity(box, team, label, city) {
    Promise.all([loadBars(), loadFixtures(), loadTeamCity(), loadMatchPages(), M.loadConfirmations()]).then(([bars, fixtures, teamCity, matchPages]) => {
      const clubRecs = bars.filter(b => b.isPena && b.team === team && b.city === city);
      const names = FIXTURE_NAMES[team] || [team];
      const teamMatches = upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21);
      const matches = teamMatches.slice(0, 5);
      const ctx = nextMatchCtx(teamMatches, team);
      const all = M.groupVenues(bars.filter(b => b.city === city));
      const clubKeys = new Set(clubRecs.map(b => b.venue || b.id));
      const clubs = all.filter(v => clubKeys.has(v.key));
      const others = all.filter(v => !clubKeys.has(v.key));
      // The list shows the OTHERS_SHOWN bars nearest to the clubs (confirmed ones first); the map keeps all of them
      const ref = clubs.find(v => v.lat != null);
      const shown = M.order(others, ctx, ref ? [ref.lat, ref.lng] : null).slice(0, OTHERS_SHOWN);
      const teamPage = M.TEAM_PAGES[team], cityPage = CITY_PAGES[city];
      const allLink = cityPage ? M.link(cityPage) : (LANG === "es" ? "/es?city=" : "/?city=") + encodeURIComponent(city);
      box.innerHTML = `
        ${topCta({ city, team, match: ctx.match && ctx.match.key }, M.t("ctaTeamCity", label, cityName(city)))}
        ${matchPageChips(matchPages, x => x.city === city && (x.teams || []).includes(team), false)}
        ${matches.length ? `<h2>${tx("nextMatches", esc(label))}</h2>${matchList(matches, city)}` : ""}
        <div class="section-head"><h2>${tx("clubsOfIn", esc(label), clubWord(team), esc(cityName(city)))}</h2><p>${clubs.length}</p></div>
        ${nextMatchNote(ctx)}
        <div id="mab-map" class="map"></div>
        ${M.legend(ctx)}
        <div class="grid">${clubs.map(v => M.card(v, ctx)).join("")}</div>
        ${others.length ? `<div class="section-head"><h2>${tx("barsNear", esc(label), esc(cityName(city)))}</h2><p>${tx("xOfY", shown.length, others.length)}</p></div>
        <div class="grid">${shown.map(v => M.card(v, ctx)).join("")}</div>
        ${others.length > shown.length ? `<p><a href="${allLink}">${tx("seeAll", others.length, esc(cityName(city)))}</a></p>` : ""}` : ""}
        <p>${teamPage ? `<a href="${M.link(teamPage)}">${tx("allClubs", esc(label), clubWord(team))}</a>` : ""}${teamPage && cityPage ? " · " : ""}${cityPage ? `<a href="${M.link(cityPage)}">${tx("barsIn", esc(cityName(city)))}</a>` : ""}</p>
        ${M.mapCta({ city, team, match: ctx.match && ctx.match.key }, M.t("ctaTeamCity", label, cityName(city)))}
        ${teamCityLinks(teamCity.filter(x => x.city !== city), team, label)}
        ${otherFans(teamCity, team, city)}`;
      M.loadCluster().then(() => M.drawMap(box.querySelector("#mab-map"), clubs.concat(others), ctx));
      addJsonLd(label + " " + clubWord(team) + " " + city, clubs.concat(shown));
    }).catch(() => {});
  }

  // Big-match page: the lists are already in the HTML, add the map (green = announced the match or supporters club of either team)
  function renderMatch(box, key, city) {
    Promise.all([loadBars(), loadMatchPages(), M.loadConfirmations()]).then(([bars, matchPages]) => {
      const info = matchPages.find(x => x.match === key && x.city === city);
      const teams = info ? info.teams : key.split("|").slice(1);
      const ctx = { match: { key, teams, date: key.slice(0, 10) } };
      const venues = M.groupVenues(bars.filter(b => b.city === city));
      const greens = venues.filter(v => M.state(v, ctx) === "green");
      const rest = M.order(venues.filter(v => M.state(v, ctx) !== "green"), ctx).slice(0, 12);
      const mapEl = document.getElementById("mab-map");
      if (mapEl && !mapEl.nextElementSibling?.classList?.contains("mab-legend")) mapEl.insertAdjacentHTML("afterend", M.legend(ctx));
      // Straight to the home map with this match and city already selected (every venue in the city, green and grey)
      if (mapEl && !box.querySelector(".map-cta")) mapEl.insertAdjacentHTML("beforebegin", M.mapCta({ city, match: key }, M.t("ctaMatch", key.split("|").slice(1).join(" vs "), city)));
      M.loadCluster().then(() => M.drawMap(mapEl, greens.concat(rest), ctx));
    }).catch(() => {});
  }

  function init() {
    const box = document.getElementById("mab-places");
    if (!box) return;
    if (box.dataset.match && box.dataset.city) renderMatch(box, box.dataset.match, box.dataset.city);
    else if (box.dataset.city && box.dataset.team) renderTeamCity(box, box.dataset.team, box.dataset.label || box.dataset.team, box.dataset.city);
    else if (box.dataset.city) renderCity(box, box.dataset.city);
    else if (box.dataset.team) renderTeam(box, box.dataset.team, box.dataset.label || box.dataset.team);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
