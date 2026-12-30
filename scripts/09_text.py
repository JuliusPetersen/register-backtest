"""Put the computed numbers into the text of the page. Every number in a data-n span comes from data/numbers.json."""
import json, re
N = json.load(open('data/numbers.json')); W = 'zero one two three four five six seven eight nine ten'.split()
V = {k: str(v) for k, v in N.items() if isinstance(v, (int, float))}
V.update(zero_word=W[N['zero']], fwd_outages_word=W[N['fwd_outages']], swiss_n=str(N['swiss']['named']['n']), swiss_place_n=str(N['swiss']['place']['n']), swiss_k_word=W[N['swiss']['place']['k']], london_lost_word=W[N['london']['named']['k'] - N['london']['place']['k']], london_place_n=str(N['london']['place']['n']), london_n=str(N['london']['named']['n']), london_k=str(N['london']['named']['k']),
         cf_all=str(N['cf']['named']['k'] + N['cf']['silent']['k']), cf_silent=str(N['cf']['silent']['k']), odds=f"{N['odds']:.1f}")
t = open('public/index.html').read(); seen = set()
def fill(m): seen.add(m[1]); return f'<span data-n="{m[1]}">{V[m[1]]}</span>'
t = re.sub(r'<span data-n="(\w+)">[^<]*</span>', fill, t); open('public/index.html', 'w').write(t)
print({k: V[k] for k in sorted(seen)})
