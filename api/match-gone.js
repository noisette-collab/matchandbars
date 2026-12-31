// Links of deleted match pages (/{home}-vs-{away}-in-{city}, still in old Instagram and Facebook posts) → the city.
// The rewrite in vercel.json only gets here when the page no longer exists (static files go first).
// data/city-links.json is written by tools/generate_match_pages.py.
import { readFileSync } from "node:fs";
import { join } from "node:path";

let links = null;
export default function handler(req, res) {
  if (!links) {
    try { links = JSON.parse(readFileSync(join(process.cwd(), "data", "city-links.json"), "utf8")); } catch (e) { links = {}; }
  }
  const city = String((req.query && req.query.city) || "").toLowerCase();
  const to = Object.prototype.hasOwnProperty.call(links, city) ? links[city] : "/";
  res.setHeader("Location", to);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=86400");
  res.statusCode = 308;
  res.end();
}
