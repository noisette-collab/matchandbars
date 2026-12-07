#!/usr/bin/env python3
"""Daily Instagram review of supporters clubs (peñas) and bars.

Reads the recent public posts of every Instagram account listed in data/bars.json
("instagram") and penyas.json through the Instagram Graph API Business Discovery
endpoint, asks Claude to read each flyer/caption (match, venue, time) and writes a
review list. Nothing is published by this script: with --apply it only adds the
proposed keys to "confirmedMatches" in data/bars.json on the working tree, and the
GitHub workflow turns that into a pull request that Alvar approves (merge) or not.

Environment:
  IG_USER_ID        Instagram professional account ID of Match & Bars (not secret)
  IG_ACCESS_TOKEN   Long-lived token (secret, GitHub Actions secret only)
  ANTHROPIC_API_KEY Optional. Without it the list only links the new posts to review by hand.

Usage:
  python3 tools/instagram_review.py [--hours 36] [--apply] [--carry-json F --carry-bars F]
"""

import argparse
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BARS = ROOT / "data" / "bars.json"
PENYAS = ROOT / "penyas.json"
FIXTURES = ROOT / "data" / "fixtures.json"
OUT_DIR = ROOT / "data" / "instagram-review"

GRAPH = "https://graph.facebook.com/" + os.environ.get("IG_GRAPH_VERSION", "v25.0")
MODEL = "claude-opus-5-5"
POSTS_PER_ACCOUNT = 8
MAX_IMAGE_BYTES = 4_500_000

SYSTEM_PROMPT = """You read Instagram posts from football/sports supporters clubs (peñas) and sports bars.
Decide whether the post announces that a specific upcoming match will be shown or watched at a specific venue.
Only report what the flyer or caption actually says. Never guess a venue, date or time that is not shown.
When the match is in the list of known fixtures, copy its home, away and date exactly from that list.
Dates are YYYY-MM-DD. kickoff_local is the time printed on the flyer (HH:MM, 24h), or empty."""

RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "is_watch_announcement": {"type": "boolean"},
        "matches": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "home": {"type": "string"},
                    "away": {"type": "string"},
                    "date": {"type": "string"},
                    "kickoff_local": {"type": "string"},
                    "in_known_fixtures": {"type": "boolean"},
                },
                "required": ["home", "away", "date", "kickoff_local", "in_known_fixtures"],
                "additionalProperties": False,
            },
        },
        "venue_name": {"type": "string"},
        "venue_address": {"type": "string"},
        "venue_city": {"type": "string"},
        "venue_is_listed_place": {"type": "boolean"},
        "evidence": {"type": "string"},
        "confidence": {"type": "string", "enum": ["high", "medium", "low"]},
    },
    "required": [
        "is_watch_announcement", "matches", "venue_name", "venue_address", "venue_city",
        "venue_is_listed_place", "evidence", "confidence",
    ],
    "additionalProperties": False,
}


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def norm_handle(h):
    h = (h or "").strip()
    m = re.search(r"instagram\.com/([A-Za-z0-9_.]+)", h)
    if m:
        h = m.group(1)
    return h.lstrip("@").strip("/").lower()


def collect_accounts(bars, penyas):
    """handle -> {"bars": [bar entries], "penya": penyas.json entry or None}"""
    accounts = {}
    for b in bars:
        h = norm_handle(b.get("instagram"))
        if h:
            accounts.setdefault(h, {"bars": [], "penya": None})["bars"].append(b)
    for p in penyas:
        h = norm_handle(p.get("instagram"))
        if h:
            accounts.setdefault(h, {"bars": [], "penya": None})["penya"] = p
    return accounts


def known_fixtures(fixtures, today):
    """Upcoming fixtures (next 14 days) as 'date|home|away' keys, highlights and competitions."""
    out = {}
    lists = [fixtures.get("highlights", [])] + [c.get("matches", []) for c in fixtures.get("competitions", [])]
    for lst in lists:
        for m in lst:
            try:
                d = date.fromisoformat(m["date"])
            except (KeyError, ValueError):
                continue
            if today - timedelta(days=1) <= d <= today + timedelta(days=14):
                out[f'{m["date"]}|{m["home"]}|{m["away"]}'] = m.get("time", "")
    return out


def graph_get(user_id, token, username):
    fields = (
        f"business_discovery.username({username})"
        f"{{username,name,media.limit({POSTS_PER_ACCOUNT})"
        "{id,caption,timestamp,media_type,media_url,thumbnail_url,permalink,"
        "children{media_type,media_url,thumbnail_url}}}"
    )
    q = urllib.parse.urlencode({"fields": fields, "access_token": token})
    req = urllib.request.Request(f"{GRAPH}/{user_id}?{q}")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r), None
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e).get("error", {})
        except ValueError:
            err = {}
        return None, err or {"message": str(e), "code": e.code}
    except urllib.error.URLError as e:
        return None, {"message": str(e.reason)}


def is_token_error(err):
    # 190 = invalid or expired token; 10 / 200 = the token lacks a permission
    return err.get("code") in (190, 10, 200)


def post_images(media):
    """Up to 3 image URLs per post (first carousel slides, video thumbnails)."""
    items = media.get("children", {}).get("data") or [media]
    urls = []
    for it in items:
        url = it.get("thumbnail_url") if it.get("media_type") == "VIDEO" else it.get("media_url")
        if url:
            urls.append(url)
        if len(urls) == 3:
            break
    return urls


def fetch_image(url):
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            ctype = r.headers.get_content_type()
            data = r.read(MAX_IMAGE_BYTES + 1)
    except (urllib.error.URLError, TimeoutError):
        return None
    if len(data) > MAX_IMAGE_BYTES or ctype not in ("image/jpeg", "image/png", "image/webp", "image/gif"):
        return None
    return {"type": "image", "source": {"type": "base64", "media_type": ctype,
                                        "data": base64.standard_b64encode(data).decode("ascii")}}


def listing_text(info):
    lines = []
    for b in info["bars"]:
        lines.append(f'- {b["name"]} | {b.get("address", "")} | {b["city"]} | team: {b.get("team", "")}')
    p = info["penya"]
    if p and not info["bars"]:
        lines.append(f'- {p["name"]} | {p.get("city", "")} | team: {p.get("team", "")}')
    return "\n".join(lines) or "- (no listing)"


def read_post(client, handle, info, media, fixtures_keys, today):
    images = [img for img in (fetch_image(u) for u in post_images(media)) if img]
    fixtures_text = "\n".join(f"{k} (kick-off UTC {t})" for k, t in sorted(fixtures_keys.items()))
    text = (
        f"Today is {today.isoformat()}.\n"
        f"Instagram account: @{handle}\nPosted: {media.get('timestamp', '')}\n"
        f"How this account is listed on Match & Bars:\n{listing_text(info)}\n\n"
        f"Known upcoming fixtures (date|home|away):\n{fixtures_text}\n\n"
        f"Caption:\n{media.get('caption') or '(no caption)'}\n\n"
        "venue_is_listed_place is true only when the venue on the post is the same place as the listing above."
    )
    resp = client.beta.messages.create(
        model=MODEL,
        max_tokens=4000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": RESULT_SCHEMA}},
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": images + [{"type": "text", "text": text}]}],
    )
    if resp.stop_reason != "end_turn":
        return None, f"stop_reason={resp.stop_reason}"
    raw = next((b.text for b in resp.content if b.type == "text"), "")
    try:
        return json.loads(raw), None
    except ValueError:
        return None, "invalid JSON"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--hours", type=int, default=36, help="only posts newer than this")
    ap.add_argument("--apply", action="store_true", help="add proposals to confirmedMatches in data/bars.json")
    ap.add_argument("--limit-accounts", type=int, default=0, help="for testing")
    ap.add_argument("--carry-json", help="pending.json of the review PR still open (its items are kept)")
    ap.add_argument("--carry-bars", help="data/bars.json of that PR branch (items removed there are dropped)")
    args = ap.parse_args()

    user_id = os.environ.get("IG_USER_ID", "").strip()
    token = os.environ.get("IG_ACCESS_TOKEN", "").strip()
    if not user_id or not token:
        sys.exit("IG_USER_ID and IG_ACCESS_TOKEN are required")

    client = None
    if os.environ.get("ANTHROPIC_API_KEY"):
        import anthropic  # installed only in the GitHub workflow
        client = anthropic.Anthropic()

    bars = load_json(BARS)
    accounts = collect_accounts(bars, load_json(PENYAS)["penyas"])
    today = datetime.now(timezone.utc).date()
    fixtures_keys = known_fixtures(load_json(FIXTURES), today)
    since = datetime.now(timezone.utc) - timedelta(hours=args.hours)

    proposals, manual, unreadable, skipped = [], [], [], []
    handles = sorted(accounts)
    if args.limit_accounts:
        handles = handles[: args.limit_accounts]

    for handle in handles:
        info = accounts[handle]
        data, err = graph_get(user_id, token, handle)
        if err:
            if is_token_error(err):
                sys.exit(f"Instagram token or permission error: {err.get('message')} (code {err.get('code')})")
            unreadable.append((handle, err.get("message", "")))
            continue
        media = (data.get("business_discovery", {}).get("media") or {}).get("data", [])
        for m in media:
            ts = datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z")
            if ts < since:
                continue
            if client is None:
                manual.append({"handle": handle, "permalink": m.get("permalink"), "posted": m["timestamp"],
                               "caption": (m.get("caption") or "")[:200]})
                continue
            result, why = read_post(client, handle, info, m, fixtures_keys, today)
            if not result:
                manual.append({"handle": handle, "permalink": m.get("permalink"), "posted": m["timestamp"],
                               "caption": (m.get("caption") or "")[:200], "why": why})
                continue
            if not result["is_watch_announcement"] or not result["matches"]:
                continue
            for mt in result["matches"]:
                try:
                    if date.fromisoformat(mt["date"]) < today:
                        continue
                except ValueError:
                    continue
                key = f'{mt["date"]}|{mt["home"]}|{mt["away"]}'
                target = info["bars"][0] if len(info["bars"]) == 1 and result["venue_is_listed_place"] else None
                if target and key in (target.get("confirmedMatches") or []):
                    skipped.append((handle, key))
                    continue
                proposals.append({
                    "handle": handle,
                    "permalink": m.get("permalink"),
                    "posted": m["timestamp"],
                    "key": key,
                    "in_fixtures": key in fixtures_keys,
                    "kickoff_local": mt["kickoff_local"],
                    "venue": result["venue_name"],
                    "address": result["venue_address"],
                    "city": result["venue_city"],
                    "bar_id": target["id"] if target else None,
                    "bar_name": target["name"] if target else None,
                    "confidence": result["confidence"],
                    "evidence": result["evidence"],
                })
        time.sleep(0.5)

    proposals, manual = carry_over(args, proposals, manual, today)

    # Deduplicate (same bar + same match from several posts)
    seen, unique = set(), []
    for p in proposals:
        k = (p["bar_id"] or p["venue"].lower(), p["key"])
        if k not in seen:
            seen.add(k)
            unique.append(p)
    proposals = unique
    seen_posts, unique = set(), []
    for m in manual:
        if m["permalink"] not in seen_posts:
            seen_posts.add(m["permalink"])
            unique.append(m)
    manual = unique

    applied = 0
    if args.apply:
        by_id = {b["id"]: b for b in bars}
        changed = []
        for p in proposals:
            if p["bar_id"] and p["confidence"] != "low":
                lst = by_id[p["bar_id"]].setdefault("confirmedMatches", [])
                if p["key"] not in lst:
                    lst.append(p["key"])
                    p["applied"] = True
                    applied += 1
                    changed.append(p["bar_id"])
        if changed:
            write_bars(bars, sorted(set(changed)))
        proposals = [p for p in proposals if p.get("applied") or not p["bar_id"]
                     or p["key"] not in (by_id[p["bar_id"]].get("confirmedMatches") or [])]

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = today.isoformat()
    (OUT_DIR / "pending.json").write_text(json.dumps({
        "date": stamp, "accounts": len(handles), "proposals": proposals,
        "manual": manual, "unreadable": [{"handle": h, "error": e} for h, e in unreadable],
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (OUT_DIR / "latest.md").write_text(render_md(stamp, len(handles), proposals, manual, unreadable, skipped),
                                       encoding="utf-8")
    print(f"accounts={len(handles)} proposals={len(proposals)} applied={applied} "
          f"manual={len(manual)} unreadable={len(unreadable)}")
    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a") as f:
            f.write(f"proposals={len(proposals)}\napplied={applied}\nmanual={len(manual)}\n")


def carry_over(args, proposals, manual, today):
    """Keep the items of the review PR that is still open, unless Alvar removed them there."""
    if not args.carry_json or not Path(args.carry_json).exists():
        return proposals, manual
    old = load_json(args.carry_json)
    old_bars = {b["id"]: b for b in load_json(args.carry_bars)} if args.carry_bars else {}
    kept = []
    for p in old.get("proposals", []):
        if date.fromisoformat(p["key"].split("|")[0]) < today:
            continue
        if p.get("applied"):
            if p["key"] not in (old_bars.get(p["bar_id"], {}).get("confirmedMatches") or []):
                continue  # removed from the PR by hand: rejected
            p = dict(p, applied=False)
        kept.append(p)
    cutoff = datetime.now(timezone.utc) - timedelta(days=3)
    old_manual = [m for m in old.get("manual", [])
                  if datetime.strptime(m["posted"], "%Y-%m-%dT%H:%M:%S%z") >= cutoff]
    return kept + proposals, old_manual + manual


def write_bars(bars, changed_ids):
    """Edit data/bars.json line by line so the existing layout and diff stay small."""
    lines = BARS.read_text(encoding="utf-8").split("\n")
    by_id = {b["id"]: b for b in bars}
    for bar_id in changed_ids:
        new = '"confirmedMatches": ' + json.dumps(by_id[bar_id]["confirmedMatches"], ensure_ascii=False)
        id_line = '"id": ' + json.dumps(bar_id, ensure_ascii=False) + ","
        i = next(n for n, l in enumerate(lines) if l.strip() == id_line)
        j = next(n for n in range(i, len(lines)) if re.fullmatch(r"\s*\},?\s*", lines[n]))
        existing = next((n for n in range(i, j) if lines[n].strip().startswith('"confirmedMatches"')), None)
        if existing is not None:
            ind = lines[existing][: len(lines[existing]) - len(lines[existing].lstrip())]
            comma = "," if lines[existing].rstrip().endswith(",") else ""
            lines[existing] = ind + new + comma
        else:
            last = j - 1
            ind = lines[last][: len(lines[last]) - len(lines[last].lstrip())]
            lines[last] = lines[last].rstrip() + ","
            lines.insert(j, ind + new)
    text = "\n".join(lines)
    json.loads(text)  # must stay valid JSON
    BARS.write_text(text, encoding="utf-8")


def render_md(stamp, n_accounts, proposals, manual, unreadable, skipped):
    out = [f"# Revisión de Instagram {stamp}", "",
           f"Cuentas revisadas: {n_accounts}. Propuestas: {len(proposals)}. "
           f"Posts para revisar a mano: {len(manual)}. Cuentas no legibles: {len(unreadable)}.", ""]
    ready = [p for p in proposals if p.get("applied")]
    other = [p for p in proposals if not p.get("applied")]
    if ready:
        out += ["## Añadidas a `confirmedMatches` en este PR", "",
                "Si alguna no es correcta, quítala del PR antes de aprobarlo (o dímelo y la quito).", ""]
        for p in ready:
            fx = "" if p["in_fixtures"] else " ⚠️ partido no está en fixtures.json"
            out.append(f'- [ ] **{p["bar_name"]}** (`{p["bar_id"]}`): `{p["key"]}` a las {p["kickoff_local"] or "?"} '
                       f'(hora local), confianza {p["confidence"]}{fx}. [Post]({p["permalink"]}). _{p["evidence"]}_')
        out.append("")
    if other:
        out += ["## Para revisar a mano (local nuevo o no coincide con la ficha)", ""]
        for p in other:
            out.append(f'- @{p["handle"]}: `{p["key"]}` en **{p["venue"] or "?"}**, {p["address"] or "sin dirección"}, '
                       f'{p["city"] or "?"} a las {p["kickoff_local"] or "?"}, confianza {p["confidence"]}. '
                       f'[Post]({p["permalink"]}). _{p["evidence"]}_')
        out.append("")
    if manual:
        out += ["## Posts nuevos sin leer automáticamente", ""]
        for m in manual:
            cap = m["caption"].replace("\n", " ")
            out.append(f'- @{m["handle"]}: [post]({m["permalink"]}) {cap}')
        out.append("")
    if skipped:
        out += ["## Ya estaban en la web", ""] + [f"- @{h}: `{k}`" for h, k in skipped] + [""]
    if unreadable:
        out += ["<details><summary>Cuentas que la API no pudo leer (personales, privadas o inexistentes)</summary>", ""]
        out += [f"- @{h}: {e}" for h, e in unreadable] + ["", "</details>", ""]
    return "\n".join(out)


if __name__ == "__main__":
    main()
