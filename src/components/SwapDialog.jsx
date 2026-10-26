import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from './Modal';
import Field from './Field';
import { shiftMeta } from './ShiftBand';
import { api } from '../api/client';
import { fmtDate, fmtTime } from '../utils/format';
import { addDays, todayISO } from '../utils/dates';

function Option({ checked, onSelect, color, soft, children }) {
  return (
    <label
      className="flex cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2.5 transition-colors
                 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink-700"
      style={{
        borderColor: checked ? color : 'var(--color-line)',
        background: checked ? soft : '#fff',
        borderLeftWidth: 4, borderLeftColor: color,
      }}
    >
      <input type="radio" name="swap-option" className="sr-only" checked={checked} onChange={onSelect} />
      {children}
    </label>
  );
}

export default function SwapDialog({ onClose, onDone }) {
  const [mine, setMine] = useState(null);
  const [colleagues, setColleagues] = useState([]);
  const [theirs, setTheirs] = useState(null);
  const [rosterId, setRosterId] = useState('');
  const [colleagueId, setColleagueId] = useState('');
  const [choice, setChoice] = useState('HANDOVER');
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState('');
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const from = todayISO();
    Promise.all([api(`/roster/mine?from=${from}&to=${addDays(from, 60)}`), api('/employees/colleagues')])
      .then(([r, c]) => {
        setMine(r.filter((x) => x.status === 'SCHEDULED' && x.roster_date >= from));
        setColleagues(c);
      })
      .catch((e) => setLoadError(e.message));
  }, []);

  useEffect(() => {
    if (!colleagueId) { setTheirs(null); return; }
    const ctrl = new AbortController();
    setTheirs(null);
    setChoice('HANDOVER');
    api(`/roster/colleague/${colleagueId}`, { signal: ctrl.signal })
      .then(setTheirs)
      .catch((e) => { if (e.name !== 'AbortError') setLoadError(e.message); });
    return () => ctrl.abort();
  }, [colleagueId]);

  async function submit(ev) {
    ev.preventDefault();
    setProblem(null);
    const errs = {};
    if (!rosterId) errs.roster = 'Choose the shift you want to swap.';
    if (!colleagueId) errs.colleague = 'Choose a colleague.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const body = { rosterId: Number(rosterId), swapWithEmpId: Number(colleagueId) };
      if (choice !== 'HANDOVER') body.swapRosterId = Number(choice);
      const r = await api('/swaps', { method: 'POST', body });
      onDone(`${r.type === 'EXCHANGE' ? 'Exchange' : 'Handover'} request sent to your supervisor`);
    } catch (err) {
      setProblem({ message: err.message, list: err.data?.conflicts || [] });
      setBusy(false);
    }
  }

  const noShifts = mine && mine.length === 0;

  return (
    <Modal title="Request a shift swap" onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <div className="space-y-5 px-5 py-5">
          {loadError && (
            <div role="alert" className="flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
              <TriangleAlert size={17} className="mt-px shrink-0" /> <p>{loadError}</p>
            </div>
          )}

          {!mine && !loadError && <div className="skeleton h-40" />}

          {noShifts && (
            <p className="rounded-md bg-surface px-4 py-3 text-sm text-body">
              You have no upcoming shifts to swap. Shifts appear here once they are on the roster.
            </p>
          )}

          {mine && !noShifts && (
            <>
              <p className="text-sm text-muted">
                Agree the swap with your colleague first. Your supervisor reviews every request, and the roster
                only changes if it is approved.
              </p>

              <Field id="sw-mine" label="Your shift" error={errors.roster}>
                <select id="sw-mine" className="field" value={rosterId} onChange={(e) => setRosterId(e.target.value)} autoFocus>
                  <option value="">Select a shift</option>
                  {mine.map((r) => (
                    <option key={r.roster_id} value={r.roster_id}>
                      {fmtDate(r.roster_date)}, {r.shift_name} ({fmtTime(r.start_time)} to {fmtTime(r.end_time)})
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="sw-col" label="Swap with" error={errors.colleague}>
                <select id="sw-col" className="field" value={colleagueId} onChange={(e) => setColleagueId(e.target.value)}>
                  <option value="">Select a colleague</option>
                  {colleagues.map((c) => (
                    <option key={c.emp_id} value={c.emp_id}>{c.first_name} {c.last_name} ({c.position})</option>
                  ))}
                </select>
              </Field>

              {colleagueId && (
                <fieldset>
                  <legend className="label">What do you want in return?</legend>
                  {!theirs ? (
                    <div className="skeleton h-24" />
                  ) : (
                    <div className="space-y-2">
                      <Option
                        checked={choice === 'HANDOVER'} onSelect={() => setChoice('HANDOVER')}
                        color="var(--color-ink-700)" soft="var(--color-ink-100)"
                      >
                        <span className="font-semibold text-body">Hand over only</span>
                        <span className="ml-auto text-sm text-muted">They take your shift, you take nothing</span>
                      </Option>
                      {theirs.map((t) => {
                        const m = shiftMeta(t.shift_name);
                        return (
                          <Option
                            key={t.roster_id} checked={choice === String(t.roster_id)}
                            onSelect={() => setChoice(String(t.roster_id))} color={m.color} soft={m.soft}
                          >
                            <span className="font-semibold text-body">Exchange for {fmtDate(t.roster_date)}, {t.shift_name}</span>
                            <span className="ml-auto text-sm tabular-nums text-muted">
                              {fmtTime(t.start_time)} to {fmtTime(t.end_time)}
                            </span>
                          </Option>
                        );
                      })}
                      {theirs.length === 0 && (
                        <p className="text-sm text-muted">This colleague has no upcoming shifts, so only a handover is possible.</p>
                      )}
                    </div>
                  )}
                </fieldset>
              )}

              {problem && (
                <div role="alert" className="rounded-md border border-warn/40 bg-warn-soft px-4 py-3.5 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-warn">
                    <TriangleAlert size={17} /> {problem.message}
                  </p>
                  {problem.list.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
                      {problem.list.map((c) => <li key={c}>{c}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line bg-surface px-5 py-4">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !mine || noShifts}>
            {busy ? 'Sending...' : 'Send request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}