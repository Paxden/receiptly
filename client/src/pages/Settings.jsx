import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import api, { errorMessage } from '../api.js';
import BusinessForm from '../components/BusinessForm.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../toast.jsx';

export default function Settings() {
  const { business, businesses, switchBusiness, addBusiness, updateBusiness } = useAuth();
  const [params, setParams] = useSearchParams();
  const adding = params.get('new') === '1';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  const [version, setVersion] = useState(0);

  async function save(formData) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (adding) {
        const { data } = await api.post('/businesses', formData);
        addBusiness(data.business);
        setParams({});
        toast.success(`${data.business.businessName} added.`);
      } else {
        const { data } = await api.put(`/businesses/${business.id}`, formData);
        updateBusiness(data.business);
        toast.success('Company saved.');
      }
      setVersion((v) => v + 1); // remount the form with the saved values
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card narrow">
      <h1>Companies</h1>
      <div className="company-tabs" role="tablist" aria-label="Companies">
        {businesses.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            aria-selected={!adding && b.id === business.id}
            className={!adding && b.id === business.id ? 'on' : ''}
            onClick={() => {
              setParams({});
              setError('');
              switchBusiness(b.id);
            }}
          >
            {b.businessName}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={adding} className={`add${adding ? ' on' : ''}`} onClick={() => { setError(''); setParams({ new: '1' }); }}>
          <Icon name="plus" size={16} /> Add company
        </button>
      </div>
      <p className="muted">
        {adding
          ? 'A new company gets its own numbering, logo, signature and bank details.'
          : 'Changes apply to every document you download or send from now on, including ones you already made.'}
      </p>
      <BusinessForm
        key={`${adding ? 'new' : business.id}-${version}`}
        initial={adding ? {} : business}
        onSubmit={save}
        busy={busy}
        error={error}
        submitLabel={adding ? 'Add company' : 'Save changes'}
      />
    </div>
  );
}
