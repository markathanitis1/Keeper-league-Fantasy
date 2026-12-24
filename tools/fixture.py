"""Turn data/fixture-2027.txt into the `fixture` field of public/league.json.

Each game becomes [home, away, iso, label]. The PDF gives days and night/twilight
markers, not exact times, so the time is a placeholder that keeps the right order:
day games from 1:00pm in listed order, twilight 4:30pm, night 7:30pm.
Rounds without dates get an empty time (byes known, order TBC).
"""
import json, sys, collections
CL = {'Adelaide': 'ADE', 'Brisbane': 'BL', 'Carlton': 'CAR', 'Collingwood': 'COL', 'Essendon': 'ESS', 'Fremantle': 'FRE',
      'Geelong': 'GEE', 'Gold Coast': 'GC', 'GWS': 'GWS', 'Hawthorn': 'HAW', 'Melbourne': 'MEL', 'North Melbourne': 'NM',
      'Port Adelaide': 'PA', 'Richmond': 'RIC', 'St Kilda': 'STK', 'Sydney': 'SYD', 'West Coast': 'WCE', 'Western Bulldogs': 'WB'}
DAYN = {'Mon': 'Mon', 'Tue': 'Tue', 'Wed': 'Wed', 'Thu': 'Thu', 'Fri': 'Fri', 'Sat': 'Sat', 'Sun': 'Sun'}
fx, rnd, day, date, n_day = collections.OrderedDict(), None, None, None, 0
for line in open(sys.argv[1] if len(sys.argv) > 1 else 'data/fixture-2027.txt'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    if line.startswith('R') and line[1:].isdigit():
        rnd = line[1:]; fx[rnd] = []; day = date = None; continue
    if line == 'TBC': day = date = None; continue
    if line[:3] in DAYN and line[3] == ' ':
        day, date = line[:3], line[4:]; n_day = 0; continue
    h, a, tag = [x.strip() for x in line.split('|')]
    if date:
        if tag == 'N': hm, lab = '19:30', 'night'
        elif tag == 'T': hm, lab = '16:30', 'twilight'
        else: hm = ['13:00', '14:10', '15:20'][min(n_day, 2)]; lab = ['early', 'afternoon', 'late afternoon'][min(n_day, 2)]; n_day += 1
        iso = f'{date}T{hm}:00+{"11" if date < "2027-04-04" else "10"}:00'
        fx[rnd].append([CL[h], CL[a], iso, f'{day} {lab}'])
    else:
        fx[rnd].append([CL[h], CL[a], '', 'TBC'])
# Checks: no club twice in a round.
for r, gs in fx.items():
    seen = [c for g in gs for c in g[:2]]
    dup = [c for c in set(seen) if seen.count(c) > 1]
    assert not dup, (r, dup)
    byes = sorted(set(CL.values()) - set(seen))
    print(f'R{r}: {len(gs)} games' + (f', byes {", ".join(byes)}' if byes else ''))
L = json.load(open('public/league.json'))
L['fixture'] = fx
json.dump(L, open('public/league.json', 'w'), separators=(',', ':'), ensure_ascii=False)
