import { useState } from 'react';

export default function ReviewActions({ impact, busy, onDecide }) {
  const [confirm, setConfirm] = useState(null);

  async function go(decision) {
    await onDecide(decision);
    setConfirm(null);
  }

  if (confirm) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-body">
          {confirm === 'APPROVED' ? impact : 'Reject this request?'}
        </p>
        <button
          className={`btn px-3 py-1.5 ${confirm === 'APPROVED' ? 'btn-primary' : 'btn-danger'}`}
          disabled={busy} onClick={() => go(confirm)}
        >
          {confirm === 'APPROVED' ? 'Yes, approve' : 'Yes, reject'}
        </button>
        <button className="btn btn-ghost px-3 py-1.5" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <button className="btn btn-primary px-3.5 py-1.5" disabled={busy}
              onClick={() => (impact ? setConfirm('APPROVED') : go('APPROVED'))}>
        Approve
      </button>
      <button className="btn btn-ghost px-3.5 py-1.5 text-danger" disabled={busy} onClick={() => setConfirm('REJECTED')}>
        Reject
      </button>
    </div>
  );
}