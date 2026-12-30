import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { orders, reached, average, grid, day, hours } from '../public/logic.js';
const D = JSON.parse(readFileSync('public/data.json')), N = JSON.parse(readFileSync('data/numbers.json')), html = readFileSync('public/index.html', 'utf8');
test('reached counts only called companies', () => { assert.equal(reached([3, 1, 2], { 1: 1, 2: 1 }, 2), 1); assert.equal(reached([3, 1], { 1: 1 }, 99), 1); });
test('average is a straight line', () => { assert.equal(average(100, 10, 50), 5); assert.equal(average(20, 4, 50), 4); assert.equal(average(0, 0, 50), 0); });
test('dates and hours', () => { assert.equal(day('2026-10-20T06:00'), '20 October 2026'); assert.equal(hours('2026-10-20T06:00', '2026-10-21T05:00'), 23); });
test('grid fits a phone and a desktop', () => { for (const w of [280, 335, 700, 1080]) { const g = grid(w, 668); assert.ok(g.cols * g.step - 3 <= w && g.cols * g.rows >= 668 && g.size >= 10); } });
test('both orders hold the same companies', () => { for (const o of D.outages) { const by = orders(o, D.companies); assert.deepEqual([...by.az].sort((a, b) => a - b), [...by.past].sort((a, b) => a - b)); assert.equal(new Set(o.order).size, o.order.length); } });
test('call order is sorted by past incidents, then notices', () => { for (const o of D.outages) { const p = i => o.past[o.order[i]]?.length ?? 0; for (let i = 1; i < o.order.length; i++) assert.ok(p(i - 1) > p(i) || (p(i - 1) === p(i) && o.notices[i - 1] >= o.notices[i])); } });
test('past incidents lie before the outage', () => { for (const o of D.outages) for (const l of Object.values(o.past)) for (const x of l) assert.ok(D.past_labels[x][1] < o.start.slice(0, 10)); });
test('totals of the page data match the text', () => {
  const sum = f => D.outages.reduce((n, o) => n + f(o), 0);
  assert.equal(sum(o => Object.keys(o.hit).length), N.hit); assert.equal(sum(o => reached(o.order, o.hit, 50)), N.order50); assert.equal(sum(o => reached(orders(o, D.companies).az, o.hit, 50)), N.az50);
  assert.equal(D.outages.length, N.outages); assert.equal(Math.round(100 - 100 * N.hit / sum(o => o.order.length)), N.silent_pct);
  const none = D.outages.filter(o => { const h = Object.keys(o.hit).length; return h && !reached(o.order, o.hit, 50); }).map(o => o.start.slice(0, 10)); assert.deepEqual(none, ['2026-02-07', '2026-11-06']);
});
test('every number span is filled and matches', () => { const V = Object.fromEntries([...html.matchAll(/data-n="(\w+)">([^<]*)</g)].map(m => [m[1], m[2]])); for (const k in V) { assert.ok(V[k], k); if (typeof N[k] === 'number' && k !== 'odds') assert.equal(V[k], String(N[k]), k); } });
test('links to notices are plain https status pages', () => { for (const [, b] of D.companies) assert.match(b, /^https:\/\/[a-z0-9.-]+$/i); for (const o of D.outages) for (const h of Object.values(o.hit)) assert.match(h[1], /^[a-z0-9]+$/); });
test('page stays unlisted and loads nothing from elsewhere', () => { assert.match(html, /noindex/); assert.doesNotMatch(html, /(?:src|<link[^>]*href)="https?:/); });
