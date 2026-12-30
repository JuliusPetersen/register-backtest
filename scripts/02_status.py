"""Pull each supplier's own incident history (June 2025 to December 2026) from its status page. robots.txt of these pages allows /history, not /api."""
import concurrent.futures as cf, hashlib, json, os, re, sys, time, urllib.request
UA = 'register-backtest research script'
os.makedirs('.cache/status', exist_ok=True)
def get(url):
    f = '.cache/status/' + hashlib.sha1(url.encode()).hexdigest()
    if os.path.exists(f): return open(f, encoding='utf8').read()
    c = None
    for a in range(3):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=12)
            t = r.read().decode('utf8', 'ignore'); break
        except Exception as e:
            c = getattr(e, 'code', None); t = 'ERR %s' % (c or type(e).__name__)
            if c == 429: time.sleep(5 * (a + 1)); continue
            if c or a: break                     # one retry for a broken connection, none for an answer
    if c != 429 or not t.startswith('ERR'): open(f, 'w', encoding='utf8').write(t)
    return t
def history(v):
    """Seven pages of three months each. Keeps only what the match needs."""
    inc = []; months = []; tz = None; base = re.match(r'https?://[^/?]+', v['status']).group(0)
    for p in range(1, 8):
        t = get(base + '/history.json?page=%d' % p)
        try: d = json.loads(t)
        except ValueError: return dict(slug=v['slug'], error=t[:40], page=p)
        if 'page_status' not in d or 'months' not in d: return dict(slug=v['slug'], error='other format', page=p)
        tz = d['page_status']['page'].get('time_zone'); created = d['page_status']['page'].get('created_at')
        for m in d['months']:
            months.append('%s %s' % (m['name'], m['year']))
            for i in m['incidents']: inc.append(dict(code=i['code'], name=i['name'], impact=i['impact'], ts=i['timestamp'], year=m['year'], msg=i['message'][:400]))
    return dict(slug=v['slug'], base=base, tz=tz, created=created, months=months, incidents=inc)
if __name__ == '__main__':
    todo = json.load(open('.cache/lists.json'))
    with cf.ThreadPoolExecutor(20) as ex: res = list(ex.map(history, todo))
    json.dump(res, open('.cache/history.json', 'w'))
    ok = [r for r in res if 'error' not in r]
    print(len(todo), 'suppliers,', len(ok), 'histories,', sum(len(r['incidents']) for r in ok), 'incidents'); print([(r['slug'], r['error']) for r in res if 'error' in r][:40])
