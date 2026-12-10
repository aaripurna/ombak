// Formatting for wall-clock ms (see tides.js): always use getUTC*.
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function timeParts(t, h24) {
  const d = new Date(t);
  const H = d.getUTCHours(), M = d.getUTCMinutes();
  if (h24) return { hm: `${pad(H)}:${pad(M)}`, ap: '' };
  return { hm: `${H % 12 || 12}:${pad(M)}`, ap: H < 12 ? 'AM' : 'PM' };
}

export function timeStr(t, h24) {
  const { hm, ap } = timeParts(t, h24);
  return ap ? `${hm} ${ap}` : hm;
}

/** "1:15–2:15 PM", or "11:30 AM–12:30 PM" when the halves differ. */
export function rangeStr(a, b, h24) {
  const x = timeParts(a, h24), y = timeParts(b, h24);
  if (h24) return `${x.hm}–${y.hm}`;
  return x.ap === y.ap ? `${x.hm}–${y.hm} ${y.ap}` : `${x.hm} ${x.ap}–${y.hm} ${y.ap}`;
}

export const hourLabel = (H, h24) => (h24 ? pad(H) : `${H % 12 || 12} ${H < 12 ? 'AM' : 'PM'}`);
export const dayShort = (t) => {
  const d = new Date(t);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
};
export const dateLong = (t) => {
  const d = new Date(t);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

/** Signed height with a real minus sign, no "−0.00". */
export function fmtH(h, digits = 2) {
  const v = Number(h.toFixed(digits));
  return (v < 0 ? '−' : '') + Math.abs(v).toFixed(digits);
}
