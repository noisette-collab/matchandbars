const I18N = {
  en: {
    navDir: "Directory", navFix: "Fixtures", navOwners: "Got a bar?",
    title: "Match & Bars",
    lead: "Whenever, wherever. Find the best bar to watch your favourite sport and team. Live it with locals like a local. ⚽️🏀🏈🏏",
    searchPh: "Search by name or neighbourhood…", searchBtn: "Search",
    disclaimer: "Not an official TV schedule. Rights change; not every bar shows every sport.",
    dirTitle: "Directory", more: (n) => `Show more (${n} left)`, count: (n) => `${n} venues`, all: "All sports",
    maps: "Open in Maps", source: "Public source", nearBtn: "Use my location",
    matchLabel: "Which match do you want to watch?", matchPh: "— Select a match —",
    whereLabel: "Where?", nearOpt: "Near me", topCities: "Top cities", allCities: "All cities",
    ownTitle: "Do you run a bar or a supporters club?", ownLead: "Tell us your screens and favourite teams, and confirm this week's matches: you will show in green on the map.",
    ownLabel: "Bar name", ownPh: "Name, city, WhatsApp", ownBtn: "Send", ownForm: "Confirm your matches →", ctaTitle: "Got a bar or a supporters club?", ctaText: "Confirm the matches you show and appear in green on the map. Free.", ownMail: "Questions?",
    footer: "Public-source listings. Always check with the venue.",
    footerAbout: "Created in Barcelona in 2026 to help people find the best place to watch their match and enjoy sport in good company.",
    navCities: "Cities ▾", navTeam: "Your team ▾",
    legendBlue: "Blue — no match selected (nearby venues)", legendGray: "Gray — match selected, not confirmed", legendGreen: "Green — confirmed venue (shows the match)",
    guidesTitle: "Sections", guidesLead: "Guides by sport and city. More coming soon.",
    gThisWeek: "This week's big matches", gNflSpain: "NFL in Spain", gNflFrance: "NFL in France", gNflGermany: "NFL in Germany", gNflItaly: "NFL in Italy", gChina: "Watch La Liga in China", gIndia: "Football in India", gAmsterdam: "Sportcafés in Amsterdam",
    citiesTitle: "Sports bars by city", photoCredit: "Sharing image:",
    copyright: "© 2026 Match & Bars. All rights reserved. · Project made in 2026 · Made in Barcelona",
    nearest: "Nearest", website: "Website", you: "You",
    amTerrace: "Screen on terrace", amBig: "Big screen", amMulti: "More than one screen",
    byBar: "✓ Confirmed by the bar", byMab: "✓ Match & Bars data", noSound: "🔇 No sound", soundOn: "🔊 Sound on",
    homeFans: "Home fans", awayFans: "Away fans", mixedFans: "Mixed fans", minSpend: "Min. ", book: "Book",
    screens: (n) => `📺 ${n} screen${n === 1 ? "" : "s"}`, giant: "Giant screen", terrace: "Terrace screen", people: (n) => `~${n} people`,
    food: "Food", early: "Opens early", kids: "Kids OK", dogs: "Dogs OK", also: "Also: ", supporters: "Supporters club: ", barWeb: "Bar website",
    geoAsk: "Requesting your location… allow it in the browser.", geoNo: "This browser cannot share location. Pick a city.",
    geoOk: "Showing the nearest bars.", geoBlocked: "Location blocked. Pick a city or click “Use my location” again.",
  },
  es: {
    navDir: "Directorio", navFix: "Partidos", navOwners: "¿Tienes un bar?",
    title: "¿En qué bar ponen el partido?",
    lead: "Cuando sea, donde sea. Encuentra el mejor bar para ver tu deporte y equipo favorito. Vívelo con los locales como un local (cuando estés fuera). ⚽️🏀🏈🏏",
    searchPh: "Busca por nombre o barrio…", searchBtn: "Buscar",
    disclaimer: "No es una programación oficial. Los derechos cambian.",
    dirTitle: "Directorio", more: (n) => `Ver más (quedan ${n})`, count: (n) => `${n} locales`, all: "Todos los deportes",
    maps: "Abrir en Maps", source: "Fuente pública", nearBtn: "Usar mi ubicación",
    matchLabel: "¿Qué partido quieres ver?", matchPh: "— Elige un partido —",
    whereLabel: "¿Dónde?", nearOpt: "Cerca de mí", topCities: "Ciudades principales", allCities: "Todas las ciudades",
    ownTitle: "¿Tienes un bar o una peña?", ownLead: "Indica tus pantallas y equipos y confirma los partidos de la semana: tu bar saldrá en verde en el mapa.",
    ownLabel: "Nombre del bar", ownPh: "Nombre, ciudad, WhatsApp", ownBtn: "Enviar", ownForm: "Confirma tus partidos →", ctaTitle: "¿Tienes un bar o una peña?", ctaText: "Confirma los partidos que pones y sal en verde en el mapa. Gratis.", ownMail: "¿Dudas?",
    footer: "Datos de fuentes públicas. Verifica con el local.",
    footerAbout: "Creado en Barcelona en 2026 para ayudar a la gente a encontrar el mejor sitio para ver su partido y disfrutar del deporte en buena compañía.",
    navCities: "Ciudades ▾", navTeam: "Tu equipo ▾",
    legendBlue: "Azul: ningún partido seleccionado (locales cercanos)", legendGray: "Gris: partido seleccionado, local sin confirmar", legendGreen: "Verde: local confirmado (pone el partido)",
    guidesTitle: "Secciones", guidesLead: "Guías por deporte y ciudad. Pronto habrá más.",
    gThisWeek: "Partidos de esta semana", gNflSpain: "NFL en España", gNflFrance: "NFL en Francia", gNflGermany: "NFL en Alemania", gNflItaly: "NFL en Italia", gChina: "Ver LaLiga en China", gIndia: "Fútbol en la India", gAmsterdam: "Sportcafés de Ámsterdam",
    citiesTitle: "Bares deportivos por ciudad", photoCredit: "Imagen para compartir:",
    copyright: "© 2026 Match & Bars. Todos los derechos reservados. · Proyecto creado en 2026 · Hecho en Barcelona",
    nearest: "Más cercanos", website: "Web", you: "Tú",
    amTerrace: "Pantalla en la terraza", amBig: "Pantalla grande", amMulti: "Más de una pantalla",
    byBar: "✓ Confirmado por el bar", byMab: "✓ Dato de Match & Bars", noSound: "🔇 Sin sonido", soundOn: "🔊 Con sonido",
    homeFans: "Afición local", awayFans: "Afición visitante", mixedFans: "Aficiones mezcladas", minSpend: "Consumo mín. ", book: "Reservar",
    screens: (n) => `📺 ${n} pantalla${n === 1 ? "" : "s"}`, giant: "Pantalla gigante", terrace: "Pantalla en terraza", people: (n) => `~${n} personas`,
    food: "Comida", early: "Abre temprano", kids: "Apto para niños", dogs: "Se admiten perros", also: "También: ", supporters: "Peña/consulado: ", barWeb: "Web del bar",
    geoAsk: "Pidiendo tu ubicación… permítela en el navegador.", geoNo: "Este navegador no puede compartir la ubicación. Elige una ciudad.",
    geoOk: "Mostrando los bares más cercanos.", geoBlocked: "Ubicación bloqueada. Elige una ciudad o pulsa «Usar mi ubicación» de nuevo.",
    docTitle: "Dónde ver el fútbol y el deporte cerca de ti | Match & Bars", langLabel: "Idioma", zoomIn: "Acercar", zoomOut: "Alejar",
    // Notes and sources repeated on many venues (bars.json keeps them in English; one-off notes stay as written)
    noteNames: {
      "Official peña / supporters club. Confirm fixture with the venue.": "Peña oficial. Confirma el partido con el local.",
      "Official peña madridista. Confirm fixture with the venue.": "Peña madridista oficial. Confirma el partido con el local.",
      "Official consulado. Confirm fixture with the venue.": "Consulado oficial. Confirma el partido con el local.",
      "Official supporters club. Confirm fixture with the venue.": "Peña oficial. Confirma el partido con el local.",
      "Real Madrid peña. They usually watch Real Madrid matches. Check that the venue is open to the public": "Peña del Real Madrid. Suelen ver los partidos del Real Madrid. Comprueba que el local está abierto al público.",
      "Sports bar with its own website. Confirm the fixture and the screen before you go.": "Bar deportivo con web propia. Confirma el partido y la pantalla antes de ir.",
      "Listed by KOP Stadium as a football venue. Confirm the match. No confirmed website yet.": "KOP Stadium lo recoge como local de fútbol. Confirma el partido. Aún no tiene web confirmada.",
      "Official Real Madrid supporters club (peña) in Madrid.": "Peña oficial del Real Madrid en Madrid.",
      "Real Madrid supporters club (peña) in Madrid.": "Peña del Real Madrid en Madrid.",
    },
    sourceNames: {
      "Public guides": "Guías públicas", "Match & Bars supporters clubs": "Peñas de Match & Bars", "Match & Bars peñas": "Peñas de Match & Bars",
      "Match & Bars consulados": "Consulados de Match & Bars", "Real Madrid peñas list": "Lista de peñas del Real Madrid",
      "Bar owner · Match &amp; Bars": "Dueño del bar · Match &amp; Bars",
    },
    cityNames: {
      Amsterdam: "Ámsterdam", Athens: "Atenas", Baghdad: "Bagdad", Belgrade: "Belgrado", Berlin: "Berlín", Bordeaux: "Burdeos",
      "Cape Town": "Ciudad del Cabo", Copenhagen: "Copenhague", Corfu: "Corfú", Dublin: "Dublín", Edinburgh: "Edimburgo",
      Florence: "Florencia", Frankfurt: "Fráncfort", "Guatemala City": "Ciudad de Guatemala", Hamburg: "Hamburgo",
      Johannesburg: "Johannesburgo", Liège: "Lieja", Limassol: "Limasol", Lisbon: "Lisboa", Ljubljana: "Liubliana", London: "Londres",
      Marseille: "Marsella", "Mexico City": "Ciudad de México", Milan: "Milán", Moscow: "Moscú", Munich: "Múnich", Naples: "Nápoles",
      "New York": "Nueva York", Nice: "Niza", Nuremberg: "Núremberg", "Panama City": "Ciudad de Panamá", Paphos: "Pafos", Paris: "París",
      Philadelphia: "Filadelfia", Rhodes: "Rodas", Rome: "Roma", Seoul: "Seúl", Shanghai: "Shanghái", Singapore: "Singapur",
      Stockholm: "Estocolmo", Strasbourg: "Estrasburgo", Sydney: "Sídney", Tokyo: "Tokio", Turin: "Turín", Vienna: "Viena",
      Warsaw: "Varsovia", Zakynthos: "Zante", Zurich: "Zúrich",
    },
    sportNames: {
      football: "fútbol", cricket: "críquet", tennis: "tenis", boxing: "boxeo", darts: "dardos", basketball: "baloncesto",
      "ice hockey": "hockey sobre hielo", nfl: "NFL", nba: "NBA", f1: "F1", "premier league": "Premier League",
    },
  },
  zh: {
    navDir: "目录", navFix: "赛程", navOwners: "我有酒吧",
    title: "哪家酒吧在转播比赛？",
    lead: "11 座城市的足球、橄榄球与板球酒吧。来自公开指南。请向店家确认当日赛事。",
    searchPh: "按店名或街区搜索…", searchBtn: "搜索",
    disclaimer: "非官方转播表。版权会变。",
    dirTitle: "目录", more: (n) => `显示更多（还有 ${n} 家）`, count: (n) => `${n} 家`, all: "全部运动",
    maps: "打开地图", source: "公开来源", nearBtn: "使用我的位置",
    matchLabel: "你想看哪场比赛？", matchPh: "— 选择比赛 —",
    whereLabel: "在哪里？", nearOpt: "我附近", topCities: "热门城市", allCities: "全部城市",
    ownTitle: "你开酒吧吗？", ownLead: "填写屏幕数量和喜欢的球队，确认本周比赛，你的酒吧会在地图上显示为绿色。",
    ownLabel: "店名", ownPh: "店名、城市、WhatsApp", ownBtn: "发送", ownForm: "确认你播放的比赛 →", ctaTitle: "你有酒吧或球迷会吗？", ctaText: "确认你播放的比赛，在地图上显示为绿色。免费。", ownMail: "有问题？",
    footer: "公开来源。请向店家核实。",
    footerAbout: "2026年创立于巴塞罗那，帮助大家找到观看比赛的最佳去处，与朋友一起享受体育的乐趣。",
  },
};

const CITY_CENTERS = {
  Barcelona: [41.387, 2.168],
  London: [51.507, -0.127],
  Paris: [48.857, 2.351],
  Madrid: [40.417, -3.703],
  Berlin: [52.52, 13.405],
  Rome: [41.903, 12.496],
  Amsterdam: [52.373, 4.89],
  Dublin: [53.35, -6.26],
  Munich: [48.137, 11.576],
  Lisbon: [38.722, -9.139],
  "New York": [40.758, -73.985],
  Sitges: [41.235, 1.812],
  Frankfurt: [50.1109, 8.6821],
  Düsseldorf: [51.2277, 6.7735],
  Stuttgart: [48.7758, 9.1829],
  Leipzig: [51.3397, 12.3731],
  Dortmund: [51.5136, 7.4653],
  Nuremberg: [49.4521, 11.0767],
  Hannover: [52.3759, 9.7320],
};

let bars = [];
const params = new URLSearchParams(location.search);
let sport = params.get("sport") || "";
let nearMode = !params.get("city");
let city = params.get("city") || "";
let userLat = null;
let userLng = null;
let youMarker = null;
let lang = localStorage.getItem("mab-lang") || "en";
// The Chinese version is hidden for now (its texts stay in I18N.zh and the 中文 button is hidden in index.html)
if (lang === "zh") lang = "en";
let map, markers = [];
let needsFit = true;

const $ = (id) => document.getElementById(id);
const t = () => ({ ...I18N.en, ...(I18N[lang] || {}) });
const cityName = (c) => (t().cityNames || {})[c] || c;
const sportName = (s) => (t().sportNames || {})[s] || s;
const noteText = (s) => (t().noteNames || {})[s] || s;
const sourceName = (s) => (t().sourceNames || {})[s] || s;
const DOC_TITLE = document.title;
let cityCounts = {};

function labelCities() {
  document.querySelectorAll("[data-city]").forEach((a) => {
    const n = a.classList.contains("chip") ? cityCounts[a.dataset.city] : 0;
    if (n || !a.classList.contains("chip")) a.textContent = cityName(a.dataset.city) + (n ? ` · ${n}` : "");
  });
}

function applyStatic() {
  const d = t();
  document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (typeof d[el.dataset.i18n] === "string") el.textContent = d[el.dataset.i18n];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    if (d[el.dataset.i18nPlaceholder]) el.placeholder = d[el.dataset.i18nPlaceholder];
  });
  document.querySelectorAll(".langs button").forEach((b) => b.classList.toggle("active", b.dataset.lang === lang));
  document.title = d.docTitle || DOC_TITLE;
  document.querySelectorAll(".langs").forEach((el) => el.setAttribute("aria-label", d.langLabel || "Language"));
  zoomTitles();
  labelCities();
}

function zoomTitles() {
  const d = t();
  document.querySelectorAll(".leaflet-control-zoom-in").forEach((el) => { el.title = d.zoomIn || "Zoom in"; el.setAttribute("aria-label", el.title); });
  document.querySelectorAll(".leaflet-control-zoom-out").forEach((el) => { el.title = d.zoomOut || "Zoom out"; el.setAttribute("aria-label", el.title); });
}

function cities() {
  return [...new Set(bars.map((b) => b.city))].sort((a, b) => a.localeCompare(b));
}

function topCities() {
  const counts = {};
  bars.forEach((b) => { counts[b.city] = (counts[b.city] || 0) + 1; });
  return Object.keys(counts).filter((c) => counts[c] >= 15).sort((a, b) => counts[b] - counts[a]);
}

function fillSelects() {
  const cityEl = $("city");
  const sportEl = $("sport");
  const opt = (c) => `<option value="${c}">${cityName(c)}</option>`;
  cityEl.innerHTML = `<option value="">${t().nearOpt}</option>`
    + `<optgroup label="${t().topCities}">${topCities().map(opt).join("")}</optgroup>`
    + `<optgroup label="${t().allCities}">${cities().map(opt).join("")}</optgroup>`;
  cityEl.value = city;
  if (sportEl) {
    const sports = [...new Set(bars.flatMap((b) => b.sports || []))];
    sportEl.innerHTML = `<option value="">${t().all}</option>` + sports.map((s) => `<option value="${s}">${sportName(s)}</option>`).join("");
    sportEl.value = sport;
  }
}

function km(aLat, aLng, bLat, bLng) {
  const R = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLng = (bLng - aLng) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function clubMatch(b, q) {
  if (!b.club) return true;
  if (!q) return false;
  if (b.club === "barca") return /bar[cç]a|blaugrana|fcb/.test(q);
  if (b.club === "madrid") return /madrid|merengue|bernabeu|bernabeu/.test(q);
  return false;
}

function filtered() {
  const q = ($("q").value || "").trim().toLowerCase();
  let list = bars.filter((b) => {
    if (city && b.city !== city) return false;
    if (sport && !(b.sports || []).includes(sport)) return false;
    if (!clubMatch(b, q)) return false;
    if (!q) return true;
    return [b.name, b.zone, b.address, b.city, b.bestFor, ...(b.sports || []), ...(b.tags || [])].join(" ").toLowerCase().includes(q) || clubMatch(b, q);
  });
  if (userLat != null && !/bar[cç]a|blaugrana|madrid/.test(q)) {
    list = list.map((b) => ({ ...b, distance: (b.lat != null) ? km(userLat, userLng, b.lat, b.lng) : 9999 }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 20);
  } else if (userLat != null) {
    list = list.map((b) => ({ ...b, distance: (b.lat != null) ? km(userLat, userLng, b.lat, b.lng) : 9999 }))
      .sort((a, b) => a.distance - b.distance);
  }
  return list;
}

function amenity(b) {
  const admin = window.mabIsAdmin && window.mabIsAdmin();
  const val = (key) => window.mabFeature ? window.mabFeature(b.id, key) : false;
  const box = (key, label) => admin
    ? `<label class="amenity"><input type="checkbox" data-amenity="${key}" data-bar="${b.id}" ${val(key) ? "checked" : ""}> ${label}</label>`
    : (val(key) ? `<span class="amenity on">✓ ${label}</span>` : "");
  const boxes = box("terrace_screen", t().amTerrace) + box("big_screen", t().amBig) + box("multi_screen", t().amMulti);
  return boxes ? `<div class="amenities">${boxes}</div>` : "";
}

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function safeLink(v) {
  const s = String(v || "").trim();
  if (/^https:\/\//i.test(s)) return s;
  if (/^\+?[0-9 ()-]{6,}$/.test(s)) return "tel:" + s.replace(/[^0-9+]/g, "");
  return "";
}

function barInfo(b, detail, isConfirmed) {
  const o = window.mabBarProfile ? window.mabBarProfile(b.id) : null;
  if (!o && !isConfirmed) return "";
  const lines = [];
  const d = t();
  if (isConfirmed) {
    lines.push(detail
      ? `<span style="color:#2ea56a;font-weight:700;">${d.byBar}</span>`
      : `<span style="color:#2ea56a;font-weight:700;">${d.byMab}</span>`);
  }
  if (detail) {
    const bits = [detail.sound === false ? d.noSound : d.soundOn];
    if (detail.crowd) bits.push({ home: d.homeFans, away: d.awayFans, both: d.mixedFans }[detail.crowd] || "");
    if (detail.offer) bits.push("🎁 " + esc(detail.offer));
    if (detail.min_spend) bits.push(d.minSpend + esc(detail.min_spend));
    const book = safeLink(detail.booking_url || (o && o.booking_url));
    if (book) bits.push(`<a href="${esc(book)}" target="_blank" rel="noopener">${d.book}</a>`);
    lines.push(bits.filter(Boolean).join(" · "));
  }
  if (o) {
    const feats = [d.screens(o.screens)];
    if (o.projector) feats.push(d.giant);
    if (o.terrace_screen) feats.push(d.terrace);
    if (o.capacity) feats.push(d.people(o.capacity));
    if (o.food) feats.push(d.food);
    if (o.early_opening) feats.push(d.early);
    if (o.accessible) feats.push("♿");
    if (o.kids) feats.push(d.kids);
    if (o.dogs) feats.push(d.dogs);
    lines.push(feats.join(" · "));
    const more = [];
    if ((o.favorite_teams || []).length) more.push("❤️ " + o.favorite_teams.map(esc).join(", "));
    if ((o.platforms || []).length) more.push("TV: " + o.platforms.map(esc).join(", "));
    if ((o.other_sports || []).length) more.push(d.also + o.other_sports.map(sportName).map(esc).join(", "));
    if ((o.languages || []).length) more.push("🗣 " + o.languages.map(esc).join(", "));
    if (o.supporters_club) more.push(d.supporters + esc(o.supporters_club));
    if (o.opening_hours) more.push("🕒 " + esc(o.opening_hours));
    if (more.length) lines.push(more.join(" · "));
    const links = [];
    const ig = String(o.instagram || "").trim().replace(/^@/, "").replace(/^https:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "");
    if (/^[A-Za-z0-9._]{1,30}$/.test(ig)) links.push(`<a href="https://www.instagram.com/${ig}/" target="_blank" rel="noopener">Instagram</a>`);
    if (safeLink(o.website).startsWith("https://")) links.push(`<a href="${esc(o.website)}" target="_blank" rel="noopener">${d.barWeb}</a>`);
    if (links.length) lines.push(links.join(" · "));
  }
  return lines.map((l) => `<div class="meta">${l}</div>`).join("");
}

// Boilerplate notes shared by hundreds of venues: not shown, they only repeat the same sentence on every card
// The directory shows DIR_PAGE cards at a time ("Show more" adds the next ones); the map always gets every venue
const DIR_PAGE = 18;
let dirLimit = DIR_PAGE;

const GENERIC_NOTES = /^(Listed in public( [A-Za-z]+)? sports-bar guides|Reliable sports bar)\. Confirm the fixture with the venue\.$/;

function render(keepPage) {
  if (keepPage !== true) dirLimit = DIR_PAGE;
  let list = filtered();

  const teams = window.currentMatchTeams || [];

  const matchKey = window.currentMatchKey || "";
  const barConfirmed = (b) => !!(teams.length && window.mabBarConfirmed && window.mabBarConfirmed(b.id, matchKey));

  list.sort((a, b) => {
    const aConfirmed = (a.isPena && teams.includes(a.team)) || barConfirmed(a);
    const bConfirmed = (b.isPena && teams.includes(b.team)) || barConfirmed(b);
    if (aConfirmed && !bConfirmed) return -1;
    if (!aConfirmed && bConfirmed) return 1;
    return 0;
  });

  $("count").textContent = t().count(list.length);
  $("dir-title").textContent = userLat != null ? (sport ? `${t().nearest} · ${sportName(sport)}` : t().nearest) : (city ? cityName(city) : t().dirTitle);

  $("grid").innerHTML = list.slice(0, dirLimit).map((b) => {
    const isConfirmed = (b.isPena && teams.includes(b.team)) || barConfirmed(b);
    const tick = isConfirmed ? ' <span style="color:#2ecc40;font-weight:bold;">✓</span>' : '';
    const ownerLine = barInfo(b, barConfirmed(b) ? window.mabBarMatchDetail(b.id, matchKey) : null, isConfirmed);
    return `
    <article class="card">
      <h3>${b.club === "barca" ? '<span class="crest barca" title="Barça">FCB</span>' : ""}${b.club === "madrid" ? '<span class="crest madrid" title="Real Madrid">RMA</span>' : ""}${b.name}${tick}</h3>
      <div class="meta">${b.distance != null ? b.distance.toFixed(1) + " km · " : ""}${cityName(b.city)} · ${b.zone} · ${b.address}</div>
      <div class="tags">${(b.sports || []).map((s) => `<span class="tag">${sportName(s)}</span>`).join("")}</div>
      ${b.notes && !GENERIC_NOTES.test(b.notes) ? `<p class="notes">${lang === "es" && b.notesEs ? b.notesEs : noteText(b.notes)}</p>` : ""}
      ${ownerLine}
      ${amenity(b)}
      <div class="source">${t().source}: ${sourceName(b.source || "")}</div>
      <a class="maps" href="${b.maps}" target="_blank" rel="noopener">${t().maps}</a>
      ${b.web ? `<a class="maps" href="${b.web}" target="_blank" rel="noopener">${t().website}</a>` : ""}
      <div class="community" data-bar="${b.id}"></div>
    </article>`;
  }).join("");

  const more = $("dir-more");
  if (more) {
    more.hidden = list.length <= dirLimit;
    more.textContent = t().more(list.length - dirLimit);
  }

  syncMap(list);
  if (window.mabRefreshComments) window.mabRefreshComments();
}

function setStatus(msg) {
  const el = $("geo-status");
  if (el) el.textContent = msg || "";
}

function initMap() {
  const c = city && CITY_CENTERS[city] ? CITY_CENTERS[city] : [40, 0];
  map = L.map("map").setView(c, city ? 12 : 3);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
  }).addTo(map);
  zoomTitles();
}

function syncMap(list) {
  if (!map) return;
  markers.forEach((m) => map.removeLayer(m));
  markers = [];
  const q = ($("q").value || "").toLowerCase();
  const toShow = bars.filter((b) => {
    if (b.lat == null) return false;
    if (sport && !(b.sports || []).includes(sport) && b.bestFor !== sport) return false;
    if (city && b.city !== city) return false;
    if (q && ![b.name, b.zone, b.address, b.city].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
  toShow.forEach((b) => {
    const m = L.marker([b.lat, b.lng], {
      venueData: {
        id: b.id,
        isPena: !!b.isPena,
        team: b.team || null,
        name: b.name,
        community: !!b.community
      }
    }).addTo(map);
    m.bindPopup(`<strong>${b.name}</strong><br>${b.zone || ""} · ${cityName(b.city)}<br>${(b.sports || []).map(sportName).join(", ")}`);
    markers.push(m);
  });
  const selTeams = window.currentMatchTeams || [];
  if (selTeams.length && typeof window.recolorMarkersByTeams === "function") window.recolorMarkersByTeams(selTeams);
  if (youMarker && (userLat == null || city)) { map.removeLayer(youMarker); youMarker = null; }
  if (userLat != null && !city) {
    if (youMarker) map.removeLayer(youMarker);
    youMarker = L.circleMarker([userLat, userLng], {
      radius: 8, color: "#c8f54a", fillColor: "#c8f54a", fillOpacity: 0.9,
    }).addTo(map).bindPopup(t().you);
  }
  if (needsFit) fitView(list, toShow);
  setTimeout(() => map.invalidateSize(), 300);
}

function fitView(list, toShow) {
  map.invalidateSize();
  if (userLat != null && !city) {
    // You + the 5 nearest venues, so the map is useful even if the nearest bar is far away.
    const near = list.filter((b) => b.lat != null).slice(0, 5).map((b) => [b.lat, b.lng]);
    if (near.length) map.fitBounds(L.latLngBounds([[userLat, userLng], ...near]), { padding: [30, 30], maxZoom: 14 });
    else map.setView([userLat, userLng], 13);
  } else if (city) {
    // Centre on the city's own markers, so every city in bars.json works, not only those in CITY_CENTERS.
    const pts = toShow.map((b) => [b.lat, b.lng]);
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 13 });
    else if (CITY_CENTERS[city]) map.setView(CITY_CENTERS[city], 12);
  } else {
    map.setView([40, 0], 2);
  }
  needsFit = false;
}

function locate() {
  setStatus(t().geoAsk);
  if (!navigator.geolocation) {
    setStatus(t().geoNo);
    render();
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => {
    userLat = pos.coords.latitude;
    userLng = pos.coords.longitude;
    city = "";
    const cityEl = $("city");
    if (cityEl) cityEl.value = "";
    setStatus(t().geoOk);
    needsFit = true;
    render();
  }, (err) => {
    setStatus(t().geoBlocked + " (" + (err && err.message ? err.message : "denied") + ")");
    needsFit = true;
    render();
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
}

function nearestCity(lat, lng) {
  let best = city, bestD = Infinity;
  Object.entries(CITY_CENTERS).forEach(([name, [clat, clng]]) => {
    const d = (lat - clat) ** 2 + (lng - clng) ** 2;
    if (d < bestD) { bestD = d; best = name; }
  });
  return best;
}

async function load() {
  const hasCityParam = new URLSearchParams(location.search).has("city");
  bars = await (await fetch("data/bars.json")).json();
  mergeOwnerBars();
  // City chips (#cities): venue count per city, always from the data
  cityCounts = {};
  bars.forEach(b => { if (b.city) cityCounts[b.city] = (cityCounts[b.city] || 0) + 1; });
  labelCities();
  // Matches a bar has announced itself (flyer, Instagram): "confirmedMatches": ["fecha|local|visitante"] in bars.json
  const staticConfirmed = {};
  bars.forEach(b => (b.confirmedMatches || []).forEach(k => { (staticConfirmed[k] = staticConfirmed[k] || new Set()).add(b.id); }));
  window.mabStaticConfirmed = (barId, matchKey) => !!(matchKey && staticConfirmed[matchKey] && staticConfirmed[matchKey].has(barId));
  applyStatic();
  fillSelects();
  initMap();
  if (!hasCityParam) locate();
  else render();
}

$("city").addEventListener("change", () => {
  city = $("city").value;
  needsFit = true;
  if (!city) { locate(); return; }
  userLat = null; userLng = null;
  setStatus("");
  render();
});
if ($("sport")) $("sport").addEventListener("change", () => { sport = $("sport").value; render(); });
$("search-form").addEventListener("submit", (e) => { e.preventDefault(); render(); });
$("q").addEventListener("input", render);
$("near-btn").addEventListener("click", locate);
document.querySelectorAll(".langs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    lang = btn.dataset.lang;
    localStorage.setItem("mab-lang", lang);
    applyStatic();
    fillSelects();
    render();
  });
});

window.mabRerender = () => render(true);
if ($("dir-more")) $("dir-more").addEventListener("click", () => { dirLimit += DIR_PAGE; render(true); });

// Approved bars from for-bars.html that are not in data/bars.json (community.js sends them)
let ownerBars = [];
function mergeOwnerBars() {
  const ids = new Set(bars.map((b) => b.id));
  ownerBars.forEach((b) => { if (!ids.has(b.id)) bars.push(b); });
}
window.mabAddOwnerBars = (list) => {
  ownerBars = list || [];
  if (!bars.length) return;
  mergeOwnerBars();
  fillSelects();
};

load();
