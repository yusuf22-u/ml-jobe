import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from './Modal';
import Field from './Field';
import { api } from '../api/client';
import { addDays, daysBetween, todayISO } from '../utils/dates';

const TYPES = [
  ['ANNUAL', 'Annual leave'], ['SICK', 'Sick leave'], ['CASUAL', 'Casual leave'], ['OTHER', 'Other'],
];

export default function LeaveDialog({ balance, onClose, onDone }) {
  const today = todayISO();
  const [type, setType] = useState('ANNUAL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const earliest = type === 'SICK' ? addDays(today, -7) : today;
  const valid = Boolean(from && to && to >= from);
  const days = valid ? daysBetween(from, to) : 0;
  const sameYear = balance && from && from.slice(0, 4) === String(balance.year);
  const left = type === 'ANNUAL' && valid && sameYear ? balance.remaining - days : null;

  function validate() {
    const e = {};
    if (!from) e.from = 'Choose the first day of leave.';
    else if (from < earliest) {
      e.from = type === 'SICK' ? 'Sick leave can be back-dated by up to 7 days.' : 'Leave cannot start in the past.';
    }
    if (!to) e.to = 'Choose the last day of leave.';
    else if (from && to < from) e.to = 'The last day cannot be before the first day.';
    if (valid && from.slice(0, 4) !== to.slice(0, 4)) e.to = 'Leave cannot span two years. Submit one request for each year.';
    if (valid && days > 90) e.to = 'Leave cannot be longer than 90 days.';
    if (left !== null && left < 0) e.to = `You only have ${balance.remaining} days of annual leave left.`;
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    setProblem('');
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const r = await api('/leave', {
        method: 'POST',
        body: { leaveType: type, fromDate: from, toDate: to, reason: reason.trim() || null },
      });
      onDone(`Leave request for ${r.days} ${r.days === 1 ? 'day' : 'days'} sent for approval`);
    } catch (err) {
      setProblem(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Request leave" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="space-y-5 px-5 py-5">
          {problem && (
            <div role="alert" className="flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger">
              <TriangleAlert size={17} className="mt-px shrink-0" /> <p>{problem}</p>
            </div>
          )}

          <Field id="lv-type" label="Type of leave">
            <select id="lv-type" className="field" value={type} onChange={(e) => setType(e.target.value)} autoFocus>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="lv-from" label="First day" error={errors.from}>
              <input id="lv-from" type="date" className="field" min={earliest} value={from}
                     onChange={(e) => { setFrom(e.target.value); if (to && e.target.value > to) setTo(''); }} />
            </Field>
            <Field id="lv-to" label="Last day" error={errors.to}>
              <input id="lv-to" type="date" className="field" min={from || earliest} value={to}
                     onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>

          {days > 0 && (
            <p className={`text-sm ${left !== null && left < 0 ? 'font-semibold text-danger' : 'text-muted'}`} aria-live="polite">
              {days} {days === 1 ? 'day' : 'days'} requested, counted in calendar days including weekends.
              {left !== null && left >= 0 && ` You will have ${left} annual leave ${left === 1 ? 'day' : 'days'} left.`}
            </p>
          )}

          <Field id="lv-reason" label="Reason (optional)" hint={`${reason.length} of 255 characters`}>
            <textarea id="lv-reason" className="field min-h-[84px] resize-y" maxLength={255}
                      value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line bg-surface px-5 py-4">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Sending...' : 'Send request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}