// Cookie consent (EN and /es/). Google Analytics sets cookies, so gtag.js is only downloaded after the visitor accepts
// (LSSI art. 22.2 and the AEPD cookie guide: "Accept" and "Reject" side by side with the same look). The gtag snippet in
// each <head> only fills window.dataLayer; nothing leaves the browser until this file loads gtag.js.
// The choice is kept in localStorage "mab-consent" ({ v: "granted" | "denied", t }) and asked again after 24 months.
// Any element with data-cookie-settings opens the banner again; every footer gets that link from here.
// Browsers marked with ?mab_internal=1 never load Analytics, so they see no banner.
(function () {
  const GA_ID = "G-ZQZB8737SY";
  const KEY = "mab-consent";
  const MAX_AGE = 730 * 864e5;
  const es = (document.documentElement.lang || "en").slice(0, 2) === "es";
  const T = es ? {
    title: "Cookies",
    text: "Match & Bars usa cookies de Google Analytics para contar las visitas y saber qué páginas se usan. Solo se activan si las aceptas; la web funciona igual si las rechazas.",
    more: "Más información", accept: "Aceptar", reject: "Rechazar", settings: "Configurar cookies"
  } : {
    title: "Cookies",
    text: "Match & Bars uses Google Analytics cookies to count visits and see which pages are used. They are only set if you accept them; the site works the same if you reject them.",
    more: "More information", accept: "Accept", reject: "Reject", settings: "Cookie settings"
  };
  let loaded = false;
  let memory = null; // the choice, when localStorage is blocked

  function read() {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || "null");
      if (c && (c.v === "granted" || c.v === "denied") && Date.now() - c.t < MAX_AGE) return c.v;
    } catch (e) { /* private mode */ }
    return memory;
  }
  function save(v) {
    memory = v;
    try { localStorage.setItem(KEY, JSON.stringify({ v, t: Date.now() })); } catch (e) { /* private mode */ }
  }
  function internal() {
    try { return !!localStorage.getItem("mab_internal"); } catch (e) { return false; }
  }

  function loadAnalytics() {
    if (loaded) return;
    loaded = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }
  function clearCookies() {
    const parts = location.hostname.split(".");
    const domains = [""];
    for (let i = 0; i < parts.length - 1; i++) domains.push("; domain=." + parts.slice(i).join("."));
    document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => /^_ga(_|$)/.test(n)).forEach((n) => {
      domains.forEach((d) => { document.cookie = n + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + d; });
    });
  }

  function choose(v) {
    save(v);
    close();
    if (v === "granted") {
      if (internal()) return;
      window["ga-disable-" + GA_ID] = false;
      loadAnalytics();
    } else {
      window["ga-disable-" + GA_ID] = true;
      clearCookies();
    }
  }
  function close() {
    const b = document.getElementById("mab-cookies");
    if (b) b.remove();
  }
  function open(focus) {
    close();
    const box = document.createElement("section");
    box.id = "mab-cookies";
    box.className = "mab-cookies";
    box.setAttribute("aria-label", T.title);
    const p = document.createElement("p");
    p.append(T.text + " ");
    const a = document.createElement("a");
    a.href = (es ? "/es" : "") + "/legal#cookies";
    a.textContent = T.more;
    p.append(a);
    const row = document.createElement("div");
    row.className = "mab-cookies-btns";
    [["denied", T.reject], ["granted", T.accept]].forEach(([v, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", () => choose(v));
      row.append(b);
    });
    box.append(p, row);
    document.body.append(box);
    if (focus) row.firstChild.focus();
  }

  function start() {
    const foot = document.querySelector("footer .foot") || document.querySelector("footer");
    if (foot) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cookie-link";
      b.dataset.cookieSettings = "";
      b.textContent = T.settings;
      foot.append(b);
    }
    document.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("[data-cookie-settings]")) open(true);
    });
    if (internal()) return;
    const v = read();
    if (v === "granted") loadAnalytics();
    else {
      clearCookies(); // also the cookies set before this banner existed
      if (!v) open(false);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
