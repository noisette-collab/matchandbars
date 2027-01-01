// GA4 click events shared by every page (EN and /es/). The gtag snippet in each <head> loads GA4 (and ?mab_internal=1
// turns it off); this only sends events when gtag is there. No personal data: venue names are businesses, never people.
//   click_directions      map / directions link of a venue (card or map popup)       venue_name, venue_state
//   click_instagram       Instagram link of a venue                                    venue_name, venue_state
//   click_venue_website   website of a venue                                           venue_name, venue_state
//   click_call            phone link of a venue                                        venue_name, venue_state
//   click_for_bars_cta    any link to /for-bars (cta_location: venue_card, zero_green, nav, home_banner, footer,
//                         page; venue_state when it comes from a venue card). Not the EN/ES links nor links inside /for-bars
//   select_match          link to the map with a match already chosen (source match_link, match_key)
//   click_map_cta         "see it on the map" buttons of city, team and guide pages, and the link of their coverage line
// venue_state is the colour the visitor saw: green (confirmed), grey (not confirmed for the chosen match) or blue
// (no match chosen). Product events sent by the pages themselves: select_match (app.js; source selector),
// match_preselected (app.js; the page was opened with ?match=), select_venue (mab.js; source map_pin, once per venue), search,
// use_location, filter_venues, show_more_venues (mab.js, app.js), click_whatsapp_confirm (fb-quick.js) and
// submit_bar_confirmation (fb-quick.js: method form; bar-owners.js: method account).
// Key events in GA4: select_match, select_venue, click_directions, click_for_bars_cta and submit_bar_confirmation. Full
// inventory: docs/ga4-events.md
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
  // "date|home|away" of a link to our own map with a match chosen ("/?match=…", "/es?city=…&match=…"), else ""
  function matchOf(href) {
    if (!/^\/(es)?\?/.test(href)) return "";
    return (new URLSearchParams(href.slice(href.indexOf("?"))).get("match") || "").slice(0, 100);
  }
  const onForBars = /^\/(es\/)?for-bars(\.html)?$/.test(location.pathname);
  document.addEventListener("click", function (e) {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.closest(".langs")) return;
    const href = a.getAttribute("href") || "";
    if (/maps\.google\.|google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(href)) send("click_directions", venueOf(a));
    else if (/instagram\.com\//.test(href)) send("click_instagram", venueOf(a));
    else if (/^tel:/.test(href)) send("click_call", venueOf(a));
    else if (/^\/(es\/)?for-bars(\?|#|$)/.test(href) || /for-bars\.html/.test(href)) {
      if (onForBars) return;
      const where = ctaLocation(a);
      send("click_for_bars_cta", Object.assign({ cta_location: where }, where === "venue_card" ? { venue_state: venueOf(a).venue_state } : {}));
    }
    else if (a.matches(".map-cta, .mab-seeround")) send("click_map_cta", { link_url: href.slice(0, 120) });
    else if (matchOf(href)) send("select_match", { source: "match_link", match_key: matchOf(href) });
    else if (/^https:\/\//.test(href) && a.closest("article, .card, .mab-pop") && !/matchandbars\.com/.test(href)) send("click_venue_website", venueOf(a));
  }, true);
})();
