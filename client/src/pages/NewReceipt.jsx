import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import ReceiptForm from '../components/ReceiptForm.jsx';
import api, { errorMessage } from '../api.js';
import { DOC_TYPES, DOC_TYPE_KEYS } from '../docTypes.js';

// Step 1: pick receipt or invoice (?type=...). Step 2: the form for that type.
export default function NewDocument() {
  const { business, businesses, switchBusiness } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const type = DOC_TYPES[params.get('type')] ? params.get('type') : null;
  // step 1 (only with several companies): which company is this document from?
  const chosen = businesses.length < 2 || params.get('company') === business.id;
  const companyQuery = businesses.length > 1 ? `company=${business.id}&` : '';

  async function submit(payload) {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/receipts', payload);
      navigate(`/receipts/${data.receipt._id}`, {
        state: { flash: `${DOC_TYPES[type].label} created. ${DOC_TYPES[type].sent}` },
      });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!chosen) {
    return (
      <div className="card narrow">
        <h1>Which company is this for?</h1>
        <p className="muted">The document uses that company's name, logo, signature and numbering.</p>
        <div className="type-grid">
          {businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              className="type-card"
              onClick={() => {
                switchBusiness(b.id);
                navigate(`/documents/new?company=${b.id}`);
              }}
            >
              {b.logoDataUrl ? <img src={b.logoDataUrl} alt="" className="company-logo" /> : <Icon name="receipt" size={28} />}
              <strong>{b.businessName}</strong>
              {(b.ownerName || b.city) && <span>{b.ownerName || b.city}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!type) {
    return (
      <div className="card narrow">
        <h1>What do you want to write for {business.businessName}?</h1>
        <p className="muted">Pick one. You can write the others any time.</p>
        <div className="type-grid">
          {DOC_TYPE_KEYS.map((key) => (
            <Link key={key} to={`/documents/new?${companyQuery}type=${key}`} className="type-card">
              <Icon name={DOC_TYPES[key].icon} size={28} />
              <strong>{DOC_TYPES[key].label}</strong>
              <span>{DOC_TYPES[key].blurb}</span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <Link to={`/documents/new?${companyQuery.replace(/&$/, '')}`} className="muted back-link">
        <Icon name="back" /> Choose a different document
      </Link>
      <ReceiptForm
        key={type}
        docType={type}
        itemMode={business.itemMode}
        currency={business.currency}
        heading={`New ${DOC_TYPES[type].noun}`}
        onSubmit={submit}
        busy={busy}
        error={error}
        submitLabel={`Create ${DOC_TYPES[type].noun}`}
      />
    </>
  );
}
