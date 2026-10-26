import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import PageHeader from '../components/PageHeader';
import Banner from '../components/Banner';
import ShiftTag from '../components/ShiftTag';
import { shiftMeta } from '../components/ShiftBand';
import { fmtDate, fmtDateLong, fmtTime, LEAVE_LABEL, shiftHours } from '../utils/format';
import { addMonths, dayParts, isYearMonth, monthGrid, monthLabel, monthOf, todayISO } from '../utils/dates';

const HATCH = { background: 'repeating-linear-gradient(135deg, var(--color-ink-100) 0 6px, #fff 6px 12px)' };

function Chip({ info }) {
  if (info.kind === 'shift') {
    const m = shiftMeta(info.e.shift_name);
    return (
      <div className="rounded-md border-l-[3px] px-2 py-1.5" style={{ background: m.soft, borderColor: m.color }}>
        <p className="flex items-center gap-1 text-[13px] font-semibold text-body">
          {info.e.shift_name}
          {info.e.status === 'COMPLETED' && <Check size={13} className="text-ok" aria-label="Completed" />}
        </p>
        <p className="text-[11px] tabular-nums text-muted">{fmtTime(info.e.start_time)}-{fmtTime(info.e.end_time)}</p>
      </div>
    );
  }
  if (info.kind === 'leave') {
    return <div className="rounded-md border border-line px-2 py-1.5 text-[13px] font-semibold text-body" style={HATCH}>On leave</div>;
  }
  if (info.kind === 'pending') {
    return <div className="rounded-md border border-dashed border-ink-700/50 px-2 py-1.5 text-[13px] font-medium text-muted">Leave requested</div>;
  }
  return (
    <div
      className="rounded-md border border-dashed border-line px-2 py-1.5 text-[13px] text-muted"
      title="This shift was cancelled"
    >
      Shift cancelled
    </div>
  );
}

export default function MyRoster() {
  const [params, setParams] = useSearchParams();
  const today = todayISO();
  const ym = isYearMonth(params.get('month')) ? params.get('month') : monthOf(today);
  const weeks = useMemo(() => monthGrid(ym), [ym]);
  const from = weeks[0][0];
  const to = weeks[weeks.length - 1][6];

  const [entries, setEntries] = useState(null);
  const [leave, setLeave] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/leave/mine').then(setLeave).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api(`/roster/mine?from=${from}&to=${to}`, { signal: ctrl.signal })
      .then((r) => { setEntries(r); setError(''); setLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => ctrl.abort();
  }, [from, to]);

  const byDate = useMemo(() => new Map((entries || []).map((e) => [e.roster_date, e])), [entries]);

  function leaveOn(d) {
    let pending = null;
    for (const l of leave) {
      if (l.from_date <= d && d <= l.to_date) {
        if (l.status === 'APPROVED') return l;
        if (l.status === 'PENDING') pending = l;
      }
    }
    return pending;
  }

  function dayInfo(d) {
    const e = byDate.get(d);
    const l = leaveOn(d);
    if (e && e.status !== 'CANCELLED') return { kind: 'shift', e };
    if (l) return { kind: l.status === 'APPROVED' ? 'leave' : 'pending', l };
    if (e) return { kind: 'cancelled', e };
    return { kind: 'off' };
  }

  const monthShifts = (entries || []).filter((e) => e.roster_date.startsWith(ym) && e.status !== 'CANCELLED');
  const hours = Math.round(monthShifts.reduce((t, e) => t + shiftHours(e.start_time, e.end_time), 0) * 10) / 10;

  const agenda = weeks.flat().filter((d) => d.startsWith(ym)).map((d) => ({ d, info: dayInfo(d) })).filter((x) => x.info.kind !== 'off');

  const go = (n) => setParams({ month: addMonths(ym, n) });

  return (
    <>
      <PageHeader title="My roster" subtitle="Your shifts and leave, one month at a time." />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button className="btn btn-ghost px-2.5" onClick={() => go(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <button className="btn btn-ghost" onClick={() => setParams({})}>Today</button>
          <button className="btn btn-ghost px-2.5" onClick={() => go(1)} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
        <p className="font-display text-xl font-semibold text-ink-900" aria-live="polite">{monthLabel(ym)}</p>
        {entries && (
          <p className="ml-auto text-sm text-muted tabular-nums">
            {monthShifts.length} {monthShifts.length === 1 ? 'shift' : 'shifts'}, {hours} hours scheduled
          </p>
        )}
      </div>

      {error && <Banner kind="error">{error}</Banner>}
      {!entries && !error && <div className="skeleton h-96" />}

      {entries && (
        <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {/* Calendar: tablet and up */}
          <div className="panel hidden overflow-hidden md:block">
            <table className="w-full table-fixed border-collapse">
              <thead>
                <tr className="border-b border-line">
                  {weeks[0].map((d) => (
                    <th key={d} scope="col" className="px-2 py-2.5 text-center text-xs font-semibold text-muted">
                      {dayParts(d).dow}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr key={w[0]} className="[&:last-child>td]:border-b-0">
                    {w.map((d) => {
                      const inMonth = d.startsWith(ym);
                      const info = dayInfo(d);
                      const isToday = d === today;
                      return (
                        <td key={d} className={`h-[104px] border-b border-r border-line p-1.5 align-top last:border-r-0 ${inMonth ? '' : 'bg-surface/70'}`}>
                          <span className="sr-only">{fmtDateLong(d)}: </span>
                          <span
                            aria-hidden
                            className={`mb-1 grid h-6 w-6 place-items-center rounded-full text-[13px] font-semibold
                              ${isToday ? 'bg-ink-900 text-white' : inMonth ? 'text-body' : 'text-muted/60'}`}
                          >
                            {dayParts(d).day}
                          </span>
                          {info.kind !== 'off' && <Chip info={info} />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* List: phones */}
          <div className="md:hidden">
            {agenda.length === 0 ? (
              <div className="panel px-6 py-14 text-center">
                <p className="text-lg font-semibold text-ink-900">Nothing scheduled this month</p>
                <p className="mt-1 text-muted">Your shifts appear here once your supervisor publishes the roster.</p>
              </div>
            ) : (
              <ul className="panel divide-y divide-line overflow-hidden">
                {agenda.map(({ d, info }) => (
                  <li key={d} className={`flex items-center gap-3 px-4 py-3.5 ${d === today ? 'bg-ink-100/50' : ''}`}>
                    <p className="w-24 shrink-0 text-[15px] font-semibold text-body">{fmtDate(d)}</p>
                    {info.kind === 'shift' ? (
                      <>
                        <ShiftTag name={info.e.shift_name} />
                        <p className="ml-auto text-sm tabular-nums text-muted">
                          {fmtTime(info.e.start_time)} to {fmtTime(info.e.end_time)}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-muted">
                        {info.kind === 'leave' && `${LEAVE_LABEL[info.l.leave_type]} (approved)`}
                        {info.kind === 'pending' && 'Leave requested, awaiting approval'}
                        {info.kind === 'cancelled' && 'Shift cancelled'}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            <ShiftTag name="Morning" /><ShiftTag name="Afternoon" /><ShiftTag name="Night" />
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-6 rounded border border-line" style={HATCH} /> Approved leave
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-6 rounded border border-dashed border-ink-700/50" /> Pending or cancelled
            </span>
          </div>
        </div>
      )}
    </>
  );
}