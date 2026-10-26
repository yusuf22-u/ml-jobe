export function rangeProblem(from, to) {
  if (!from || !to) return 'Choose both dates.';
  if (to < from) return 'The end date cannot be before the start date.';
  const span = (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000;
  if (span > 62) return 'Choose a range of 62 days or less.';
  return '';
}

export default function DateRange({ value, onChange, max, id }) {
  return (
    <>
      <div>
        <label htmlFor={`${id}-from`} className="mb-1 block text-xs font-semibold text-muted">From</label>
        <input id={`${id}-from`} type="date" className="field w-auto py-2" max={max} value={value.from}
               onChange={(e) => onChange({ ...value, from: e.target.value })} />
      </div>
      <div>
        <label htmlFor={`${id}-to`} className="mb-1 block text-xs font-semibold text-muted">To</label>
        <input id={`${id}-to`} type="date" className="field w-auto py-2" max={max} value={value.to}
               onChange={(e) => onChange({ ...value, to: e.target.value })} />
      </div>
    </>
  );
}