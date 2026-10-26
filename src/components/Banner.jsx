import { Check, TriangleAlert } from 'lucide-react';

export default function Banner({ kind = 'ok', children }) {
  const ok = kind === 'ok';
  return (
    <div
      role={ok ? 'status' : 'alert'}
      className={`mb-4 flex gap-2.5 rounded-md border px-4 py-3 text-sm
        ${ok ? 'border-ok/30 bg-ok-soft font-medium text-body' : 'border-danger/30 bg-danger-soft text-danger'}`}
    >
      {ok ? <Check size={17} className="mt-px shrink-0 text-ok" /> : <TriangleAlert size={17} className="mt-px shrink-0" />}
      <div>{children}</div>
    </div>
  );
}