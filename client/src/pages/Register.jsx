import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { errorMessage } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setF((p) => ({ ...p, [key]: e.target.value }));
  const mismatch = Boolean(f.confirmPassword) && f.confirmPassword !== f.password;

  async function submit(e) {
    e.preventDefault();
    if (mismatch) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      await register(f);
      navigate('/documents');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Next you will add your company details and signature."
      footer={
        <>
          Already registered? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="form" aria-busy={busy}>
        <label>
          Your name
          <input value={f.name} onChange={set('name')} required maxLength={120} autoComplete="name" autoFocus />
        </label>
        <label>
          Email
          <input type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
        </label>
        <label>
          Password (8+ characters)
          <input type="password" value={f.password} onChange={set('password')} required minLength={8} autoComplete="new-password" />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            value={f.confirmPassword}
            onChange={set('confirmPassword')}
            required
            minLength={8}
            autoComplete="new-password"
            aria-invalid={mismatch}
          />
          {mismatch && <span className="hint-bad">Passwords do not match yet</span>}
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-block" disabled={busy}>
          {busy ? 'Please wait…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
