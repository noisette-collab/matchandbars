// Approximate visitor location for the home map: /api/geo → { lat, lng, city } from Vercel's IP geolocation
// headers (no permission prompt, nothing stored or logged). Returns {} when Vercel gives no location.
export default function handler(req, res) {
  const h = req.headers || {};
  const lat = parseFloat(h["x-vercel-ip-latitude"]);
  const lng = parseFloat(h["x-vercel-ip-longitude"]);
  let city = "";
  try { city = decodeURIComponent(String(h["x-vercel-ip-city"] || "")); } catch (e) { city = ""; }
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.statusCode = 200;
  res.end(JSON.stringify(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, city: city.slice(0, 80) } : {}));
}
