"""Call order per outage. Reads the match and the hits, writes data/order.json with one row per named supplier."""
import json, re, sys
from collections import defaultdict
sys.path.insert(0, 'scripts')
from match import opened, datetime, names
from order import reached, needed, by_past
FORWARD = '2026-09-21'
O = json.load(open('data/outages.json'))['outages']; rows = json.load(open('.cache/match_raw.json')); hits = json.load(open('.cache/hits.json'))
info = {o['id']: o for o in O}; blamed = defaultdict(list)
for k, (b, c) in hits.items():
    s, o = k.split('@')
    if b == 'named': blamed[s].append(o)
when = {}                                  # opening times of all unplanned notices, to count what was published before an outage
for h in json.load(open('.cache/history.json')):
    if 'error' not in h: when[h['slug']] = [t for t in (opened(i['ts'], i['year'], h['tz']) for i in h['incidents'] if i['impact'] != 'maintenance' and not re.match(r'\s*\[?scheduled', i['name'], re.I)) if t]
first = {p: min(o['start'] for o in O if o['provider'] == p) for p in {o['provider'] for o in O}}
lists = {s['slug']: s['rows'] for s in json.load(open('.cache/lists.json'))}
def filed(s, o): return any(r['since'] and r['since'] <= o['start'][:10] for r in names(o['provider'], lists[s]))   # was the entry already in the index on that day
out = []
for o in O:
    R = [r for r in rows if r['outage'] == o['id']]; L = []; miss = 0; t0 = datetime.strptime(o['start'], '%Y-%m-%dT%H:%M')
    for r in R:
        h = hits.get(r['slug'] + '@' + o['id'])
        if not r['rules']['provider']: miss += bool(h); continue
        L.append(dict(slug=r['slug'], hit=h[0] if h else None, code=h[1] if h else None, filed=filed(r['slug'], o), notices=sum(t < t0 for t in when[r['slug']]),
                      past=sum(info[x]['provider'] == o['provider'] and info[x]['start'] < o['start'] for x in blamed[r['slug']])))
    L.sort(key=lambda x: (-x['past'], x['slug'])); g = by_past(L); alone = [(len(L), sum(h for _, h in g))]
    e = dict(id=o['id'], testable=o['start'] > first[o['provider']], forward=o['start'] > FORWARD, groups=g, hit=alone[0][1], outside=miss, rows=L)
    out.append(e)
    if e['testable']: print('%-20s hit %2d of %3d | groups %-52s | 50 calls: %.1f vs %.1f | half after %s vs %s' % (o['id'], e['hit'], len(L), g, reached(g, 50), reached(alone, 50), needed(g, .5), needed(alone, .5)))
json.dump(out, open('data/order.json', 'w'), separators=(',', ':'))
for name, S in (('all', [e for e in out if e['testable']]), ('2026', [e for e in out if e['testable'] and e['id'][-10:-6] == '2026']), ('forward', [e for e in out if e['forward']])):
    H = sum(e['hit'] for e in S); print(name, len(S), 'outages', H, 'hits; not on the list', sum(e['outside'] for e in S), end=' ')
    for n in (10, 25, 50, 100): print('| %d calls %.0f vs %.0f' % (n, sum(reached(e['groups'], n) for e in S), sum(reached([(len(e['rows']), e['hit'])], n) for e in S)), end=' ')
    t = defaultdict(lambda: [0, 0])
    for e in S:
        for r in e['rows']: t[min(r['past'], 3)][0] += 1; t[min(r['past'], 3)][1] += bool(r['hit'])
    print({k: '%d/%d=%.1f%%' % (t[k][1], t[k][0], 100 * t[k][1] / t[k][0]) for k in sorted(t)})
