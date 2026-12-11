import { useState } from 'react';
import ThemePicker from './ThemePicker.jsx';
import SignaturePad from './SignaturePad.jsx';

const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR'];
const MAX_LOGO = 1024 * 1024;

/**
 * One company's details, used to create a company and to edit one.
 * Calls onSubmit(FormData) with all fields, the logo file and the owner signature when chosen.
 */
export default function BusinessForm({ mode, initial = {}, onSubmit, busy, error, submitLabel }) {
  const [f, setF] = useState({
    businessName: initial.businessName || '',
    ownerName: initial.ownerName || '',
    email: initial.email || '',
    signatoryTitle: initial.signatoryTitle || '',
    itemMode: initial.itemMode || 'standard',
    bankName: initial.bankName || '',
    accountNumber: initial.accountNumber || '',
    accountName: initial.accountName || '',
    phone: initial.phone || '',
    address: initial.address || '',
    city: initial.city || '',
    country: initial.country || 'Nigeria',
    website: initial.website || '',
    taxId: initial.taxId || '',
    currency: initial.currency || 'NGN',
    receiptPrefix: initial.receiptPrefix || '',
    invoicePrefix: initial.invoicePrefix || '',
    theme: initial.theme || 'classic',
    footerNote: initial.footerNote || '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [preview, setPreview] = useState(initial.logoDataUrl || null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [signature, setSignature] = useState(initial.signatureDataUrl || null);
  const [sigChanged, setSigChanged] = useState(false); // a new drawing, or a removal
  const [drawing, setDrawing] = useState(false);

  const set = (key) => (e) => setF((prev) => ({ ...prev, [key]: e.target.value }));

  function pickLogo(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) return setLogoError('Logo must be a PNG or JPG image');
    if (file.size > MAX_LOGO) return setLogoError('Logo must be 1MB or smaller');
    setLogoError('');
    setLogoFile(file);
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  }

  function clearLogo() {
    setLogoFile(null);
    setPreview(null);
    setRemoveLogo(true);
    setLogoError('');
  }

  function submit(e) {
    e.preventDefault();
    const fd = new FormData();
    for (const [key, value] of Object.entries(f)) fd.append(key, value);
    if (logoFile) fd.append('logo', logoFile);
    if (removeLogo) fd.append('removeLogo', 'true');
    if (sigChanged) {
      if (signature) fd.append('signature', signature);
      else fd.append('removeSignature', 'true');
    }
    onSubmit(fd);
  }

  return (
    <form onSubmit={submit} className="form" aria-busy={busy}>
      <fieldset>
        <legend>Company logo</legend>
        <div className="logo-row">
          <div className="logo-box">{preview ? <img src={preview} alt="Logo preview" /> : <span>No logo</span>}</div>
          <div>
            <label className="btn btn-secondary file-btn">
              {preview ? 'Change logo' : 'Upload logo'}
              <input type="file" accept="image/png,image/jpeg" onChange={pickLogo} hidden />
            </label>
            {preview && (
              <button type="button" className="link-btn danger" onClick={clearLogo}>
                Remove
              </button>
            )}
            <p className="hint">PNG or JPG, up to 1MB. A square logo works best. It appears on every document.</p>
            {logoError && <p className="error" role="alert">{logoError}</p>}
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Company details</legend>
        <div className="grid">
          <label className="span-2">
            Company name *
            <input value={f.businessName} onChange={set('businessName')} required maxLength={120} />
          </label>
          <label>
            Phone
            <input value={f.phone} onChange={set('phone')} maxLength={40} />
          </label>
          <label className="span-2">
            Address
            <input value={f.address} onChange={set('address')} maxLength={200} />
          </label>
          <label>
            City
            <input value={f.city} onChange={set('city')} maxLength={80} />
          </label>
          <label>
            Country
            <input value={f.country} onChange={set('country')} maxLength={80} />
          </label>
          <label>
            Website
            <input value={f.website} onChange={set('website')} maxLength={100} />
          </label>
          <label>
            RC number
            <input value={f.taxId} onChange={set('taxId')} maxLength={60} />
          </label>
          <label className="span-2">
            Contact email (printed on documents)
            <input type="email" value={f.email} onChange={set('email')} maxLength={120} />
          </label>
        </div>
      </fieldset>

      {mode !== 'guest' && (
      <fieldset>
        <legend>Owner signature</legend>
        <div className="grid">
          <label>
            Signed by
            <input value={f.ownerName} onChange={set('ownerName')} maxLength={120} placeholder="Full name" />
          </label>
          <label>
            Title
            <input value={f.signatoryTitle} onChange={set('signatoryTitle')} maxLength={60} placeholder="Managing Director" />
          </label>
        </div>
        {drawing ? (
          <SignaturePad
            saveLabel="Use this signature"
            onSave={(url) => {
              setSignature(url);
              setSigChanged(true);
              setDrawing(false);
            }}
            onCancel={() => setDrawing(false)}
          />
        ) : (
          <div className="sig-row">
            <div className="sig-preview">
              {signature ? <img src={signature} alt="Owner signature" /> : <span>No signature yet</span>}
            </div>
            <div>
              <button type="button" className="btn btn-secondary" onClick={() => setDrawing(true)}>
                {signature ? 'Draw again' : 'Draw signature'}
              </button>
              {signature && (
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => {
                    setSignature(null);
                    setSigChanged(true);
                  }}
                >
                  Remove
                </button>
              )}
              <p className="hint">Printed above your name on every invoice and receipt from this company.</p>
            </div>
          </div>
        )}
      </fieldset>
      )}

      <fieldset>
        <legend>What does this company sell?</legend>
        <div className="mode-grid" role="radiogroup" aria-label="Item layout">
          {[
            ['standard', 'Goods and services', 'Description, quantity, unit and price.'],
            ['gold', 'Gold and weighed goods', 'Weight in grams, karat and price per karat.'],
          ].map(([value, title, text]) => (
            <label key={value} className={`mode-card${f.itemMode === value ? ' on' : ''}`}>
              <input type="radio" name="itemMode" value={value} checked={f.itemMode === value} onChange={set('itemMode')} />
              <strong>{title}</strong>
              <span>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Payment details (shown on invoices)</legend>
        <div className="grid">
          <label>
            Bank name
            <input value={f.bankName} onChange={set('bankName')} maxLength={80} />
          </label>
          <label>
            Account number
            <input value={f.accountNumber} onChange={set('accountNumber')} maxLength={30} inputMode="numeric" />
          </label>
          <label className="span-2">
            Account name
            <input value={f.accountName} onChange={set('accountName')} maxLength={100} />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Document style</legend>
        <p className="hint">How your receipts and invoices look as PDFs. You can change it any time.</p>
        <ThemePicker value={f.theme} onChange={(theme) => setF((prev) => ({ ...prev, theme }))} />
      </fieldset>

      <fieldset>
        <legend>Document settings</legend>
        <div className="grid">
          <label>
            Currency
            <select value={f.currency} onChange={set('currency')}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {[
            ['receiptPrefix', 'Receipt prefix', 'ZSR'],
            ['invoicePrefix', 'Invoice prefix', 'ZSI'],
          ].map(([key, label, example]) => (
            <label key={key}>
              {label} (up to 9 letters)
              <input
                value={f[key]}
                onChange={(e) => setF((p) => ({ ...p, [key]: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9) }))}
                maxLength={9}
                placeholder={example}
                autoCapitalize="characters"
                required={mode !== 'guest'}
              />
              <span className="hint">
                Numbered {f[key] || example}-{new Date().getFullYear()}-00001. The year fills in by itself.
              </span>
            </label>
          ))}
          <label className="span-2">
            Footer message on every document
            <input
              value={f.footerNote}
              onChange={set('footerNote')}
              maxLength={300}
              placeholder="Thank you for your business!"
            />
          </label>
        </div>
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-block" disabled={busy}>
        {busy ? 'Please wait…' : submitLabel}
      </button>
    </form>
  );
}
