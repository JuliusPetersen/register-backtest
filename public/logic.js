// Pure functions of the page, covered by tests/logic.test.mjs.
export function orders(outage, companies) {
  const az = [...outage.order].sort((a, b) => companies[a][0].toLowerCase() < companies[b][0].toLowerCase() ? -1 : 1);
  return { past: outage.order, az };
}
export function reached(order, hit, calls) {
  let n = 0;
  for (let i = 0; i < Math.min(calls, order.length); i++) if (hit[order[i]]) n++;
  return n;
}
export function average(size, hits, calls) { return size ? hits * Math.min(calls, size) / size : 0; }
// Columns and cell size so that all cells of the largest list stay readable at this width.
export function grid(width, count) {
  const step = width < 560 ? 13 : width < 900 ? 16 : 19;
  const cols = Math.floor((width + 3) / step);
  return { step, cols, rows: Math.ceil(count / cols), size: step - 3 };
}
export function day(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`;
}
export function hours(start, end) { return Math.round((Date.parse(end + 'Z') - Date.parse(start + 'Z')) / 36e5); }
