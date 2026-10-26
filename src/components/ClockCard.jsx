import { useCallback, useEffect, useState } from 'react';
import { Check, LogIn, LogOut, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import ShiftTag from './ShiftTag';
import { shiftMeta, useNow } from './ShiftBand';
import { fmtDate, fmtTime, fmtHours, timeOf } from '../utils/format';
import { addDays, todayISO } from '../utils/dates';

const GRACE_MINUTES = 15; // must match the server rule
const HOUR = 3600000;

const utc = (dt) => new Date(dt.replace(' ', 'T') + 'Z');
const shiftStart = (date, start) => new Date(`${date}T${start}Z`);
function shiftEnd(date, start, end) {
  const s = shiftStart(date, start);
  const e = new Date(`${date}T${end}Z`);
  return e <= s ? new Date(e.getTime() + 24 * HOUR) : e;
}

export default function ClockCard({ onChange }) {
  const now = useNow();
  const [cur, setCur] = useState(null);
  const [next, setNext] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const c = await api('/attendance/current');
      setCur(c);
      if (c.state === 'NONE') {
        const from = todayISO();
        const rows = await api(`/roster/mine?from=${from}&to=${addDays(from, 30)}`);
        const nowDate = new Date();
        setNext(
          rows.find((r) => r.status === 'SCHEDULED' && shiftEnd(r.roster_date, r.start_time, r.end_time) > nowDate) || null
        );
      } else {
        setNext(null);
      }
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(kind) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const r = await api(`/attendance/${kind}`, { method: 'POST' });
      setNotice(
        kind === 'clock-out'
          ? 'Clocked out. Thank you.'
          : r.lateMinutes > GRACE_MINUTES
            ? `Clocked in. Recorded ${r.lateMinutes} minutes late.`
            : 'Clocked in. Have a good shift.'
      );
      await load();
      onChange?.();
    } catch (e) {
      setError(e.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!cur && !error) return <div className="skeleton mb-8 h-28" />;

  const accent = cur?.shift ? shiftMeta(cur.shift).color : 'var(--color-line)';
  const live = cur?.state === 'CAN_CLOCK_IN' || cur?.state === 'CAN_CLOCK_OUT';

  let minsAfterStart = 0;
  if (cur?.state === 'CAN_CLOCK_IN') {
    minsAfterStart = Math.round((now - shiftStart(cur.date, cur.start)) / 60000);
  }

  return (
    <section
      className="panel mb-8 overflow-hidden"
      style={live ? { borderLeft: `4px solid ${accent}` } : undefined}
      aria-label="Clock in and out"
    >
      {error && (
        <div role="alert" className="flex gap-2.5 border-b border-danger/20 bg-danger-soft px-6 py-3 text-sm text-danger">
          <TriangleAlert size={17} className="mt-px shrink-0" /> <p>{error}</p>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 border-b border-ok/20 bg-ok-soft px-6 py-3 text-sm font-medium text-body">
          <Check size={17} className="text-ok" /> {notice}
        </div>
      )}

      {cur?.state === 'CAN_CLOCK_IN' && (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5 p-6 sm:p-8">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-semibold text-ink-900">Ready to clock in</h2>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              <ShiftTag name={cur.shift} />
              <span className="tabular-nums text-muted">
                {fmtDate(cur.date)}, {fmtTime(cur.start)} to {fmtTime(cur.end)}
              </span>
            </p>
            <p className={`mt-3 text-sm ${minsAfterStart > GRACE_MINUTES ? 'font-semibold text-warn' : 'text-muted'}`}>
              {minsAfterStart > GRACE_MINUTES
                ? `This shift started ${minsAfterStart} minutes ago. Clocking in now is recorded as late.`
                : minsAfterStart < 0
                  ? `Your shift starts in ${-minsAfterStart} minutes.`
                  : 'You are within the grace period.'}
            </p>
          </div>
          <button className="btn btn-primary w-full px-10 py-4 text-lg sm:w-auto" disabled={busy} onClick={() => act('clock-in')}>
            <LogIn size={22} /> {busy ? 'Clocking in...' : 'Clock in'}
          </button>
        </div>
      )}

      {cur?.state === 'CAN_CLOCK_OUT' && (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5 p-6 sm:p-8">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-semibold text-ink-900">You're on shift</h2>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              <ShiftTag name={cur.shift} />
              <span className="tabular-nums text-muted">
                {fmtTime(cur.start)} to {fmtTime(cur.end)}
              </span>
            </p>
            <p className="mt-3 text-sm text-muted">
              Clocked in at <span className="font-semibold text-body tabular-nums">{timeOf(cur.clockIn)}</span>.
              On duty for{' '}
              <span className="font-semibold text-body tabular-nums">
                {fmtHours(Math.max(0, (now - utc(cur.clockIn)) / HOUR))}
              </span>.
            </p>
          </div>
          <button className="btn btn-primary w-full px-10 py-4 text-lg sm:w-auto" disabled={busy} onClick={() => act('clock-out')}>
            <LogOut size={22} /> {busy ? 'Clocking out...' : 'Clock out'}
          </button>
        </div>
      )}

      {cur?.state === 'DONE' && (
        <div className="flex items-center gap-4 p-6 sm:p-8">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
            <Check size={26} />
          </span>
          <div>
            <h2 className="text-2xl font-semibold text-ink-900">Shift complete</h2>
            <p className="mt-1 text-sm text-muted tabular-nums">
              {cur.shift} shift. In {timeOf(cur.clockIn)}, out {timeOf(cur.clockOut)}.{' '}
              Total {fmtHours((utc(cur.clockOut) - utc(cur.clockIn)) / HOUR)}.
            </p>
          </div>
        </div>
      )}

      {cur?.state === 'NONE' && (
        <div className="p-5 sm:px-8">
          <h2 className="text-lg font-semibold text-ink-900">No shift to clock in to right now</h2>
          <p className="mt-1 text-sm text-muted">
            {next
              ? `Your next shift is ${next.shift_name}, ${fmtDate(next.roster_date)}, ${fmtTime(next.start_time)} to ${fmtTime(next.end_time)}. Clock-in opens 60 minutes before it starts.`
              : 'You have no upcoming shifts on the roster.'}
          </p>
        </div>
      )}
    </section>
  );
}