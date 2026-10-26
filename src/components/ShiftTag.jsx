import { shiftMeta } from './ShiftBand';

export default function ShiftTag({ name }) {
  const m = shiftMeta(name);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-body"
      style={{ background: m.soft }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
      {name}
    </span>
  );
}