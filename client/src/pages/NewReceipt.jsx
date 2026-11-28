import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import ReceiptForm from '../components/ReceiptForm.jsx';
import api, { errorMessage } from '../api.js';

export default function NewReceipt() {
  const { business } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(payload) {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/receipts', payload);
      navigate(`/receipts/${data.receipt._id}`, { state: { flash: 'Receipt created. Share it with your customer below.' } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <ReceiptForm
      currency={business.currency}
      heading="New receipt"
      onSubmit={submit}
      busy={busy}
      error={error}
      submitLabel="Create receipt"
    />
  );
}
