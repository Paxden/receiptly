import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { errorMessage } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import BusinessForm from '../components/BusinessForm.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(formData) {
    setBusy(true);
    setError('');
    try {
      await register(formData);
      navigate('/documents');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      wide
      title="Set up your business"
      subtitle="Your logo and details print on every receipt you send."
      footer={
        <>
          Already registered? <Link to="/login">Sign in</Link>
          <br />
          Just trying it out? <Link to="/guest">Continue as guest</Link>
        </>
      }
    >
      <BusinessForm mode="register" onSubmit={onSubmit} busy={busy} error={error} submitLabel="Create account" />
    </AuthLayout>
  );
}
