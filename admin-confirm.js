// /admin-confirm: private panel to mark venues as confirmed (green) for the weekend or the midweek round.
// Login with the Supabase admin account (public.mab_is_admin(): only the admin email can write; RLS enforces it).
// Writes public.venue_confirmations (supabase/venue-confirmations.sql); expiry is stored with each row, so the
// venue goes back to its normal colour on its own (weekend: Monday 02:00, midweek: Friday 02:00, Madrid time).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const M = window.MAB;
const sb = createClient(M.SUPA_URL, M.SUPA_KEY);
const ADMIN = "alvaro.nocete@gmail.com";
const MAIN_CITIES = ["Barcelona", "London", "New York", "Paris", "Madrid", "Dublin", "Berlin", "Rome", "Amsterdam", "Munich", "Lisbon", "Liverpool", "Manchester"];
const PAGE = 40;

const $ = (id) => document.getElementById(id);
const esc = M.esc;
let venues = [];
let confs = new Map();   // bar_id -> { weekend: row, midweek: row }
let limit = PAGE;
let fixtures = { competitions: [] };

// ---------- Madrid time helpers ----------
function madridParts(d) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, dow };
}

// UTC instant of a Madrid wall-clock time (handles summer time)
function madridToUtc(y, m, d, h) {
  const target = Date.UTC(y, m - 1, d, h, 0);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = madridParts(new Date(guess));
    guess += target - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  }
  return new Date(guess);
}

// Next given weekday (1 = Monday, 5 = Friday) at 02:00 Madrid; today counts only if that time has not passed
function nextAt(dow, hour) {
  const p = madridParts(new Date());
  let add = (dow - p.dow + 7) % 7;
  if (add === 0 && p.h >= hour) add = 7;
  const base = new Date(Date.UTC(p.y, p.m - 1, p.d + add));
  return madridToUtc(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), hour);
}

const fmt = (iso) => new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// ---------- Auth ----------
async function session() {
  const { data } = await sb.auth.getSession();
  return data.session;
}

async function showApp() {
  const s = await session();
  const ok = s && (s.user.email || "").toLowerCase() === ADMIN;
  $("ac-login").hidden = !!ok;
  $("ac-app").hidden = !ok;
  if (s && !ok) $("ac-login-status").textContent = "Esta cuenta no tiene acceso a este panel.";
  if (!ok) return;
  $("ac-who").textContent = s.user.email;
  await load();
}

$("ac-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  $("ac-login-status").textContent = "Entrando…";
  const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
  $("ac-login-status").textContent = error ? error.message : "";
  if (!error) showApp();
});
$("ac-logout").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });

// ---------- Data ----------
async function loadConfs() {
  const { data, error } = await sb.from("venue_confirmations").select("*").gt("expires_at", new Date().toISOString());
  if (error) { $("ac-status").textContent = "No se pudieron leer las confirmaciones: " + error.message + " (¿has ejecutado supabase/venue-confirmations.sql?)"; return; }
  confs = new Map();
  (data || []).forEach((r) => { const c = confs.get(r.bar_id) || {}; c[r.scope] = r; confs.set(r.bar_id, c); });
}

async function load() {
  const [bars, fx] = await Promise.all([
    fetch("/data/bars.json").then((r) => r.json()),
    fetch("/data/fixtures.json").then((r) => r.json()).catch(() => ({ competitions: [] }))
  ]);
  fixtures = fx;
  venues = M.groupVenues(bars);
  const cities = [...new Set(venues.map((v) => v.city))];
  const rest = cities.filter((c) => !MAIN_CITIES.includes(c)).sort((a, b) => a.localeCompare(b));
  $("ac-city").innerHTML = '<option value="">Todas las ciudades</option>'
    + MAIN_CITIES.filter((c) => cities.includes(c)).map((c) => `<option>${esc(c)}</option>`).join("")
    + '<option disabled>──────────</option>' + rest.map((c) => `<option>${esc(c)}</option>`).join("");
  $("ac-comp").innerHTML = '<option value="">Cualquier competición</option>'
    + (fixtures.competitions || []).map((c) => `<option>${esc(c.name)}</option>`).join("");
  fillMatches();
  await loadConfs();
  render();
  loadClaims();
}

function fillMatches() {
  const comp = $("ac-comp").value;
  const today = new Date().toISOString().slice(0, 10);
  const opts = [];
  (fixtures.competitions || []).forEach((c) => {
    if (comp && c.name !== comp) return;
    (c.matches || []).filter((m) => m.date >= today).forEach((m) => {
      opts.push(`<option value="${esc(m.date + "|" + m.home + "|" + m.away)}">${esc(m.date.slice(5) + " · " + m.home + " vs " + m.away)}</option>`);
    });
  });
  $("ac-match").innerHTML = '<option value="">Cualquier partido</option>' + opts.join("");
}

// ---------- List ----------
function filtered() {
  const q = M.norm($("ac-q").value.trim());
  const city = $("ac-city").value;
  const onlyOn = $("ac-only-on").checked;
  const igFirst = $("ac-ig").checked;
  let list = venues.filter((v) => {
    if (city && v.city !== city) return false;
    if (onlyOn && !confs.has(v.key)) return false;
    if (q) {
      const hay = M.norm([v.name, v.city, v.address, v.barrio, v.instagram, ...v.clubs.map((c) => c.name + " " + c.team)].join(" "));
      if (!q.split(/\s+/).every((w) => hay.includes(w.replace(/^@/, "")))) return false;
    }
    return true;
  });
  const rank = (v) => [confs.has(v.key) ? 0 : 1, igFirst && v.instagram ? 0 : 1, MAIN_CITIES.includes(v.city) ? 0 : 1];
  list.sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.city.localeCompare(b.city) || a.name.localeCompare(b.name);
  });
  return list;
}

function confText(c) {
  const out = [];
  if (c.weekend) out.push(`🟢 Finde hasta ${fmt(c.weekend.expires_at)}${c.weekend.competition ? " · " + esc(c.weekend.competition) : ""}${c.weekend.match_key ? " · " + esc(c.weekend.match_key.split("|").slice(1).join(" vs ")) : ""}`);
  if (c.midweek) out.push(`⚽ Intersemanal hasta ${fmt(c.midweek.expires_at)}${c.midweek.competition ? " · " + esc(c.midweek.competition) : ""}${c.midweek.match_key ? " · " + esc(c.midweek.match_key.split("|").slice(1).join(" vs ")) : ""}`);
  return out.join("<br>");
}

function render() {
  const list = filtered();
  $("ac-list").innerHTML = list.slice(0, limit).map((v) => {
    const c = confs.get(v.key);
    const clubs = [...new Set(v.clubs.map((x) => x.team).filter(Boolean))];
    return `<div class="ac-item${c ? " on" : ""}${v.kind === "pena" ? " pena" : ""}" data-key="${esc(v.key)}">
      <div>
        <div class="ac-name">${esc(v.name)}</div>
        <div class="ac-meta">${esc(v.city)}${v.barrio ? " · " + esc(v.barrio) : ""}${v.address ? " · " + esc(v.address) : ""}${clubs.length ? " · 🛡️ " + esc(clubs.join(", ")) : ""}</div>
        ${c ? `<div class="ac-conf">${confText(c)}</div>` : ""}
      </div>
      <div class="ac-actions">
        ${v.instagram ? `<a class="ac-btn ig" href="${M.igUrl(v.instagram)}" target="_blank" rel="noopener">🔗 Abrir IG</a>` : ""}
        <button type="button" class="ac-btn wk" data-act="weekend">🟢 Confirmar finde</button>
        <button type="button" class="ac-btn mw" data-act="midweek">⚽ Intersemanal / Champions</button>
        ${c ? `<button type="button" class="ac-btn rm" data-act="remove">❌ Quitar</button>` : ""}
      </div>
    </div>`;
  }).join("") || '<p class="ac-meta">Ningún local coincide.</p>';
  $("ac-more").hidden = list.length <= limit;
  $("ac-more").textContent = `Ver más (${list.length - limit})`;
}

async function act(key, what) {
  const status = $("ac-status");
  if (what === "remove") {
    const { error } = await sb.from("venue_confirmations").delete().eq("bar_id", key);
    status.textContent = error ? "Error: " + error.message : "Confirmación quitada.";
  } else {
    const expires = what === "weekend" ? nextAt(1, 2) : nextAt(5, 2);
    const row = {
      bar_id: key, scope: what, expires_at: expires.toISOString(),
      competition: $("ac-comp").value || null, match_key: $("ac-match").value || null
    };
    const { error } = await sb.from("venue_confirmations").upsert(row, { onConflict: "bar_id,scope" });
    status.textContent = error ? "Error: " + error.message : `Confirmado hasta ${fmt(row.expires_at)}.`;
  }
  await loadConfs();
  render();
}

$("ac-list").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const key = b.closest(".ac-item").dataset.key;
  b.disabled = true;
  act(key, b.dataset.act).finally(() => { b.disabled = false; });
});
["ac-q", "ac-city", "ac-ig", "ac-only-on"].forEach((id) => $(id).addEventListener(id === "ac-q" ? "input" : "change", () => { limit = PAGE; render(); }));
$("ac-comp").addEventListener("change", fillMatches);
$("ac-more").addEventListener("click", () => { limit += PAGE; render(); });

// ---------- Quick claims from for-bars.html ----------
async function loadClaims() {
  const box = $("ac-claims");
  const { data, error } = await sb.from("venue_claims").select("*").eq("done", false).order("created_at", { ascending: false }).limit(50);
  if (error) { box.innerHTML = `<p class="ac-meta">No se pudieron leer: ${esc(error.message)}</p>`; return; }
  if (!data || !data.length) { box.innerHTML = '<p class="ac-meta">No hay solicitudes pendientes.</p>'; return; }
  box.innerHTML = data.map((c) => `<div class="ac-claim" data-id="${c.id}">
      <strong>${esc(c.bar_name)}</strong> <span class="ac-meta">· ${esc(c.contact)} · ${fmt(c.created_at)}${c.venue ? " · " + esc(c.venue) : ""}</span>
      ${c.matches ? `<div>${esc(c.matches)}</div>` : ""}
      <div class="ac-row" style="margin-top:6px;">
        ${c.venue ? `<button type="button" class="ac-btn" data-find="${esc(c.venue)}">Buscar el local</button>` : ""}
        <button type="button" class="ac-btn rm" data-done="${c.id}">Marcar como hecha</button>
      </div>
    </div>`).join("");
}

$("ac-claims").addEventListener("click", async (e) => {
  const find = e.target.closest("button[data-find]");
  if (find) {
    const v = venues.find((x) => x.key === find.dataset.find || x.slug === find.dataset.find);
    $("ac-q").value = v ? v.name : find.dataset.find;
    $("ac-city").value = "";
    limit = PAGE; render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const done = e.target.closest("button[data-done]");
  if (done) {
    await sb.from("venue_claims").update({ done: true }).eq("id", Number(done.dataset.done));
    loadClaims();
  }
});

sb.auth.onAuthStateChange(() => showApp());
showApp();
