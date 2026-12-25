"""Merge a community keeper/dynasty rankings CSV (Rank, Player, Club, ...) into public/league.json `cr`.
Usage: python3 tools/community.py path/to/community.csv"""
import csv, json, re, sys, unicodedata, collections
def norm(n):
    n = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower().replace('.', '').replace("'", '')
    return re.sub(r'[^a-z]+', ' ', n).strip()
def short(n):
    w = norm(n).split(); return (w[0][:1] + ' ' + ' '.join(w[1:])) if len(w) > 1 else norm(n)
ALIAS = {'douglas cochrane': 'dougie cochrane'}
CL = {'NTH': 'NM', 'SK': 'STK', 'BRI': 'BL', 'GCS': 'GC', 'PTA': 'PA', 'WBD': 'WB'}
C = collections.defaultdict(list)
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')):
    C[ALIAS.get(norm(r['Player']), norm(r['Player']))].append((int(r['Rank']), CL.get(r['Club'], r['Club'])))
L = json.load(open('public/league.json')); P = L['players']
def look(n):
    k = ALIAS.get(norm(n), norm(n))
    if k in C: return C[k]
    hits = [x for x in C if short(x) == short(n)]
    return C[hits[0]] if len(hits) == 1 else None
moved, miss = [], 0
for p in P:
    c = look(p['n'])
    old = p.get('cr')
    if c:
        new = c[0][0] if len(c) == 1 else min(c, key=lambda t: 0 if t[1] in (p['c'], p.get('old')) else 1)[0]
        p['cr'] = new
    else:
        p.pop('cr', None); new = None; miss += 1
    if old != new: moved.append((p['n'], p['c'], p.get('o') or 'FA', old, new))
print('players', len(P), 'unranked', miss, 'changed', len(moved))
json.dump(L, open('public/league.json', 'w'), separators=(',', ':'), ensure_ascii=False)
json.dump(moved, open(sys.argv[2] if len(sys.argv) > 2 else '/dev/null', 'w'))
