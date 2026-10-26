import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, TriangleAlert, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ShiftBand from '../components/ShiftBand';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Enter both your username and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.status === 401
          ? 'Username or password is incorrect. Check both and try again.'
          : err.message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      {/* Brand panel */}
      <section className="grid-texture relative hidden flex-col justify-between bg-ink-900 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-gold text-ink-950">
            <Zap size={24} strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <p className="font-display text-xl font-semibold text-white">NAWEC</p>
            <p className="text-sm text-ink-100/70">National Water and Electricity Company</p>
          </div>
        </div>

        <div className="max-w-xl">
          <h1 className="font-display text-5xl font-semibold leading-[1.08] text-white">
            Shift and duty management for the power plant
          </h1>
          <p className="mt-5 max-w-md text-lg text-ink-100/80">
            Build rosters, record attendance and approve leave and swap requests in one place.
          </p>
          <div className="mt-12">
            <ShiftBand tone="dark" />
          </div>
        </div>

        <p className="text-sm text-ink-100/60">Power plant employees shift and duty management system</p>
      </section>

      {/* Form panel */}
      <section className="flex items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-gold text-ink-950">
              <Zap size={22} strokeWidth={2.5} />
            </div>
            <p className="font-display text-xl font-semibold text-ink-900">NAWEC SDMS</p>
          </div>

          <h2 className="text-3xl font-semibold text-ink-900">Sign in</h2>
          <p className="mt-1.5 text-muted">Use the username HR gave you.</p>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-3 text-sm text-danger"
              >
                <TriangleAlert size={18} className="mt-px shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="username" className="label">Username</label>
              <input
                id="username"
                className="field"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. esanneh"
              />
            </div>

            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  className="field pr-11"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink-900"
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn btn-primary w-full py-3 text-[15px]">
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-sm text-muted">
            Forgot your password? Ask the HR office to reset it.
          </p>
        </div>
      </section>
    </div>
  );
}