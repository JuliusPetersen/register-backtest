"""Third test. The plan is docs/PLAN_ALARM.md. fetch reads the pages of the notices that name a provider, count needs no network."""
import concurrent.futures as cf, importlib, json, os, re, sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
sys.path.insert(0, 'scripts')
from match import NAMES, opened, window
O = json.load(open('data/outages.json'))['outages']; FILE = '.cache/alarm.json'; END = datetime(2026, 12, 29); START = datetime(2025, 6, 1)
T = lambda s: datetime.strptime(s, '%Y-%m-%dT%H:%M')
def candidates():
    H = importlib.import_module('03_match').H; out = []
    for h in H:
        for i in h['incidents']:
            if i['impact'] == 'maintenance' or re.match(r'\s*\[?scheduled', i['name'], re.I): continue
            t = opened(i['ts'], i['year'], h['tz'])
            if not t or not START <= t < END: continue
            for p, rx in NAMES.items():
                if re.search(rx, i['name'] + ' ' + re.sub(r'<[^>]+>', ' ', i['msg']), re.I): out.append(dict(slug=h['slug'], provider=p, url=h['base'] + '/incidents/' + i['code'], title=i['name']))
    return out
def fetch():
    S = importlib.import_module('02_status'); L = candidates(); urls = sorted({x['url'] for x in L}); print(len(L), 'notices,', len(urls), 'pages', flush=True)
    with cf.ThreadPoolExecutor(24) as ex: txt = dict(zip(urls, ex.map(lambda u: S.get(u + '.json'), urls)))
    bad = 0; out = []
    for x in L:
        try: d = json.loads(txt[x['url']])
        except ValueError: bad += 1; continue
        d = d.get('incident', d); U = sorted(d.get('incident_updates') or [], key=lambda u: u['created_at']); at = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00')).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M')
        u = next((u for u in U if re.search(NAMES[x['provider']], u.get('body') or '', re.I)), None)
        if not u and re.search(NAMES[x['provider']], x['title'], re.I) and U: u = U[0]
        if u: out.append(dict(x, at=at(u['created_at']), edited=at(u.get('updated_at') or u['created_at']), text=re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', u.get('body') or '')).strip()[:400]))
    json.dump(out, open(FILE, 'w')); print(len(out), 'dated,', bad, 'pages not readable')
def alarms(L, k, minutes=60, quiet=24):
    """L: notices of one provider. An alarm is the time at which the k-th different company names it within the given minutes."""
    out = []; L = sorted(L, key=lambda x: x['at']); last = None
    for i, x in enumerate(L):
        t = T(x['at'])
        if last and t - last < timedelta(hours=quiet): last = t; continue
        near = {}
        for y in L[:i + 1]:
            if t - T(y['at']) <= timedelta(minutes=minutes): near.setdefault(y['slug'], y)
        if len(near) >= k: out.append(dict(at=x['at'], who=list(near.values()))); last = t
    return out
# When the provider itself first posted. Google: list of updates on status.cloud.google.com. Cloudflare: its status page. AWS: first entry in its public event record, which is also the start in data/outages.json.
POSTED = {'gcp-2025-06-12': '2025-06-12T18:46', 'gcp-2026-08-20': '2026-08-20T16:44', 'gcp-2026-09-01': '2026-09-01T16:03', 'gcp-2026-10-20': '2026-10-20T08:35', 'cloudflare-2025-11-18': '2025-11-18T11:48', 'aws-2026-03-01': '2026-03-01T12:51', 'aws-2026-05-08': '2026-05-08T00:25', 'azure-2025-10-29': '2025-10-29T16:18'}
def count():
    A = [x for x in json.load(open(FILE)) if T(x['at']) < END]; by = defaultdict(list)
    for x in A: by[x['provider']].append(x)
    read = json.load(open('data/alarms_read.json')) if os.path.exists('data/alarms_read.json') else {}; res = {}
    for k in (2, 3, 5):
        inside = {}; other = []
        for p, L in by.items():
            for a in alarms(L, k):
                o = next((o for o in O if o['provider'] == p and T(o['start']) <= T(a['at']) <= window(o)[1]), None)
                if o: inside.setdefault(o['id'], dict(minutes=round((T(a['at']) - T(o['start'])).total_seconds() / 60), at=a['at'], who=[w['slug'] for w in a['who']], **({'before_provider': round((T(POSTED[o['id']]) - T(a['at'])).total_seconds() / 60)} if o['id'] in POSTED else {})))
                else: other.append(dict(provider=p, at=a['at'], who=[w['slug'] for w in a['who']], checked=read.get(p + '@' + a['at']), said=[w['title'] + ' | ' + w['text'][:230] for w in a['who']], url=[w['url'] for w in a['who']]))
        res[k] = dict(inside=inside, other=sorted(other, key=lambda x: x['at']))
        print(k, 'companies: rang in', len(inside), 'of', len(O), 'outages', {o: v['minutes'] for o, v in inside.items()}, '| other alarms', len(other))
    # A text can be edited later without a trace of the first wording. This dates every text that was edited more than five minutes later at its last edit.
    late = [dict(x, at=x['edited']) if T(x['edited']) - T(x['at']) > timedelta(minutes=5) else x for x in A]; strict = {}
    for p in by:
        for a in alarms([x for x in late if x['provider'] == p], 3):
            o = next((o for o in O if o['provider'] == p and T(o['start']) <= T(a['at']) <= window(o)[1]), None)
            if o: strict.setdefault(o['id'], dict(minutes=round((T(a['at']) - T(o['start'])).total_seconds() / 60), at=a['at'], **({'before_provider': round((T(POSTED[o['id']]) - T(a['at'])).total_seconds() / 60)} if o['id'] in POSTED else {})))
    print('dated at the last edit:', len(strict), {o: v.get('before_provider') for o, v in strict.items()}, '| edited texts', sum(T(x['edited']) - T(x['at']) > timedelta(minutes=5) for x in A))
    json.dump(dict(notices=len(A), companies=len({x['slug'] for x in A}), edited=sum(T(x['edited']) - T(x['at']) > timedelta(minutes=5) for x in A), strict=strict, **{str(k): v for k, v in res.items()}), open('data/alarm.json', 'w'), indent=1, ensure_ascii=False); return res
if __name__ == '__main__': dict(fetch=fetch, count=count)[sys.argv[1]]()
