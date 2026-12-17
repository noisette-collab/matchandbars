#!/usr/bin/env python3
"""Col·loca els pins dels bars amb la Geocoding API oficial de Google.

Ús:  GOOGLE_GEOCODING_KEY=... python3 tools/geocode_bars.py [--dry-run] [id ...]

Sense ids, processa tots els registres de data/bars.json amb "approx": true.
- ROOFTOP / RANGE_INTERPOLATED (o un establiment concret): pin exacte, treu "approx".
- GEOMETRIC_CENTER (centre del carrer o del centre comercial): mou el pin però
  manté "approx": true.
- APPROXIMATE (només ciutat o país) o resultat a més de 25 km del pin actual:
  no es toca.
Edita només les línies lat/lng/approx de cada registre (format intacte).
La clau mai va al repositori: es llegeix de la variable d'entorn.
"""
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request

P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'bars.json')
MAX_KM = 25


def geocode(addr, key):
  u = 'https://maps.googleapis.com/maps/api/geocode/json?' + urllib.parse.urlencode({'address': addr, 'key': key})
  return json.load(urllib.request.urlopen(u, timeout=20))


def queries(x):
  a = x.get('address') or ''
  vague = 'pendiente' in a.lower() or not re.search(r'\d', a)
  if vague:
    return [x['name'] + ', ' + (a or x.get('city', ''))]
  city = x.get('city', '')
  full = a + (', ' + city if city and city.lower() not in a.lower() else '')
  return [full, x['name'] + ', ' + a]


def main():
  key = os.environ.get('GOOGLE_GEOCODING_KEY')
  if not key:
    sys.exit('Falta la variable GOOGLE_GEOCODING_KEY')
  args = [a for a in sys.argv[1:] if not a.startswith('--')]
  dry = '--dry-run' in sys.argv
  txt = open(P, encoding='utf-8').read()
  bars = json.loads(txt)
  todo = [x for x in bars if x['id'] in args] if args else [x for x in bars if x.get('approx')]
  exact = street = skipped = 0
  for x in todo:
    best = None
    for q in queries(x):
      r = geocode(q, key)
      time.sleep(0.15)
      if r.get('status') != 'OK':
        continue
      g = r['results'][0]
      lt, types = g['geometry']['location_type'], g['types']
      la, ln = g['geometry']['location']['lat'], g['geometry']['location']['lng']
      if 'lat' in x and 'lng' in x:
        km = math.hypot(la - x['lat'], (ln - x['lng']) * math.cos(math.radians(la))) * 111
        if km > MAX_KM:
          continue
      if lt in ('ROOFTOP', 'RANGE_INTERPOLATED'):
        best = (la, ln, False, g['formatted_address'])
        break
      if lt == 'GEOMETRIC_CENTER' and best is None:
        best = (la, ln, True, g['formatted_address'])
    if not best:
      skipped += 1
      print('  sense pin:', x['id'])
      continue
    la, ln, approx, fa = best
    print(('~ ' if approx else '✓ ') + x['id'] + ' → ' + fa)
    k = txt.find('"id": %s,' % json.dumps(x['id'], ensure_ascii=False))
    s, e = txt.rfind('\n  {', 0, k), txt.find('\n  }', k)
    blk = txt[s:e]
    if '"lat":' not in blk:
      continue
    blk = re.sub(r'"lat": -?[\d.]+', '"lat": %s' % round(la, 5), blk, count=1)
    blk = re.sub(r'"lng": -?[\d.]+', '"lng": %s' % round(ln, 5), blk, count=1)
    if approx:
      street += 1
    else:
      blk = re.sub(r'\n\s*"approx": true,?', '', blk)
      exact += 1
    txt = txt[:s] + blk + txt[e:]
  json.loads(txt)
  if not dry:
    open(P, 'w', encoding='utf-8').write(txt)
  print('exactes %d, al carrer %d, sense canvis %d%s' % (exact, street, skipped, ' (dry-run)' if dry else ''))


if __name__ == '__main__':
  main()
