import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import api, { errorMessage } from '../api.js';
import BusinessForm from '../components/BusinessForm.jsx';

export default function Settings() {
  const { business, setBusiness } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);

  async function onSubmit(formData) {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const { data } = await api.put('/business/me', formData);
      setBusiness(data.business);
      setVersion((v) => v + 1); // remount the form with the saved values
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card narrow">
      <h1>Business settings</h1>
      <p className="muted">Changes apply to every receipt you download or send from now on.</p>
      {saved && <p className="success" role="status">Saved.</p>}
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
