import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Plus, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import ShiftTag from '../components/ShiftTag';
import AssignDialog from '../components/AssignDialog';
import { shiftMeta } from '../components/ShiftBand';
import { fmtDate, fmtTime } from '../utils/format';
import { addDays, dayParts, isISODate, mondayOf, rangeLabel, todayISO, weekDays } from '../utils/dates';

function Cell({ entry, emp, date, canEdit, past, onOpen }) {
  const who = `${emp.first_name} ${emp.last_name}, ${fmtDate(date)}`;
  const editable = canEdit && !past;

  if (entry?.status === 'CANCELLED') {
    return (
      <div
        className="rounded-md border border-dashed border-line px-2.5 py-2 text-xs text-muted"
        title="This shift was cancelled because of approved leave"
      >
        On leave
      </div>
    );
  }

  if (entry) {
    const m = shiftMeta(entry.shift_name);
    const style = { background: m.soft, borderColor: m.color };
    const inner = (
      <>
        <span className="flex items-center gap-1 text-[13px] font-semibold text-body">
          {entry.shift_name}
          {entry.status === 'COMPLETED' && <Check size={13} className="text-ok" aria-label="Completed" />}
        </span>
        <span className="block text-[11px] tabular-nums text-muted">
          {fmtTime(entry.start_time)}-{fmtTime(entry.end_time)}
        </span>
      </>
    );
    const base = 'block w-full rounded-md border-l-[3px] px-2.5 py-1.5 text-left';
    return editable ? (
      <button
        type="button" style={style}
        aria-label={`Change shift for ${who}`}
        onClick={() => onOpen({ emp, date, entry })}
        className={`${base} transition-shadow hover:shadow-[0_0_0_2px_var(--color-ink-700)]`}
      >
        {inner}
      </button>
    ) : (
      <div className={base} style={style}>{inner}</div>
    );
  }

  if (editable) {
    return (
      <button
        type="button"
        aria-label={`Assign shift to ${who}`}
        onClick={() => onOpen({ emp, date })}
        className="group grid h-[46px] w-full place-items-center rounded-md border border-transparent text-xs
                   text-muted/70 hover:border-ink-700/40 hover:bg-white hover:text-ink-900"
      >
        <span className="group-hover:hidden group-focus-visible:hidden">Off</span>
        <span className="hidden items-center gap-1 font-semibold group-hover:flex group-focus-visible:flex">
          <Plus size={14} /> Assign
        </span>
      </button>
    );
  }

  return <div className="grid h-[46px] place-items-center text-xs text-muted/70">Off</div>;
}

export default function Roster() {
  const { user } = useAuth();
  const canEdit = user.role === 'SUPERVISOR';
  const [params, setParams] = useSearchParams();

  const today = todayISO();
  const weekParam = params.get('week');
  const weekStart = mondayOf(isISODate(weekParam) ? weekParam : today);
  const days = useMemo(() => weekDays(weekStart), [weekStart]);

  const [deptId, setDeptId] = useState('');
  const [meta, setMeta] = useState(null);       // { employees, shifts, departments }
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  // Reference data, loaded once
  useEffect(() => {
    Promise.all([api('/employees'), api('/shifts'), api('/departments')])
      .then(([employees, shifts, departments]) => setMeta({ employees, shifts, departments }))
      .catch((e) => setError(e.message));
  }, []);

  // Roster for the visible week (plant-wide, so the coverage footer is always accurate)
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api(`/roster?from=${days[0]}&to=${days[6]}`, { signal: ctrl.signal })
      .then((rows) => { setEntries(rows); setError(''); setLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => ctrl.abort();
  }, [days, reload]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const byCell = useMemo(() => {
    const m = new Map();
    for (const e of entries) m.set(`${e.emp_id}|${e.roster_date}`, e);
    return m;
  }, [entries]);

  const coverage = useMemo(() => {
    if (!meta) return [];
    return meta.shifts.map((s) => ({
      shift: s,
      counts: days.map(
        (d) => entries.filter((e) => e.shift_id === s.shift_id && e.roster_date === d && e.status !== 'CANCELLED').length
      ),
    }));
  }, [meta, entries, days]);

  const visible = useMemo(
    () => (meta ? meta.employees.filter((e) => !deptId || e.dept_id === Number(deptId)) : []),
    [meta, deptId]
  );

  const goWeek = (n) => setParams({ week: addDays(weekStart, n * 7) });
  const goToday = () => setParams({});

  function done(message) {
    setDialog(null);
    setNotice(message);
    setReload((n) => n + 1);
  }

  return (
    <>
      <PageHeader
        title="Duty roster"
        subtitle={canEdit ? 'Select any cell to assign or change a shift.' : 'You can view the roster. Only Shift Supervisors can change it.'}
        action={canEdit && meta && (
          <button className="btn btn-primary" onClick={() => setDialog({ free: true, date: today })}>
            <Plus size={18} /> Assign shift
          </button>
        )}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button className="btn btn-ghost px-2.5" onClick={() => goWeek(-1)} aria-label="Previous week">
            <ChevronLeft size={18} />
          </button>
          <button className="btn btn-ghost" onClick={goToday}>Today</button>
          <button className="btn btn-ghost px-2.5" onClick={() => goWeek(1)} aria-label="Next week">
            <ChevronRight size={18} />
          </button>
        </div>
        <p className="font-display text-xl font-semibold text-ink-900" aria-live="polite">
          {rangeLabel(days[0], days[6])}
        </p>

        <div className="ml-auto">
          <label htmlFor="dept" className="sr-only">Filter by department</label>
          <select id="dept" className="field w-auto py-2" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
            <option value="">All departments</option>
            {meta?.departments.map((d) => <option key={d.dept_id} value={d.dept_id}>{d.name}</option>)}
          </select>
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-ok/30 bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
          <Check size={17} /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-danger">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {!meta && !error && <div className="skeleton h-96" />}

      {meta && visible.length === 0 && (
        <div className="panel px-6 py-16 text-center">
          <p className="text-lg font-semibold text-ink-900">No employees to show</p>
          <p className="mt-1 text-muted">
            {deptId ? 'This department has no active employees.' : 'Register employees first, then build the roster here.'}
          </p>
        </div>
      )}

      {meta && visible.length > 0 && (
        <div className="panel overflow-hidden">
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[880px] border-collapse">
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="sticky left-0 z-10 w-52 bg-white px-4 py-3 text-left text-sm font-semibold text-muted">
                    Employee
                  </th>
                  {days.map((d) => {
                    const p = dayParts(d);
                    const isToday = d === today;
                    return (
                      <th key={d} scope="col" className="px-1.5 py-3 text-center font-normal">
                        <span className="block text-xs text-muted">{p.dow}</span>
                        <span
                          className={`mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-semibold
                            ${isToday ? 'bg-ink-900 text-white' : 'text-body'}`}
                          aria-label={isToday ? `${p.day}, today` : undefined}
                        >
                          {p.day}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {visible.map((emp) => (
                  <tr key={emp.emp_id} className="border-b border-line last:border-0">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-2 text-left font-normal">
                      <span className="block text-[15px] font-semibold text-body">{emp.first_name} {emp.last_name}</span>
                      <span className="block text-xs text-muted">{emp.position}</span>
                    </th>
                    {days.map((d) => (
                      <td key={d} className="px-1.5 py-1.5 align-middle">
                        <Cell
                          entry={byCell.get(`${emp.emp_id}|${d}`)}
                          emp={emp} date={d}
                          canEdit={canEdit} past={d < today}
                          onOpen={setDialog}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>

              <tfoot>
                <tr>
                  <th colSpan={8} scope="colgroup" className="border-t border-line bg-surface px-4 py-2.5 text-left text-sm font-semibold text-ink-900">
                    Plant coverage (assigned of required, all departments)
                  </th>
                </tr>
                {coverage.map(({ shift, counts }) => (
                  <tr key={shift.shift_id} className="border-t border-line bg-surface/60">
                    <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-2 text-left font-normal">
                      <ShiftTag name={shift.shift_name} />
                    </th>
                    {counts.map((n, i) => {
                      const short = n < shift.min_staff;
                      return (
                        <td key={days[i]} className="px-1.5 py-2 text-center text-sm tabular-nums">
                          <span className={short ? 'font-semibold text-danger' : 'font-semibold text-ok'}>{n}</span>
                          <span className="text-muted"> of {shift.min_staff}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <p className="mt-4 text-sm text-muted">
        Off means no shift assigned. On leave means a shift was cancelled by approved leave and may need cover.
      </p>

      {dialog && meta && (
        <AssignDialog
          state={dialog}
          employees={meta.employees}
          shifts={meta.shifts}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
    </>
  );
}