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

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const matchKey = (m) => `${m.date}|${m.home}|${m.away}`;

let session = null;
let bars = [];
let weekMatches = [];
let profile = null;
let pickedBar = null;
let selectedTeams = new Set();
let confirmed = new Set();
let savedConfirmed = new Set();

function isAdmin() {
  return !!(session && ADMINS.has((session.user.email || "").toLowerCase()));
}

function slug(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

async function loadData() {
  const [b, f] = await Promise.all([
    fetch("data/bars.json").then((r) => r.json()).catch(() => []),
    fetch("data/fixtures.json?t=" + Date.now()).then((r) => r.json()).catch(() => ({})),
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

function renderTeams() {
  $("fb-teams").innerHTML = TEAMS.map((t) =>
    `<button type="button" class="fb-chip ${selectedTeams.has(t) ? "on" : ""}" data-team="${esc(t)}">${esc(t)}</button>`
  ).join("");
  $("fb-teams").querySelectorAll("[data-team]").forEach((btn) => {
    btn.onclick = () => {
      const t = btn.dataset.team;
      if (selectedTeams.has(t)) selectedTeams.delete(t); else selectedTeams.add(t);
      btn.classList.toggle("on");
    };
  });
}

function renderMatches() {
  if (!weekMatches.length) {
    $("fb-matches").innerHTML = `<p class="fb-muted">No matches loaded for the next 7 days. / No hay partidos cargados para los próximos 7 días.</p>`;
    return;
  }
  const byComp = {};
  weekMatches.forEach((m) => { (byComp[m.competition] = byComp[m.competition] || []).push(m); });
  $("fb-matches").innerHTML = Object.keys(byComp).map((comp) => `
    <h3 class="fb-comp">${esc(comp)}</h3>
    ${byComp[comp].map((m) => {
      const k = matchKey(m);
      return `<button type="button" class="fb-match ${confirmed.has(k) ? "on" : ""}" data-key="${esc(k)}">
        <span>${confirmed.has(k) ? "✓ " : ""}${esc(m.home)} vs ${esc(m.away)}</span><small>${esc(m.date)} · ${esc(m.time || "")}</small>
      </button>`;
    }).join("")}`).join("");
  $("fb-matches").querySelectorAll("[data-key]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.key;
      if (confirmed.has(k)) confirmed.delete(k); else confirmed.add(k);
      renderMatches();
    };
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
  confirmed = new Set();
  const form = $("fb-form");
  if (profile) {
    pickedBar = bars.find((b) => b.id === profile.bar_id) || null;
    $("fb-new-bar").checked = !pickedBar;
    form.bar_name.value = pickedBar ? "" : (profile.bar_name || "");
    form.city.value = pickedBar ? "" : (profile.city || "");
    form.address.value = pickedBar ? "" : (profile.address || "");
    form.screens.value = profile.screens;
    form.contact.value = profile.contact || "";
    (profile.favorite_teams || []).forEach((t) => selectedTeams.add(t));
    form.other_teams.value = (profile.favorite_teams || []).filter((t) => !TEAMS.includes(t)).join(", ");
    const c = await sb.from("match_confirmations").select("match_key").eq("user_id", uid).eq("bar_id", profile.bar_id);
    (c.data || []).forEach((r) => confirmed.add(r.match_key));
  }
  savedConfirmed = new Set(confirmed);
  renderPicked();
  renderTeams();
  renderMatches();
  renderApproval();
}

async function save(e) {
  e.preventDefault();
  const form = $("fb-form");
  const status = $("fb-save-status");
  const isNew = $("fb-new-bar").checked;
  if (!isNew && !pickedBar) { status.textContent = "Pick your bar or tick “My bar is not listed”. / Elige tu bar o marca “Mi bar no aparece”."; return; }
  if (isNew && !form.bar_name.value.trim()) { status.textContent = "Write the bar name. / Escribe el nombre del bar."; return; }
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
    contact: form.contact.value.trim(),
    screens: Math.max(0, Math.min(100, parseInt(form.screens.value, 10) || 0)),
    favorite_teams: teams,
  };
  status.textContent = "Saving… / Guardando…";
  const up = await sb.from("bar_profiles").upsert(row, { onConflict: "user_id" }).select().single();
  if (up.error) { status.textContent = up.error.message; return; }
  const barChanged = profile && profile.bar_id !== barId;
  if (barChanged) {
    await sb.from("match_confirmations").delete().eq("user_id", session.user.id).eq("bar_id", profile.bar_id);
    savedConfirmed = new Set();
  }
  profile = up.data;
  const toAdd = [...confirmed].filter((k) => !savedConfirmed.has(k));
  const toRemove = [...savedConfirmed].filter((k) => !confirmed.has(k));
  if (toAdd.length) {
    const ins = await sb.from("match_confirmations").upsert(toAdd.map((k) => ({ user_id: session.user.id, bar_id: barId, match_key: k })));
    if (ins.error) { status.textContent = ins.error.message; return; }
  }
  if (toRemove.length) {
    const del = await sb.from("match_confirmations").delete().eq("user_id", session.user.id).eq("bar_id", barId).in("match_key", toRemove);
    if (del.error) { status.textContent = del.error.message; return; }
  }
  savedConfirmed = new Set(confirmed);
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
      id: <code>${esc(p.bar_id)}</code>${inDir ? "" : " · not in bars.json yet"}</span></div>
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
  if (!error) { st.textContent = ""; await refresh(); return; }
  const sign = await sb.auth.signUp({ email, password });
  if (sign.error) { st.textContent = sign.error.message; return; }
  st.textContent = sign.data.session
    ? ""
    : "Account created. Check your email to confirm it, then log in. / Cuenta creada: confirma el email y vuelve a entrar.";
  await refresh();
};

$("fb-logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
$("fb-bar-q").oninput = searchBars;
$("fb-new-bar").onchange = renderPicked;
$("fb-form").onsubmit = save;

loadData().then(refresh);
