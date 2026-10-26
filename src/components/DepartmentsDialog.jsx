import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from './Modal';
import { api } from '../api/client';

function DeptRow({ d, onChanged, onError }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(d.name);
  const [desc, setDesc] = useState(d.description || '');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) return onError('Department name cannot be empty.');
    setBusy(true);
    onError('');
    try {
      await api(`/departments/${d.dept_id}`, {
        method: 'PUT', body: { name: name.trim(), description: desc.trim() || null },
      });
      setEditing(false);
      await onChanged();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    onError('');
    try {
      await api(`/departments/${d.dept_id}`, { method: 'DELETE' });
      await onChanged();
    } catch (e) {
      onError(e.message);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <li className="space-y-2 px-5 py-3.5">
        <input className="field py-2" value={name} onChange={(e) => setName(e.target.value)} aria-label="Department name" />
        <input className="field py-2" value={desc} onChange={(e) => setDesc(e.target.value)}
               placeholder="Description (optional)" aria-label="Description" />
        <div className="flex gap-2">
          <button className="btn btn-primary px-3 py-1.5" disabled={busy} onClick={save}>Save</button>
          <button className="btn btn-ghost px-3 py-1.5"
                  onClick={() => { setEditing(false); setName(d.name); setDesc(d.description || ''); }}>
            Cancel
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-body">{d.name}</p>
        {d.description && <p className="truncate text-sm text-muted">{d.description}</p>}
      </div>
      {confirming ? (
        <>
          <span className="text-sm font-medium text-body">Delete?</span>
          <button className="btn btn-danger px-3 py-1.5" disabled={busy} onClick={remove}>Yes</button>
          <button className="btn btn-ghost px-3 py-1.5" disabled={busy} onClick={() => setConfirming(false)}>No</button>
        </>
      ) : (
        <>
          <button className="btn btn-ghost px-3 py-1.5" onClick={() => setEditing(true)}>Edit</button>
          <button className="btn btn-ghost px-3 py-1.5 text-danger" onClick={() => setConfirming(true)}>Delete</button>
        </>
      )}
    </li>
  );
}

export default function DepartmentsDialog({ onClose }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api('/departments').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function refresh() {
    setChanged(true);
    await load();
  }

  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return setError('Enter a department name.');
    setError('');
    setBusy(true);
    try {
      await api('/departments', { method: 'POST', body: { name: name.trim(), description: desc.trim() || null } });
      setName('');
      setDesc('');
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Departments" onClose={() => onClose(changed)}>
      <form onSubmit={add} className="space-y-2 border-b border-line px-5 py-4">
        <label htmlFor="dept-name" className="label">New department</label>
        <input id="dept-name" className="field py-2" value={name} onChange={(e) => setName(e.target.value)}
               placeholder="Name" autoComplete="off" />
        <input className="field py-2" value={desc} onChange={(e) => setDesc(e.target.value)}
               placeholder="Description (optional)" aria-label="Description" autoComplete="off" />
        <button type="submit" className="btn btn-primary" disabled={busy}>Add department</button>
      </form>

      {error && (
        <div role="alert" className="mx-5 mt-4 flex gap-2 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          <TriangleAlert size={17} className="mt-px shrink-0" /> <p>{error}</p>
        </div>
      )}

      {!items ? (
        <div className="skeleton m-5 h-24" />
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((d) => <DeptRow key={d.dept_id} d={d} onChanged={refresh} onError={setError} />)}
        </ul>
      )}
      <div className="h-2" />
    </Modal>
  );
}