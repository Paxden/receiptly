import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import api, { errorMessage } from '../api.js';
import BusinessForm from '../components/BusinessForm.jsx';
import { useToast } from '../toast.jsx';

export default function Settings() {
  const { business, setBusiness } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  const [version, setVersion] = useState(0);

  async function onSubmit(formData) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put('/business/me', formData);
      setBusiness(data.business);
      setVersion((v) => v + 1); // remount the form with the saved values
      toast.success('Settings saved.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card narrow">
      <h1>Business settings</h1>
      <p className="muted">Changes apply to every document you download or send from now on, including ones you already made.</p>
      <BusinessForm
        key={version}
        mode="settings"
        initial={business}
        onSubmit={onSubmit}
        busy={busy}
        error={error}
        submitLabel="Save changes"
      />
    </div>
  );
}
