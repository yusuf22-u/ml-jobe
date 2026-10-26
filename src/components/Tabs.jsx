export default function Tabs({ tabs, value, onChange }) {
  function onKey(e, i) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    onChange(tabs[n].id);
    document.getElementById(`tab-${tabs[n].id}`)?.focus();
  }
  return (
    <div role="tablist" className="mb-6 flex gap-1 border-b border-line">
      {tabs.map((t, i) => {
        const on = t.id === value;
        return (
          <button
            key={t.id} id={`tab-${t.id}`} role="tab" aria-selected={on} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}
            className={`-mb-px border-b-2 px-4 py-3 text-[15px] font-semibold transition-colors
              ${on ? 'border-ink-900 text-ink-900' : 'border-transparent text-muted hover:text-body'}`}
          >
            {t.label}
            {t.count > 0 && (
              <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-ink-950">{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}