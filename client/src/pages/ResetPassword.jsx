import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/reset', { token, password, confirmPassword: confirm });
      setDone(data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Use at least 8 characters."
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {!token ? (
        <p className="error" role="alert">
          This reset link is not valid. <Link to="/forgot-password">Request a new one</Link>.
        </p>
      ) : done ? (
        <div className="success" role="status">
          <p>{done}</p>
          <p>
            <Link className="btn btn-block" to="/login">
              Sign in
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="form" aria-busy={busy}>
          <label>
            New password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              autoFocus
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              aria-invalid={Boolean(confirm) && confirm !== password}
            />
            {confirm && confirm !== password && <span className="hint-bad">Passwords do not match yet</span>}
          </label>
          {error && (
            <p className="error" role="alert">
              {error}{' '}
              {/expired|already used/.test(error) && <Link to="/forgot-password">Request a new link</Link>}
            </p>
          )}
          <button className="btn btn-block" disabled={busy}>
            {busy ? 'Saving…' : 'Save new password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
