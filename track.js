// GA4 click events shared by every page (EN and /es/). The gtag snippet in each <head> loads GA4 (and ?mab_internal=1
// turns it off); this only sends events when gtag is there. No personal data: venue names are businesses, never people.
//   click_directions      map / directions link of a venue (card or map popup)       venue_name, venue_state
//   click_instagram       Instagram link of a venue                                    venue_name, venue_state
//   click_venue_website   website of a venue                                           venue_name, venue_state
//   click_call            phone link of a venue                                        venue_name, venue_state
//   click_for_bars_cta    any link to /for-bars (cta_location: venue_card, zero_green, nav, home_banner, footer,
//                         page; venue_state when it comes from a venue card)
//   click_map_cta         "see it on the map" buttons of city, team and guide pages
// venue_state is the colour the visitor saw: green (confirmed), grey (not confirmed for the chosen match) or blue
// (no match chosen). Product events sent by the pages themselves: select_match (app.js; source selector or url),
// select_venue (mab.js; source map_pin), search, use_location, filter_venues, show_more_venues (mab.js, app.js) and
// submit_bar_confirmation (fb-quick.js: method form or whatsapp; bar-owners.js: method account).
(function () {
  function send(name, params) {
    if (typeof window.gtag !== "function") return;
    window.gtag("event", name, Object.assign({ page_path: location.pathname, page_lang: (document.documentElement.lang || "en").slice(0, 2) }, params));
  }
  function venueOf(a) {
    const card = a.closest(".mab-pop, article, .card, li, tr");
    const h = card && card.querySelector("h2, h3, strong");
    const holder = a.closest("[data-state]");
    const st = (card && (String(card.className).match(/\bst-(green|blue|grey)\b/) || [])[1]) || (holder && holder.dataset.state) || "";
    return { venue_name: h ? h.textContent.replace("✓", "").trim().slice(0, 100) : "", venue_state: st };
  }
  function ctaLocation(a) {
    if (a.dataset.cta === "confirm-match") return "zero_green";
    if (a.closest(".mab-claim")) return "venue_card";
    if (a.closest("header")) return "nav";
    if (a.closest("#bars-owners, .owners")) return "home_banner";
    if (a.closest("footer")) return "footer";
    return "page";
  }
  document.addEventListener("click", function (e) {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (/maps\.google\.|google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(href)) send("click_directions", venueOf(a));
    else if (/instagram\.com\//.test(href)) send("click_instagram", venueOf(a));
    else if (/^tel:/.test(href)) send("click_call", venueOf(a));
    else if (/^\/(es\/)?for-bars(\?|#|$)/.test(href) || /for-bars\.html/.test(href)) {
      const where = ctaLocation(a);
      send("click_for_bars_cta", Object.assign({ cta_location: where }, where === "venue_card" ? { venue_state: venueOf(a).venue_state } : {}));
    }
    else if (a.classList.contains("map-cta")) send("click_map_cta", { link_url: href.slice(0, 120) });
    else if (/^https:\/\//.test(href) && a.closest("article, .card, .mab-pop") && !/matchandbars\.com/.test(href)) send("click_venue_website", venueOf(a));
  }, true);
})();
