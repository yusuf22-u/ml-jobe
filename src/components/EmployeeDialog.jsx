import { useState } from 'react';
import { TriangleAlert, Check } from 'lucide-react';
import Modal from './Modal';
import Field from './Field';
import { api } from '../api/client';
import { ROLE_LABEL } from '../utils/format';

const ROLES = ['EMPLOYEE', 'SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];
const EMAIL_RE = /^\S+@\S+\.\S+$/;

function validate(f, isNew) {
  const e = {};
  if (!f.firstName.trim()) e.firstName = 'Enter a first name.';
  if (!f.lastName.trim()) e.lastName = 'Enter a last name.';
  if (!f.position.trim()) e.position = 'Enter the job position.';
  if (!f.deptId) e.deptId = 'Choose a department.';
  if (!f.hireDate) e.hireDate = 'Enter the hire date.';
  if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address, or leave it blank.';
  if (isNew) {
    if (f.username.trim().length < 3) e.username = 'Username must be at least 3 characters.';
    if (f.password.length < 8) e.password = 'Password must be at least 8 characters.';
  }
  return e;
}

export default function EmployeeDialog({ employee, departments, selfEmpId, onClose, onDone }) {
  const isNew = !employee;
  const isSelf = employee?.emp_id === selfEmpId;
  const name = employee ? `${employee.first_name} ${employee.last_name}` : '';

  const [f, setF] = useState({
    firstName: employee?.first_name ?? '',
    lastName: employee?.last_name ?? '',
    position: employee?.position ?? '',
    deptId: employee ? String(employee.dept_id) : '',
    hireDate: employee?.hire_date ?? '',
    email: employee?.email ?? '',
    phone: employee?.phone ?? '',
    username: '',
    password: '',
    role: employee?.role ?? 'EMPLOYEE',
  });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [pw, setPw] = useState(null); // null = closed
  const [pwError, setPwError] = useState('');
  const [pwDone, setPwDone] = useState(false);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const bind = (k) => ({
    id: `emp-${k}`,
    className: 'field',
    value: f[k],
    onChange: set(k),
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby': errors[k] ? `emp-${k}-err` : undefined,
  });

  async function submit(e) {
    e.preventDefault();
    setProblem(null);
    const errs = validate(f, isNew);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = {
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      position: f.position.trim(),
      deptId: Number(f.deptId),
      hireDate: f.hireDate,
      email: f.email.trim() || null,
      phone: f.phone.trim() || null,
    };

    setBusy(true);
    try {
      if (isNew) {
        await api('/employees', {
          method: 'POST',
          body: { ...body, username: f.username.trim(), password: f.password, role: f.role },
        });
        onDone(`${body.firstName} ${body.lastName} registered`);
      } else {
        // The server rejects any role field on your own record, so only send it when it changed
        if (!isSelf && f.role !== employee.role) body.role = f.role;
        await api(`/employees/${employee.emp_id}`, { method: 'PUT', body });
        onDone('Changes saved');
      }
    } catch (err) {
      setProblem({ message: err.message, list: err.data?.errors || [] });
      setBusy(false);
    }
  }

  async function deactivate() {
    setBusy(true);
    try {
      const r = await api(`/employees/${employee.emp_id}`, { method: 'DELETE' });
      const n = r.shiftsCancelled;
      onDone(`${name} deactivated${n ? `. ${n} upcoming shift${n === 1 ? '' : 's'} cancelled` : ''}`);
    } catch (err) {
      setProblem({ message: err.message, list: [] });
      setConfirming(false);
      setBusy(false);
    }
  }

  async function reactivate() {
    setBusy(true);
    try {
      await api(`/employees/${employee.emp_id}`, {
        method: 'PUT',
        body: {
          firstName: employee.first_name, lastName: employee.last_name, position: employee.position,
          deptId: employee.dept_id, hireDate: employee.hire_date,
          email: employee.email, phone: employee.phone, isActive: true,
        },
      });
      onDone(`${name} reactivated`);
    } catch (err) {
      setProblem({ message: err.message, list: [] });
      setBusy(false);
    }
  }

  async function resetPassword() {
    setPwError('');
    if (pw.length < 8) return setPwError('Use at least 8 characters.');
    setBusy(true);
    try {
      await api(`/employees/${employee.emp_id}/password`, { method: 'PUT', body: { password: pw } });
      setPw(null);
      setPwDone(true);
    } catch (err) {
      setPwError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? 'Register employee' : name} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <div className="space-y-6 px-5 py-5">
          {problem && (
            <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
              <p className="flex items-center gap-2 font-semibold">
                <TriangleAlert size={17} />
                {problem.list.length ? 'Fix the following and try again' : problem.message}
              </p>
              {problem.list.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-6">
                  {problem.list.map((m) => <li key={m}>{m}</li>)}
                </ul>
              )}
            </div>
          )}

          <fieldset>
            <legend className="mb-3 text-base font-semibold text-ink-900">Employee details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="emp-firstName" label="First name" error={errors.firstName}>
                <input {...bind('firstName')} autoComplete="off" autoFocus={isNew} />
              </Field>
              <Field id="emp-lastName" label="Last name" error={errors.lastName}>
                <input {...bind('lastName')} autoComplete="off" />
              </Field>
              <Field id="emp-position" label="Position" error={errors.position}>
                <input {...bind('position')} placeholder="e.g. Plant operator" />
              </Field>
              <Field id="emp-deptId" label="Department" error={errors.deptId}>
                <select {...bind('deptId')}>
                  <option value="">Select a department</option>
                  {departments.map((d) => <option key={d.dept_id} value={d.dept_id}>{d.name}</option>)}
                </select>
              </Field>
              <Field id="emp-hireDate" label="Hire date" error={errors.hireDate}>
                <input {...bind('hireDate')} type="date" />
              </Field>
              <Field id="emp-phone" label="Phone (optional)">
                <input {...bind('phone')} type="tel" autoComplete="off" />
              </Field>
              <div className="sm:col-span-2">
                <Field id="emp-email" label="Email (optional)" error={errors.email}>
                  <input {...bind('email')} type="email" autoComplete="off" />
                </Field>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-base font-semibold text-ink-900">Sign-in account</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {isNew ? (
                <>
                  <Field id="emp-username" label="Username" error={errors.username}>
                    <input {...bind('username')} autoComplete="off" placeholder="e.g. ajallow" />
                  </Field>
                  <Field id="emp-password" label="Temporary password" error={errors.password}
                         hint="At least 8 characters. Tell the employee to keep it private.">
                    <input {...bind('password')} type="text" autoComplete="new-password" />
                  </Field>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <p className="text-sm text-muted">Username</p>
                  <p className="font-semibold text-body">{employee.username || 'No account'}</p>
                </div>
              )}
              <Field id="emp-role" label="Role"
                     hint={isSelf ? "You can't change your own role." : undefined}>
                <select {...bind('role')} disabled={isSelf}>
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
              </Field>
            </div>
          </fieldset>

          {!isNew && employee.username && (
            <div className="border-t border-line pt-5">
              {pwDone && (
                <p role="status" className="mb-3 flex items-center gap-2 text-sm font-medium text-ok">
                  <Check size={16} /> Password reset. Share the new password with the employee.
                </p>
              )}
              {pw === null ? (
                <button type="button" className="btn btn-ghost" onClick={() => { setPw(''); setPwDone(false); }}>
                  Reset password
                </button>
              ) : (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-[14rem] flex-1">
                    <Field id="emp-newpw" label="New password" error={pwError}
                           hint="At least 8 characters.">
                      <input
                        id="emp-newpw" className="field" type="text" autoComplete="new-password" autoFocus
                        value={pw} onChange={(e) => setPw(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); resetPassword(); } }}
                      />
                    </Field>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={resetPassword}>Save password</button>
                  <button type="button" className="btn btn-ghost" onClick={() => { setPw(null); setPwError(''); }}>Cancel</button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-surface px-5 py-4">
          {!isNew && !isSelf && !confirming && (
            employee.is_active ? (
              <button type="button" className="btn btn-ghost mr-auto text-danger" disabled={busy} onClick={() => setConfirming(true)}>
                Deactivate
              </button>
            ) : (
              <button type="button" className="btn btn-ghost mr-auto" disabled={busy} onClick={reactivate}>
                Reactivate
              </button>
            )
          )}
          {confirming ? (
            <>
              <p className="mr-auto max-w-sm text-sm text-body">
                <span className="font-semibold">Deactivate {name}?</span> They won't be able to sign in and their
                upcoming shifts will be cancelled. Their history is kept.
              </p>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={deactivate}>Yes, deactivate</button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setConfirming(false)}>Keep active</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving...' : isNew ? 'Register employee' : 'Save changes'}
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}