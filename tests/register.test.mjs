import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as R from '../public/register.js';
const enc = s => new TextEncoder().encode(s);
async function load(path) {
  const banks = [], reports = [], bad = []; const walk = async (name, bytes) => { try { await one(name, bytes); } catch (e) { bad.push(name + ': ' + e.message); } };
  const one = async (name, bytes) => { if (/\.zip$/i.test(name)) { const f = await R.unzip(bytes), c = f.filter(x => /b_\d\d\.\d\d\.csv$/i.test(x.name)); if (c.length) banks.push(R.register(Object.fromEntries(c.map(x => [x.name.match(/b_\d\d\.\d\d/i)[0].toLowerCase(), R.csv(new TextDecoder().decode(x.bytes))])))); for (const x of f) if (!c.includes(x) && /\.(zip|json)$/i.test(x.name) && !/report(Package)?\.json$/.test(x.name)) await walk(x.name, x.bytes); } else reports.push(...R.report(JSON.parse(new TextDecoder().decode(bytes)))); };
  await walk('x.zip', new Uint8Array(readFileSync(path))); return { banks, inc: R.incidents(reports), reports, bad };
}
test('csv reads quotes, line breaks, any column order and a byte order mark', () => {
  assert.deepEqual(R.csv('\uFEFFc0020,C0010\r\n"a, ""b""\nc",1\r\n\r\n'), [{ c0020: 'a, "b"\nc', c0010: '1' }]); assert.deepEqual(R.csv('c0010\n'), []); });
test('field 2.8 is read in the format of September 2026 and as free text', () => {
  const d = v => ({ affectedEntity: [{ LEI: 'B1' }], incident: { detectionDateTime: '2026-10-20T07:00:00Z', originatesFromThirdPartyProvider: v } });
  assert.deepEqual([R.report(d('Cloud X Ltd;CODE1;LEI;"public statement"'))[0].name, R.report(d('Cloud X Ltd;CODE1;LEI;x'))[0].code], ['Cloud X Ltd', 'CODE1']);
  assert.equal(R.report(d('Cloud X'))[0].name, 'Cloud X'); assert.equal(R.report(d(''))[0].name, ''); assert.throws(() => R.report({ incident: {} }), /date/); });
test('names are compared without legal forms', () => { assert.equal(R.plain('Cloud X EMEA Ltd.'), R.plain('CLOUD X, Inc')); assert.notEqual(R.plain('Cloud X'), R.plain('Cloud Y')); });
const bank = (id, code, o = {}) => R.register({ 'b_01.01': [{ c0010: id, c0020: id }], 'b_02.02': [{ c0010: 'C1', c0030: o.direct ?? code, c0050: 'F1' }], 'b_05.02': [{ c0010: 'C1', c0030: code, c0050: o.direct ? '2' : '1' }], 'b_06.01': [{ c0010: 'F1', c0030: 'Payments', c0050: o.critical === false ? 'eba_BT:x29' : 'eba_BT:x28' }], 'b_05.01': [{ c0010: code, c0050: o.name ?? 'Cloud X', c0110: o.parent ?? 'P' }], 'b_07.01': [{ c0010: 'C1', c0020: code, c0050: 'eba_ZZ:x959' }] });
test('codes of one parent form one provider, and the most frequent parent wins', () => {
  const g = R.groups([bank('A', 'X1'), bank('B', 'X2'), bank('C', 'X2'), bank('D', 'X2', { parent: 'OTHER' })]); assert.equal(g[0].id, 'P'); assert.equal(g[0].banks.size, 4); });
test('the order uses past incidents first, then all incidents, and nothing from the future', () => {
  const B = [bank('A', 'X1'), bank('B', 'X1'), bank('C', 'X1', { critical: false }), bank('D', 'X1')], g = R.groups(B)[0], r = (bank, at, code = '', ref = String(at)) => ({ bank, at, code, name: '', ref });
  const inc = R.incidents([r('B', 1, 'X1'), r('C', 1), r('C', 2), r('D', 9, 'X1'), r('D', 10, 'X1')]);
  const o = R.callOrder(B, inc, g, 5); assert.deepEqual(o.map(x => x.id), ['B', 'C', 'A', 'D']); assert.deepEqual([o[0].past, o[1].all, o[3].past], [1, 2, 0]);
  assert.deepEqual(R.callOrder(B, inc, g, 5, true).map(x => x.id), ['B', 'A', 'D']); assert.deepEqual([o[0].functions, o[0].hard, o[1].functions], [['Payments'], 3, []]); });
test('a subcontractor is found through the supply chain', () => { const b = bank('A', 'X1', { direct: 'Y' }); assert.equal(b.uses.get('X1').rank, 2); assert.equal(b.uses.get('Y').rank, 1); assert.deepEqual([...b.uses.get('X1').functions], ['Payments']); });
test('initial and final report count as one incident and keep the provider', () => {
  const i = R.incidents([{ bank: 'A', ref: '1', at: 5, name: '', code: '' }, { bank: 'A', ref: '1', at: 3, name: 'Cloud X', code: 'X1' }]); assert.equal(i.length, 1); assert.deepEqual([i[0].at, i[0].code], [3, 'X1']); });
test('replay sorts each past outage only with what was known before it', () => {
  const B = 'ABCDEFGHIJ'.split('').map(x => bank(x, 'X1')), g = R.groups(B)[0], day = R.DAY, inc = R.incidents([1, 50, 100].flatMap(d => ['H', 'I', 'J'].map(b => ({ bank: b, ref: '' + d, at: d * day, known: d * day, named: d * day, code: 'X1', name: '' }))));
  const r = R.replay(B, inc, g, 3); assert.equal(r.skipped, 1); assert.deepEqual([r.rows.length, r.hit, r.order], [2, 6, 6]); assert.ok(Math.abs(r.chance - 1.8) < 1e-9); assert.equal(R.verdict(r), 'thin'); });
test('a report counts in the replay only once it was due, and its provider only once a report names it', () => {
  const H = 36e5, d = (stage, named) => R.report({ incidentSubmission: stage, affectedEntity: [{ LEI: 'B' }], incident: { financialEntityCode: '1', detectionDateTime: '2026-01-01T00:00:00Z', classificationDateTime: '2026-01-01T02:00:00Z', originatesFromThirdPartyProvider: named } })[0];
  const t0 = Date.parse('2026-01-01T00:00:00Z'), i = R.incidents([d('final_report', 'Cloud X;X1'), d('initial_notification', '')])[0]; assert.equal(i.known, t0 + 6 * H); assert.equal(i.named, t0 + 2 * H + (76 + 31 * 24) * H);
  const B = [bank('A', 'X1'), bank('B', 'X1')], g = R.groups(B)[0], at = day => R.callOrder(B, [i], g, t0 + day * 24 * H, false, true).find(x => x.id === 'B');
  assert.deepEqual([at(.1).all, at(1).all, at(1).past, at(40).past], [0, 1, 0, 1]); assert.equal(R.callOrder(B, [i], g, t0 + 1, false).find(x => x.id === 'B').past, 1); });
test('the invented example loads completely', async () => {
  const x = await load('public/example.zip'); assert.deepEqual(x.bad, []); assert.equal(x.banks.length, 60); assert.ok(x.reports.length > x.inc.length);
  const G = R.groups(x.banks), g = G.find(y => y.name.startsWith('Northcloud Holding')); assert.ok(g.banks.size > 30); const a = R.alike(g, G); assert.equal(a.length, 1); const j = R.join([g, ...a]); assert.ok(j.banks.size > g.banks.size);
  const r = R.replay(x.banks, x.inc, j, 10); console.log('example', r.rows.length, 'outages', r.hit, r.order, r.most, r.chance.toFixed(1), R.verdict(r)); });
test('the verdict needs a clear lead, not one lucky call', () => {
  const r = o => ({ rows: [1], hit: 40, chance: 10, spread: 6, order: 22, only: 12, missed: 2, ...o }); assert.equal(R.verdict(r({})), 'both'); assert.equal(R.verdict(r({ only: 6, missed: 5 })), 'chance'); assert.equal(R.verdict(r({ order: 14 })), 'no'); assert.equal(R.verdict(r({ hit: 19 })), 'thin'); assert.equal(R.verdict({ rows: [] }), 'none');
  assert.equal(R.coin(1, 0), .5); assert.equal(R.coin(5, 0), 1 / 32); assert.equal(R.coin(0, 0), 1); });
test('broken files give a plain reason', async () => { await assert.rejects(R.unzip(enc('hello, this is no archive at all')), /not a ZIP/); assert.throws(() => R.register({}), /whose register/); });
