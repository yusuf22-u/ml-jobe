export const fmtTime = (t) => (t ? t.slice(0, 5) : '');

export const fmtDate = (s) =>
  new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  });

export const todayLong = () =>
  new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export const ROLE_LABEL = {
  EMPLOYEE: 'Employee',
  SUPERVISOR: 'Shift Supervisor',
  HR_ADMIN: 'HR Administrator',
  PLANT_MANAGER: 'Plant Manager',
};
export const fmtDateLong = (s) =>
  new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });

  // '2026-12-01 06:04:00' -> '06:04'
export const timeOf = (dt) => (dt ? dt.slice(11, 16) : '');

export const fmtHours = (h) => {
  if (h === null || h === undefined) return '';
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
export const LEAVE_LABEL = { ANNUAL: 'Annual leave', SICK: 'Sick leave', CASUAL: 'Casual leave', OTHER: 'Other leave' };

// Length of a shift in hours. A Night shift (22:00 to 06:00) wraps past midnight.
export function shiftHours(start, end) {
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  let m = mins(end) - mins(start);
  if (m <= 0) m += 1440;
  return m / 60;
}