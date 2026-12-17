const KST = 'Asia/Seoul';
function parts(date) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: KST }).formatToParts(date).map(p => [p.type, p.value]));
}
export function shortDate(timestamp) {
  if (!timestamp) return '—';
  return new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: KST }).format(new Date(timestamp)).replace(/\. /g, '.').replace('.', '.');
}
// Daily candles are stamped 00:00 KST, which is not a clock time. Then the time of the lookup (`fetchedAt`) is shown
// instead, in the same "10.27.20:44" form; without one, the date alone.
export function marketTime(timestamp, fetchedAt = null) {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  const p = parts(date);
  if (!(Number(p.hour) % 24 === 0 && p.minute === '00' && p.second === '00')) return shortDate(timestamp);
  if (fetchedAt && !Number.isNaN(new Date(fetchedAt).getTime())) return shortDate(fetchedAt);
  return `${p.month}.${p.day}`;
}
