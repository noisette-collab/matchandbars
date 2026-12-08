// Redirects to the Match & Bars WhatsApp chat with a pre-filled message: /api/whatsapp?text=...
// The phone number lives only in the Vercel environment variable NEXT_PUBLIC_WHATSAPP_NUMBER
// (international format, e.g. 34600000000), so it is never written in the repository.
export default function handler(req, res) {
  const num = String(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");
  const text = String((req.query && req.query.text) || "").slice(0, 1000);
  res.setHeader("Cache-Control", "no-store");
  if (!num) {
    res.status(503).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("WhatsApp is not configured yet. Write to hello@matchandbars.com");
    return;
  }
  res.statusCode = 302;
  res.setHeader("Location", "https://wa.me/" + num + (text ? "?text=" + encodeURIComponent(text) : ""));
  res.end();
}
