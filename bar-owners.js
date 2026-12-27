import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const sb = createClient(
  "https://tzhnxzeueirtiasqzxmj.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR6aG54emV1ZWlydGlhc3F6eG1qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1OTM5MjAsImV4cCI6MjEwNjE2OTkyMH0.FvhtDABkjF3-XEH9VtHUvxLjG2iASSz7VJiegluj-og"
);

const ADMINS = new Set(["alvaro.nocete@gmail.com"]);
const TEAMS = [
  "Barcelona", "Real Madrid", "Atlético Madrid", "Athletic Club", "Real Betis",
  "Liverpool", "Everton", "Arsenal", "Chelsea", "Manchester United", "Manchester City",
  "Tottenham", "Newcastle", "Aston Villa", "Leeds United", "Celtic",
  "Bayern", "Borussia Dortmund", "Paris Saint-Germain", "Juventus", "AC Milan", "Inter", "AS Roma", "Napoli",
  "Boca Juniors", "River Plate", "Pittsburgh Steelers", "Cincinnati Bengals"
];

const PLATFORMS = ["DAZN", "Movistar Plus+", "Sky Sports", "TNT Sports", "beIN Sports", "Canal+", "ESPN", "Amazon Prime Video", "NFL Game Pass", "Other · Otra"];
const SPORTS = ["NFL", "Rugby", "F1", "NBA", "MotoGP", "Tennis", "Cricket", "GAA", "UFC / Boxing"];
const TEAM_ALIASES = { "Bayern": ["Bayern München", "Bayern Munich"], "Paris Saint-Germain": ["PSG", "Paris SG"], "Inter": ["Inter", "Internazionale"], "Manchester United": ["Man United", "Manchester United"], "Manchester City": ["Man City", "Manchester City"] };
const PROFILE_FLAGS = ["projector", "terrace_screen", "food", "early_opening", "accessible", "kids", "dogs"];
const PROFILE_TEXT = ["contact", "opening_hours", "booking_url", "instagram", "website", "photo_url", "supporters_club", "verification"];
const DETAIL_DEFAULT = { sound: true, booking_url: "", min_spend: "", offer: "", crowd: "" };

const $ = (id) => document.getElementById(id);
// GA4 without personal data: the bar_id of a venue that is not in the directory yet ("owner-…") carries part of the
// account id, so it is sent as "new"
const track = (name, params) => {
  const p = Object.assign({ page_lang: document.documentElement.lang === "es" ? "es" : "en" }, params || {});
  if (/^owner-/.test(p.bar_id || "")) p.bar_id = "new";
  if (typeof window.gtag === "function") window.gtag("event", name, p);
};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const matchKey = (m) => `${m.date}|${m.home}|${m.away}`;

let session = null;
let bars = [];
let weekMatches = [];
let profile = null;
let pickedBar = null;
let selectedTeams = new Set();
let selectedPlatforms = new Set();
let selectedSports = new Set();
let confirmed = new Map();
let savedConfirmed = new Map();

function isAdmin() {
  return !!(session && ADMINS.has((session.user.email || "").toLowerCase()));
}

function slug(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

async function loadData() {
  const [b, f] = await Promise.all([
    fetch("/data/bars.json").then((r) => r.json()).catch(() => []),
    fetch("/data/fixtures.json?t=" + Date.now()).then((r) => r.json()).catch(() => ({})),
  ]);
  bars = Array.isArray(b) ? b : [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setDate(end.getDate() + 8);
  weekMatches = [];
  (f.competitions || []).forEach((comp) => {
    (comp.matches || []).forEach((m) => {
      const d = new Date(m.date + "T00:00:00");
      if (d >= today && d < end) weekMatches.push({ ...m, competition: comp.name });
    });
  });
}

function renderChips(boxId, options, selected, onChange) {
  $(boxId).innerHTML = options.map((t) =>
    `<button type="button" class="fb-chip ${selected.has(t) ? "on" : ""}" data-chip="${esc(t)}">${esc(t)}</button>`
  ).join("");
  $(boxId).querySelectorAll("[data-chip]").forEach((btn) => {
    btn.onclick = () => {
      const t = btn.dataset.chip;
      if (selected.has(t)) selected.delete(t); else selected.add(t);
      btn.classList.toggle("on");
      if (onChange) onChange();
    };
  });
}

function renderTeams() {
  renderChips("fb-teams", TEAMS, selectedTeams, () => { if ($("fb-my-teams").checked) renderMatches(); });
  renderChips("fb-platforms", PLATFORMS, selectedPlatforms);
  renderChips("fb-sports", SPORTS, selectedSports);
}

function isMyTeamMatch(m) {
  const names = [m.home, m.away].map((x) => String(x).toLowerCase());
  const others = $("fb-form").other_teams.value.split(",").map((t) => t.trim()).filter(Boolean);
  return [...selectedTeams, ...others].some((t) =>
    [t, ...(TEAM_ALIASES[t] || [])].some((a) => names.some((n) => n === a.toLowerCase() || n.includes(a.toLowerCase())))
  );
}

function detailRow(k) {
  const d = confirmed.get(k);
  return `<div class="fb-detail" data-detail="${esc(k)}">
    <label><input type="checkbox" data-f="sound" ${d.sound ? "checked" : ""} /> 🔊 Sound on · Con sonido</label>
    <select data-f="crowd">
      <option value="" ${!d.crowd ? "selected" : ""}>Fans: any · Afición: cualquiera</option>
      <option value="home" ${d.crowd === "home" ? "selected" : ""}>Home fans · Afición local</option>
      <option value="away" ${d.crowd === "away" ? "selected" : ""}>Away fans · Afición visitante</option>
      <option value="both" ${d.crowd === "both" ? "selected" : ""}>Mixed · Mixta</option>
    </select>
    <input type="text" data-f="offer" maxlength="120" value="${esc(d.offer)}" placeholder="Matchday offer · Oferta del partido" />
    <input type="text" data-f="min_spend" maxlength="60" value="${esc(d.min_spend)}" placeholder="Min. spend / cover · Consumición mínima" />
    <input type="text" data-f="booking_url" maxlength="200" value="${esc(d.booking_url)}" placeholder="Booking link or phone · Reservas" />
  </div>`;
}

function renderMatches() {
  if (!weekMatches.length) {
    $("fb-matches").innerHTML = `<p class="fb-muted">No matches loaded for the next 7 days. / No hay partidos cargados para los próximos 7 días.</p>`;
    return;
  }
  const onlyMine = $("fb-my-teams").checked;
  const list = weekMatches.filter((m) => !onlyMine || confirmed.has(matchKey(m)) || isMyTeamMatch(m));
  if (!list.length) {
    $("fb-matches").innerHTML = `<p class="fb-muted">No matches of your teams this week. / Esta semana no juegan tus equipos.</p>`;
    return;
  }
  const byComp = {};
  list.forEach((m) => { (byComp[m.competition] = byComp[m.competition] || []).push(m); });
  $("fb-matches").innerHTML = Object.keys(byComp).map((comp) => `
    <h3 class="fb-comp">${esc(comp)}</h3>
    ${byComp[comp].map((m) => {
      const k = matchKey(m);
      return `<button type="button" class="fb-match ${confirmed.has(k) ? "on" : ""}" data-key="${esc(k)}">
        <span>${confirmed.has(k) ? "✓ " : ""}${esc(m.home)} vs ${esc(m.away)}</span><small>${esc(m.date)} · ${esc(m.time || "")}</small>
      </button>${confirmed.has(k) ? detailRow(k) : ""}`;
    }).join("")}`).join("");
  $("fb-matches").querySelectorAll("[data-key]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.key;
      if (confirmed.has(k)) confirmed.delete(k);
      else confirmed.set(k, { ...DETAIL_DEFAULT, booking_url: $("fb-form").booking_url.value.trim() });
      renderMatches();
    };
  });
  $("fb-matches").querySelectorAll("[data-detail]").forEach((row) => {
    const d = confirmed.get(row.dataset.detail);
    row.querySelectorAll("[data-f]").forEach((input) => {
      const update = () => { d[input.dataset.f] = input.type === "checkbox" ? input.checked : input.value.trim(); };
      input.oninput = update;
      input.onchange = update;
    });
  });
}

function renderPicked() {
  const isNew = $("fb-new-bar").checked;
  $("fb-new-fields").hidden = !isNew;
  if (isNew) { $("fb-bar-picked").textContent = ""; return; }
  $("fb-bar-picked").textContent = pickedBar ? `✓ ${pickedBar.name} · ${pickedBar.city}${pickedBar.address ? " · " + pickedBar.address : ""}` : "";
}

function searchBars() {
  const q = $("fb-bar-q").value.trim().toLowerCase();
  const box = $("fb-bar-results");
  if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
  const hits = bars.filter((b) => [b.name, b.city, b.address].join(" ").toLowerCase().includes(q)).slice(0, 20);
  box.hidden = false;
  box.innerHTML = hits.length
    ? hits.map((b) => `<button type="button" data-id="${esc(b.id)}"><strong>${esc(b.name)}</strong> · ${esc(b.city)} <span class="fb-muted">${esc(b.address || "")}</span></button>`).join("")
    : `<p class="fb-muted" style="padding:8px 12px;margin:0;">No results. Tick "My bar is not listed". / Sin resultados: marca "Mi bar no aparece".</p>`;
  box.querySelectorAll("[data-id]").forEach((btn) => {
    btn.onclick = () => {
      pickedBar = bars.find((b) => b.id === btn.dataset.id) || null;
      $("fb-new-bar").checked = false;
      box.hidden = true;
      $("fb-bar-q").value = "";
      renderPicked();
    };
  });
}

function renderApproval() {
  const el = $("fb-approval");
  if (!profile) { el.innerHTML = "Not saved yet. / Aún sin guardar."; return; }
  el.innerHTML = profile.approved
    ? `<span class="fb-badge ok">Approved · Aprobado</span> Your confirmed matches are live on the map. / Tus partidos confirmados ya salen en el mapa.`
    : `<span class="fb-badge wait">Pending review · Pendiente de revisión</span> We check every bar before it shows in green. / Revisamos cada bar antes de pintarlo en verde.`;
}

async function loadProfile() {
  const uid = session.user.id;
  const { data } = await sb.from("bar_profiles").select("*").eq("user_id", uid).maybeSingle();
  profile = data || null;
  pickedBar = null;
  selectedTeams = new Set();
  selectedPlatforms = new Set();
  selectedSports = new Set();
  confirmed = new Map();
  const form = $("fb-form");
  if (profile) {
    pickedBar = bars.find((b) => b.id === profile.bar_id) || null;
    $("fb-new-bar").checked = !pickedBar;
    form.bar_name.value = pickedBar ? "" : (profile.bar_name || "");
    form.city.value = pickedBar ? "" : (profile.city || "");
    form.address.value = pickedBar ? "" : (profile.address || "");
    form.screens.value = profile.screens;
    form.capacity.value = profile.capacity == null ? "" : profile.capacity;
    PROFILE_FLAGS.forEach((f) => { form[f].checked = !!profile[f]; });
    PROFILE_TEXT.forEach((f) => { form[f].value = profile[f] || ""; });
    form.languages.value = (profile.languages || []).join(", ");
    (profile.platforms || []).forEach((t) => selectedPlatforms.add(t));
    (profile.other_sports || []).forEach((t) => selectedSports.add(t));
    (profile.favorite_teams || []).forEach((t) => selectedTeams.add(t));
    form.other_teams.value = (profile.favorite_teams || []).filter((t) => !TEAMS.includes(t)).join(", ");
    const c = await sb.from("match_confirmations").select("match_key,sound,booking_url,min_spend,offer,crowd").eq("user_id", uid).eq("bar_id", profile.bar_id);
    (c.data || []).forEach((r) => confirmed.set(r.match_key, {
      sound: r.sound !== false, booking_url: r.booking_url || "", min_spend: r.min_spend || "", offer: r.offer || "", crowd: r.crowd || "",
    }));
  }
  savedConfirmed = snapshot();
  renderPicked();
  renderTeams();
  renderMatches();
  renderApproval();
}

function snapshot() {
  return new Map([...confirmed].map(([k, d]) => [k, JSON.stringify(d)]));
}

// Locates bars that are not in data/bars.json (OpenStreetMap), so they can show on the map once approved
async function geocode(q) {
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(q));
    const j = await r.json();
    if (j && j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
  } catch (err) { /* sin ubicación: el admin la ve como pendiente */ }
  return null;
}

function cleanUrl(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (/^http:\/\//i.test(s)) return "https://" + s.slice(7);
  return s;
}

async function save(e) {
  e.preventDefault();
  const form = $("fb-form");
  const status = $("fb-save-status");
  const isNew = $("fb-new-bar").checked;
  if (!isNew && !pickedBar) { status.textContent = "Pick your bar or tick “My bar is not listed”. / Elige tu bar o marca “Mi bar no aparece”."; return; }
  if (isNew && !form.bar_name.value.trim()) { status.textContent = "Write the bar name. / Escribe el nombre del bar."; return; }
  if (isNew && !form.city.value.trim()) { status.textContent = "Write the city. / Escribe la ciudad."; return; }
  const others = form.other_teams.value.split(",").map((t) => t.trim()).filter(Boolean);
  const teams = [...new Set([...[...selectedTeams].filter((t) => TEAMS.includes(t)), ...others])].slice(0, 20);
  let barId;
  if (!isNew) barId = pickedBar.id;
  else if (profile && profile.bar_id && !bars.some((b) => b.id === profile.bar_id)) barId = profile.bar_id;
  else barId = "owner-" + slug(form.bar_name.value) + "-" + session.user.id.slice(0, 6);
  const row = {
    user_id: session.user.id,
    bar_id: barId,
    bar_name: isNew ? form.bar_name.value.trim() : pickedBar.name,
    city: isNew ? form.city.value.trim() : pickedBar.city,
    address: isNew ? form.address.value.trim() : (pickedBar.address || ""),
    screens: Math.max(0, Math.min(100, parseInt(form.screens.value, 10) || 0)),
    capacity: form.capacity.value === "" ? null : Math.max(0, Math.min(5000, parseInt(form.capacity.value, 10) || 0)),
    favorite_teams: teams,
    platforms: [...selectedPlatforms],
    other_sports: [...selectedSports],
    languages: form.languages.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
  };
  PROFILE_FLAGS.forEach((f) => { row[f] = form[f].checked; });
  PROFILE_TEXT.forEach((f) => { row[f] = form[f].value.trim(); });
  ["booking_url", "website", "photo_url"].forEach((f) => { row[f] = cleanUrl(row[f]); });
  status.textContent = "Saving… / Guardando…";
  row.lat = null;
  row.lng = null;
  if (isNew) {
    if (profile && profile.lat != null && profile.address === row.address && profile.city === row.city) {
      row.lat = profile.lat;
      row.lng = profile.lng;
    } else {
      const geo = (row.address && await geocode(row.address + ", " + row.city)) || await geocode(row.bar_name + ", " + row.city) || await geocode(row.city);
      if (geo) { row.lat = geo.lat; row.lng = geo.lng; }
    }
  }
  const up = await sb.from("bar_profiles").upsert(row, { onConflict: "user_id" }).select().single();
  if (up.error) { status.textContent = up.error.message; return; }
  const barChanged = profile && profile.bar_id !== barId;
  if (barChanged) {
    await sb.from("match_confirmations").delete().eq("user_id", session.user.id).eq("bar_id", profile.bar_id);
    savedConfirmed = new Map();
  }
  const firstSave = !profile;
  profile = up.data;
  const now = snapshot();
  const toAdd = [...now.keys()].filter((k) => savedConfirmed.get(k) !== now.get(k));
  const newMatches = toAdd.filter((k) => !savedConfirmed.has(k)); // the rest of toAdd only changes details (sound, offer…)
  const toRemove = [...savedConfirmed.keys()].filter((k) => !confirmed.has(k));
  if (toAdd.length) {
    const ins = await sb.from("match_confirmations").upsert(toAdd.map((k) => {
      const d = confirmed.get(k);
      return { user_id: session.user.id, bar_id: barId, match_key: k, sound: d.sound, booking_url: cleanUrl(d.booking_url), min_spend: d.min_spend, offer: d.offer, crowd: d.crowd || null };
    }));
    if (ins.error) { status.textContent = ins.error.message; return; }
  }
  if (toRemove.length) {
    const del = await sb.from("match_confirmations").delete().eq("user_id", session.user.id).eq("bar_id", barId).in("match_key", toRemove);
    if (del.error) { status.textContent = del.error.message; return; }
  }
  savedConfirmed = now;
  track("bar_profile_saved", { bar_id: barId, matches_confirmed: confirmed.size, first_save: firstSave });
  // Key events for GA4: a new bar listing sent for approval, and each match a bar confirms
  if (firstSave) track("bar_listing_submitted", { bar_id: barId });
  newMatches.forEach((k) => track("match_confirmed", { bar_id: barId, match_key: k }));
  // Same event as the quick form (fb-quick.js), so one GA4 key event counts every confirmation channel
  if (newMatches.length) track("submit_bar_confirmation", { method: "account", from_venue_card: false, with_matches: true, matches_added: newMatches.length });
  renderApproval();
  status.textContent = `Saved ✓ ${confirmed.size} match(es) confirmed. / Guardado ✓ ${confirmed.size} partido(s) confirmado(s).`;
  if (isAdmin()) loadAdmin();
}

async function loadAdmin() {
  const box = $("fb-admin");
  if (!isAdmin()) { box.hidden = true; return; }
  box.hidden = false;
  const { data, error } = await sb.from("bar_profiles").select("*").order("approved").order("created_at", { ascending: false });
  if (error) { $("fb-admin-list").textContent = error.message; return; }
  $("fb-admin-list").innerHTML = (data || []).map((p) => {
    const inDir = bars.some((b) => b.id === p.bar_id);
    return `<div class="fb-admin-row">
      <div><strong>${esc(p.bar_name)}</strong> · ${esc(p.city || "")} · ${esc(p.address || "")}<br>
      <span class="fb-muted">${esc(p.contact || "")} · ${p.screens} screens · ${esc((p.favorite_teams || []).join(", "))}<br>
      ${p.instagram ? "IG " + esc(p.instagram) + " · " : ""}${p.website ? esc(p.website) + " · " : ""}${/^https:\/\//i.test(p.photo_url || "") ? `<a href="${esc(p.photo_url)}" target="_blank" rel="noopener">photo</a> · ` : ""}check: ${esc(p.verification || "—")}<br>
      id: <code>${esc(p.bar_id)}</code>${inDir ? "" : (p.lat != null ? ` · new bar, shows on the map at <a href="https://www.openstreetmap.org/?mlat=${Number(p.lat)}&mlon=${Number(p.lng)}#map=17/${Number(p.lat)}/${Number(p.lng)}" target="_blank" rel="noopener">this point</a> once approved` : " · new bar without location: add it to bars.json")}</span></div>
      <button type="button" class="fb-btn ${p.approved ? "ghost" : ""}" data-approve="${esc(p.id)}" data-val="${p.approved ? "0" : "1"}">${p.approved ? "Unapprove" : "Approve"}</button>
    </div>`;
  }).join("") || `<p class="fb-muted">No bars yet.</p>`;
  $("fb-admin-list").querySelectorAll("[data-approve]").forEach((btn) => {
    btn.onclick = async () => {
      const { error: err } = await sb.from("bar_profiles").update({ approved: btn.dataset.val === "1" }).eq("id", btn.dataset.approve);
      if (err) { alert(err.message); return; }
      loadAdmin();
    };
  });
}

async function refresh() {
  const { data } = await sb.auth.getSession();
  session = data.session;
  $("fb-auth").hidden = !!session;
  $("fb-form").hidden = !session;
  // The account section is collapsed (<details id="fb-account">): open it for logged-in owners
  if (session && $("fb-account")) $("fb-account").open = true;
  if (session) {
    await loadProfile();
    await loadAdmin();
  } else {
    $("fb-admin").hidden = true;
  }
}

$("fb-login").onsubmit = async (e) => {
  e.preventDefault();
  const email = e.target.email.value.trim();
  const password = e.target.password.value;
  const st = $("fb-auth-status");
  st.textContent = "…";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (!error) { track("login", { method: "email" }); st.textContent = ""; await refresh(); return; }
  const sign = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + "/for-bars" } });
  const taken = "This email already has an account: wrong password? Use “Forgot your password?”. / Este email ya tiene cuenta: ¿contraseña incorrecta? Usa “¿Has olvidado la contraseña?”.";
  if (sign.error) { st.textContent = /already|registered/i.test(sign.error.message) ? taken : sign.error.message; return; }
  if (sign.data.user && Array.isArray(sign.data.user.identities) && !sign.data.user.identities.length) { st.textContent = taken; return; }
  track("sign_up", { method: "email" });
  st.textContent = sign.data.session
    ? ""
    : "Account created. Check your email to confirm it, then log in. / Cuenta creada: confirma el email y vuelve a entrar.";
  await refresh();
};

$("fb-forgot").onclick = async () => {
  const email = $("fb-login").email.value.trim();
  const st = $("fb-auth-status");
  if (!email) { st.textContent = "Write your email first. / Escribe primero tu email."; return; }
  st.textContent = "…";
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/for-bars" });
  st.textContent = error ? error.message : "Check your email for a link to choose a new password. / Te hemos enviado un enlace para elegir una contraseña nueva.";
};

$("fb-reset").onsubmit = async (e) => {
  e.preventDefault();
  const st = $("fb-reset-status");
  st.textContent = "…";
  const { error } = await sb.auth.updateUser({ password: e.target.password.value });
  if (error) { st.textContent = error.message; return; }
  st.textContent = "";
  $("fb-reset-box").hidden = true;
  await refresh();
};

sb.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY" || /type=recovery/.test(location.hash)) {
    if ($("fb-account")) $("fb-account").open = true;
    $("fb-reset-box").hidden = false;
    $("fb-reset-box").scrollIntoView({ behavior: "smooth" });
  }
});

$("fb-logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
$("fb-bar-q").oninput = searchBars;
$("fb-new-bar").onchange = renderPicked;
$("fb-my-teams").onchange = renderMatches;
$("fb-form").onsubmit = save;

loadData().then(refresh);
