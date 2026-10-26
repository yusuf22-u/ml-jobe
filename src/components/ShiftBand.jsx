import { useEffect, useState } from 'react';

export const SHIFT_META = {
  Morning:   { color: 'var(--color-morning)',   soft: 'var(--color-morning-soft)',   range: '06:00 to 14:00' },
  Afternoon: { color: 'var(--color-afternoon)', soft: 'var(--color-afternoon-soft)', range: '14:00 to 22:00' },
  Night:     { color: 'var(--color-night)',     soft: 'var(--color-night-soft)',     range: '22:00 to 06:00' },
};

const FALLBACK_META = { color: 'var(--color-ink-700)', soft: 'var(--color-ink-100)', range: '' };
export const shiftMeta = (name) => SHIFT_META[name] || FALLBACK_META;
// [shift, startHour, endHour]. Night wraps midnight, so it appears twice.
const SEGMENTS = [
  ['Night', 0, 6],
  ['Morning', 6, 14],
  ['Afternoon', 14, 22],
  ['Night', 22, 24],
];

export function currentShiftName(d = new Date()) {
  const h = d.getHours();
  return h >= 6 && h < 14 ? 'Morning' : h >= 14 && h < 22 ? 'Afternoon' : 'Night';
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * tone: 'dark' (on navy) or 'light' (on white)
 * staffing: optional [{ shift, required, assigned, status }] shown under the band
 */
export default function ShiftBand({ tone = 'light', staffing }) {
  const now = useNow();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const dark = tone === 'dark';
  const minutes = now.getHours() * 60 + now.getMinutes();
  const pct = (minutes / 1440) * 100;
  const active = currentShiftName(now);
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <div>
      <div className="mb-4 flex items-baseline gap-3">
        <span className={`font-display text-4xl font-semibold tabular-nums ${dark ? 'text-white' : 'text-ink-900'}`}>
          {time}
        </span>
        <span className={`text-[15px] ${dark ? 'text-ink-100/80' : 'text-muted'}`}>
          {active} shift is on duty
        </span>
      </div>

      <div className="relative">
        <div
          className="relative h-12 overflow-hidden rounded-md"
          role="img"
          aria-label={`24-hour shift timeline. Currently the ${active} shift, ${time}.`}
        >
          {SEGMENTS.map(([name, from, to], i) => {
            const isActive = name === active;
            return (
              <div
                key={i}
                className="absolute inset-y-0 flex items-center px-3 text-sm font-semibold text-white"
                style={{
                  left: `${(from / 24) * 100}%`,
                  width: `${((to - from) / 24) * 100}%`,
                  background: SHIFT_META[name].color,
                  opacity: isActive ? 1 : dark ? 0.4 : 0.35,
                  borderRight: i < SEGMENTS.length - 1 ? '2px solid rgb(255 255 255 / 0.5)' : undefined,
                }}
              >
                {to - from >= 6 ? name : ''}
              </div>
            );
          })}
        </div>

        {/* Live time marker */}
        <div
          className="band-marker pointer-events-none absolute -top-2 -bottom-2 w-0.5 -translate-x-1/2"
          style={{ left: ready ? `${pct}%` : '0%', background: dark ? '#fff' : 'var(--color-ink-900)' }}
        >
          <span
            className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
            style={{ background: dark ? '#fff' : 'var(--color-ink-900)' }}
          />
        </div>
      </div>

      <div className={`mt-2.5 flex justify-between text-xs tabular-nums ${dark ? 'text-ink-100/60' : 'text-muted'}`}>
        {['00:00', '06:00', '12:00', '18:00', '24:00'].map((t) => <span key={t}>{t}</span>)}
      </div>

      {staffing && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {staffing.map((s) => {
            const short = Math.max(0, s.required - s.assigned);
            return (
              <div
                key={s.shift}
                className="border-l-[3px] pl-3.5"
                style={{ borderColor: SHIFT_META[s.shift]?.color }}
              >
                <p className="text-sm font-semibold text-body">{s.shift}</p>
                <p className="mt-0.5 font-display text-2xl font-semibold tabular-nums text-ink-900">
                  {s.assigned}
                  <span className="text-base font-medium text-muted"> of {s.required} on roster</span>
                </p>
                <p className={`mt-0.5 text-sm ${short ? 'font-semibold text-danger' : 'text-ok'}`}>
                  {short ? `${short} more needed` : 'Fully staffed'}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}