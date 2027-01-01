// Match & Bars: shared venue component (home, city, team, team-in-city and big-match pages).
// - Groups the records of data/bars.json that share a physical bar ("venue" key) into one venue with all its badges.
// - One colour rule, same everywhere (cards, legend, map pins and pin popups):
//     no match selected  -> blue for every venue (default Leaflet pin)
//     a match selected   -> green = confirmed for that match: supporters club (peña, penya, OLSC, official bar) of
//                                   either team, a bar that announced it ("confirmedMatches" in bars.json), confirmed
//                                   it in for-bars (Supabase match_confirmations) or has a valid round confirmation
//                                   (Supabase venue_confirmations, set from /admin-confirm, expires on its own)
//                           grey  = active venue with no confirmation recorded for that match (not "closed")
//     no match selected + filter "Confirmed this week" (ctx.round from roundOf(), ctx.roundOn while the filter is on)
//                        -> green = confirmed for at least one match of this week still to finish (same rule, match by match);
//                           the rest are hidden by the filter. The card and the pin popup list those matches.
//   Team pages use the team's next match as the selected match. The card still says whether a venue is a
//   supporters club or a sports bar (v.kind), but that never changes the colour.
// - Purple areas (data/fan-zones.json): where the home fans meet before the match; not venues, no state.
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
      all: "All", onlyGreen: "🟢 Only green", roundGreen: "🟢 Confirmed this week",
      sports: { football: "⚽ Football", nfl: "🏈 NFL", "college football": "🏈 College Football", rugby: "🏉 Rugby", nba: "🏀 NBA" },
      sportName: { football: "Football", nfl: "NFL", "college football": "College Football", rugby: "Rugby", nba: "NBA", cricket: "Cricket", tennis: "Tennis", f1: "F1", boxing: "Boxing", golf: "Golf", darts: "Darts", "ice hockey": "Ice hockey" },
      anyArea: "All neighbourhoods", searchPh: "Search by name or street…",
      count: (n) => n === 1 ? "1 venue" : n + " venues",
      more: (n) => n === 1 ? "See the 1 remaining venue" : "See the " + n + " remaining venues",
      none: "No venues match these filters.",
      map: "📍 Map", claim: "Run this venue? Confirm your matches →",
      near: "Use my location", nearest: "Nearest first", inView: "in this map view",
      clubOf: (team) => team, you: "You",
      legendBlue: "All venues: pick a match to see who is showing it",
      legendGray: "Not confirmed for this match yet: ask before you go",
      legendGreen: "Confirmed: supporters clubs and venues that announced it",
      legendRound: "Confirmed for at least one match this week: zoom out to see nearby areas",
      roundWhy: "✅ Confirmed this week:", roundAny: "✅ Confirmed by Match & Bars for this week.", roundMore: (n) => `and ${n} more`,
      statsRound: (r) => `This week (${r})`, statsNone: "no matches left in our calendar", statsOff: (l) => `${l} has no match left in our calendar`,
      statsGreen: (n, m) => `${n} ${n === "1" ? "venue" : "venues"} confirmed in green for ${m === 1 ? "its one remaining match" : `at least one of its ${m} remaining matches`}`,
      statsPending: (p) => `${p} still to confirm`, statsSee: "See the confirmed ones on the map",
      typeLabel: "Type", sportLabel: "Sport", areaLabel: "Neighbourhood", searchLabel: "Search",
      web: "Website", screens: (n) => n === 1 ? "1 screen" : n + " screens", approx: "approximate location",
      closedDay: "🚫 This venue is closed on the day of this match.",
      notConfirmed: "⚠️ This venue has not confirmed the match yet. That does not mean it won't show it: check with them before you go.",
      why: { club: "✅ Supporters club of a team in this match: they meet here when their team plays.", round: "✅ Confirmed by Match & Bars for this round (from the venue's Instagram or a message).",
        venue: "✅ Confirmed by the venue on Match & Bars.", announced: "✅ Announced by the venue or the club on its website or social media." },
      directions: "🧭 Directions", call: "📞 Call",
      zoneBadge: "📣 Pre-match area", zoneKey: "Where home fans meet before the match",
      zoneTeams: (l) => `${l} fans, on home match days.`,
      zoneRivals: "⚠️ Home fans only: this city has several teams. If you support a rival, please stay away from this area on match days.",
      zoneNote: "It is a meeting area, not a venue that shows the match. Supporting the visitors? Follow your club's advice.",
      noGreen: (m) => `No venue here has confirmed ${m} yet. The grey ones are possible: ask before you go. Run a bar that is showing it?`,
      noGreenCta: "Confirm it in 1 minute →",
      nextMatch: (m, d) => `Colours for the next match: <strong>${m}</strong> (${d}). Green = confirmed, grey = not confirmed yet.`,
      noMatchSoon: "No match in the next few weeks: every venue in blue.",
      ctaMatch: (m, c) => `See every venue for ${m} in ${c} on the map`,
      ctaCity: (c) => `Pick a match and see who's showing it in ${c}`, ctaTeam: (t) => `See every ${t} club on the map`,
      ctaTeamCity: (t, c) => `${t} clubs and bars in ${c} on the map`, ctaSub: "Interactive map: choose a match and confirmed venues turn green"
    },
    es: {
      confirmed: "Confirmado", pena: "Peña oficial", bar: "Bar deportivo",
      badgeConfirmed: "🟢 Confirmado", badgePena: "🔵 Peña oficial", badgeBar: "⚪ Bar deportivo", badgeBarBlue: "🔵 Bar deportivo", badgePenaGrey: "⚪ Peña oficial",
      tagBar: "🍺 Bar deportivo", clubsMeet: "Peñas que se reúnen aquí:",
      all: "Todos", onlyGreen: "🟢 Solo verdes", roundGreen: "🟢 Confirmados esta semana",
      sports: { football: "⚽ Fútbol", nfl: "🏈 NFL", "college football": "🏈 College Football", rugby: "🏉 Rugby", nba: "🏀 NBA" },
      sportName: { football: "Fútbol", nfl: "NFL", "college football": "College Football", rugby: "Rugby", nba: "NBA", cricket: "Críquet", tennis: "Tenis", f1: "F1", boxing: "Boxeo", golf: "Golf", darts: "Dardos", "ice hockey": "Hockey sobre hielo" },
      anyArea: "Todos los barrios", searchPh: "Busca por nombre o calle…",
      count: (n) => n === 1 ? "1 local" : n + " locales",
      more: (n) => n === 1 ? "Ver el local restante" : "Ver los " + n + " locales restantes",
      none: "Ningún local coincide con estos filtros.",
      map: "📍 Mapa", claim: "¿Gestionas este local? Confirma tus partidos →",
      near: "Usar mi ubicación", nearest: "Más cercanos primero", inView: "en esta vista del mapa",
      clubOf: (team) => team, you: "Tú",
      legendBlue: "Todos los locales: elige un partido para ver quién lo pone",
      legendGray: "Sin confirmar para este partido: pregunta antes de ir",
      legendGreen: "Confirmado: peñas y locales que lo anuncian",
      legendRound: "Confirmado para al menos un partido de esta semana: aleja el mapa para ver zonas cercanas",
      roundWhy: "✅ Confirmado esta semana:", roundAny: "✅ Confirmado por Match & Bars para esta semana.", roundMore: (n) => `y ${n} más`,
      statsRound: (r) => `Esta semana (${r})`, statsNone: "no quedan partidos en nuestro calendario", statsOff: (l) => `el ${l} no tiene partidos por jugar en nuestro calendario`,
      statsGreen: (n, m) => `${n} ${n === "1" ? "local confirmado" : "locales confirmados"} en verde para ${m === 1 ? "el único partido por jugar" : `al menos uno de sus ${m} partidos por jugar`}`,
      statsPending: (p) => `${p} por confirmar`, statsSee: "Ver los confirmados en el mapa",
      typeLabel: "Tipo", sportLabel: "Deporte", areaLabel: "Barrio", searchLabel: "Buscar",
      web: "Web", screens: (n) => n === 1 ? "1 pantalla" : n + " pantallas", approx: "ubicación aproximada",
      closedDay: "🚫 Este local está cerrado el día de este partido.",
      notConfirmed: "⚠️ Este local aún no ha confirmado el partido. No quiere decir que no lo ponga: pregúntale antes de ir.",
      why: { club: "✅ Peña de uno de los equipos: se reúne aquí cuando juega su equipo.", round: "✅ Confirmado por Match & Bars para esta jornada (desde el Instagram del local o un mensaje).",
        venue: "✅ Confirmado por el propio local en Match & Bars.", announced: "✅ Anunciado por el local o la peña en su web o redes." },
      directions: "🧭 Cómo llegar", call: "📞 Llamar",
      zoneBadge: "📣 Zona de previa", zoneKey: "Dónde se reúne la afición local antes del partido",
      zoneTeams: (l) => `Afición: ${l}, los días de partido en casa.`,
      zoneRivals: "⚠️ Solo para la afición local: en esta ciudad hay varios equipos. Si eres de una afición rival, abstente de ir a esta zona los días de partido.",
      zoneNote: "Es una zona de encuentro, no un local que ponga el partido. ¿Vas con el equipo visitante? Sigue las indicaciones de tu club.",
      noGreen: (m) => `Aquí aún ningún local ha confirmado el ${m}. Los grises son posibles: pregunta antes de ir. ¿Tienes un bar que lo pone?`,
      noGreenCta: "Confírmalo en 1 minuto →",
      nextMatch: (m, d) => `Colores para el próximo partido: <strong>${m}</strong> (${d}). Verde = confirmado, gris = sin confirmar todavía.`,
      noMatchSoon: "No hay partido en las próximas semanas: todos los locales en azul.",
      ctaMatch: (m, c) => `Ver todos los locales del ${m} en ${c}, en el mapa`,
      ctaCity: (c) => `Elige un partido y mira quién lo pone en ${c}`, ctaTeam: (t) => `Ver todas las peñas del ${t} en el mapa`,
      ctaTeamCity: (t, c) => `Peñas y bares del ${t} en ${c}, en el mapa`, ctaSub: "Mapa interactivo: elige un partido y los locales confirmados se ponen en verde"
    }
  };
  // GA4 product events. Only sent when the gtag snippet of the page is loaded (and not disabled with ?mab_internal=1);
  // parameters never carry personal data (no free text, emails or phone numbers).
  function track(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, Object.assign({ page_lang: LANG }, params || {})); } catch (e) { /* analytics must never break the page */ }
  }
  // Teams with a plural name in Spanish: "del San Francisco 49ers" -> "de los San Francisco 49ers" (same rule in prerender_places.py)
  const plural = (s) => LANG === "es" && typeof s === "string" ? s.replace(/\b(del|al) (?=San Francisco 49ers\b)/g, (m, p) => (p === "del" ? "de" : "a") + " los ") : s;
  const t = (k, ...a) => { const v = T[LANG][k] !== undefined ? T[LANG][k] : T.en[k]; return plural(typeof v === "function" ? v(...a) : v); };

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
    "Arsenal": "arsenal", "Everton": "everton", "Manchester City": "manchester-city",
    "Chelsea": "chelsea", "Tottenham": "tottenham", "Leeds United": "leeds", "San Francisco 49ers": "49ers",
    "Newcastle": "newcastle", "Benfica": "benfica", "Porto": "fc-porto", "Athletic Club": "athletic-club", "Sevilla": "sevilla-fc", "Real Betis": "real-betis", "Borussia Dortmund": "borussia-dortmund"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ł/g, "l");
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

  // Announced closure ("closed": { from, to } in bars.json, both days included): never green for a match on those days
  const closedFor = (v, m) => !!(m && m.date) && v.records.some((b) => b.closed && m.date >= b.closed.from && m.date <= b.closed.to);

  // Why a venue is green for the selected match (first reason wins), or "" when it is not confirmed.
  //   club     = supporters club of either team: always green when its team plays, announced or not
  //   round    = confirmed by Match & Bars for this round (venue_confirmations, from the venue's Instagram or a message)
  //   venue    = the venue confirmed the match itself in for-bars (match_confirmations)
  //   announced = the venue or the club announced it on its website or social media (confirmedMatches in bars.json)
  // ctx: { match: { key, teams: [...], date, competition } } or {}
  function confirmedBy(v, ctx) {
    const m = ctx && ctx.match;
    if (!m || !m.key) return "";
    if (closedFor(v, m)) return "";
    if (v.records.some((b) => b.isPena && b.team && (m.teams || []).includes(b.team))) return "club";
    if (roundFor(v, m).length) return "round";
    if (v.records.some((b) => matchConf.has(m.key) && matchConf.get(m.key).has(b.id))) return "venue";
    if (v.confirmedMatches.has(m.key)) return "announced";
    if (window.mabBarConfirmed && v.records.some((b) => window.mabBarConfirmed(b.id, m.key))) return "venue";
    return "";
  }
  const isConfirmed = (v, ctx) => !!confirmedBy(v, ctx);

  // ---------- This week (no match selected): matches still to play or being played, until Sunday, Madrid time ----------
  // Same round as the coverage counter and the round confirmations: weekend Fri–Sun or midweek Mon–Thu, Madrid time.
  // Team names of data/fixtures.json -> "team" of bars.json (same table as tools/generate_match_pages.py › ALIASES)
  const TEAM_ALIASES = {
    "FC Barcelona": "Barcelona", "Barça": "Barcelona", "Real Madrid CF": "Real Madrid",
    "Atletico Madrid": "Atlético Madrid", "Atlético de Madrid": "Atlético Madrid", "Atletico de Madrid": "Atlético Madrid",
    "Man United": "Manchester United", "Man Utd": "Manchester United", "Man City": "Manchester City",
    "Bayern München": "Bayern", "Bayern Munich": "Bayern", "Dortmund": "Borussia Dortmund",
    "PSG": "Paris Saint-Germain", "Roma": "AS Roma", "Leeds": "Leeds United", "Athletic": "Athletic Club",
    "Betis": "Real Betis", "Boca": "Boca Juniors", "River": "River Plate", "Spurs": "Tottenham",
    "Inter Milan": "Inter", "Internazionale": "Inter", "Milan": "AC Milan"
  };
  function madridToday() {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date()); } catch (e) { return today(); }
  }
  // { from, to, matches: [{ key, teams, date, time, competition, label }] }: this week's matches from now to Sunday; finished ones drop out
  // Approximate length per sport (same as tools/prerender_places.py › match_open); times are in UTC
  function matchOpen(m) {
    const c = m.competition || "", mins = /NFL|College Football/.test(c) ? 225 : /NBA/.test(c) ? 165 : 125;
    return m.time ? new Date(m.date + "T" + m.time + ":00Z").getTime() + mins * 6e4 > Date.now() : m.date >= today();
  }
  function roundOf(fixtures) {
    const d = madridToday(), day = new Date(d + "T12:00:00Z");
    const wd = (day.getUTCDay() + 6) % 7; // Monday 0 … Sunday 6
    const to = new Date(day.getTime() + (6 - wd) * 864e5).toISOString().slice(0, 10);
    const seen = new Set(), matches = [];
    const all = [...((fixtures && fixtures.highlights) || [])];
    ((fixtures && fixtures.competitions) || []).forEach((c) => (c.matches || []).forEach((m) => all.push(Object.assign({ competition: c.name }, m))));
    all.forEach((m) => {
      const key = m.date + "|" + m.home + "|" + m.away;
      if (!m.date || !matchOpen(m) || m.date > to || seen.has(key)) return;
      seen.add(key);
      matches.push({ key, teams: [m.home, m.away].map((x) => TEAM_ALIASES[x] || x), date: m.date, time: m.time || "", competition: m.competition || "", label: m.home + " vs " + m.away });
    });
    matches.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return { from: d, to, matches, cache: new Map() };
  }
  // Matches of the round a venue is confirmed for (same rule as a picked match); [] when none
  function roundMatches(v, round) {
    if (!round) return [];
    if (!round.cache.has(v.key)) round.cache.set(v.key, round.matches.filter((m) => confirmedBy(v, { match: m })));
    return round.cache.get(v.key);
  }
  // A round confirmation from /admin-confirm for no match in particular still counts as green
  const roundGreen = (v, round) => !!round && (roundMatches(v, round).length > 0 || roundFor(v, null).some((r) => !r.match_key));
  // Coverage counter (#mab-stats): the round sentence written by tools/prerender_places.py › coverage(), counted again
  // with the matches left and the live confirmations, so it always equals the "Confirmed this week" filter
  function fillRound(venues, round, label, params) {
    const el = document.querySelector("#mab-stats .mab-round");
    if (!el || !round || !venues.length) return;
    const days = LANG === "es" ? ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = LANG === "es" ? ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = (iso, month) => {
      const d = new Date(iso + "T12:00:00Z");
      return `<time datetime="${iso}">${days[d.getUTCDay()]} ${d.getUTCDate()}${month ? " " + months[d.getUTCMonth()] : ""}</time>`;
    };
    const range = round.from === round.to ? day(round.to, true) : day(round.from, round.from.slice(0, 7) !== round.to.slice(0, 7)) + " – " + day(round.to, true);
    const n = venues.filter((v) => roundGreen(v, round)).length;
    const fmt = (x) => LANG === "es" && x < 10000 ? String(x) : x.toLocaleString(LANG === "es" ? "es-ES" : "en-GB");
    const num = fmt(n);
    let text = !round.matches.length ? t("statsNone") : label && !n ? t("statsOff", esc(label)) : t("statsGreen", num, round.matches.length);
    // City and team pages (params = { city } or { team }): what is still to confirm (cities) and the home map with both filters on
    let see = "";
    if (params && n) {
      if (params.city && venues.length > n) text += ", " + t("statsPending", fmt(venues.length - n));
      see = ` <a class="mab-seeround" href="${esc(mapHref(Object.assign({}, params, { confirmed: "week" })))}">${t("statsSee")}</a>.`;
    }
    el.innerHTML = t("statsRound", range) + ": " + text + "." + see;
  }
  function matchWhen(m) {
    const d = new Date(m.date + "T" + (m.time || "12:00") + ":00Z");
    if (isNaN(d)) return m.date;
    const o = m.time ? { weekday: "short", hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "numeric" };
    return d.toLocaleString(LANG === "es" ? "es-ES" : "en-GB", o);
  }
  function roundWhy(v, round) {
    const ms = roundMatches(v, round);
    if (!ms.length) return `<p class="mab-why">${t("roundAny")}</p>`;
    const shown = ms.slice(0, 4).map((m) => `${esc(m.label)} <span class="mab-when">(${esc(matchWhen(m))})</span>`);
    if (ms.length > 4) shown.push(esc(t("roundMore", ms.length - 4)));
    return `<p class="mab-why">${t("roundWhy")} ${shown.join(" · ")}</p>`;
  }

  function state(v, ctx) {
    // No match selected, filter "Confirmed this week" on: green for the venues confirmed for one of its matches
    if (!(ctx && ctx.match && ctx.match.key) && ctx && ctx.roundOn) return roundGreen(v, ctx.round) ? "green" : "blue";
    // No match selected (home, city pages, team pages with no upcoming match): every venue blue, no green
    if (!(ctx && ctx.match && ctx.match.key)) return "blue";
    // A match selected: only green (confirmed, or supporters club of either team) or grey (no confirmation recorded)
    return isConfirmed(v, ctx) ? "green" : "grey";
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
    const prof = profileOf(v);
    if (prof.screens > 0) tags.push(`<span class="tag">📺 ${t("screens", prof.screens)}</span>`);
    return `
    <article class="card mab-card st-${st}" data-venue="${esc(v.key)}">
      <div class="mab-head"><h3>${esc(v.name)}</h3><span class="mab-badge st-${st}">${badge}</span></div>
      <p class="meta">${dist}${where} · <a class="mab-maplink" href="${esc(v.maps || mapsUrl(v))}" target="_blank" rel="noopener">${t("map")}</a></p>
      ${tags.length ? `<div class="tags">${tags.join("")}</div>` : ""}
      ${clubs.length ? `<p class="mab-clubs">🛡️ ${t("clubsMeet")} ${clubs.join(" · ")}</p>` : ""}
      ${note ? `<p class="mab-note">${esc(note)}</p>` : ""}
      ${trust(v, st, ctx)}
      ${actions(v, prof)}
      <p class="mab-claim"><a href="${link("for-bars")}?venue=${encodeURIComponent(v.slug)}">${t("claim")}</a></p>
    </article>`;
  }

  // Data the venue gave in for-bars (approved by the admin) fills what bars.json lacks
  function profileOf(v) {
    return v.records.map((b) => profiles.get(b.id)).find(Boolean) || {};
  }

  // Green: where the confirmation comes from. Grey: the venue has not confirmed the match (which is not "closed")
  function trust(v, st, ctx) {
    if (st === "green" && !(ctx && ctx.match && ctx.match.key)) return ctx && ctx.roundOn ? roundWhy(v, ctx.round) : "";
    if (st === "green") { const why = confirmedBy(v, ctx); return why ? `<p class="mab-why">${t("why")[why]}</p>` : ""; }
    if (st === "grey") return `<p class="mab-pending">${t(closedFor(v, ctx && ctx.match) ? "closedDay" : "notConfirmed")}</p>`;
    return "";
  }

  // Shortcuts: call (only with a phone number in the data), Instagram, website and directions
  function actions(v, prof) {
    prof = prof || profileOf(v);
    const web = v.web || (/^https:\/\//i.test(prof.website || "") ? prof.website : "");
    const ig = v.instagram || igHandle(prof.instagram);
    const tel = String(v.records.map((b) => b.phone).find(Boolean) || "").replace(/[^\d+]/g, "");
    // Route to the pin; to the address when the pin is approximate
    const dest = v.lat != null && !v.approx ? v.lat + "," + v.lng : [v.name, v.address, v.city].filter(Boolean).join(" ");
    const items = [
      tel.length >= 6 ? `<a href="tel:${esc(tel)}" data-act="call">${t("call")}</a>` : "",
      ig ? `<a href="${igUrl(ig)}" target="_blank" rel="noopener" data-act="instagram">📷 @${esc(ig)}</a>` : "",
      web ? `<a href="${esc(web)}" target="_blank" rel="noopener" data-act="web">🌐 ${t("web")}</a>` : "",
      `<a href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(dest)}" target="_blank" rel="noopener" data-act="directions">${t("directions")}</a>`
    ].filter(Boolean);
    return `<p class="mab-actions">${items.join("")}</p>`;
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
    // opts.type: the type filter to start with (the home keeps it when the list is mounted again); opts.onType(type) on a change
    const st = { type: opts.type || "all", sport: "", area: "", q: "", limit: pageSize, from: null, view: null };
    let ctx = opts.ctx || {};
    const sportsPresent = ["football", "nfl", "college football", "rugby", "nba"].filter((s) => venues.some((v) => v.sports.has(s)));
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
      <div class="mab-nogreen" id="${uid}-nogreen" hidden></div>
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
    const typeOk = (v, type) => type === "all" || (type === "round" ? roundGreen(v, ctx.round) : type === "confirmed" ? state(v, ctx) === "green" : type === "bar" ? v.hasBar : v.kind === "pena");

    function chips() {
      const base = venues.filter((v) => matchesBase(v));
      // Colours already say club / bar / confirmed: the only type filter is "Only green" once a match is selected,
      // and "Confirmed this week" with no match selected (when the page gives the round and it has matches)
      const types = ctx.match && ctx.match.key ? [["all", t("all")], ["confirmed", t("onlyGreen")]]
        : ctx.round && ctx.round.matches.length ? [["all", t("all")], ["round", t("roundGreen")]] : [];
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
      const hasMatch = !!(ctx.match && ctx.match.key);
      if (hasMatch ? st.type === "round" : st.type !== "round" || !ctx.round) st.type = "all";
      // With "Confirmed this week" on, the cards, the pins and the legend use the round's green
      const c = st.type === "round" ? Object.assign({}, ctx, { roundOn: true }) : ctx;
      // A match with no green venue here: say so, keep the nearest grey options and invite the bars to confirm
      const ng = $(`#${uid}-nogreen`), m = ctx.match;
      ng.hidden = !(m && m.key) || venues.some((v) => matchesBase(v) && (!st.view || st.view.inside(v)) && state(v, ctx) === "green");
      if (!ng.hidden) {
        const label = m.label || (m.teams || []).join(" vs ");
        ng.innerHTML = `<p>${esc(t("noGreen", label))} <a href="${link("for-bars")}" data-cta="confirm-match">${t("noGreenCta")}</a></p>`;
        if (st.type === "confirmed") st.type = "all";
      }
      const all = venues.filter((v) => matchesBase(v) && typeOk(v, st.type));
      const from = st.from || (st.view && st.view.centre);
      const list = order(st.view ? all.filter(st.view.inside) : all, c, from, opts.orderBy, opts.featured, !!from);
      if (!st.from) list.forEach((v) => { v.near = null; }); // distances on the cards only from the visitor's own location
      chips();
      $(`#${uid}-count`).textContent = t("count", list.length) + (st.view ? " " + t("inView") : "") + (from ? " · " + t("nearest") : "");
      $(`#${uid}-grid`).innerHTML = list.length ? list.slice(0, st.limit).map((v) => card(v, c, opts)).join("") : `<p class="mab-none">${t("none")}</p>`;
      const more = $(`#${uid}-more`);
      more.hidden = list.length <= st.limit;
      more.textContent = t("more", list.length - st.limit);
      // The map keeps every venue that passes the filters; only the cards follow the map view
      if (opts.onChange) opts.onChange(all, c);
    }

    // A list mounted again in the same element (home re-renders) drops the previous list's click handler
    if (el._mabOff) el._mabOff();
    const onClick = (e) => {
      const b = e.target.closest("button");
      if (!b || !el.contains(b)) return;
      const grp = b.parentElement && b.parentElement.dataset.f;
      if (grp) { st[grp] = b.dataset.v; st.limit = pageSize; if (grp === "type" && opts.onType) opts.onType(st.type); draw(); track("filter_venues", { filter_type: grp, filter_value: b.dataset.v || "all" }); }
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
  function pin(color, k) {
    k = k || 1;
    const r = (n) => Math.round(n * k);
    return L.icon({
      iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-" + color + ".png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
      iconSize: [r(25), r(41)], iconAnchor: [r(12), r(41)], popupAnchor: [1, -r(34)], shadowSize: [r(41), r(41)]
    });
  }
  function iconFor(st) {
    if (!icons) icons = { green: pin("green", 1.2), grey: pin("grey", 0.85), blue: new L.Icon.Default() };
    return icons[st];
  }

  // Pin popup: a short venue card with its state, where the confirmation comes from (green) or the
  // "not confirmed yet" notice (grey), and the shortcuts (call, Instagram, website, directions)
  function popup(v, st, ctx) {
    const pena = v.kind === "pena";
    const badge = st === "green" ? t("badgeConfirmed") : st === "grey" ? t(pena ? "badgePenaGrey" : "badgeBar") : t(pena ? "badgePena" : "badgeBarBlue");
    return `<div class="mab-pop st-${st}" data-state="${st}"><div><strong>${esc(v.name)}</strong> <span class="mab-badge st-${st}">${badge}</span></div>`
      + `<div class="mab-pop-addr">${v.barrio ? esc(v.barrio) + " · " : ""}${esc(v.address || v.city)}${v.approx ? ` <em>(${t("approx")})</em>` : ""}</div>`
      + trust(v, st, ctx) + actions(v) + `</div>`;
  }

  // Base map: OpenStreetMap. Stadia Maps was removed because, with the domain not
  // authenticated, it answers 401 with an error *image* ("Invalid Authentication"):
  // the tiles "load", Leaflet never fires tileerror, and the map showed only errors.
  const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  function baseLayer(map) {
    return L.tileLayer(OSM_TILES, { attribution: OSM_ATTR, maxZoom: 19 }).addTo(map);
  }

  // ---------- Pre-match areas (data/fan-zones.json): where the home fans meet around the stadium ----------
  // Purple circle + 📣, apart from the venues: never in the list, the counters, the clusters or the green/blue/grey rule.
  // No match selected: every area; a match selected: only the home team's one, and none on a neutral ground.
  const ZONE_COLOR = "#8e44ad", ZONE_MIN_ZOOM = 11;
  const NEUTRAL = /supercopa|supercoppa|taça da liga|intercontinental|friendl|super bowl/i;
  let zonesPromise = null;
  function loadZones() {
    if (!zonesPromise) zonesPromise = fetch("/data/fan-zones.json").then((r) => r.ok ? r.json() : []).catch(() => []);
    return zonesPromise;
  }
  function zonesFor(zones, ctx) {
    const m = ctx && ctx.match;
    if (!m || !m.key) return zones;
    if (NEUTRAL.test(m.competition || "")) return [];
    const home = m.key.split("|")[1] || "";
    return zones.filter((z) => z.teams.includes(TEAM_ALIASES[home] || home));
  }
  function zonePopup(z) {
    const es = LANG === "es";
    return `<div class="mab-pop"><div><strong>${esc(es ? z.nameEs : z.name)}</strong> <span class="mab-badge st-zone">${t("zoneBadge")}</span></div>`
      + `<p>${esc(t("zoneTeams", z.teams.join(" / ")))}</p><p>${esc(es ? z.notesEs : z.notes)}</p>${z.rivals ? `<p><strong>${esc(t("zoneRivals"))}</strong></p>` : ""}<p class="mab-pop-addr">${esc(t("zoneNote"))}</p>`
      + `<p class="mab-actions"><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${z.lat},${z.lng}" target="_blank" rel="noopener" data-act="directions">${t("directions")}</a></p></div>`;
  }
  // Adds the areas to a map from zoom 11 (city level), with a key on the map only while one is in view
  // show(id) (link of the team pages): zooms to one area and keeps it on the map whatever the match selected
  function zoneLayer(map) {
    const layer = L.layerGroup();
    const key = L.control({ position: "bottomleft" });
    key.onAdd = () => {
      const d = L.DomUtil.create("div", "mab-zone-key");
      d.innerHTML = `<span class="mab-dot" style="background:${ZONE_COLOR}"></span> ${esc(t("zoneKey"))}`;
      return d;
    };
    let shown = [], last = null, sig = null, pinned = null;
    function sync() {
      if (!map._loaded) return;
      const on = map.getZoom() >= ZONE_MIN_ZOOM, b = on && map.getBounds();
      if (on !== map.hasLayer(layer)) on ? layer.addTo(map) : map.removeLayer(layer);
      const inView = on && shown.some((z) => b.contains([z.lat, z.lng]));
      if (inView && !key._map) key.addTo(map); else if (!inView && key._map) key.remove();
    }
    map.on("moveend", sync);
    function draw(ctx) {
      last = ctx;
      return loadZones().then((zones) => {
        if (last !== ctx) return;
        shown = zonesFor(zones, ctx);
        if (pinned && !shown.includes(pinned)) shown = shown.concat(pinned);
        const now = shown.map((z) => z.id).join();
        if (now !== sig) {
          sig = now;
          layer.clearLayers();
          shown.forEach((z) => {
            const pop = () => zonePopup(z);
            layer.addLayer(L.circle([z.lat, z.lng], { radius: z.radius, color: ZONE_COLOR, weight: 2, dashArray: "6 5", fillColor: ZONE_COLOR, fillOpacity: 0.18 }).bindPopup(pop, { maxWidth: 280 }));
            layer.addLayer(L.marker([z.lat, z.lng], { icon: L.divIcon({ className: "mab-zone-pin", html: "📣", iconSize: [30, 30] }), zIndexOffset: -500, title: LANG === "es" ? z.nameEs : z.name }).bindPopup(pop, { maxWidth: 280 }));
          });
        }
        sync();
      });
    }
    draw.show = (id) => loadZones().then((zones) => {
      pinned = zones.find((z) => z.id === id) || null;
      if (!pinned) return;
      map.setView([pinned.lat, pinned.lng], 15, { animate: false });
      return draw(last);
    });
    return draw;
  }

  // Draws the venues; returns { map, update(venues, ctx), you(lat, lng), refit(venues), zone(id) }
  function drawMap(el, venues, ctx, opts) {
    if (typeof L === "undefined" || !el) return null;
    opts = opts || {};
    const map = L.map(el, { scrollWheelZoom: false });
    baseLayer(map);
    const layer = (typeof L.markerClusterGroup === "function" && opts.cluster !== false)
      ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45, spiderfyOnMaxZoom: true })
      : L.layerGroup();
    layer.addTo(map);
    const drawZones = zoneLayer(map);
    let fitted = false, drawn = "";
    const opened = new Set(); // select_venue is a key event: once per venue and page view, however many times its pin is opened
    function update(list, c) {
      drawZones(c);
      const pts = list.filter((v) => v.lat != null);
      // The list redraws on every map move: keep the markers (and an open popup, whose auto-pan moves the map)
      // when neither the venues nor their colours changed
      const sig = ((c && c.match && c.match.key) || (c && c.roundOn ? "round" : "")) + "#" + pts.map((v) => v.key + ":" + state(v, c)).join("|");
      if (sig === drawn) return;
      drawn = sig;
      layer.clearLayers();
      pts.forEach((v) => {
        const s = state(v, c);
        // Green pins stand out (bigger, on top); grey ones step back (smaller, translucent)
        const m = L.marker([v.lat, v.lng], { icon: iconFor(s), zIndexOffset: s === "green" ? 1000 : s === "blue" ? 500 : 0, opacity: s === "grey" ? 0.75 : 1 });
        m.bindPopup(() => popup(v, s, c), { maxWidth: 280 });
        m.on("popupopen", () => opened.has(v.key) || opened.add(v.key) && track("select_venue", { source: "map_pin", venue_name: String(v.name || "").slice(0, 100), venue_state: s, city: v.city, venue_kind: v.kind, match_selected: !!(c && c.match) }));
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
      },
      zone: drawZones.show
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

  // Legend for the current state: no match = blue only; a match = green and grey only (never a fourth colour).
  // inner = true returns only the items (the home keeps its own #map-legend box)
  function legend(ctx, inner) {
    const item = (c, k) => `<span><span class="mab-dot" style="background:${c}"></span> ${esc(t(k))}</span>`;
    const items = ctx && ctx.match && ctx.match.key
      ? item("#2ecc40", "legendGreen") + item("#9a9a9a", "legendGray")
      : ctx && ctx.roundOn ? item("#2ecc40", "legendRound") : item("#3388ff", "legendBlue");
    return inner ? items : `<div class="mab-legend">${items}</div>`;
  }

  window.MAB = { LANG, SUPA_URL, SUPA_KEY, t, plural, track, link, esc, mapHref, mapCta, norm, km, groupVenues, loadConfirmations, isConfirmed, confirmedBy, roundOf, roundMatches, fillRound, state, card, order, mountList, drawMap, loadCluster, legend, iconFor, TEAM_PAGES, igHandle, igUrl, mapsUrl, hasCoords };
})();
