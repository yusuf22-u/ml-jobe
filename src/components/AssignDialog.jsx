import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from './Modal';
import { shiftMeta } from './ShiftBand';
import { api } from '../api/client';
import { fmtDate, fmtTime } from '../utils/format';
import { todayISO } from '../utils/dates';

/**
 * state: { emp?, date?, entry?, free? }
 *  - cell click on empty cell:    { emp, date }
 *  - cell click on existing cell: { emp, date, entry }
 *  - "Assign shift" button:       { free: true }  (employee and date are chosen in the dialog)
 */
export default function AssignDialog({ state, employees, shifts, onClose, onDone }) {
  const { entry, free } = state;
  const [empId, setEmpId] = useState(state.emp ? String(state.emp.emp_id) : '');
  const [date, setDate] = useState(state.date || '');
  const [shiftId, setShiftId] = useState(entry ? entry.shift_id : '');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [problem, setProblem] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const selected = employees.find((e) => String(e.emp_id) === String(empId));
  const unchanged = entry && Number(shiftId) === entry.shift_id;

  async function save(overrideEmpId) {
    setFormError('');
    setProblem(null);

    if (!entry) {
      if (!overrideEmpId && !empId) return setFormError('Choose an employee.');
      if (!date) return setFormError('Choose a date.');
      if (date < todayISO()) return setFormError('Choose today or a later date. Past shifts cannot be assigned.');
    }
    if (!shiftId) return setFormError('Choose a shift.');

    setBusy(true);
    try {
      if (entry) {
        await api(`/roster/${entry.roster_id}`, { method: 'PUT', body: { shiftId: Number(shiftId) } });
        onDone('Shift updated');
      } else {
        const target = overrideEmpId ?? Number(empId);
        await api('/roster', { method: 'POST', body: { empId: target, shiftId: Number(shiftId), rosterDate: date } });
        const who = employees.find((e) => e.emp_id === target);
        onDone(who ? `Shift assigned to ${who.first_name} ${who.last_name}` : 'Shift assigned');
      }
    } catch (e) {
      setProblem({ message: e.message, conflicts: e.data?.conflicts || [], suggestions: e.data?.suggestions || [] });
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api(`/roster/${entry.roster_id}`, { method: 'DELETE' });
      onDone('Shift removed from the roster');
    } catch (e) {
      setProblem({ message: e.message, conflicts: [], suggestions: [] });
      setConfirming(false);
      setBusy(false);
    }
  }

  return (
    <Modal title={entry ? 'Change shift' : 'Assign shift'} onClose={onClose}>
      <div className="space-y-5 px-5 py-5">
        {free ? (
          <>
            <div>
              <label htmlFor="ad-emp" className="label">Employee</label>
              <select id="ad-emp" className="field" value={empId} onChange={(e) => setEmpId(e.target.value)}>
                <option value="">Select an employee</option>
                {employees.map((e) => (
                  <option key={e.emp_id} value={e.emp_id}>
                    {e.first_name} {e.last_name} ({e.position})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ad-date" className="label">Date</label>
              <input
                id="ad-date" type="date" className="field"
                min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </>
        ) : (
          <div>
            <p className="text-lg font-semibold text-ink-900">
              {selected?.first_name} {selected?.last_name}
            </p>
            <p className="text-sm text-muted">{selected?.position}, {fmtDate(date)}</p>
          </div>
        )}

        <fieldset>
          <legend className="label">Shift</legend>
          <div className="space-y-2">
            {shifts.map((s) => {
              const m = shiftMeta(s.shift_name);
              const on = Number(shiftId) === s.shift_id;
              return (
                <label
                  key={s.shift_id}
                  className="flex cursor-pointer items-center gap-3 rounded-md border px-3.5 py-3 transition-colors
                             has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink-700"
                  style={{
                    borderColor: on ? m.color : 'var(--color-line)',
                    background: on ? m.soft : '#fff',
                    borderLeftWidth: 4,
                    borderLeftColor: m.color,
                  }}
                >
                  <input
                    type="radio" name="shift" className="sr-only"
                    checked={on} onChange={() => setShiftId(s.shift_id)}
                  />
                  <span className="font-semibold text-body">{s.shift_name}</span>
                  <span className="ml-auto text-sm tabular-nums text-muted">
                    {fmtTime(s.start_time)} to {fmtTime(s.end_time)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {formError && <p role="alert" className="text-sm font-medium text-danger">{formError}</p>}

        {problem && (
          <div role="alert" className="rounded-md border border-warn/40 bg-warn-soft px-4 py-3.5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-warn">
              <TriangleAlert size={17} />
              {problem.conflicts.length ? "This shift can't be assigned" : problem.message}
            </p>
            {problem.conflicts.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
                {problem.conflicts.map((c) => <li key={c}>{c}</li>)}
              </ul>
            )}
            {problem.suggestions.length > 0 && (
              <div className="mt-3.5 border-t border-warn/25 pt-3">
                <p className="mb-2 font-semibold text-body">Available for this shift instead</p>
                <div className="flex flex-wrap gap-2">
                  {problem.suggestions.map((s) => (
                    <button
                      key={s.emp_id} type="button" disabled={busy}
                      onClick={() => save(s.emp_id)}
                      className="btn btn-ghost px-3 py-1.5"
                    >
                      {s.first_name} {s.last_name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-surface px-5 py-4">
        {entry && !confirming && (
          <button type="button" className="btn btn-ghost mr-auto text-danger" disabled={busy} onClick={() => setConfirming(true)}>
            Remove from roster
          </button>
        )}
        {entry && confirming && (
          <>
            <span className="mr-auto text-sm font-medium text-body">Remove this shift?</span>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>Yes, remove</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirming(false)}>Keep</button>
          </>
        )}
        {!confirming && (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy || unchanged} onClick={() => save()}>
              {busy ? 'Saving...' : entry ? 'Save change' : 'Assign shift'}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}