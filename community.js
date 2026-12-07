import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const sb = createClient(
  "https://tzhnxzeueirtiasqzxmj.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR6aG54emV1ZWlydGlhc3F6eG1qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1OTM5MjAsImV4cCI6MjEwNjE2OTkyMH0.FvhtDABkjF3-XEH9VtHUvxLjG2iASSz7VJiegluj-og"
);

let session = null;

function esc(s) {
  return String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

const ADMINS = new Set(["alvaro.nocete@gmail.com"]);
// Fan login (comments and ratings) is hidden for now; the tables stay. Set to true to bring it back.
// The admin still sees "Log in" in browsers marked with ?mab_internal=1.
const FAN_LOGIN = false;
function isInternal() {
  try { return !!localStorage.getItem("mab_internal"); } catch (e) { return false; }
}
let features = {};

function isAdmin() {
  return !!(session && ADMINS.has((session.user.email || "").toLowerCase()));
}

async function loadFeatures() {
  const { data, error } = await sb.from("bar_features").select("bar_id,terrace_screen,big_screen,multi_screen");
  if (error) return;
  features = {};
  (data || []).forEach((row) => { features[row.bar_id] = row; });
}

let barConfirmations = {};
let barProfiles = {};

async function loadBarConfirmations() {
  const [c, p] = await Promise.all([
    sb.from("match_confirmations").select("bar_id,match_key,sound,booking_url,min_spend,offer,crowd"),
    sb.from("bar_profiles").select("bar_id,bar_name,city,address,lat,lng,screens,favorite_teams,projector,terrace_screen,capacity,food,platforms,other_sports,languages,accessible,kids,dogs,opening_hours,early_opening,booking_url,instagram,website,supporters_club").eq("approved", true),
  ]);
  barConfirmations = {};
  (c.data || []).forEach((row) => { (barConfirmations[row.match_key] = barConfirmations[row.match_key] || new Map()).set(row.bar_id, row); });
  barProfiles = {};
  (p.data || []).forEach((row) => { barProfiles[row.bar_id] = row; });
  // Approved bars that signed up on for-bars.html but are not in data/bars.json yet
  const ownerBars = (p.data || []).filter((row) => row.lat != null && row.lng != null && row.city).map((row) => ({
    id: row.bar_id,
    name: esc(row.bar_name),
    city: esc(row.city),
    zone: "",
    address: esc(row.address),
    sports: ["football", ...(row.other_sports || []).map((s) => esc(s).toLowerCase())],
    lat: Number(row.lat),
    lng: Number(row.lng),
    maps: "https://maps.google.com/?q=" + encodeURIComponent([row.bar_name, row.address, row.city].filter(Boolean).join(", ")),
    tags: (row.favorite_teams || []).map(esc),
    bestFor: esc((row.favorite_teams || []).join(", ")),
    notes: "",
    source: "Bar owner · Match &amp; Bars",
  }));
  if (window.mabAddOwnerBars) window.mabAddOwnerBars(ownerBars);
  if (window.mabRerender) window.mabRerender();
}

window.mabBarConfirmed = (barId, matchKey) => !!(matchKey && ((barConfirmations[matchKey] && barConfirmations[matchKey].has(barId)) || (window.mabStaticConfirmed && window.mabStaticConfirmed(barId, matchKey))));
window.mabBarMatchDetail = (barId, matchKey) => (matchKey && barConfirmations[matchKey] && barConfirmations[matchKey].get(barId)) || null;
window.mabBarProfile = (barId) => barProfiles[barId] || null;

window.mabFeature = (id, key) => !!(features[id] && features[id][key]);
window.mabIsAdmin = isAdmin;

window.mabSaveFeature = async function (barId, key, value) {
  if (!isAdmin()) return;
  const row = { bar_id: barId, terrace_screen: false, big_screen: false, multi_screen: false, ...(features[barId] || {}) };
  row[key] = value;
  const { error } = await sb.from("bar_features").upsert(row);
  if (error) { alert(error.message); return; }
  features[barId] = row;
};

async function refreshAuth() {
  const { data } = await sb.auth.getSession();
  session = data.session;
  const box = document.getElementById("auth-box");
  if (!box) return;
  box.hidden = !(FAN_LOGIN || session || isInternal());
  if (session) {
    box.innerHTML = `<span class="auth-who">${esc(session.user.email)}</span> <button type="button" id="logout">Log out</button>`;
    document.getElementById("logout").onclick = async () => { await sb.auth.signOut(); location.reload(); };
  } else {
    box.innerHTML = `<button type="button" id="open-auth">Log in</button>`;
    document.getElementById("open-auth").onclick = openAuth;
  }
}

function openAuth() {
  const email = prompt("Email");
  if (!email) return;
  const password = prompt("Password (min 6). New email creates an account.");
  if (!password) return;
  sb.auth.signInWithPassword({ email, password }).then(async ({ error }) => {
    if (!error) { await refreshAuth(); window.mabRefreshComments && window.mabRefreshComments(); return; }
    const sign = await sb.auth.signUp({ email, password });
    alert(sign.error ? sign.error.message : "Account created. Check your email if confirmation is on, then log in.");
    await refreshAuth();
  });
}

async function loadComments(ids) {
  if (!ids.length) return { comments: [], ratings: [] };
  const [c, r] = await Promise.all([
    sb.from("comments").select("id,bar_id,body,created_at,user_id").in("bar_id", ids).order("created_at", { ascending: false }),
    sb.from("ratings").select("bar_id,stars,user_id").in("bar_id", ids),
  ]);
  return { comments: c.data || [], ratings: r.data || [] };
}

window.mabRefreshComments = async function () {
  if (!FAN_LOGIN && !isAdmin()) {
    document.querySelectorAll(".community[data-bar]").forEach((el) => { el.hidden = true; });
    return;
  }
  const cards = [...document.querySelectorAll(".community[data-bar]")];
  const ids = cards.map((el) => el.dataset.bar);
  const { comments, ratings } = await loadComments(ids);
  cards.forEach((el) => {
    const id = el.dataset.bar;
    const mine = ratings.filter((x) => x.bar_id === id);
    const avg = mine.length ? (mine.reduce((s, x) => s + x.stars, 0) / mine.length).toFixed(1) : "–";
    const list = comments.filter((x) => x.bar_id === id).slice(0, 5)
      .map((x) => `<p class="cmt">${esc(x.body)}</p>`).join("") || `<p class="cmt muted">No comments yet.</p>`;
    const form = session
      ? `<form class="cform" data-id="${esc(id)}">
          <select name="stars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select>
          <input name="body" maxlength="500" placeholder="How was the match here?" required />
          <button type="submit">Post</button>
        </form>`
      : `<p class="cmt muted">Log in to rate and comment.</p>`;
    el.hidden = false;
    el.innerHTML = `<div class="crate">${avg} ★ · ${mine.length}</div>${list}${form}`;
  });
  document.querySelectorAll(".cform").forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const bar_id = form.dataset.id;
      const body = form.body.value.trim();
      const stars = Number(form.stars.value);
      const uid = session.user.id;
      const ins = await sb.from("comments").insert({ bar_id, user_id: uid, body });
      if (ins.error) { alert(ins.error.message); return; }
      await sb.from("ratings").upsert({ bar_id, user_id: uid, stars });
      form.body.value = "";
      window.mabRefreshComments();
    };
  });
};

sb.auth.onAuthStateChange(async () => { await refreshAuth(); await loadFeatures(); if (window.mabRerender) window.mabRerender(); });
refreshAuth().then(loadFeatures);
loadBarConfirmations();
