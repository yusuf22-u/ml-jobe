import { useEffect, useState } from 'react';
import { Check, Plus, Search, TriangleAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import EmployeeDialog from '../components/EmployeeDialog';
import DepartmentsDialog from '../components/DepartmentsDialog';
import { useDebounce } from '../hooks/useDebounce';
import { fmtDateLong, ROLE_LABEL } from '../utils/format';

const STATUS = [['1', 'Active'], ['0', 'Inactive'], ['all', 'All employees']];

function Avatar({ e }) {
  return (
    <span
      aria-hidden
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold
        ${e.is_active ? 'bg-ink-100 text-ink-800' : 'bg-surface text-muted'}`}
    >
      {e.first_name[0]}{e.last_name[0]}
    </span>
  );
}

export default function Employees() {
  const { user } = useAuth();
  const canEdit = user.role === 'HR_ADMIN';

  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [deptId, setDeptId] = useState('');
  const [active, setActive] = useState('1');

  const [rows, setRows] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null);     // 'new' | employee object | null
  const [deptDialog, setDeptDialog] = useState(false);
  const [notice, setNotice] = useState('');

  const loadDepartments = () =>
    api('/departments').then(setDepartments).catch((e) => setError(e.message));
  useEffect(() => { loadDepartments(); }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    const q = new URLSearchParams({ active });
    if (debounced.trim()) q.set('search', debounced.trim());
    if (deptId) q.set('deptId', deptId);
    api(`/employees?${q}`, { signal: ctrl.signal })
      .then((r) => { setRows(r); setError(''); setLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => ctrl.abort();
  }, [debounced, deptId, active, reload]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  const hasFilters = search || deptId || active !== '1';
  const clearFilters = () => { setSearch(''); setDeptId(''); setActive('1'); };

  function done(message) {
    setDialog(null);
    setNotice(message);
    setReload((n) => n + 1);
  }

  function closeDepts(changed) {
    setDeptDialog(false);
    if (changed) { loadDepartments(); setReload((n) => n + 1); }
  }

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle={canEdit
          ? 'Register staff, assign roles and manage sign-in accounts.'
          : 'Staff directory. Only the HR Administrator can make changes.'}
        action={canEdit && (
          <div className="flex gap-2.5">
            <button className="btn btn-ghost" onClick={() => setDeptDialog(true)}>Departments</button>
            <button className="btn btn-primary" onClick={() => setDialog('new')} disabled={!departments.length}>
              <Plus size={18} /> Add employee
            </button>
          </div>
        )}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[16rem] flex-1 sm:max-w-sm">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <label htmlFor="emp-search" className="sr-only">Search employees</label>
          <input
            id="emp-search" className="field pl-10" placeholder="Search by name or position"
            value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor="emp-dept" className="sr-only">Department</label>
          <select id="emp-dept" className="field w-auto py-2" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d.dept_id} value={d.dept_id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="emp-status" className="sr-only">Status</label>
          <select id="emp-status" className="field w-auto py-2" value={active} onChange={(e) => setActive(e.target.value)}>
            {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {rows && (
          <p className="ml-auto text-sm text-muted" aria-live="polite">
            {rows.length} {rows.length === 1 ? 'employee' : 'employees'}
          </p>
        )}
      </div>

      {notice && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-ok/30 bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
          <Check size={17} /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-danger">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" /> <p>{error}</p>
        </div>
      )}

      {!rows && !error && <div className="skeleton h-96" />}

      {rows && rows.length === 0 && (
        <div className="panel px-6 py-16 text-center">
          <p className="text-lg font-semibold text-ink-900">
            {hasFilters ? 'No employees match your search' : 'No employees yet'}
          </p>
          <p className="mt-1 text-muted">
            {hasFilters ? 'Try a different name or clear the filters.' : canEdit ? 'Register the first employee to start building rosters.' : 'The HR office has not registered any employees yet.'}
          </p>
          {hasFilters && <button className="btn btn-ghost mt-5" onClick={clearFilters}>Clear filters</button>}
        </div>
      )}

      {rows && rows.length > 0 && (
        <div className="panel overflow-hidden">
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th scope="col" className="px-5 py-3 font-semibold">Employee</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Department</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Role</th>
                  {canEdit && <th scope="col" className="px-3 py-3 font-semibold">Username</th>}
                  <th scope="col" className="px-3 py-3 font-semibold">Hired</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                  {canEdit && <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((e) => (
                  <tr key={e.emp_id} className={e.is_active ? '' : 'bg-surface/60'}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar e={e} />
                        <div>
                          <p className={`font-semibold ${e.is_active ? 'text-body' : 'text-muted'}`}>
                            {e.first_name} {e.last_name}
                          </p>
                          <p className="text-sm text-muted">{e.position}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[15px]">{e.department}</td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-800">
                        {ROLE_LABEL[e.role] || 'No account'}
                      </span>
                    </td>
                    {canEdit && <td className="px-3 py-3 text-[15px] text-muted">{e.username || 'None'}</td>}
                    <td className="px-3 py-3 text-[15px] tabular-nums">{fmtDateLong(e.hire_date)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${e.is_active ? 'text-ok' : 'text-muted'}`}>
                        <span className={`h-2 w-2 rounded-full ${e.is_active ? 'bg-ok' : 'bg-muted/50'}`} />
                        {e.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-5 py-3 text-right">
                        <button
                          className="btn btn-ghost px-3 py-1.5"
                          aria-label={`Edit ${e.first_name} ${e.last_name}`}
                          onClick={() => setDialog(e)}
                        >
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dialog && (
        <EmployeeDialog
          employee={dialog === 'new' ? null : dialog}
          departments={departments}
          selfEmpId={user.empId}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
      {deptDialog && <DepartmentsDialog onClose={closeDepts} />}
    </>
  );
}