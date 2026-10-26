export const todayISO = () => new Date().toISOString().slice(0, 10);

export const isISODate = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(`${s}T00:00:00Z`));

export function addDays(s, n) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Weeks start on Monday
export function mondayOf(s) {
  const dow = (new Date(`${s}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(s, -dow);
}

export const weekDays = (start) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

export function dayParts(s) {
  const d = new Date(`${s}T00:00:00Z`);
  return {
    dow: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
    day: d.getUTCDate(),
  };
}

export function rangeLabel(a, b) {
  const fmt = (s, opts) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
  const da = new Date(`${a}T00:00:00Z`);
  const db = new Date(`${b}T00:00:00Z`);
  if (da.getUTCFullYear() !== db.getUTCFullYear()) {
    return `${fmt(a, { day: 'numeric', month: 'short', year: 'numeric' })} to ${fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }
  if (da.getUTCMonth() !== db.getUTCMonth()) {
    return `${fmt(a, { day: 'numeric', month: 'short' })} to ${fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }
  return `${da.getUTCDate()} to ${fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
// Inclusive number of days from a to b
export const daysBetween = (a, b) =>
  Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000) + 1;

export const isYearMonth = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s || '');
export const monthOf = (dateStr) => dateStr.slice(0, 7);

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export const monthLabel = (ym) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Weeks (Monday first) that cover the month: an array of 7-date arrays
export function monthGrid(ym) {
  const first = `${ym}-01`;
  const [y, m] = ym.split('-').map(Number);
  const inMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = mondayOf(first);
  return Array.from({ length: Math.ceil((offset + inMonth) / 7) }, (_, w) => weekDays(addDays(start, w * 7)));
}