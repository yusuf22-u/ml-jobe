const MAP = {
  PRESENT:        { label: 'Present',        dot: 'var(--color-ok)',      bg: 'var(--color-ok-soft)' },
  LATE:           { label: 'Late',           dot: 'var(--color-warn)',    bg: 'var(--color-warn-soft)' },
  NO_CLOCK_OUT:   { label: 'No clock-out',   dot: 'var(--color-warn)',    bg: 'var(--color-warn-soft)' },
  MISSING:        { label: 'Missing',        dot: 'var(--color-danger)',  bg: 'var(--color-danger-soft)' },
  NOT_CLOCKED_IN: { label: 'Not clocked in', dot: 'var(--color-warn)',    bg: 'var(--color-warn-soft)' },
  UPCOMING:       { label: 'Upcoming',       dot: 'var(--color-ink-700)', bg: 'var(--color-ink-100)' },
};

export const STATUS_LABEL = Object.fromEntries(Object.entries(MAP).map(([k, v]) => [k, v.label]));

export default function AttendanceStatus({ status, lateMinutes }) {
  const m = MAP[status] || MAP.UPCOMING;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold text-body"
      style={{ background: m.bg }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: m.dot }} />
      {m.label}
      {status === 'LATE' && lateMinutes > 0 && <span className="font-medium text-muted">by {lateMinutes} min</span>}
    </span>
  );
}