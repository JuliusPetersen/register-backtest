// Reads registers of information and major incident reports in the formats that supervisors receive. Pure functions, covered by tests/register.test.mjs.
// Register: plain-csv package of the EBA (b_05.01.csv and so on). Report: JSON of the ESAs' incident schema. Nothing here touches the network.

export function csv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head = [], ...body] = rows.filter(r => r.length && r.some(Boolean)), keys = head.map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

// Entries of a ZIP file. Sizes are capped, so a broken or hostile file cannot fill the memory.
const MAX = 200e6;
export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; let e = bytes.length - 22, total = 0;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This is not a ZIP file.');
  for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('The ZIP file is damaged.');
    const method = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), a = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + a));
    p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith('/') || !/\.(csv|json|zip)$/i.test(name) || name.includes('__MACOSX')) continue;
    if ((total += size) > MAX) throw new Error('The ZIP file is larger than 200 MB when unpacked.');
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = bytes.subarray(from, from + packed);
    if (method === 0) out.push({ name, bytes: data });
    else if (method === 8) out.push({ name, bytes: await inflate(data, size) });
    else throw new Error('The ZIP file uses a compression this page cannot read.');
  }
  return out;
}
async function inflate(data, size) {
  const read = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (let r; !(r = await read.read()).done;) { if ((n += r.value.length) > size) throw new Error('The ZIP file is damaged.'); parts.push(r.value); }
  const all = new Uint8Array(n); n = 0; for (const p of parts) { all.set(p, n); n += p.length; } return all;
}

const YES = 'eba_BT:x28', HARD = { 'eba_ZZ:x959': 3, 'eba_ZZ:x960': 2, 'eba_ZZ:x961': 1, 'eba_ZZ:x962': 0 };
// One register. t holds the parsed tables by name, for example t['b_05.02'].
export function register(t) {
  const who = t['b_01.01']?.[0]; if (!who?.c0010) throw new Error('b_01.01 does not say whose register this is.');
  if (!t['b_05.02'] && !t['b_02.02']) throw new Error('b_05.02 and b_02.02 are missing.');
  const critical = new Map((t['b_06.01'] ?? []).map(r => [r.c0010, { name: r.c0030, yes: r.c0050 === YES }])), of = new Map(), uses = new Map();
  for (const r of t['b_02.02'] ?? []) { if (!of.has(r.c0010)) of.set(r.c0010, new Set()); if (r.c0050) of.get(r.c0010).add(r.c0050); }
  const use = (code, contract, rank) => {
    if (!code) return; const u = uses.get(code) ?? { rank: Infinity, functions: new Set(), hard: null }; uses.set(code, u); u.rank = Math.min(u.rank, rank);
    for (const f of of.get(contract) ?? []) if (critical.get(f)?.yes) u.functions.add(critical.get(f).name || f);
  };
  for (const r of t['b_05.02'] ?? []) use(r.c0030, r.c0010, Number(r.c0050) || 1);
  for (const r of t['b_02.02'] ?? []) use(r.c0030, r.c0010, 1);
  for (const r of t['b_07.01'] ?? []) if (uses.has(r.c0020) && r.c0050 in HARD) uses.get(r.c0020).hard = Math.max(uses.get(r.c0020).hard ?? 0, HARD[r.c0050]);
  return { id: who.c0010, name: who.c0020 || who.c0010, uses, providers: (t['b_05.01'] ?? []).filter(r => r.c0010).map(r => ({ code: r.c0010, name: r.c0050 || r.c0060, parent: r.c0110 || r.c0010 })) };
}

// Latest hour at which a report must be with the supervisor, counted from the classification. Regulation (EU) 2025/301, Article 5: 4 hours, then 72 hours, then one month.
const H = 36e5, DUE = { initial_notification: 4 * H, intermediate_report: 76 * H, final_report: 76 * H + 31 * 24 * H };
// One incident report. A provider is named in field 2.8, since September 2026 as "name;code;type;more".
export function report(d) {
  const i = d.incident ?? {}, e = (d.affectedEntity?.length ? d.affectedEntity : [d.submittingEntity ?? {}]), at = Date.parse(i.incidentOccurrenceDateTime ?? i.detectionDateTime ?? '');
  if (!Number.isFinite(at)) throw new Error('No date of the incident (field 2.2 or 3.2).');
  const from = [i.classificationDateTime, i.detectionDateTime].map(x => Date.parse(x ?? '')).find(Number.isFinite) ?? at, known = Math.max(at, from) + (DUE[d.incidentSubmission] ?? DUE.final_report);
  const [name = '', code = ''] = String(i.originatesFromThirdPartyProvider ?? '').split(';').map(s => s.trim().replace(/^["”“]|["”“]$/g, ''));
  return e.map(x => ({ bank: x.LEI || x.code, ref: i.financialEntityCode ?? '', at, known, named: name || code ? known : Infinity, name, code })).filter(x => x.bank);
}

const LEGAL = /\b(incorporated|inc|corporation|corp|limited|ltd|llc|plc|gmbh|ag|se|sa|sarl|srl|s\.a\.r\.l|s\.a|bv|b\.v|nv|co|company|emea|europe|ireland|international|holding|holdings|group)\b\.?/g;
export function plain(name) { return (name ?? '').toLowerCase().replace(/[,.&]/g, m => m === '&' ? ' and ' : ' ').replace(LEGAL, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

// Provider groups over all registers. Banks may file different parents for one code, so the most frequent one wins.
export function groups(banks) {
  const seen = new Map();
  for (const b of banks) for (const p of b.providers) {
    const s = seen.get(p.code) ?? { names: new Map(), parents: new Map() }; seen.set(p.code, s);
    for (const [m, k] of [[s.names, p.name], [s.parents, p.parent]]) if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  const top = m => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0], out = new Map();
  for (const b of banks) for (const code of b.uses.keys()) {
    const parent = (seen.has(code) && top(seen.get(code).parents)) || code, g = out.get(parent) ?? { id: parent, codes: new Set(), names: new Set(), banks: new Set() }; out.set(parent, g);
    g.codes.add(code).add(parent); g.banks.add(b.id); for (const c of [code, parent]) for (const n of seen.get(c)?.names.keys() ?? []) g.names.add(n);
    g.name = top(seen.get(parent)?.names ?? new Map()) ?? top(seen.get(code)?.names ?? new Map()) ?? parent;
  }
  return [...out.values()].sort((a, b) => b.banks.size - a.banks.size || (a.name < b.name ? -1 : 1));
}
// Other groups that start with the same word, for example a second code for the same company without a common parent.
export function alike(g, all) { const w = plain(g.name).split(' ')[0]; return w.length < 3 ? [] : all.filter(x => x !== g && [...x.names].some(n => plain(n).split(' ')[0] === w)); }
export function join(list) {
  const u = k => new Set(list.flatMap(g => [...g[k]]));
  return { id: list[0].id, name: list[0].name, codes: u('codes'), names: u('names'), banks: u('banks') };
}
// 'code' when the report gives a code of the group, 'name' when only the name fits, otherwise null.
export function points(r, g) {
  if (r.code && g.codes.has(r.code)) return 'code';
  const n = plain(r.name); return n && [...g.names].some(x => plain(x) === n) ? 'name' : null;
}

// Initial, intermediate and final report describe one incident, so a bank and its reference count once.
export function incidents(reports) {
  const seen = new Map();
  reports.forEach((r, i) => { const k = r.bank + '|' + (r.ref || 'row ' + i), o = seen.get(k); if (!o) seen.set(k, { ...r }); else { o.at = Math.min(o.at, r.at); o.known = Math.min(o.known, r.known); o.named = Math.min(o.named, r.named); if (r.code || r.name) { o.code = r.code || o.code; o.name = r.name || o.name; } } });
  return [...seen.values()].sort((a, b) => a.at - b.at);
}

// The call order on a given day: past incidents on this provider, then all earlier incidents, then the name.
// With strict, an incident counts only once its report was due, and the provider only once a report that names it was due.
export function callOrder(banks, inc, g, at, onlyCritical = false, strict = false) {
  const past = new Map(), all = new Map();
  for (const r of inc) if ((strict ? r.known : r.at) < at) { all.set(r.bank, (all.get(r.bank) ?? 0) + 1); if (points(r, g) && (!strict || r.named < at)) past.set(r.bank, (past.get(r.bank) ?? 0) + 1); }
  return banks.flatMap(b => {
    const u = [...b.uses].filter(([c]) => g.codes.has(c)).map(x => x[1]); if (!u.length) return [];
    const functions = new Set(u.flatMap(x => [...x.functions])); if (onlyCritical && !functions.size) return [];
    const hard = u.map(x => x.hard).filter(x => x != null);
    return [{ id: b.id, name: b.name, past: past.get(b.id) ?? 0, all: all.get(b.id) ?? 0, rank: Math.min(...u.map(x => x.rank)), functions: [...functions].sort(), hard: hard.length ? Math.max(...hard) : null }];
  }).sort((a, b) => b.past - a.past || b.all - a.all || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

// Past outages: moments when several banks blamed the provider within a day. Each is replayed with the reports that were due before it began, and with the registers that are loaded now.
export const DAY = 864e5;
export function outages(inc, g, least = 3) {
  const out = []; let now = null;
  for (const r of inc.filter(r => points(r, g))) { if (!now || r.at - now.start > DAY) out.push(now = { start: r.at, banks: new Set() }); now.banks.add(r.bank); }
  return out.filter(o => o.banks.size >= least);
}
export function replay(banks, inc, g, calls, onlyCritical = false, least = 3) {
  const all = outages(inc, g, least), res = all.slice(1).map(o => {
    const order = callOrder(banks, inc, g, o.start, onlyCritical, true), n = order.length, k = Math.min(calls, n), hit = order.filter(b => o.banks.has(b.id)).length, first = L => L.slice(0, k).filter(b => o.banks.has(b.id)).map(b => b.id);
    const a = first(order), m = first([...order].sort((a, b) => b.all - a.all || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1)));
    return { start: o.start, list: n, hit, order: a.length, most: m.length, only: a.filter(x => !m.includes(x)).length, missed: m.filter(x => !a.includes(x)).length, chance: n ? hit * k / n : 0, spread: n > 1 ? hit * k / n * (1 - hit / n) * (n - k) / (n - 1) : 0, outside: o.banks.size - hit };
  });
  const sum = k => res.reduce((s, r) => s + r[k], 0);
  return { skipped: all.length ? 1 : 0, rows: res, ...Object.fromEntries(['hit', 'order', 'most', 'only', 'missed', 'chance', 'spread', 'outside'].map(k => [k, sum(k)])) };
}
// Chance that a fair coin gives at least a heads out of a + b.
export function coin(a, b) { let p = 0, c = 1; const n = a + b; for (let i = 0; i <= n; i++) { if (i >= a) p += c; c = c * (n - i) / (i + 1); } return p / 2 ** n; }
// 'both': clearly better than no order and than the banks that report most. 'chance': only better than no order. 'thin': fewer than 20 cases.
export function verdict(r) {
  if (!r.rows.length) return 'none';
  if (r.hit < 20) return 'thin';
  if (r.order - r.chance < 2 * Math.sqrt(r.spread)) return 'no';
  return coin(r.only, r.missed) < .05 ? 'both' : 'chance';
}
