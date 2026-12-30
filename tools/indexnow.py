#!/usr/bin/env python3
"""Tell Bing and the other IndexNow search engines (not Google) which pages of the live sitemap changed.

  python3 tools/indexnow.py            pages with <lastmod> of today or yesterday
  python3 tools/indexnow.py --all      every page of the sitemap
  --dry-run                            only list them

The key is public by design: https://www.matchandbars.com/<KEY>.txt proves that the site is ours.
"""
import datetime
import json
import re
import sys
import urllib.error
import urllib.request

HOST = "www.matchandbars.com"
KEY = "ddecea6e32229ab3f91b3ca61ddaf6f8"


def get(path):
    with urllib.request.urlopen(f"https://{HOST}/{path}", timeout=30) as r:
        return r.read().decode("utf-8")


def changed(xml, since):
    urls = []
    for block in re.findall(r"<url>(.*?)</url>", xml, re.S):
        loc = re.search(r"<loc>([^<]+)</loc>", block)
        mod = re.search(r"<lastmod>([^<]+)</lastmod>", block)
        if loc and (since is None or (mod and mod.group(1)[:10] >= since)):
            urls.append(loc.group(1).strip())
    return urls


def main():
    since = None
    if "--all" not in sys.argv:
        since = (datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=1)).isoformat()
    urls = changed(get("sitemap.xml"), since)
    print(f"{len(urls)} pages" + (f" changed since {since}" if since else ""))
    if "--dry-run" in sys.argv:
        print("\n".join(urls))
        return
    if not urls:
        return
    if get(f"{KEY}.txt").strip() != KEY:
        sys.exit("The key file is not published yet")
    body = json.dumps({"host": HOST, "key": KEY, "urlList": urls}).encode("utf-8")
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body,
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print("IndexNow answered", r.status)  # 200 accepted, 202 accepted and checking the key
    except urllib.error.HTTPError as e:
        sys.exit(f"IndexNow refused the list: {e.code} {e.read().decode('utf-8', 'replace')[:300]}")


if __name__ == "__main__":
    main()
