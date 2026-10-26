import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import ShiftBand from '../components/ShiftBand';
import ShiftTag from '../components/ShiftTag';
import { fmtDate, fmtTime, greeting, todayLong } from '../utils/format';

function Skeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-56" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="skeleton h-64 lg:col-span-2" />
        <div className="skeleton h-64" />
      </div>
    </div>
  );
}

function AttentionRow({ count, label, to, urgent }) {
  const clear = count === 0;
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface"
    >
      <span
        className={`w-10 text-center font-display text-3xl font-semibold tabular-nums
          ${clear ? 'text-muted/50' : urgent ? 'text-danger' : 'text-ink-900'}`}
      >
        {count}
      </span>
      <span className={`flex-1 text-[15px] ${clear ? 'text-muted' : 'font-medium text-body'}`}>
        {label}
      </span>
      <ChevronRight size={18} className="text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function ManagementView({ d }) {
  const understaffed = d.todayStaffing.filter((s) => s.status === 'UNDERSTAFFED').length;
  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-8">
        <h2 className="mb-6 text-xl font-semibold text-ink-900">Today's shifts</h2>
        <ShiftBand tone="light" staffing={d.todayStaffing} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="panel overflow-hidden lg:col-span-2">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-xl font-semibold text-ink-900">Needs attention</h2>
          </div>
          <div className="divide-y divide-line">
            <AttentionRow count={understaffed} to="/roster" urgent
              label={understaffed === 1 ? 'Shift understaffed today' : 'Shifts understaffed today'} />
            <AttentionRow count={d.pendingLeave} to="/leave"
              label={d.pendingLeave === 1 ? 'Leave request waiting for approval' : 'Leave requests waiting for approval'} />
            <AttentionRow count={d.pendingSwaps} to="/swaps"
              label={d.pendingSwaps === 1 ? 'Shift swap waiting for approval' : 'Shift swaps waiting for approval'} />
            <AttentionRow count={d.missingAttendanceLast7Days} to="/reports?tab=missing" urgent   
              label="Shifts with no clock-in in the last 7 days" />
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="text-xl font-semibold text-ink-900">Workforce today</h2>
          <dl className="mt-5 space-y-5">
            <div>
              <dt className="text-sm text-muted">Active employees</dt>
              <dd className="font-display text-4xl font-semibold tabular-nums text-ink-900">{d.activeEmployees}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">On approved leave</dt>
              <dd className="font-display text-4xl font-semibold tabular-nums text-ink-900">{d.onLeaveToday}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

function EmployeeView({ d }) {
  const { allowance, used, remaining } = d.leaveBalance;
  const pct = Math.min(100, Math.round((used / allowance) * 100));
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="panel overflow-hidden lg:col-span-2">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-xl font-semibold text-ink-900">Your next shifts</h2>
        </div>
        {d.nextShifts.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted">
            You have no upcoming shifts. They will appear here once your supervisor publishes the roster.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {d.nextShifts.map((s) => (
              <li key={s.roster_id} className="flex items-center gap-4 px-5 py-4">
                <div className="w-28">
                  <p className="font-semibold text-body">{fmtDate(s.roster_date)}</p>
                </div>
                <ShiftTag name={s.shift_name} />
                <p className="ml-auto text-sm tabular-nums text-muted">
                  {fmtTime(s.start_time)} to {fmtTime(s.end_time)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-6">
        <section className="panel p-5">
          <h2 className="text-xl font-semibold text-ink-900">Annual leave</h2>
          <p className="mt-4 font-display text-4xl font-semibold tabular-nums text-ink-900">
            {remaining}
            <span className="text-base font-medium text-muted"> days left</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100">
            <div className="h-full rounded-full bg-ink-700" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">{used} of {allowance} days used or requested this year</p>
        </section>

        <section className="panel divide-y divide-line">
          <Link to="/leave" className="flex items-center justify-between px-5 py-4 hover:bg-surface">
            <span className="text-[15px]">Leave requests pending</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-ink-900">{d.pendingLeave}</span>
          </Link>
          <Link to="/swaps" className="flex items-center justify-between px-5 py-4 hover:bg-surface">
            <span className="text-[15px]">Shift swaps pending</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-ink-900">{d.pendingSwaps}</span>
          </Link>
        </section>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    api('/dashboard', { signal: ctrl.signal })
      .then(setData)
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); });
    return () => ctrl.abort();
  }, []);

  return (
    <>
      <PageHeader title={`${greeting()}, ${user.name.split(' ')[0]}`} subtitle={todayLong()} />
      {error && (
        <div role="alert" className="flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-danger">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}
      {!data && !error && <Skeleton />}
      {data?.view === 'MANAGEMENT' && <ManagementView d={data} />}
      {data?.view === 'EMPLOYEE' && <EmployeeView d={data} />}
    </>
  );
}