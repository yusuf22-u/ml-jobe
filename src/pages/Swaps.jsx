import { useEffect, useState } from 'react';
import { Plus, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useFlash } from '../hooks/useFlash';
import PageHeader from '../components/PageHeader';
import Banner from '../components/Banner';
import Tabs from '../components/Tabs';
import ShiftTag from '../components/ShiftTag';
import RequestStatus from '../components/RequestStatus';
import ReviewActions from '../components/ReviewActions';
import SwapDialog from '../components/SwapDialog';
import { fmtDate, fmtDateLong } from '../utils/format';

const MANAGEMENT = ['SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];
const APPROVERS = ['SUPERVISOR', 'PLANT_MANAGER'];
const FILTERS = [['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['ALL', 'All']];

function Summary({ r }) {
  const exchange = r.type === 'EXCHANGE';
  return (
    <div className="space-y-1.5 text-[15px]">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-body">{r.requested_by}</span> gives
        <span className="tabular-nums">{fmtDate(r.roster_date)}</span> <ShiftTag name={r.shift_name} />
      </p>
      {exchange ? (
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-body">{r.swap_with}</span> gives
          <span className="tabular-nums">{fmtDate(r.swap_date)}</span> <ShiftTag name={r.swap_shift} />
        </p>
      ) : (
        <p className="text-muted">
          <span className="font-semibold text-body">{r.swap_with}</span> takes the shift and gives nothing in return
        </p>
      )}
    </div>
  );
}

function Heading({ r, me }) {
  const type = r.type === 'EXCHANGE' ? 'Exchange' : 'Handover';
  let who = '';
  if (me) who = r.requested_by_id === me ? `You asked ${r.swap_with}` : `${r.requested_by} asked you`;
  return (
    <p className="mb-1.5 text-sm text-muted">
      <span className="font-semibold text-body">{type}</span>
      {who && `. ${who}.`}
      {' '}Requested {fmtDateLong(r.created_at.slice(0, 10))}
    </p>
  );
}

export default function Swaps() {
  const { user } = useAuth();
  const isMgmt = MANAGEMENT.includes(user.role);
  const canReview = APPROVERS.includes(user.role);

  const [tab, setTab] = useState(isMgmt ? 'queue' : 'mine');
  const [filter, setFilter] = useState('PENDING');
  const [mine, setMine] = useState(null);
  const [all, setAll] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useFlash();
  const [problems, setProblems] = useState({});
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const opts = { signal: ctrl.signal };
    Promise.all([api('/swaps/mine', opts), isMgmt ? api('/swaps', opts) : Promise.resolve(null)])
      .then(([m, a]) => { setMine(m); setAll(a); setError(''); })
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); });
    return () => ctrl.abort();
  }, [isMgmt, reload]);

  const pending = (all || []).filter((r) => r.status === 'PENDING');
  const involvesMe = (r) => r.requested_by_id === user.empId || r.swap_with_id === user.empId;
  const toReview = canReview ? pending.filter((r) => !involvesMe(r)).length : pending.length;
  const queue = (all || []).filter((r) => filter === 'ALL' || r.status === filter);

  async function decide(r, decision) {
    setBusyId(r.swap_id);
    setError('');
    setProblems((p) => ({ ...p, [r.swap_id]: null }));
    try {
      await api(`/swaps/${r.swap_id}/review`, { method: 'PUT', body: { decision } });
      setNotice(decision === 'APPROVED' ? 'Swap approved and the roster updated' : 'Swap rejected. The roster is unchanged');
      setReload((x) => x + 1);
    } catch (e) {
      if (e.status === 409) {
        setProblems((p) => ({
          ...p,
          [r.swap_id]: { message: e.data?.message || e.message, list: e.data?.conflicts || (e.data?.reason ? [e.data.reason] : []) },
        }));
      } else {
        setError(e.message);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function withdraw(r) {
    setBusyId(r.swap_id);
    setError('');
    try {
      await api(`/swaps/${r.swap_id}`, { method: 'DELETE' });
      setNotice('Swap request withdrawn');
      setConfirmId(null);
      setReload((x) => x + 1);
    } catch (e) {
      setError(e.message);
      setConfirmId(null);
      setReload((x) => x + 1);
    } finally {
      setBusyId(null);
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
        title="Shift swaps"
        subtitle={isMgmt ? 'Review swap requests and manage your own.' : 'Swap a shift with a colleague, with supervisor approval.'}
        action={<button className="btn btn-primary" onClick={() => setDialog(true)}><Plus size={18} /> Request a swap</button>}
      />

      {notice && <Banner kind="ok">{notice}</Banner>}
      {error && <Banner kind="error">{error}</Banner>}

      {isMgmt && <Tabs tabs={tabs} value={tab} onChange={setTab} />}

      {tab === 'mine' && (
        <div role="tabpanel" aria-labelledby={isMgmt ? 'tab-mine' : undefined}>
          {!mine && !error && <div className="skeleton h-48" />}
          {mine && mine.length === 0 && (
            <div className="panel px-6 py-14 text-center">
              <p className="text-lg font-semibold text-ink-900">No swap requests yet</p>
              <p className="mt-1 text-muted">Requests you make, or that involve you, appear here.</p>
              <button className="btn btn-primary mt-5" onClick={() => setDialog(true)}>Request a swap</button>
            </div>
          )}
          {mine && mine.length > 0 && (
            <ul className="panel divide-y divide-line overflow-hidden">
              {mine.map((r) => {
                const asked = r.requested_by_id === user.empId;
                return (
                  <li key={r.swap_id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
                    <div>
                      <Heading r={r} me={user.empId} />
                      <Summary r={r} />
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <RequestStatus status={r.status} />
                      {r.status !== 'PENDING' && r.reviewed_at && (
                        <p className="text-xs text-muted">{fmtDateLong(r.reviewed_at.slice(0, 10))}</p>
                      )}
                      {r.status === 'PENDING' && asked && (confirmId === r.swap_id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-body">Withdraw?</span>
                          <button className="btn btn-danger px-3 py-1.5" disabled={busyId === r.swap_id} onClick={() => withdraw(r)}>Yes</button>
                          <button className="btn btn-ghost px-3 py-1.5" onClick={() => setConfirmId(null)}>No</button>
                        </div>
                      ) : (
                        <button className="btn btn-ghost px-3 py-1.5" onClick={() => setConfirmId(r.swap_id)}>Withdraw</button>
                      ))}
                      {r.status === 'PENDING' && !asked && (
                        <p className="max-w-[15rem] text-right text-xs text-muted">Waiting for a supervisor to review.</p>
                      )}
                    </div>
                  </li>
                );
              })}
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
              <p className="mt-1 text-muted">{filter === 'PENDING' ? 'New swap requests will appear here.' : 'Try another status.'}</p>
            </div>
          )}
          {all && queue.length > 0 && (
            <ul className="panel divide-y divide-line overflow-hidden">
              {queue.map((r) => {
                const party = involvesMe(r);
                const p = problems[r.swap_id];
                return (
                  <li key={r.swap_id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                      <div>
                        <Heading r={r} />
                        <Summary r={r} />
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <RequestStatus status={r.status} />
                        {r.status === 'PENDING' && canReview && !party && (
                          <ReviewActions impact={null} busy={busyId === r.swap_id} onDecide={(d) => decide(r, d)} />
                        )}
                        {r.status === 'PENDING' && party && (
                          <p className="max-w-[16rem] text-right text-xs text-muted">You are part of this swap, so someone else must review it.</p>
                        )}
                      </div>
                    </div>
                    {p && (
                      <div role="alert" className="mt-3 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm">
                        <p className="flex items-center gap-2 font-semibold text-warn">
                          <TriangleAlert size={17} /> {p.message}
                        </p>
                        {p.list.length > 0 && (
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
                            {p.list.map((c) => <li key={c}>{c}</li>)}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!canReview && all && (
            <p className="mt-4 text-sm text-muted">Approvals are done by Shift Supervisors and the Plant Manager.</p>
          )}
        </div>
      )}

      {dialog && <SwapDialog onClose={() => setDialog(false)} onDone={done} />}
    </>
  );
}