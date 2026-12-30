"""Read supplier lists from Third Party Index (data CC BY 4.0). Usage: 01_lists.py index | pages [part/of] | build"""
import concurrent.futures as cf, glob, html, json, os, re, sys, time, urllib.request
UA = 'register-backtest research script'; B = 'https://thirdpartyindex.com'
def fetch(url, f):
    if os.path.exists(f): return open(f, encoding='utf8').read()
    for a in range(3):
        try:
            t = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40).read().decode('utf8'); break
        except Exception as e:
            c = getattr(e, 'code', None); t = 'ERR %s' % (c or type(e).__name__)
            if c == 404: break
            time.sleep(3 * (a + 1))
    if not t.startswith('ERR') or '404' in t: open(f, 'w', encoding='utf8').write(t)
    return t
page = lambda slug: fetch('%s/vendors/%s.md' % (B, slug), '.cache/tpi/%s.md' % slug)
def index():
    out = {}
    for f in glob.glob('.cache/vl_*.html'):
        for r in re.findall(r'(?is)<tr>.*?</tr>', open(f, encoding='utf8').read()):
            m = re.search(r'<a href="/vendors/([\w-]+)">(.*?)</a> <span class="muted">(.*?)</span>', r); n = re.findall(r'<td class="num">(.*?)</td>', r)
            if m and len(n) >= 2: out[m.group(1)] = (html.unescape(m.group(2)), m.group(3), int(re.sub(r'\D', '', re.sub('<[^>]+>', '', n[1])) or 0))
    return out
def parse(t):
    st = re.search(r'\| Status page \| (\S+) \|', t); src = re.search(r'\| Subprocessor list \| (\S+) \|', t)
    sec = re.search(r'\n## Subprocessors \(\d+\)\n(.*?)(?=\n## |\Z)', t, re.S); rows = []
    for line in (sec.group(1).split('\n') if sec else []):
        c = [x.strip() for x in re.split(r'(?<!\\) \| ', re.sub(r'^\| | \|$', '', line.strip()))]
        if len(c) != 4 or c[0] == 'Subprocessor' or c[0].startswith('---'): continue
        l = re.match(r'\[(.*)\]\(https://thirdpartyindex\.com/vendors/([\w-]+)\.md\)(.*)', c[0])
        rows.append(dict(name=(l.group(1) + l.group(3)) if l else c[0], slug=l.group(2) if l else None,
                         purpose='' if c[1] == '—' else c[1], where='' if c[2] == '—' else c[2], since=c[3]))
    return dict(status=st.group(1) if st else None, source=src.group(1) if src else None, rows=rows)
if __name__ == '__main__':
    os.makedirs('.cache/tpi', exist_ok=True)
    if sys.argv[1] == 'index':
        with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda p: fetch('%s/vendors?page=%d' % (B, p), '.cache/vl_%d.html' % p), range(1, 91)))
    ix = index(); want = sorted(s for s, v in ix.items() if v[2] >= 3)
    print(len(ix), 'companies in the index,', len(want), 'with three or more listed subcontractors')
    if sys.argv[1] == 'pages':
        with cf.ThreadPoolExecutor(6) as ex: list(ex.map(page, want))
    if sys.argv[1] == 'build':
        P = {s: parse(open('.cache/tpi/%s.md' % s, encoding='utf8').read()) for s in want if os.path.exists('.cache/tpi/%s.md' % s)}
        print(len(P), 'pages read')
        sup = [dict(slug=s, name=ix[s][0], domain=ix[s][1], status=p['status'], list_source=p['source'], rows=p['rows']) for s, p in P.items() if p['status'] and len(p['rows']) >= 3]
        json.dump(sup, open('.cache/lists.json', 'w'), indent=1)
        json.dump({s: [r['slug'] or r['name'] for r in p['rows']] for s, p in P.items() if p['rows']}, open('.cache/chain.json', 'w'))
        print(len(sup), 'with a status page and a list')
