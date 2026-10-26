import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Download } from 'lucide-react';
import { downloadFile } from '../api/client';
import { useFetch } from '../hooks/useFetch';
import PageHeader from '../components/PageHeader';
import Tabs from '../components/Tabs';
import Banner from '../components/Banner';
import ShiftTag from '../components/ShiftTag';
import DateRange, { rangeProblem } from '../components/DateRange';
import { fmtDate, fmtDateLong, fmtHours, fmtTime, LEAVE_LABEL } from '../utils/format';
import { addDays, todayISO } from '../utils/dates';

const TABS = [
  { id: 'staffing', label: 'Staffing' },
  { id: 'attendance', label: 'Attendance summary' },
  { id: 'missing', label: 'Missing attendance' },
  { id: 'requests', label: 'Requests' },
];

function Toolbar({ children }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;
}

function DownloadButton({ path, disabled, onError }) {
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    onError('');
    try { await downloadFile(path); } catch (e) { onError(e.message); } finally { setBusy(false); }
  }
  return (
    <button className="btn btn-ghost" disabled={disabled || busy} onClick={go}>
      <Download size={17} /> {busy ? 'Preparing...' : 'Download CSV'}
    </button>
  );
}

function DeptSelect({ value, onChange, departments, id }) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">Department</label>
      <select id={id} className="field w-auto py-2" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All departments</option>
        {departments.map((d) => <option key={d.dept_id} value={d.dept_id}>{d.name}</option>)}
      </select>
    </div>
  );
}

function StatStrip({ items }) {
  return (
    <dl className="panel mb-5 grid grid-cols-2 sm:grid-cols-4 sm:divide-x sm:divide-line">
      {items.map(([label, value, bad]) => (
        <div key={label} className="px-5 py-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className={`mt-0.5 font-display text-3xl font-semibold tabular-nums ${bad ? 'text-danger' : 'text-ink-900'}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Empty({ title, text, good }) {
  return (
    <div className="panel px-6 py-14 text-center">
      {good && (
        <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-ok-soft text-ok"><Check size={24} /></span>
      )}
      <p className="text-lg font-semibold text-ink-900">{title}</p>
      <p className="mt-1 text-muted">{text}</p>
    </div>
  );
}

const Problem = ({ text }) => (text ? <p role="alert" className="mb-4 text-sm font-medium text-danger">{text}</p> : null);

/* ---------- Staffing ---------- */
function Staffing({ range, setRange, onError }) {
  const [onlyGaps, setOnlyGaps] = useState(false);
  const problem = rangeProblem(range.from, range.to);
  const q = `from=${range.from}&to=${range.to}`;
  const { data, error, loading } = useFetch(problem ? null : `/reports/staffing?${q}`);

  const view = useMemo(() => {
    if (!data) return null;
    const shifts = [...new Set(data.map((r) => r.shift))];
    const byDate = new Map();
    for (const r of data) {
      if (!byDate.has(r.date)) byDate.set(r.date, {});
      byDate.get(r.date)[r.shift] = r;
    }
    const gaps = data.filter((r) => r.status === 'UNDERSTAFFED').length;
    const dates = [...byDate.keys()].filter(
      (d) => !onlyGaps || shifts.some((s) => byDate.get(d)[s]?.status === 'UNDERSTAFFED')
    );
    return { shifts, byDate, dates, gaps, total: data.length };
  }, [data, onlyGaps]);

  const csv = `/reports/staffing?${q}&format=csv${onlyGaps ? '&onlyUnderstaffed=1' : ''}`;

  return (
    <>
      <Toolbar>
        <DateRange id="st" value={range} onChange={setRange} />
        <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm font-medium text-body">
          <input type="checkbox" className="h-4 w-4 accent-[var(--color-ink-900)]" checked={onlyGaps}
                 onChange={(e) => setOnlyGaps(e.target.checked)} />
          Only days with gaps
        </label>
        <div className="ml-auto"><DownloadButton path={csv} disabled={Boolean(problem)} onError={onError} /></div>
      </Toolbar>
      <Problem text={problem} />
      {error && <Banner kind="error">{error}</Banner>}
      {!view && !error && !problem && <div className="skeleton h-72" />}

      {view && !problem && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            {view.gaps === 0
              ? 'Every shift in this period meets its minimum staffing.'
              : <><span className="font-semibold text-danger">{view.gaps}</span> of {view.total} shifts are below minimum staffing.</>}
          </p>
          {view.dates.length === 0 ? (
            <Empty good title="No gaps in this period" text="Every shift has at least its minimum number of people." />
          ) : (
            <div className="panel overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="px-5 py-3 text-sm font-semibold text-muted">Date</th>
                      {view.shifts.map((s) => <th key={s} scope="col" className="px-3 py-3"><ShiftTag name={s} /></th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {view.dates.map((d) => (
                      <tr key={d}>
                        <th scope="row" className="px-5 py-2.5 text-[15px] font-medium text-body">{fmtDate(d)}</th>
                        {view.shifts.map((s) => {
                          const c = view.byDate.get(d)[s];
                          if (!c) return <td key={s} className="px-3 py-2.5 text-muted">None</td>;
                          const gap = c.shortfall > 0;
                          return (
                            <td key={s} className={`px-3 py-2.5 ${gap ? 'bg-danger-soft' : ''}`}>
                              <span className={`font-semibold tabular-nums ${gap ? 'text-danger' : 'text-ok'}`}>{c.assigned}</span>
                              <span className="tabular-nums text-muted"> of {c.required}</span>
                              {gap && <span className="block text-xs font-medium text-danger">{c.shortfall} more needed</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Attendance summary ---------- */
function RateCell({ rate }) {
  if (rate == null) return <span className="text-muted">None</span>;
  const tone = rate >= 95 ? 'var(--color-ok)' : rate >= 80 ? 'var(--color-warn)' : 'var(--color-danger)';
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-11 font-semibold tabular-nums">{rate}%</span>
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-100">
        <span className="block h-full rounded-full" style={{ width: `${rate}%`, background: tone }} />
      </span>
    </div>
  );
}

function AttendanceSummary({ range, setRange, deptId, setDeptId, departments, onError }) {
  const problem = rangeProblem(range.from, range.to);
  const q = `from=${range.from}&to=${range.to}${deptId ? `&deptId=${deptId}` : ''}`;
  const { data, error, loading } = useFetch(problem ? null : `/reports/attendance-summary?${q}`);

  const totals = useMemo(() => {
    const t = { scheduled: 0, attended: 0, late: 0, missing: 0, hours: 0 };
    for (const r of data || []) {
      t.scheduled += r.scheduled; t.attended += r.attended; t.late += r.late; t.missing += r.missing; t.hours += r.hoursWorked;
    }
    t.rate = t.scheduled ? Math.round((t.attended / t.scheduled) * 100) : null;
    return t;
  }, [data]);

  return (
    <>
      <Toolbar>
        <DateRange id="as" value={range} onChange={setRange} max={todayISO()} />
        <DeptSelect id="as-dept" value={deptId} onChange={setDeptId} departments={departments} />
        <div className="ml-auto"><DownloadButton path={`/reports/attendance-summary?${q}&format=csv`} disabled={Boolean(problem)} onError={onError} /></div>
      </Toolbar>
      <Problem text={problem} />
      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && !problem && <div className="skeleton h-72" />}

      {data && !problem && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {data.length === 0 ? (
            <Empty title="No completed shifts in this period" text="Shifts appear here once they have started. Try an earlier date range." />
          ) : (
            <>
              <StatStrip items={[
                ['Attendance rate', totals.rate == null ? 'None' : `${totals.rate}%`],
                ['Late arrivals', totals.late],
                ['Missing shifts', totals.missing, totals.missing > 0],
                ['Hours worked', fmtHours(totals.hours)],
              ]} />
              <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line text-sm text-muted">
                        <th scope="col" className="px-5 py-3 font-semibold">Employee</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Scheduled</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Attended</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Late</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Missing</th>
                        <th scope="col" className="px-3 py-3 font-semibold">No clock-out</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Hours</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.map((r) => (
                        <tr key={r.emp_id}>
                          <td className="px-5 py-3">
                            <p className="font-semibold text-body">{r.employee}</p>
                            <p className="text-sm text-muted">{r.department}</p>
                          </td>
                          <td className="px-3 py-3 tabular-nums">{r.scheduled}</td>
                          <td className="px-3 py-3 tabular-nums">{r.attended}</td>
                          <td className={`px-3 py-3 tabular-nums ${r.late ? 'font-semibold text-warn' : 'text-muted'}`}>{r.late}</td>
                          <td className={`px-3 py-3 tabular-nums ${r.missing ? 'font-semibold text-danger' : 'text-muted'}`}>{r.missing}</td>
                          <td className={`px-3 py-3 tabular-nums ${r.noClockOut ? 'font-semibold text-warn' : 'text-muted'}`}>{r.noClockOut}</td>
                          <td className="px-3 py-3 tabular-nums">{fmtHours(r.hoursWorked)}</td>
                          <td className="px-5 py-3"><RateCell rate={r.attendanceRate} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted">
                Counts only shifts that have started. Attendance is the share of those shifts with a clock-in.
              </p>
            </>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Missing attendance ---------- */
function Missing({ range, setRange, deptId, setDeptId, departments, onError }) {
  const problem = rangeProblem(range.from, range.to);
  const q = `from=${range.from}&to=${range.to}${deptId ? `&deptId=${deptId}` : ''}`;
  const { data, error, loading } = useFetch(problem ? null : `/reports/missing-attendance?${q}`);

  return (
    <>
      <Toolbar>
        <DateRange id="ms" value={range} onChange={setRange} max={todayISO()} />
        <DeptSelect id="ms-dept" value={deptId} onChange={setDeptId} departments={departments} />
        <div className="ml-auto"><DownloadButton path={`/reports/missing-attendance?${q}&format=csv`} disabled={Boolean(problem)} onError={onError} /></div>
      </Toolbar>
      <Problem text={problem} />
      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && !problem && <div className="skeleton h-60" />}

      {data && !problem && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {data.length === 0 ? (
            <Empty good title="No missing attendance" text="Every shift that has ended in this period has a clock-in." />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted" aria-live="polite">
                <span className="font-semibold text-danger">{data.length}</span> {data.length === 1 ? 'shift ended' : 'shifts ended'} with no clock-in.{' '}
                Supervisors can record these on the <Link to="/attendance" className="font-semibold text-ink-700 underline">Attendance page</Link>.
              </p>
              <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line text-sm text-muted">
                        <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Employee</th>
                        <th scope="col" className="px-3 py-3 font-semibold">Shift</th>
                        <th scope="col" className="px-5 py-3 font-semibold">Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.map((r) => (
                        <tr key={r.roster_id}>
                          <td className="px-5 py-3 text-[15px] font-medium">{fmtDate(r.date)}</td>
                          <td className="px-3 py-3">
                            <p className="font-semibold text-body">{r.employee}</p>
                            <p className="text-sm text-muted">{r.department}</p>
                          </td>
                          <td className="px-3 py-3"><ShiftTag name={r.shift} /></td>
                          <td className="px-5 py-3 text-[15px] tabular-nums text-muted">{fmtTime(r.start)} to {fmtTime(r.end)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Requests ---------- */
function CountRow({ label, c }) {
  return (
    <tr>
      <th scope="row" className="px-5 py-4 text-left text-[15px] font-semibold text-body">{label}</th>
      {['PENDING', 'APPROVED', 'REJECTED'].map((k) => (
        <td key={k} className="px-3 py-4 text-center font-display text-3xl font-semibold tabular-nums text-ink-900">{c[k]}</td>
      ))}
    </tr>
  );
}

function Requests({ range, setRange }) {
  const problem = rangeProblem(range.from, range.to);
  const { data, error, loading } = useFetch(problem ? null : `/reports/requests-summary?from=${range.from}&to=${range.to}`);

  return (
    <>
      <Toolbar><DateRange id="rq" value={range} onChange={setRange} max={todayISO()} /></Toolbar>
      <Problem text={problem} />
      {error && <Banner kind="error">{error}</Banner>}
      {!data && !error && !problem && <div className="skeleton h-60" />}

      {data && !problem && (
        <div className={`space-y-6 ${loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          <section className="panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-xl font-semibold text-ink-900">Requests made in this period</h2>
              <p className="mt-0.5 text-sm text-muted">By the date they were submitted, with their current status.</p>
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th scope="col" className="px-5 py-2.5 text-left font-semibold"><span className="sr-only">Type</span></th>
                  <th scope="col" className="px-3 py-2.5 text-center font-semibold">Pending</th>
                  <th scope="col" className="px-3 py-2.5 text-center font-semibold">Approved</th>
                  <th scope="col" className="px-3 py-2.5 text-center font-semibold">Rejected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <CountRow label="Leave" c={data.leave} />
                <CountRow label="Shift swaps" c={data.swaps} />
              </tbody>
            </table>
          </section>

          <section className="panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-xl font-semibold text-ink-900">On approved leave today</h2>
            </div>
            {data.onLeaveToday.length === 0 ? (
              <p className="px-5 py-8 text-center text-muted">Nobody is on approved leave today.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.onLeaveToday.map((p) => (
                  <li key={p.emp_id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                    <div>
                      <p className="font-semibold text-body">{p.employee}</p>
                      <p className="text-sm text-muted">{p.department}</p>
                    </div>
                    <p className="text-sm tabular-nums text-muted">
                      {LEAVE_LABEL[p.leave_type]}, until {fmtDateLong(p.to_date)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}

/* ---------- Page ---------- */
export default function Reports() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'staffing';
  const today = todayISO();

  const [staffRange, setStaffRange] = useState({ from: today, to: addDays(today, 13) });
  const [attRange, setAttRange] = useState({ from: addDays(today, -29), to: today });
  const [missRange, setMissRange] = useState({ from: addDays(today, -6), to: today });
  const [reqRange, setReqRange] = useState({ from: addDays(today, -29), to: today });
  const [deptId, setDeptId] = useState('');
  const [downloadError, setDownloadError] = useState('');

  const { data: departments } = useFetch('/departments');
  const depts = departments || [];

  return (
    <>
      <PageHeader title="Reports" subtitle="Staffing, attendance and request summaries. Tables can be downloaded as CSV for Excel." />
      <Tabs tabs={TABS} value={tab} onChange={(id) => { setDownloadError(''); setParams({ tab: id }); }} />
      {downloadError && <Banner kind="error">{downloadError}</Banner>}

      <div role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'staffing' && <Staffing range={staffRange} setRange={setStaffRange} onError={setDownloadError} />}
        {tab === 'attendance' && (
          <AttendanceSummary range={attRange} setRange={setAttRange} deptId={deptId} setDeptId={setDeptId}
                             departments={depts} onError={setDownloadError} />
        )}
        {tab === 'missing' && (
          <Missing range={missRange} setRange={setMissRange} deptId={deptId} setDeptId={setDeptId}
                   departments={depts} onError={setDownloadError} />
        )}
        {tab === 'requests' && <Requests range={reqRange} setRange={setReqRange} />}
      </div>
    </>
  );
}