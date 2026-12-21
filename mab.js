// Match & Bars: shared venue component (home, city, team, team-in-city and big-match pages).
// - Groups the records of data/bars.json that share a physical bar ("venue" key) into one venue with all its badges.
// - Three states, same everywhere (cards, legend and map pins):
//     green  = confirmed: supporters club of a team in the selected match, a bar that confirmed that match
//              (Supabase match_confirmations or "confirmedMatches" in bars.json) or a bar with a valid round
//              confirmation (Supabase venue_confirmations, set from /admin-confirm, expires on its own)
//     blue   = official supporters club / peña venue (default Leaflet pin)
//     grey   = sports bar
// - Filter bar (type, sport, neighbourhood, search) with live counts, ordering and "show the remaining N".
// - Map with marker clusters (Leaflet.markercluster when loaded).
// Language comes from <html lang> ("es" on /es/ pages).
(function () {
  const LANG = String(document.documentElement.lang || "en").toLowerCase().startsWith("es") ? "es" : "en";

  const T = {
    en: {
      confirmed: "Confirmed", pena: "Official club", bar: "Sports bar",
      badgeConfirmed: "🟢 Confirmed", badgePena: "🔵 Official club", badgeBar: "⚪ Sports bar", badgeBarBlue: "🔵 Sports bar", badgePenaGrey: "⚪ Official club",
      tagBar: "🍺 Sports bar", clubsMeet: "Supporters clubs that meet here:",
      all: "All", onlyGreen: "🟢 Only green",
      sports: { football: "⚽ Football", nfl: "🏈 NFL", rugby: "🏉 Rugby", nba: "🏀 NBA" },
      sportName: { football: "Football", nfl: "NFL", rugby: "Rugby", nba: "NBA", cricket: "Cricket", tennis: "Tennis", f1: "F1", boxing: "Boxing", golf: "Golf", darts: "Darts", "ice hockey": "Ice hockey" },
      anyArea: "All neighbourhoods", searchPh: "Search by name or street…",
      count: (n) => n === 1 ? "1 venue" : n + " venues",
      more: (n) => n === 1 ? "See the 1 remaining venue" : "See the " + n + " remaining venues",
      none: "No venues match these filters.",
      map: "📍 Map", claim: "Run this venue? Confirm your matches →",
      near: "Use my location", nearest: "Nearest first", inView: "in this map view",
      clubOf: (team) => team, you: "You",
      legendBlue: "All venues (pick a match)",
      legendGray: "Not confirmed yet",
      legendGreen: "Confirmed for the match",
      typeLabel: "Type", sportLabel: "Sport", areaLabel: "Neighbourhood", searchLabel: "Search",
      web: "Website", screens: (n) => n === 1 ? "1 screen" : n + " screens", approx: "approximate location", notConfirmed: "Not confirmed yet: check with the venue",
      directions: "🧭 Directions",
      ctaCity: (c) => `Pick a match and see who's showing it in ${c}`, ctaTeam: (t) => `See every ${t} club on the map`,
      ctaTeamCity: (t, c) => `${t} clubs and bars in ${c} on the map`, ctaSub: "Interactive map: choose a match and confirmed venues turn green"
    },
    es: {
      confirmed: "Confirmado", pena: "Peña oficial", bar: "Bar deportivo",
      badgeConfirmed: "🟢 Confirmado", badgePena: "🔵 Peña oficial", badgeBar: "⚪ Bar deportivo", badgeBarBlue: "🔵 Bar deportivo", badgePenaGrey: "⚪ Peña oficial",
      tagBar: "🍺 Bar deportivo", clubsMeet: "Peñas que se reúnen aquí:",
      all: "Todos", onlyGreen: "🟢 Solo verdes",
      sports: { football: "⚽ Fútbol", nfl: "🏈 NFL", rugby: "🏉 Rugby", nba: "🏀 NBA" },
      sportName: { football: "Fútbol", nfl: "NFL", rugby: "Rugby", nba: "NBA", cricket: "Críquet", tennis: "Tenis", f1: "F1", boxing: "Boxeo", golf: "Golf", darts: "Dardos", "ice hockey": "Hockey sobre hielo" },
      anyArea: "Todos los barrios", searchPh: "Busca por nombre o calle…",
      count: (n) => n === 1 ? "1 local" : n + " locales",
      more: (n) => n === 1 ? "Ver el local restante" : "Ver los " + n + " locales restantes",
      none: "Ningún local coincide con estos filtros.",
      map: "📍 Mapa", claim: "¿Gestionas este local? Confirma tus partidos →",
      near: "Usar mi ubicación", nearest: "Más cercanos primero", inView: "en esta vista del mapa",
      clubOf: (team) => team, you: "Tú",
      legendBlue: "Todos los locales (elige partido)",
      legendGray: "Sin confirmar todavía",
      legendGreen: "Confirmado para el partido",
      typeLabel: "Tipo", sportLabel: "Deporte", areaLabel: "Barrio", searchLabel: "Buscar",
      web: "Web", screens: (n) => n === 1 ? "1 pantalla" : n + " pantallas", approx: "ubicación aproximada", notConfirmed: "Sin confirmar: pregúntale al local",
      directions: "🧭 Cómo llegar",
      ctaCity: (c) => `Elige un partido y mira quién lo pone en ${c}`, ctaTeam: (t) => `Ver todas las peñas del ${t} en el mapa`,
      ctaTeamCity: (t, c) => `Peñas y bares del ${t} en ${c}, en el mapa`, ctaSub: "Mapa interactivo: elige un partido y los locales confirmados se ponen en verde"
    }
  };
  // GA4 product events. Only sent when the gtag snippet of the page is loaded (and not disabled with ?mab_internal=1);
  // parameters never carry personal data (no free text, emails or phone numbers).
  function track(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, Object.assign({ page_lang: LANG }, params || {})); } catch (e) { /* analytics must never break the page */ }
  }
  const t = (k, ...a) => { const v = T[LANG][k] !== undefined ? T[LANG][k] : T.en[k]; return typeof v === "function" ? v(...a) : v; };

  // Pages that exist in both languages: links stay in the visitor's language
  function link(page) {
    if (!page || /^(https?:|mailto:|tel:|#|\/\?)/.test(page)) return page;
    const clean = String(page).replace(/^\//, "").replace(/\.html(?=$|[?#])/, "").replace(/^index(?=$|[?#])/, "");
    // Canonical URLs: no .html, no trailing slash (home "/" and "/es")
    if (LANG === "es") return clean ? "/es/" + clean : "/es";
    return "/" + clean;
  }

  const TEAM_PAGES = {
    "Barcelona": "barca", "Atlético Madrid": "atletico", "Real Madrid": "realmadrid", "Boca Juniors": "boca",
    "River Plate": "river", "Liverpool": "liverpool", "Manchester United": "manutd", "Bayern": "bayern",
    "Arsenal": "arsenal", "Everton": "everton", "Manchester City": "manchester-city"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hasCoords = (b) => typeof b.lat === "number" && typeof b.lng === "number";

  function km(a, b, c, d) {
    const R = 6371, p = Math.PI / 180, dLat = (c - a) * p, dLng = (d - b) * p;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function mapsUrl(b) {
    if (b.maps && /^https:\/\//.test(b.maps)) return b.maps;
    return "https://maps.google.com/?q=" + encodeURIComponent([b.name, b.address, b.city].filter(Boolean).join(" "));
  }

  function igHandle(v) {
    const h = String(v || "").trim().replace(/^@/, "").replace(/^https:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
    return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : "";
  }
  const igUrl = (h) => "https://www.instagram.com/" + h + "/";

  // Sport keys used by the filters ("basketball" counts as NBA, "premier league" as football)
  function sportKeys(b) {
    const out = new Set();
    (b.sports || []).forEach((s) => {
      const k = String(s).toLowerCase();
      if (k === "basketball") out.add("nba");
      else if (k === "premier league") out.add("football");
      else out.add(k);
    });
    return out;
  }

  // Club name inside a shared venue: "OLSC Catalunya (The Michael Collins)" -> "OLSC Catalunya"
  function clubName(b, venueName) {
    const base = String(b.name || "").replace(/\s*\(.*?\)\s*/g, " ").trim();
    const inner = (String(b.name || "").match(/\((.*?)\)/) || [])[1] || "";
    if (venueName && norm(base).includes(norm(venueName).replace(/^the /, "")) && inner) return inner;
    if (venueName && norm(base) === norm(venueName)) return b.team ? b.team + " supporters" : base;
    return base || b.name;
  }

  function groupVenues(records) {
    const byKey = new Map();
    records.forEach((b) => {
      const key = b.venue || b.id;
      let v = byKey.get(key);
      if (!v) {
        v = { key, id: key, name: b.venueName || b.name, city: b.city, address: "", lat: null, lng: null, barrio: "",
          sports: new Set(), clubs: [], records: [], instagram: "", hasBar: false, maps: "", web: "", notes: "", notesEs: "",
          bestFor: "", featured: false, confirmedMatches: new Set(), community: false };
        byKey.set(key, v);
      }
      v.records.push(b);
      if (!b.isPena) v.hasBar = true;
      if (b.isPena) v.clubs.push({ team: b.team || "", name: b.venue ? clubName(b, b.venueName) : (b.team ? "" : b.name), id: b.id });
      // Address, coordinates and texts: prefer the plain bar record, then the most complete one
      const better = !v._src || (!b.isPena && v._src.isPena) || (String(b.address || "").length > String(v.address).length && v._src.isPena === !!b.isPena);
      if (better) {
        v._src = b;
        v.address = b.address || v.address;
        v.approx = !!b.approx;
        if (hasCoords(b)) { v.lat = b.lat; v.lng = b.lng; }
        v.maps = mapsUrl(b);
      }
      if (v.lat == null && hasCoords(b)) { v.lat = b.lat; v.lng = b.lng; }
      if (!v.barrio && b.barrio) v.barrio = b.barrio;
      sportKeys(b).forEach((s) => v.sports.add(s));
      if (!v.instagram && igHandle(b.instagram)) v.instagram = igHandle(b.instagram);
      if (!v.web && /^https:\/\//.test(b.web || "")) v.web = b.web;
      if (!v.notes && b.notes && !GENERIC_NOTES.test(b.notes)) { v.notes = b.notes; v.notesEs = b.notesEs || ""; }
      if (!v.bestFor && b.bestFor) v.bestFor = b.bestFor;
      if (b.featured) v.featured = true;
      if (b.community) v.community = true;
      (b.confirmedMatches || []).forEach((k) => v.confirmedMatches.add(k));
    });
    return [...byKey.values()].map((v) => {
      delete v._src;
      v.kind = v.clubs.length ? "pena" : "bar";
      v.slug = String(v.key).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      return v;
    });
  }

  const GENERIC_NOTES = /^(Listed in public( [A-Za-z]+)? sports-bar guides|Reliable sports bar)\. Confirm the fixture with the venue\.$/;

  // ---------- Confirmations ----------
  const SUPA_URL = "https://tzhnxzeueirtiasqzxmj.supabase.co";
  const SUPA_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR6aG54emV1ZWlydGlhc3F6eG1qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1OTM5MjAsImV4cCI6MjEwNjE2OTkyMH0.FvhtDABkjF3-XEH9VtHUvxLjG2iASSz7VJiegluj-og";
  let roundConf = new Map();   // venue key -> [{scope, competition, match_key, expires_at}]
  let matchConf = new Map();   // match key -> Set(bar id)
  let profiles = new Map();    // bar id -> approved for-bars profile {website, instagram, screens}
  let confPromise = null;

  function rest(path) {
    return fetch(SUPA_URL + "/rest/v1/" + path, { headers: { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY } })
      .then((r) => r.ok ? r.json() : []).catch(() => []);
  }

  function loadConfirmations() {
    if (confPromise) return confPromise;
    const now = new Date().toISOString();
    confPromise = Promise.all([
      rest("venue_confirmations?select=bar_id,scope,competition,match_key,expires_at&expires_at=gt." + encodeURIComponent(now)),
      rest("match_confirmations?select=bar_id,match_key"),
      // Approved for-bars profiles: only the public fields shown on the card
      rest("bar_profiles_public?select=bar_id,website,instagram,screens&bar_id=not.is.null")
    ]).then(([rounds, matches, profs]) => {
      roundConf = new Map();
      (Array.isArray(rounds) ? rounds : []).forEach((r) => { (roundConf.get(r.bar_id) || roundConf.set(r.bar_id, []).get(r.bar_id)).push(r); });
      matchConf = new Map();
      (Array.isArray(matches) ? matches : []).forEach((r) => { (matchConf.get(r.match_key) || matchConf.set(r.match_key, new Set()).get(r.match_key)).add(r.bar_id); });
      profiles = new Map();
      (Array.isArray(profs) ? profs : []).forEach((r) => profiles.set(r.bar_id, r));
    });
    return confPromise;
  }

  const today = () => new Date().toISOString().slice(0, 10);

  // Active round confirmations of a venue (admin panel), optionally restricted to a match
  function roundFor(v, m) {
    const list = roundConf.get(v.key) || [];
    const nowIso = new Date().toISOString();
    // A round confirmation covers the matches played before it expires (Monday or Friday 02:00, Madrid time)
    return list.filter((r) => r.expires_at > nowIso && (!m || (
      (!r.match_key || r.match_key === m.key) &&
      (!r.competition || !m.competition || norm(r.competition) === norm(m.competition)) &&
      (!m.date || (m.date >= today() && m.date <= r.expires_at.slice(0, 10)))
    )));
  }

  // ctx: { match: { key, teams: [...], date, competition } } or {}
  function isConfirmed(v, ctx) {
    const m = ctx && ctx.match;
    if (m && m.key) {
      if (v.records.some((b) => b.isPena && b.team && (m.teams || []).includes(b.team))) return true;
      if (v.confirmedMatches.has(m.key)) return true;
      if (v.records.some((b) => matchConf.has(m.key) && matchConf.get(m.key).has(b.id))) return true;
      if (window.mabBarConfirmed && v.records.some((b) => window.mabBarConfirmed(b.id, m.key))) return true;
      return roundFor(v, m).length > 0;
    }
    // Team pages: bars that announced (bars.json) or confirmed (Supabase) one of the team's upcoming matches
    if (ctx && ctx.keys) {
      for (const k of v.confirmedMatches) if (ctx.keys.has(k)) return true;
      for (const k of ctx.keys) if (matchConf.has(k) && v.records.some((b) => matchConf.get(k).has(b.id))) return true;
    }
    return confirmedToday(v);
  }

  // No match selected: a valid round confirmation, or a match announced/confirmed for today
  function confirmedToday(v) {
    if (roundFor(v, null).length) return true;
    const d = today();
    for (const k of v.confirmedMatches) if (k.slice(0, 10) === d) return true;
    for (const [k, ids] of matchConf) if (k.slice(0, 10) === d && v.records.some((b) => ids.has(b.id))) return true;
    return false;
  }

  function state(v, ctx) {
    // Home and city pages with no match selected: every venue blue, no green
    if (!ctx || (!(ctx.match && ctx.match.key) && !ctx.keys)) return "blue";
    if (isConfirmed(v, ctx)) return "green";
    // With a match selected only green (confirmed / club of either team) or grey: other teams' clubs are not blue
    if (ctx && ctx.match && ctx.match.key) return "grey";
    // No match selected: every venue blue (the card says whether it is a club or a sports bar)
    return "blue";
  }

  // Approximate distance: "~350 m" under 1 km, "~1.2 km" under 10 km, "~14 km" beyond
  function distLabel(d) {
    if (d < 1) return "~" + Math.max(50, Math.round(d * 1000 / 50) * 50) + " m";
    return "~" + (d < 10 ? d.toFixed(1) : Math.round(d)) + " km";
  }

  // ---------- Card ----------
  function card(v, ctx, opts) {
    opts = opts || {};
    const st = state(v, ctx);
    const pena = v.kind === "pena";
    const badge = st === "green" ? t("badgeConfirmed") : st === "grey" ? t(pena ? "badgePenaGrey" : "badgeBar") : t(pena ? "badgePena" : "badgeBarBlue");
    const tags = [];
    if (v.hasBar && v.kind === "pena") tags.push(`<span class="mab-tag bar">${t("tagBar")}</span>`);
    // Supporters clubs that meet at the venue, as a line of the card's description
    const seen = new Set(), clubs = [];
    v.clubs.forEach((c) => {
      const label = (c.name && c.team && !norm(c.name).includes(norm(c.team).split(" ")[0]) ? c.name + " (" + c.team + ")" : (c.name || c.team));
      if (!label || seen.has(label)) return;
      seen.add(label);
      const page = c.team && TEAM_PAGES[c.team];
      clubs.push(page ? `<a href="${link(page)}">${esc(label)}</a>` : esc(label));
    });
    [...v.sports].forEach((s) => tags.push(`<span class="tag">${esc(t("sportName")[s] || s)}</span>`));
    const dist = typeof v.near === "number" ? `<span class="mab-dist">${distLabel(v.near)}</span> · ` : "";
    const where = (v.barrio ? `<strong>${esc(v.barrio)}</strong> · ` : "") + esc(v.address || v.city)
      + (v.approx ? ` <span class="mab-approx">(${t("approx")})</span>` : "");
    const note = opts.notes !== false && (LANG === "es" ? (v.notesEs || "") : v.notes);
    // Data the venue gave in for-bars (approved by the admin) fills what bars.json lacks
    const prof = v.records.map((b) => profiles.get(b.id)).find(Boolean) || {};
    const web = v.web || (/^https:\/\//i.test(prof.website || "") ? prof.website : "");
    const ig = v.instagram || igHandle(prof.instagram);
    if (prof.screens > 0) tags.push(`<span class="tag">📺 ${t("screens", prof.screens)}</span>`);
    return `
    <article class="card mab-card st-${st}" data-venue="${esc(v.key)}">
      <div class="mab-head"><h3>${esc(v.name)}</h3><span class="mab-badge st-${st}">${badge}</span></div>
      <p class="meta">${dist}${where} · <a class="mab-maplink" href="${esc(v.maps || mapsUrl(v))}" target="_blank" rel="noopener">${t("map")}</a></p>
      ${tags.length ? `<div class="tags">${tags.join("")}</div>` : ""}
      ${clubs.length ? `<p class="mab-clubs">🛡️ ${t("clubsMeet")} ${clubs.join(" · ")}</p>` : ""}
      ${note ? `<p class="mab-note">${esc(note)}</p>` : ""}
      ${st === "grey" && ctx && ctx.match && ctx.match.key ? `<p class="mab-pending">${t("notConfirmed")}</p>` : ""}
      ${web || ig ? `<p class="mab-ig">${[web ? `<a href="${esc(web)}" target="_blank" rel="noopener">🌐 ${t("web")}</a>` : "", ig ? `<a href="${igUrl(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>` : ""].filter(Boolean).join(" · ")}</p>` : ""}
      <p class="mab-claim"><a href="${link("for-bars")}?venue=${encodeURIComponent(v.slug)}">${t("claim")}</a></p>
    </article>`;
  }

  // ---------- Ordering ----------
  function centre(venues) {
    const pts = venues.filter((v) => v.lat != null);
    if (!pts.length) return null;
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    return [med(pts.map((v) => v.lat)), med(pts.map((v) => v.lng))];
  }

  // 1 confirmed, 2 sports bars in the centre, 3 supporters clubs and the metropolitan area; nearest first inside each group
  // by: "state" (home) = 1 confirmed, 2 featured (when given), 3 official clubs, 4 sports bars; nearest first inside each group.
  // user = true when "from" is the visitor's location: nearest first (with a match selected, 1 confirmed and 2 the rest,
  // both nearest first), and each card shows the approximate distance (v.near).
  function order(venues, ctx, from, by, featured, user) {
    const c = from || centre(venues);
    venues.forEach((v) => {
      v.distance = c && v.lat != null ? km(c[0], c[1], v.lat, v.lng) : 9999;
      v.near = user && v.distance < 9000 ? v.distance : null;
    });
    if (user) {
      const rank = ctx && ctx.match && ctx.match.key ? (v) => (state(v, ctx) === "green" ? 0 : 1) : () => 0;
      return venues.slice().sort((a, b) => rank(a) - rank(b) || a.distance - b.distance);
    }
    const group = by === "state"
      ? (v) => { const s = state(v, ctx); return s === "green" ? 0 : (featured && featured.has(v.key) ? 1 : s === "blue" ? 2 : 3); }
      : (v) => state(v, ctx) === "green" ? 0 : (v.kind === "bar" && v.distance <= 8 ? 1 : 2);
    return venues.slice().sort((a, b) => group(a) - group(b) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.distance - b.distance);
  }

  // ---------- Filter bar + list ----------
  function mountList(el, venues, opts) {
    opts = opts || {};
    const pageSize = opts.pageSize || 18;
    // view: { inside(v), centre } when the list follows the map (home): only the venues in view, nearest to the centre first
    const st = { type: "all", sport: "", area: "", q: "", limit: pageSize, from: null, view: null };
    let ctx = opts.ctx || {};
    const sportsPresent = ["football", "nfl", "rugby", "nba"].filter((s) => venues.some((v) => v.sports.has(s)));
    const areas = [...new Set(venues.map((v) => v.barrio).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const uid = "mabl" + Math.random().toString(36).slice(2, 7);

    el.innerHTML = `
      <div class="mab-filters" role="search">
        ${opts.types === false ? "" : `<div class="mab-chips" data-f="type" role="group" aria-label="${t("typeLabel")}"></div>`}
        ${sportsPresent.length > 1 ? `<div class="mab-chips" data-f="sport" role="group" aria-label="${t("sportLabel")}"></div>` : ""}
        <div class="mab-row"${opts.search === false && !(areas.length > 1 && opts.areas !== false) ? " hidden" : ""}>
          ${areas.length > 1 && opts.areas !== false ? `<label class="mab-sel"><span class="sr">${t("areaLabel")}</span><select id="${uid}-area"><option value="">${t("anyArea")}</option>${areas.map((a) => `<option>${esc(a)}</option>`).join("")}</select></label>` : ""}
          ${opts.search === false ? "" : `<label class="mab-q"><span class="sr">${t("searchLabel")}</span><input type="search" id="${uid}-q" placeholder="${t("searchPh")}" /></label>`}
          ${opts.near !== false && navigator.geolocation ? `<button type="button" class="mab-near" id="${uid}-near">📍 ${t("near")}</button>` : ""}
        </div>
        <p class="mab-count" id="${uid}-count" aria-live="polite"></p>
      </div>
      <div class="grid mab-grid" id="${uid}-grid"></div>
      <p class="mab-more-wrap"><button type="button" class="mab-more" id="${uid}-more" hidden></button></p>`;

    const $ = (s) => el.querySelector(s);
    const matchesBase = (v, skip) => {
      if (skip !== "sport" && st.sport && !v.sports.has(st.sport)) return false;
      if (st.area && v.barrio !== st.area) return false;
      if (st.q) {
        const hay = norm([v.name, v.address, v.barrio, ...v.clubs.map((c) => c.name + " " + c.team)].join(" "));
        if (!norm(st.q).split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    };
    const typeOk = (v, type) => type === "all" || (type === "confirmed" ? state(v, ctx) === "green" : type === "bar" ? v.hasBar : v.kind === "pena");

    function chips() {
      const base = venues.filter((v) => matchesBase(v));
      // Colours already say club / bar / confirmed: the only type filter is "Only green", once a match is selected
      const types = ctx.match && ctx.match.key ? [["all", t("all")], ["confirmed", t("onlyGreen")]] : [];
      const tbox = $('[data-f="type"]');
      if (tbox) tbox.hidden = !types.length;
      if (tbox) tbox.innerHTML = types.map(([k, label]) => {
        const n = base.filter((v) => typeOk(v, k)).length;
        return `<button type="button" class="chip${st.type === k ? " on" : ""}" data-v="${k}" aria-pressed="${st.type === k}"${n || k === "all" || st.type === k ? "" : " disabled"}>${label} <span class="n">${n}</span></button>`;
      }).join("");
      const sp = $('[data-f="sport"]');
      if (sp) {
        const base2 = venues.filter((v) => matchesBase(v, "sport") && typeOk(v, st.type));
        sp.innerHTML = [["", t("all")], ...sportsPresent.map((s) => [s, t("sports")[s]])].map(([k, label]) => {
          const n = k ? base2.filter((v) => v.sports.has(k)).length : base2.length;
          return `<button type="button" class="chip${st.sport === k ? " on" : ""}" data-v="${k}" aria-pressed="${st.sport === k}">${label} <span class="n">${n}</span></button>`;
        }).join("");
      }
    }

    function draw() {
      if (!(ctx.match && ctx.match.key)) st.type = "all";
      const all = venues.filter((v) => matchesBase(v) && typeOk(v, st.type));
      const from = st.from || (st.view && st.view.centre);
      const list = order(st.view ? all.filter(st.view.inside) : all, ctx, from, opts.orderBy, opts.featured, !!from);
      if (!st.from) list.forEach((v) => { v.near = null; }); // distances on the cards only from the visitor's own location
      chips();
      $(`#${uid}-count`).textContent = t("count", list.length) + (st.view ? " " + t("inView") : "") + (from ? " · " + t("nearest") : "");
      $(`#${uid}-grid`).innerHTML = list.length ? list.slice(0, st.limit).map((v) => card(v, ctx, opts)).join("") : `<p class="mab-none">${t("none")}</p>`;
      const more = $(`#${uid}-more`);
      more.hidden = list.length <= st.limit;
      more.textContent = t("more", list.length - st.limit);
      // The map keeps every venue that passes the filters; only the cards follow the map view
      if (opts.onChange) opts.onChange(all, ctx);
    }

    // A list mounted again in the same element (home re-renders) drops the previous list's click handler
    if (el._mabOff) el._mabOff();
    const onClick = (e) => {
      const b = e.target.closest("button");
      if (!b || !el.contains(b)) return;
      const grp = b.parentElement && b.parentElement.dataset.f;
      if (grp) { st[grp] = b.dataset.v; st.limit = pageSize; draw(); track("filter_venues", { filter_type: grp, filter_value: b.dataset.v || "all" }); }
      else if (b.id === uid + "-more") { st.limit += pageSize * 2; draw(); track("show_more_venues", {}); }
      else if (b.id === uid + "-near") {
        navigator.geolocation.getCurrentPosition((p) => {
          st.from = [p.coords.latitude, p.coords.longitude];
          if (opts.onLocate) opts.onLocate(st.from);
          draw();
        }, () => {}, { maximumAge: 600000, timeout: 15000 });
      }
    };
    el.addEventListener("click", onClick);
    el._mabOff = () => el.removeEventListener("click", onClick);
    const area = $(`#${uid}-area`);
    if (area) area.addEventListener("change", () => { st.area = area.value; st.limit = pageSize; draw(); track("filter_venues", { filter_type: "area", filter_value: area.value || "all" }); });
    const qIn = $(`#${uid}-q`);
    if (qIn) qIn.addEventListener("input", (e) => { st.q = e.target.value.trim(); st.limit = pageSize; draw(); });

    draw();
    return {
      setContext(c) { ctx = c || {}; draw(); },
      setType(type) { st.type = type; st.limit = pageSize; draw(); },
      setQuery(q) { st.q = q || ""; const i = $(`#${uid}-q`); if (i) i.value = st.q; st.limit = pageSize; draw(); },
      setFrom(p) { st.from = p; draw(); },
      setView(view) { st.view = view || null; st.limit = pageSize; draw(); },
      redraw: draw
    };
  }

  // ---------- Map ----------
  let icons = null;
  function pin(color) {
    return L.icon({
      iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-" + color + ".png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
      iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
    });
  }
  function iconFor(st) {
    if (!icons) icons = { green: pin("green"), grey: pin("grey"), blue: new L.Icon.Default() };
    return icons[st];
  }

  // Base map: OpenStreetMap. Stadia Maps was removed because, with the domain not
  // authenticated, it answers 401 with an error *image* ("Invalid Authentication"):
  // the tiles "load", Leaflet never fires tileerror, and the map showed only errors.
  const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  function baseLayer(map) {
    return L.tileLayer(OSM_TILES, { attribution: OSM_ATTR, maxZoom: 19 }).addTo(map);
  }

  // Draws the venues; returns { map, update(venues, ctx), you(lat, lng) }
  function drawMap(el, venues, ctx, opts) {
    if (typeof L === "undefined" || !el) return null;
    opts = opts || {};
    const map = L.map(el, { scrollWheelZoom: false });
    baseLayer(map);
    const layer = (typeof L.markerClusterGroup === "function" && opts.cluster !== false)
      ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45, spiderfyOnMaxZoom: true })
      : L.layerGroup();
    layer.addTo(map);
    let fitted = false;
    function update(list, c) {
      layer.clearLayers();
      const pts = list.filter((v) => v.lat != null);
      pts.forEach((v) => {
        const s = state(v, c);
        const m = L.marker([v.lat, v.lng], { icon: iconFor(s), zIndexOffset: s === "green" ? 1000 : s === "blue" ? 500 : 0 });
        // Pin popup: name, address and a "Directions" link (Google Maps route to the pin; to the address when the pin is approximate)
        const dest = v.approx ? [v.name, v.address, v.city].filter(Boolean).join(" ") : v.lat + "," + v.lng;
        m.bindPopup(`<div class="mab-pop st-${s}" data-state="${s}"><strong>${esc(v.name)}</strong><br>${v.barrio ? esc(v.barrio) + " · " : ""}${esc(v.address || v.city)}`
          + (v.approx ? `<br><em>${t("approx")}</em>` : "")
          + `<p class="mab-pop-go"><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(dest)}" target="_blank" rel="noopener">${t("directions")}</a></p></div>`);
        m.on("popupopen", () => track("select_venue", { source: "map_pin", venue_name: String(v.name || "").slice(0, 100), venue_state: s, city: v.city, venue_kind: v.kind, match_selected: !!(c && c.match) }));
        layer.addLayer(m);
      });
      if (!fitted && pts.length) {
        const b = L.latLngBounds(pts.map((v) => [v.lat, v.lng]));
        map.fitBounds(b.pad(0.1), { maxZoom: opts.maxZoom || 14 });
        fitted = !opts.refit;
      }
      setTimeout(() => map.invalidateSize(), 200);
    }
    update(venues, ctx);
    let youM = null;
    return {
      map,
      update,
      you(lat, lng) {
        if (youM) map.removeLayer(youM);
        youM = L.circleMarker([lat, lng], { radius: 8, color: "#111", fillColor: "#c9f31d", fillOpacity: 0.9 }).addTo(map).bindPopup(t("you"));
      },
      refit(list) {
        const pts = list.filter((v) => v.lat != null);
        if (pts.length) map.fitBounds(L.latLngBounds(pts.map((v) => [v.lat, v.lng])).pad(0.1), { maxZoom: opts.maxZoom || 14 });
      }
    };
  }

  // Loads Leaflet.markercluster once (CSS + JS from unpkg, fixed version) before drawing big maps
  let clusterPromise = null;
  function loadCluster() {
    if (typeof L !== "undefined" && typeof L.markerClusterGroup === "function") return Promise.resolve();
    if (clusterPromise) return clusterPromise;
    const base = "https://unpkg.com/leaflet.markercluster@1.5.3/dist/";
    ["MarkerCluster.css", "MarkerCluster.Default.css"].forEach((f) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = base + f; document.head.appendChild(l);
    });
    clusterPromise = new Promise((res) => {
      const s = document.createElement("script"); s.src = base + "leaflet.markercluster.js";
      s.onload = res; s.onerror = res; document.head.appendChild(s);
    });
    return clusterPromise;
  }

  // Call to action from city, team and guide pages to the home map, already filtered (?city=, ?q=)
  function mapHref(params) {
    const qs = Object.entries(params || {}).filter(([, v]) => v).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
    return (LANG === "es" ? "/es" : "/") + (qs ? "?" + qs : "");
  }
  function mapCta(params, text) {
    return `<a class="map-cta" href="${esc(mapHref(params))}" data-cta="map"><span class="map-cta-icon" aria-hidden="true">🗺️</span><span><strong>${esc(text)}</strong><small>${t("ctaSub")}</small></span><span class="map-cta-go" aria-hidden="true">→</span></a>`;
  }

  function legend() {
    const dot = (c) => `<span class="mab-dot" style="background:${c}"></span>`;
    return `<div class="mab-legend">${dot("#3388ff")} ${t("legendBlue")} ${dot("#9a9a9a")} ${t("legendGray")} ${dot("#2ecc40")} ${t("legendGreen")}</div>`;
  }

  window.MAB = { LANG, SUPA_URL, SUPA_KEY, t, track, link, esc, mapHref, mapCta, norm, km, groupVenues, loadConfirmations, isConfirmed, state, card, order, mountList, drawMap, loadCluster, legend, iconFor, TEAM_PAGES, igHandle, igUrl, mapsUrl, hasCoords };
})();
