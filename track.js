// GA4 events shared by every page: clicks on a venue's map / directions link and on its website or Instagram.
// The gtag snippet in each <head> loads GA4; this only sends events when it is there.
(function () {
  function send(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
  }
  function venueName(a) {
    const card = a.closest("article, .card, li, tr");
    const h = card && card.querySelector("h2, h3, strong");
    return h ? h.textContent.replace("✓", "").trim().slice(0, 100) : "";
  }
  document.addEventListener("click", function (e) {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    const params = { venue_name: venueName(a), page_path: location.pathname, link_url: href.slice(0, 200) };
    if (/maps\.google\.|google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(href)) send("map_click", params);
    else if (/instagram\.com\//.test(href)) send("instagram_click", params);
    else if (/^https:\/\//.test(href) && a.closest("article, .card") && !/matchandbars\.com/.test(href)) send("venue_website_click", params);
  }, true);
})();
