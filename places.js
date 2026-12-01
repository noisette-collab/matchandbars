// Match & Bars: city and team pages fed from data/bars.json and data/fixtures.json.
// City page: <section id="mab-places" data-city="Madrid"></section>
// Team page: <section id="mab-places" data-team="Everton" data-label="Everton"></section>
// Team pages with their own inline list can call mabLoadTeam("Liverpool", penas) to add the clubs from bars.json.
(function () {
  const TEAM_PAGES = {
    "Barcelona": "barca.html",
    "Atlético Madrid": "atletico.html",
    "Real Madrid": "realmadrid.html",
    "Boca Juniors": "boca.html",
    "River Plate": "river.html",
    "Liverpool": "liverpool.html",
    "Manchester United": "manutd.html",
    "Bayern": "bayern.html",
    "Arsenal": "arsenal.html",
    "Everton": "everton.html",
    "Manchester City": "mancity.html"
  };
  // Names used for the same team in data/fixtures.json
  const FIXTURE_NAMES = {
    "Bayern": ["Bayern München", "Bayern"]
  };
  const CITY_PAGES = {
    "Barcelona": "barcelona.html", "London": "london.html", "New York": "new-york.html", "Paris": "paris.html",
    "Madrid": "madrid.html", "Dublin": "dublin.html", "Berlin": "berlin.html", "Rome": "rome.html",
    "Amsterdam": "amsterdam.html", "Munich": "munich.html", "Lisbon": "lisbon.html",
    "Liverpool": "liverpool-city.html", "Manchester": "manchester-city.html"
  };

  let barsPromise = null;
  function loadBars() {
    if (!barsPromise) barsPromise = fetch("data/bars.json").then(r => r.json());
    return barsPromise;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function hasCoords(b) {
    return typeof b.lat === "number" && typeof b.lng === "number";
  }

  function mapsUrl(b) {
    if (b.maps && /^https:\/\//.test(b.maps)) return b.maps;
    return "https://maps.google.com/?q=" + encodeURIComponent((b.name || "") + " " + (b.address || "") + " " + (b.city || ""));
  }

  function igUrl(handle) {
    return "https://instagram.com/" + encodeURIComponent(String(handle).replace("@", ""));
  }

  // Adds the supporters clubs of `team` from bars.json to an inline list (in place).
  // Inline entries are kept only for cities that bars.json does not cover yet.
  window.mabLoadTeam = function (team, list) {
    return loadBars().then(bars => {
      const fromData = bars.filter(b => b.isPena && b.team === team && hasCoords(b));
      const cities = new Set(fromData.map(b => b.city));
      const names = new Set(fromData.map(b => b.name.toLowerCase()));
      const extra = list.filter(p => !cities.has(p.city) && !names.has(String(p.name).toLowerCase()));
      const merged = fromData.concat(extra).sort((a, b) => (b.community ? 1 : 0) - (a.community ? 1 : 0));
      list.splice(0, list.length, ...merged);
      return list;
    }).catch(() => list);
  };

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
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  }

  function matchList(list, link) {
    if (!list.length) return "";
    return `<div style="margin:0 0 32px; border-top:1px solid #ddd;">` + list.map(m => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid #ddd;">
        <div><strong>${esc(m.home)} vs ${esc(m.away)}</strong><br><span style="color:#555; font-size:0.9rem;">${esc(m.competition || "")} · ${esc(niceDate(m.date))}${m.time ? " · " + esc(m.time) : ""}</span></div>
        <a href="${link}" style="color:#111; font-weight:600; white-space:nowrap;">Where to watch</a>
      </div>`).join("") + `</div>`;
  }

  function card(b, showTeamLink) {
    const teamPage = b.isPena && b.team && TEAM_PAGES[b.team];
    const green = b.community ? "background:#c9f31d; color:#111; border:2px solid #111;" : "";
    return `
      <article class="card" style="${green}">
        <h3>${esc(b.name)}${b.community ? ' <span style="color:#111; font-weight:800;" title="Part of Match & Bars community">✓</span>' : ""}</h3>
        <p class="meta">${esc(b.city)}${b.address ? " · " + esc(b.address) : ""}</p>
        ${b.isPena && b.team ? `<p>${showTeamLink && teamPage ? `<a href="${teamPage}">${esc(b.team)} supporters club</a>` : esc(b.team) + " supporters club"}</p>` : (b.bestFor ? `<p>${esc(b.bestFor)}</p>` : "")}
        ${b.instagram ? `<p style="margin:4px 0;"><a href="${igUrl(b.instagram)}" target="_blank" rel="noopener">${esc(b.instagram)}</a></p>` : ""}
        <a class="maps" href="${esc(mapsUrl(b))}" target="_blank" rel="noopener">Map</a>
      </article>`;
  }

  function addJsonLd(name, list) {
    const data = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": name,
      "numberOfItems": list.length,
      "itemListElement": list.slice(0, 100).map((b, i) => ({
        "@type": "ListItem",
        "position": i + 1,
        "item": {
          "@type": "BarOrPub",
          "name": b.name,
          "address": { "@type": "PostalAddress", "streetAddress": b.address || "", "addressLocality": b.city },
          "geo": hasCoords(b) ? { "@type": "GeoCoordinates", "latitude": b.lat, "longitude": b.lng } : undefined
        }
      }))
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  function drawMap(el, list) {
    if (typeof L === "undefined" || !el) return;
    const pts = list.filter(hasCoords);
    if (!pts.length) { el.style.display = "none"; return; }
    const map = L.map(el);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(map);
    const markers = pts.map(b => L.marker([b.lat, b.lng]).addTo(map).bindPopup(`<strong>${esc(b.name)}</strong><br>${esc(b.address || b.city)}`));
    map.fitBounds(L.featureGroup(markers).getBounds().pad(0.15), { maxZoom: 14 });
    setTimeout(() => map.invalidateSize(), 200);
  }

  function renderCity(box, city) {
    Promise.all([loadBars(), fetch("data/fixtures.json").then(r => r.json()).catch(() => ({}))]).then(([bars, fixtures]) => {
      const list = bars.filter(b => b.city === city)
        .sort((a, b) => (b.community ? 1 : 0) - (a.community ? 1 : 0) || (b.isPena ? 1 : 0) - (a.isPena ? 1 : 0));
      if (!list.length) return;
      const teams = [...new Set(list.filter(b => b.isPena && b.team).map(b => b.team))];
      const matches = upcoming(fixtures, m => m.highlight || teams.includes(m.home) || teams.includes(m.away), 7).slice(0, 8);
      const cityLink = "/?city=" + encodeURIComponent(city);
      box.innerHTML = `
        ${matches.length ? `<h2>Matches this week in ${esc(city)}</h2>${matchList(matches, cityLink)}` : ""}
        ${teams.length ? `<h2>Supporters clubs in ${esc(city)}</h2>
          <p>${teams.map(t => TEAM_PAGES[t] ? `<a href="${TEAM_PAGES[t]}">${esc(t)}</a>` : esc(t)).join(" · ")}</p>` : ""}
        <div class="section-head"><h2>All sports bars and peñas in ${esc(city)}</h2><p>${list.length}</p></div>
        <div id="mab-map" class="map"></div>
        <div class="grid">${list.map(b => card(b, true)).join("")}</div>
        <p><a href="${cityLink}">Open ${esc(city)} on the full map</a></p>`;
      drawMap(document.getElementById("mab-map"), list);
      addJsonLd("Sports bars in " + city, list);
    }).catch(() => {});
  }

  function renderTeam(box, team, label) {
    Promise.all([loadBars(), fetch("data/fixtures.json").then(r => r.json()).catch(() => ({}))]).then(([bars, fixtures]) => {
      const list = bars.filter(b => b.isPena && b.team === team)
        .sort((a, b) => (b.community ? 1 : 0) - (a.community ? 1 : 0) || String(a.city).localeCompare(String(b.city)));
      const names = FIXTURE_NAMES[team] || [team];
      const matches = upcoming(fixtures, m => names.includes(m.home) || names.includes(m.away), 21).slice(0, 5);
      const cities = [...new Set(list.map(b => b.city))].filter(c => CITY_PAGES[c]);
      box.innerHTML = `
        ${matches.length ? `<h2>Next ${esc(label)} matches</h2>${matchList(matches, "fixtures.html")}` : ""}
        <div class="section-head"><h2>${esc(label)} supporters clubs</h2><p>${list.length}</p></div>
        <div id="mab-map" class="map"></div>
        <div class="grid">${list.map(b => card(b, false)).join("")}</div>
        ${cities.length ? `<p>City guides: ${cities.map(c => `<a href="${CITY_PAGES[c]}">${esc(c)}</a>`).join(" · ")}</p>` : ""}`;
      drawMap(document.getElementById("mab-map"), list);
      addJsonLd(label + " supporters clubs", list);
    }).catch(() => {});
  }

  function init() {
    const box = document.getElementById("mab-places");
    if (!box) return;
    if (box.dataset.city) renderCity(box, box.dataset.city);
    else if (box.dataset.team) renderTeam(box, box.dataset.team, box.dataset.label || box.dataset.team);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
