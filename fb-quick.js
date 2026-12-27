// for-bars.html: quick claim / confirmation in 3 fields (venue, WhatsApp or email, matches), no account needed.
// Saves into Supabase public.venue_claims (supabase/venue-confirmations.sql) and offers a pre-filled WhatsApp
// message through /api/whatsapp (the number is a Vercel environment variable). ?venue=<slug> pre-fills the venue
// (links "Run this venue? Confirm your matches" on every card). Load mab.js first.
(function () {
  const M = window.MAB;
  const form = document.getElementById("fb-quick-form");
  if (!form || !M) return;
  const es = M.LANG === "es";
  const status = document.getElementById("fb-quick-status");
  const wa = document.getElementById("fb-wa");
  const venue = new URLSearchParams(location.search).get("venue") || "";
  form.venue.value = venue.slice(0, 120);

  function message() {
    const name = form.bar_name.value.trim(), contact = form.contact.value.trim(), matches = form.matches.value.trim();
    return (es ? "Hola Match & Bars, quiero confirmar los partidos de mi local." : "Hi Match & Bars, I want to confirm the matches at my venue.")
      + (name ? "\n" + (es ? "Local: " : "Venue: ") + name : "")
      + (venue ? " (" + venue + ")" : "")
      + (matches ? "\n" + (es ? "Partidos: " : "Matches: ") + matches : "")
      + (contact ? "\n" + (es ? "Contacto: " : "Contact: ") + contact : "");
  }
  function updateWa() { wa.href = "/api/whatsapp?text=" + encodeURIComponent(message()); }
  form.addEventListener("input", updateWa);
  // GA4: the venue name and the contact are never sent, only how the bar got in touch. Opening WhatsApp is not a
  // confirmation yet (nobody knows if the message was sent), so it has its own event and is not a key event
  wa.addEventListener("click", () => M.track("click_whatsapp_confirm", { from_venue_card: !!venue }));
  updateWa();

  // Pre-fill the venue name from data/bars.json
  if (venue) {
    fetch("/data/bars.json").then((r) => r.json()).then((bars) => {
      const b = bars.find((x) => (x.venue || x.id) === venue || x.id === venue);
      if (b && !form.bar_name.value) { form.bar_name.value = (b.venueName || b.name) + (b.city ? ", " + b.city : ""); updateWa(); }
    }).catch(() => {});
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const row = {
      venue: form.venue.value || null,
      bar_name: form.bar_name.value.trim().slice(0, 120),
      contact: form.contact.value.trim().slice(0, 120),
      matches: form.matches.value.trim().slice(0, 500),
      lang: M.LANG
    };
    if (!row.bar_name || !row.contact) return;
    status.textContent = es ? "Enviando…" : "Sending…";
    fetch(M.SUPA_URL + "/rest/v1/venue_claims", {
      method: "POST",
      headers: { apikey: M.SUPA_KEY, Authorization: "Bearer " + M.SUPA_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row)
    }).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      M.track("submit_bar_confirmation", { method: "form", from_venue_card: !!venue, with_matches: !!row.matches });
      status.textContent = es ? "¡Recibido! Lo revisamos y marcamos tu local en verde. Si tienes prisa, escríbenos por WhatsApp."
        : "Received! We will review it and show your venue in green. In a hurry? Message us on WhatsApp.";
      form.matches.value = "";
    }).catch(() => {
      status.textContent = es ? "No se ha podido enviar. Escríbenos por WhatsApp o a hello@matchandbars.com."
        : "Could not send it. Message us on WhatsApp or at hello@matchandbars.com.";
    });
  });
})();
