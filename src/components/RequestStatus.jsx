const MAP = {
  PENDING:  { label: 'Pending',  dot: 'var(--color-warn)',   bg: 'var(--color-warn-soft)' },
  APPROVED: { label: 'Approved', dot: 'var(--color-ok)',     bg: 'var(--color-ok-soft)' },
  REJECTED: { label: 'Rejected', dot: 'var(--color-danger)', bg: 'var(--color-danger-soft)' },
};

export default function RequestStatus({ status }) {
  const m = MAP[status] || MAP.PENDING;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold text-body"
      style={{ background: m.bg }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: m.dot }} />
      {m.label}
    </span>
  );
}