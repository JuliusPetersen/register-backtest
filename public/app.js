import { orders, reached, average, grid, day, hours } from './logic.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const PROVIDER = { aws: 'AWS', microsoft: 'Microsoft', google: 'Google', cloudflare: 'Cloudflare' };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
let D, O, by, cells = new Map(), shown = 10;

function why(i) {
  const p = PROVIDER[O.provider], past = O.past[i], n = O.notices[O.order.indexOf(i)];
  if ($('o-az').checked) return `Has ${p} on its list`;
  return past ? `${past.length === 1 ? '1 past incident' : past.length + ' past incidents'} on ${p}, ${many(n, 'notice')} in all` : `No past incident on ${p}, ${many(n, 'notice')} in all`;
}
function place() {
  const list = by[document.querySelector('[name=order]:checked').value], g = grid($('field').clientWidth, list.length);
  $('field').style.height = g.rows * g.step - 3 + 'px';
  list.forEach((c, k) => { const e = cells.get(c); e.style.width = e.style.height = g.size + 'px'; e.style.transform = `translate(${k % g.cols * g.step}px, ${Math.floor(k / g.cols) * g.step}px)`; e.dataset.k = k; });
}
function count() {
  const mode = document.querySelector('[name=order]:checked').value, list = by[mode], n = +$('calls').value, all = Object.keys(O.hit).length, got = reached(list, O.hit, n);
  list.forEach((c, k) => cells.get(c).classList.toggle('on', k < n));
  $('count').textContent = n;
  $('answer').textContent = all ? `${many(n, 'call')} reach${n === 1 ? 'es' : ''} ${got} of the ${all === 1 ? 'one company' : all + ' companies'} that ${all === 1 ? 'was' : 'were'} hit.` : `Nobody on this list reported trouble. All ${many(n, 'call')} would have been for nothing.`;
  $('field').setAttribute('aria-label', `${list.length} companies as squares in call order. ${got} of ${all} hit companies are within the first ${n} calls. The call list below names them.`);
}
function table() {
  const list = by[document.querySelector('[name=order]:checked').value], body = $('rows'); body.replaceChildren();
  list.slice(0, shown).forEach((c, k) => {
    const h = O.hit[c], tr = el('tr', null, h ? 'was' : ''), td = el('td');
    if (h) { const a = el('a', h[2]); a.href = `${D.companies[c][1]}/incidents/${h[1]}`; a.rel = 'noopener nofollow'; td.append(a); } else { td.textContent = 'No matching incident'; td.className = 'quiet'; }
    tr.append(el('td', k + 1), el('td', D.companies[c][0]), el('td', why(c)), td); body.append(tr);
  });
  $('sheet-title').textContent = `The first ${Math.min(shown, list.length)} calls`;
  $('more').hidden = shown >= list.length; $('more').textContent = shown < 50 ? 'Show 50 calls' : `Show all ${list.length}`;
}
function choose(id) {
  O = D.outages.find(o => o.id === id); by = orders(O, D.companies); shown = 10; cells.clear(); $('field').replaceChildren(); $('tip').hidden = true;
  for (const c of O.order) { const e = el('div', null, 'cell' + (O.hit[c] ? ' hit' : '')); e.dataset.c = c; cells.set(c, e); $('field').append(e); }
  $('calls').max = O.order.length;
  const about = $('about'), a = el('a', 'Report by the provider'); a.href = O.source; a.rel = 'noopener';
  about.replaceChildren(`${O.order.length} companies have ${PROVIDER[O.provider]} on their list. The outage lasted about ${many(hours(O.start, O.end), 'hour')}. `, a, O.outside ? `. ${O.outside === 1 ? 'One more company was hit but does' : O.outside + ' more companies were hit but do'} not have ${PROVIDER[O.provider]} on the list, so nobody would call ${O.outside === 1 ? 'it' : 'them'}.` : '.');
  place(); count(); table();
}
function tip(e) {
  const c = e.target.dataset?.c, t = $('tip'); document.querySelector('.pick')?.classList.remove('pick');
  if (c == null) { t.hidden = true; return; }
  e.target.classList.add('pick'); const h = O.hit[c]; t.replaceChildren(el('b', D.companies[c][0]), `Call ${+e.target.dataset.k + 1}. ${h ? h[2] : 'No matching incident'}`); t.hidden = false;
  const r = e.target.getBoundingClientRect(), w = t.offsetWidth; t.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - w - 8)) + 'px'; t.style.top = r.bottom + scrollY + 8 + 'px';
}
function chart(host, rows, max, label, unit) {
  const W = host.clientWidth, narrow = W < 620, left = narrow ? 0 : 385, right = narrow ? 86 : 110, H = narrow ? 56 : 34, x = v => left + v / max * (W - left - right), s = svg('svg', { viewBox: `0 0 ${W} ${rows.length * H + 4}`, role: 'img', 'aria-label': label });
  rows.forEach((r, i) => {
    const g = svg('g', { class: 'row' }), y = i * H + (narrow ? 40 : H / 2);
    g.append(svg('rect', { class: 'bg', x: 0, y: i * H, width: W, height: H, fill: 'transparent' }), svg('text', { x: 0, y: narrow ? i * H + 22 : y + 5 }, r.name));
    if (r.all != null) g.append(svg('line', { x1: x(0), x2: x(r.all), y1: y, y2: y, stroke: '#ddd6e4', 'stroke-width': 10 }));
    if (r.all !== 0) g.append(svg('line', { x1: x(Math.min(r.a, r.b)), x2: x(Math.max(r.a, r.b)), y1: y, y2: y, stroke: '#26152f', 'stroke-width': 1.5 }));
    if (r.all !== 0) g.append(svg('circle', { cx: x(r.a), cy: y, r: 6, fill: '#a898b8', stroke: '#f5f3f8', 'stroke-width': 2 }), svg('circle', { cx: x(r.b), cy: y, r: 7, fill: '#6b3fa0', stroke: '#f5f3f8', 'stroke-width': 2 }));
    g.append(svg('text', { x: W, y: y + 5, 'text-anchor': 'end' }, unit(r)), svg('title', {}, r.title)); s.append(g);
  });
  host.replaceChildren(s);
}
function charts() {
  const rows = D.outages.map(o => { const all = Object.keys(o.hit).length, b = reached(o.order, o.hit, 50), a = average(o.order.length, all, 50); return { name: `${o.label}, ${day(o.start).replace(/(\w{3})\w* (\d{4})/, '$1 $2')}`, all, a, b, title: `${o.label}: ${all} hit. 50 calls reach ${a.toFixed(1)} on average with the register alone and ${b} with past incidents first.` }; });
  chart($('plot'), rows, Math.max(...rows.map(r => r.all)), 'Hit companies reached within 50 calls, per outage', r => r.all ? `${r.b} of ${r.all}` : 'none hit');
  chart($('talk'), D.quarters.map((q, i) => ({ name: ['Write least', 'Write little', 'Write much', 'Write most'][i], a: q[1], b: q[0], title: `Past incident: ${q[2]} of ${q[3]} hit. No past incident: ${q[4]} of ${q[5]} hit.` })), 10, 'Share of companies hit, with and without a past incident on the provider, in four groups by number of notices', r => `${r.a.toFixed(1)}% and ${r.b.toFixed(1)}%`);
}
D = await (await fetch('data.json')).json();
for (const o of [...D.outages].reverse()) { const e = el('option', `${o.label}, ${day(o.start)}`); e.value = o.id; $('outage').append(e); }
$('outage').addEventListener('change', e => choose(e.target.value));
for (const r of document.querySelectorAll('[name=order]')) r.addEventListener('change', () => { place(); count(); table(); });
$('calls').addEventListener('input', count);
$('more').addEventListener('click', () => { shown = shown < 50 ? 50 : O.order.length; table(); });
$('field').addEventListener('pointerover', tip); $('field').addEventListener('pointerleave', () => { $('tip').hidden = true; }); $('field').addEventListener('click', tip);
let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; place(); charts(); } });
choose(D.outages.at(-1).id); charts();
// One movement on load: the list starts from A to Z and then sorts itself, unless the reader was faster or prefers no motion.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let own = false; for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { own = true; }, { once: true });
  const set = id => { $(id).checked = true; place(); count(); table(); };
  $('field').classList.add('still'); set('o-az'); requestAnimationFrame(() => requestAnimationFrame(() => $('field').classList.remove('still')));
  setTimeout(() => { if (!own) set('o-past'); }, 1600);
}
