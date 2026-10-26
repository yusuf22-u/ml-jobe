import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useFlash } from '../hooks/useFlash';
import PageHeader from '../components/PageHeader';
import Banner from '../components/Banner';
import Tabs from '../components/Tabs';
import RequestStatus from '../components/RequestStatus';
import ReviewActions from '../components/ReviewActions';
import LeaveDialog from '../components/LeaveDialog';
import { fmtDateLong } from '../utils/format';

const MANAGEMENT = ['SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];
const APPROVERS = ['SUPERVISOR', 'PLANT_MANAGER'];
const LABEL = { ANNUAL: 'Annual leave', SICK: 'Sick leave', CASUAL: 'Casual leave', OTHER: 'Other leave' };
const FILTERS = [['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['ALL', 'All']];

const range = (r) =>
  r.from_date === r.to_date ? fmtDateLong(r.from_date) : `${fmtDateLong(r.from_date)} to ${fmtDateLong(r.to_date)}`;
const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

function Summary({ r }) {
  return (
    <>
      <p className="font-semibold text-body">{LABEL[r.leave_type]}</p>
      <p className="mt-0.5 text-[15px] tabular-nums text-body">
        {range(r)} <span className="text-muted">({dayWord(Number(r.days))})</span>
      </p>
      {r.reason && <p className="mt-1 max-w-xl text-sm text-muted">{r.reason}</p>}
    </>
  );
}

function MyRow({ r, onWithdraw }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    await onWithdraw(r);
    setBusy(false);
    setConfirm(false);
  }

  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div><Summary r={r} /></div>
      <div className="flex flex-col items-end gap-2">
        <RequestStatus status={r.status} />
        {r.status !== 'PENDING' && r.reviewed_by_name && (
          <p className="text-xs text-muted">
            {r.status === 'APPROVED' ? 'Approved' : 'Rejected'} by {r.reviewed_by_name}
            {r.reviewed_at && `, ${fmtDateLong(r.reviewed_at.slice(0, 10))}`}
          </p>
        )}
        {r.status === 'PENDING' && (confirm ? (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-body">Withdraw this request?</span>
            <button className="btn btn-danger px-3 py-1.5" disabled={busy} onClick={go}>Yes</button>
            <button className="btn btn-ghost px-3 py-1.5" disabled={busy} onClick={() => setConfirm(false)}>No</button>
          </div>
        ) : (
          <button className="btn btn-ghost px-3 py-1.5" onClick={() => setConfirm(true)}>Withdraw</button>
        ))}
      </div>
    </li>
  );
}

function QueueRow({ r, canReview, isMine, busy, onDecide }) {
  const n = Number(r.shifts_affected);
  const impact = n > 0
    ? `Approving cancels ${n} rostered ${n === 1 ? 'shift' : 'shifts'} in this period. Approve?`
    : null;
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div>
        <p className="mb-1 text-sm text-muted">
          <span className="font-semibold text-body">{r.first_name} {r.last_name}</span>, {r.department}
        </p>
        <Summary r={r} />
        {r.status === 'PENDING' && n > 0 && (
          <p className="mt-2 inline-block rounded-md bg-warn-soft px-2.5 py-1 text-sm font-medium text-body">
            {n} rostered {n === 1 ? 'shift falls' : 'shifts fall'} in this period and will need cover
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-2">
        <RequestStatus status={r.status} />
        {r.status === 'PENDING' && canReview && !isMine && (
          <ReviewActions impact={impact} busy={busy} onDecide={(d) => onDecide(r, d)} />
        )}
        {r.status === 'PENDING' && isMine && (
          <p className="max-w-[16rem] text-right text-xs text-muted">Another approver must review your own request.</p>
        )}
        {r.status !== 'PENDING' && r.reviewed_by_name && (
          <p className="text-xs text-muted">By {r.reviewed_by_name}</p>
        )}
      </div>
    </li>
  );
}

export default function Leave() {
  const { user } = useAuth();
  const isMgmt = MANAGEMENT.includes(user.role);
  const canReview = APPROVERS.includes(user.role);

  const [tab, setTab] = useState(isMgmt ? 'queue' : 'mine');
  const [filter, setFilter] = useState('PENDING');
  const [mine, setMine] = useState(null);
  const [all, setAll] = useState(null);
  const [balance, setBalance] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useFlash();
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const opts = { signal: ctrl.signal };
    Promise.all([
      api('/leave/mine', opts),
      api('/leave/balance', opts),
      isMgmt ? api('/leave', opts) : Promise.resolve(null),
    ])
      .then(([m, b, a]) => { setMine(m); setBalance(b); setAll(a); setError(''); })
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); });
    return () => ctrl.abort();
  }, [isMgmt, reload]);

  const pending = (all || []).filter((r) => r.status === 'PENDING');
  const toReview = canReview ? pending.filter((r) => r.emp_id !== user.empId).length : pending.length;
  const queue = (all || []).filter((r) => filter === 'ALL' || r.status === filter);
  const pct = balance ? Math.min(100, Math.round((balance.used / balance.allowance) * 100)) : 0;

  async function decide(r, decision) {
    setBusyId(r.leave_id);
    setError('');
    try {
      const res = await api(`/leave/${r.leave_id}/review`, { method: 'PUT', body: { decision } });
      const n = res.rosterEntriesCancelled;
      setNotice(
        decision === 'APPROVED'
          ? `Leave approved for ${r.first_name} ${r.last_name}${n ? `. ${n} rostered ${n === 1 ? 'shift' : 'shifts'} cancelled and now need cover` : ''}`
          : `Leave rejected for ${r.first_name} ${r.last_name}`
      );
      setReload((x) => x + 1);
    } catch (e) {
      setError(e.message);
      setReload((x) => x + 1);
    } finally {
      setBusyId(null);
    }
  }

  async function withdraw(r) {
    setError('');
    try {
      await api(`/leave/${r.leave_id}`, { method: 'DELETE' });
      setNotice('Leave request withdrawn');
      setReload((x) => x + 1);
    } catch (e) {
      setError(e.message);
      setReload((x) => x + 1);
    }
  }

  function done(message) {
    setDialog(false);
    setNotice(message);
    setReload((x) => x + 1);
  }

  const tabs = [
    { id: 'queue', label: canReview ? 'To review' : 'All requests', count: toReview },
    { id: 'mine', label: 'My requests', count: 0 },
  ];

  return (
    <>
      <PageHeader
        title="Leave"
        subtitle={isMgmt ? 'Review leave requests and manage your own.' : 'Request leave and track your requests.'}
        action={
          <button className="btn btn-primary" onClick={() => setDialog(true)} disabled={!balance}>
            <Plus size={18} /> Request leave
          </button>
        }
      />

      {notice && <Banner kind="ok">{notice}</Banner>}
      {error && <Banner kind="error">{error}</Banner>}

      {isMgmt && <Tabs tabs={tabs} value={tab} onChange={setTab} />}

      {tab === 'mine' && (
        <div role="tabpanel" aria-labelledby={isMgmt ? 'tab-mine' : undefined}>
          {balance && (
            <section className="panel mb-6 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-semibold text-ink-900">Annual leave {balance.year}</h2>
                <p className="text-sm text-muted tabular-nums">{balance.used} of {balance.allowance} days used or requested</p>
              </div>
              <p className="mt-3 font-display text-4xl font-semibold tabular-nums text-ink-900">
                {balance.remaining}<span className="text-base font-medium text-muted"> days left</span>
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100">
                <div className="h-full rounded-full bg-ink-700" style={{ width: `${pct}%` }} />
              </div>
            </section>
          )}

          {!mine && !error && <div className="skeleton h-48" />}
          {mine && mine.length === 0 && (
            <div className="panel px-6 py-14 text-center">
              <p className="text-lg font-semibold text-ink-900">No leave requests yet</p>
              <p className="mt-1 text-muted">When you request leave, it appears here with its status.</p>
              <button className="btn btn-primary mt-5" onClick={() => setDialog(true)}>Request leave</button>
            </div>
          )}
          {mine && mine.length > 0 && (
            <ul className="panel divide-y divide-line overflow-hidden">
              {mine.map((r) => <MyRow key={r.leave_id} r={r} onWithdraw={withdraw} />)}
            </ul>
          )}
        </div>
      )}

      {tab === 'queue' && isMgmt && (
        <div role="tabpanel" aria-labelledby="tab-queue">
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {FILTERS.map(([v, l]) => {
              const on = filter === v;
              return (
                <button
                  key={v} type="button" aria-pressed={on} onClick={() => setFilter(v)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors
                    ${on ? 'border-ink-900 bg-ink-900 text-white' : 'border-line bg-white text-body hover:bg-surface'}`}
                >
                  {l}
                </button>
              );
            })}
          </div>

          {!all && !error && <div className="skeleton h-48" />}
          {all && queue.length === 0 && (
            <div className="panel px-6 py-14 text-center">
              <p className="text-lg font-semibold text-ink-900">
                {filter === 'PENDING' ? 'Nothing waiting for review' : 'No requests here'}
              </p>
              <p className="mt-1 text-muted">
                {filter === 'PENDING' ? 'New leave requests will appear here.' : 'Try another status.'}
              </p>
            </div>
          )}
          {all && queue.length > 0 && (
            <ul className="panel divide-y divide-line overflow-hidden">
              {queue.map((r) => (
                <QueueRow
                  key={r.leave_id} r={r} canReview={canReview} isMine={r.emp_id === user.empId}
                  busy={busyId === r.leave_id} onDecide={decide}
                />
              ))}
            </ul>
          )}
          {!canReview && all && (
            <p className="mt-4 text-sm text-muted">Approvals are done by Shift Supervisors and the Plant Manager.</p>
          )}
        </div>
      )}

      {dialog && <LeaveDialog balance={balance} onClose={() => setDialog(false)} onDone={done} />}
    </>
  );
}