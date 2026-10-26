import { useEffect, useMemo, useState } from 'react';
import { Check, Search, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import ClockCard from '../components/ClockCard';
import ShiftTag from '../components/ShiftTag';
import AttendanceStatus, { STATUS_LABEL } from '../components/AttendanceStatus';
import ManualAttendanceDialog from '../components/ManualAttendanceDialog';
import { fmtDate, fmtHours, timeOf } from '../utils/format';
import { addDays, todayISO } from '../utils/dates';

const MANAGEMENT = ['SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];
const CHIP_ORDER = ['PRESENT', 'LATE', 'MISSING', 'NO_CLOCK_OUT', 'NOT_CLOCKED_IN', 'UPCOMING'];

export default function Attendance() {
  const { user } = useAuth();
  const isMgmt = MANAGEMENT.includes(user.role);
  const canEdit = user.role === 'SUPERVISOR';
  const today = todayISO();

  const [from, setFrom] = useState(addDays(today, isMgmt ? -6 : -29));
  const [to, setTo] = useState(today);
  const [deptId, setDeptId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [departments, setDepartments] = useState([]);
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  const span = from && to ? (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000 : 0;
  const rangeError = !from || !to
    ? 'Choose both dates.'
    : to < from ? 'The end date cannot be before the start date.'
    : span > 62 ? 'Choose a range of 62 days or less.' : '';

  useEffect(() => {
    if (!isMgmt) return;
    api('/departments').then(setDepartments).catch(() => {});
  }, [isMgmt]);

  useEffect(() => {
    if (rangeError) return;
    const ctrl = new AbortController();
    setLoading(true);
    const path = isMgmt
      ? `/attendance?from=${from}&to=${to}${deptId ? `&deptId=${deptId}` : ''}`
      : `/attendance/mine?from=${from}&to=${to}`;
    api(path, { signal: ctrl.signal })
      .then((r) => { setRows(r); setError(''); setLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => ctrl.abort();
  }, [from, to, deptId, isMgmt, reload, rangeError]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  const counts = useMemo(() => {
    const c = {};
    for (const r of rows || []) c[r.status] = (c[r.status] || 0) + 1;
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows || [])
      .filter((r) => statusFilter === 'ALL' || r.status === statusFilter)
      .filter((r) => !q || `${r.first_name || ''} ${r.last_name || ''}`.toLowerCase().includes(q))
      .sort((a, b) =>
        b.roster_date.localeCompare(a.roster_date) ||
        a.start_time.localeCompare(b.start_time) ||
        (a.last_name || '').localeCompare(b.last_name || ''));
  }, [rows, statusFilter, search]);

  function done(message) {
    setDialog(null);
    setNotice(message);
    setReload((n) => n + 1);
  }

  const hasFilters = search || deptId || statusFilter !== 'ALL';
  const clearFilters = () => { setSearch(''); setDeptId(''); setStatusFilter('ALL'); };

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle={isMgmt ? 'Clock in and out, and review attendance across the plant.' : 'Clock in and out of your shifts and see your recent history.'}
      />

      <ClockCard onChange={() => setReload((n) => n + 1)} />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <h2 className="mr-auto text-xl font-semibold text-ink-900">{isMgmt ? 'Attendance records' : 'Your attendance'}</h2>
        <div>
          <label htmlFor="att-from" className="mb-1 block text-xs font-semibold text-muted">From</label>
          <input id="att-from" type="date" className="field w-auto py-2" max={today} value={from}
                 onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="att-to" className="mb-1 block text-xs font-semibold text-muted">To</label>
          <input id="att-to" type="date" className="field w-auto py-2" max={today} value={to}
                 onChange={(e) => setTo(e.target.value)} />
        </div>
        {isMgmt && (
          <>
            <div>
              <label htmlFor="att-dept" className="sr-only">Department</label>
              <select id="att-dept" className="field w-auto py-2" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                <option value="">All departments</option>
                {departments.map((d) => <option key={d.dept_id} value={d.dept_id}>{d.name}</option>)}
              </select>
            </div>
            <div className="relative">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <label htmlFor="att-search" className="sr-only">Search by name</label>
              <input id="att-search" className="field w-48 py-2 pl-9" placeholder="Search by name"
                     value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
            </div>
          </>
        )}
      </div>

      {rangeError && <p role="alert" className="mb-4 text-sm font-medium text-danger">{rangeError}</p>}

      {isMgmt && rows && rows.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {['ALL', ...CHIP_ORDER]
            .filter((k) => k === 'ALL' || counts[k] || k === statusFilter)
            .map((k) => {
              const n = k === 'ALL' ? rows.length : counts[k] || 0;
              const on = statusFilter === k;
              return (
                <button
                  key={k} type="button" aria-pressed={on}
                  onClick={() => setStatusFilter(k)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors
                    ${on ? 'border-ink-900 bg-ink-900 text-white' : 'border-line bg-white text-body hover:bg-surface'}`}
                >
                  {k === 'ALL' ? 'All' : STATUS_LABEL[k]} <span className={on ? 'text-white/70' : 'text-muted'}>{n}</span>
                </button>
              );
            })}
        </div>
      )}

      {notice && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-ok/30 bg-ok-soft px-4 py-3 text-sm font-medium text-body">
          <Check size={17} className="text-ok" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-danger">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" /> <p>{error}</p>
        </div>
      )}

      {!rows && !error && !rangeError && <div className="skeleton h-72" />}

      {rows && !rangeError && shown.length === 0 && (
        <div className="panel px-6 py-14 text-center">
          <p className="text-lg font-semibold text-ink-900">
            {hasFilters ? 'No records match your filters' : 'No shifts in this period'}
          </p>
          <p className="mt-1 text-muted">
            {hasFilters ? 'Try a different status or clear the filters.' : 'Attendance appears here once shifts are on the roster.'}
          </p>
          {hasFilters && <button className="btn btn-ghost mt-5" onClick={clearFilters}>Clear filters</button>}
        </div>
      )}

      {rows && !rangeError && shown.length > 0 && (
        <div className="panel overflow-hidden">
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[800px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                  {isMgmt && <th scope="col" className="px-3 py-3 font-semibold">Employee</th>}
                  <th scope="col" className="px-3 py-3 font-semibold">Shift</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Clock in</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Clock out</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Hours</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                  {canEdit && <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.roster_id}>
                    <td className="px-5 py-3 text-[15px] font-medium">{fmtDate(r.roster_date)}</td>
                    {isMgmt && (
                      <td className="px-3 py-3">
                        <p className="font-semibold text-body">{r.first_name} {r.last_name}</p>
                        <p className="text-sm text-muted">{r.department}</p>
                      </td>
                    )}
                    <td className="px-3 py-3"><ShiftTag name={r.shift_name} /></td>
                    <td className="px-3 py-3 text-[15px] tabular-nums">
                      {r.clock_in ? timeOf(r.clock_in) : <span className="text-muted">None</span>}
                      {r.method === 'MANUAL' && (
                        <span className="block text-xs text-muted" title="Recorded by a supervisor">Manual entry</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[15px] tabular-nums">
                      {r.clock_out ? timeOf(r.clock_out) : <span className="text-muted">None</span>}
                      {r.clock_out && r.clock_out.slice(0, 10) !== r.roster_date && (
                        <span className="block text-xs text-muted">next day</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[15px] tabular-nums">
                      {r.workedHours != null ? fmtHours(r.workedHours) : <span className="text-muted">None</span>}
                    </td>
                    <td className="px-3 py-3"><AttendanceStatus status={r.status} lateMinutes={r.lateMinutes} /></td>
                    {canEdit && (
                      <td className="px-5 py-3 text-right">
                        {r.status !== 'UPCOMING' && (
                          <button
                            className="btn btn-ghost px-3 py-1.5"
                            aria-label={`${r.clock_in ? 'Correct' : 'Record'} attendance for ${r.first_name} ${r.last_name}, ${fmtDate(r.roster_date)}`}
                            onClick={() => setDialog(r)}
                          >
                            {r.clock_in ? 'Correct' : 'Record'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dialog && <ManualAttendanceDialog row={dialog} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}