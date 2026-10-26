import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from './Modal';
import Field from './Field';
import ShiftTag from './ShiftTag';
import { api } from '../api/client';
import { fmtDate, fmtTime, timeOf } from '../utils/format';

const dtLocal = (s) => (s ? s.replace(' ', 'T').slice(0, 16) : '');

export default function ManualAttendanceDialog({ row, onClose, onDone }) {
  const [cin, setCin] = useState(row.clock_in ? dtLocal(row.clock_in) : `${row.roster_date}T${fmtTime(row.start_time)}`);
  const [cout, setCout] = useState(dtLocal(row.clock_out));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const maxNow = new Date().toISOString().slice(0, 16); // server compares in UTC
  const name = `${row.first_name} ${row.last_name}`;
  const editing = Boolean(row.clock_in);

  async function submit(e) {
    e.preventDefault();
    setProblem('');
    const errs = {};
    if (!cin) errs.cin = 'Enter the clock-in time.';
    else if (cin > maxNow) errs.cin = 'Clock-in cannot be in the future.';
    if (cout) {
      if (cout > maxNow) errs.cout = 'Clock-out cannot be in the future.';
      else if (cin && cout <= cin) errs.cout = 'Clock-out must be after clock-in.';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      await api('/attendance/manual', {
        method: 'PUT',
        body: { rosterId: row.roster_id, clockIn: cin, clockOut: cout || undefined },
      });
      onDone(`Attendance ${editing ? 'updated' : 'recorded'} for ${name}`);
    } catch (err) {
      setProblem(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'Correct attendance' : 'Record attendance'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="space-y-5 px-5 py-5">
          <div>
            <p className="text-lg font-semibold text-ink-900">{name}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm text-muted">
              <ShiftTag name={row.shift_name} />
              <span className="tabular-nums">
                {fmtDate(row.roster_date)}, {fmtTime(row.start_time)} to {fmtTime(row.end_time)}
              </span>
            </p>
            {editing && (
              <p className="mt-2 text-sm text-muted tabular-nums">
                Currently: in {timeOf(row.clock_in)}, out {row.clock_out ? timeOf(row.clock_out) : 'not recorded'}.
              </p>
            )}
          </div>

          {problem && (
            <div role="alert" className="flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
              <TriangleAlert size={17} className="mt-px shrink-0" /> <p>{problem}</p>
            </div>
          )}

          <Field id="ma-in" label="Clock-in time" error={errors.cin}>
            <input id="ma-in" type="datetime-local" className="field" max={maxNow} value={cin}
                   onChange={(e) => setCin(e.target.value)} autoFocus />
          </Field>
          <Field id="ma-out" label="Clock-out time (optional)" error={errors.cout}
                 hint="Leave blank if the employee is still on shift. Times are Gambia time (GMT).">
            <input id="ma-out" type="datetime-local" className="field" max={maxNow} value={cout}
                   onChange={(e) => setCout(e.target.value)} />
          </Field>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line bg-surface px-5 py-4">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save attendance'}
          </button>
        </div>
      </form>
    </Modal>
  );
}