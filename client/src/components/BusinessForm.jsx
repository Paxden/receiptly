import { useState } from 'react';
import ThemePicker from './ThemePicker.jsx';

const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR'];
const MAX_LOGO = 1024 * 1024;

/**
 * Shared by Register (mode="register"), Settings (mode="settings") and Guest (mode="guest": no password,
 * email optional).
 * Calls onSubmit(FormData) with all fields plus the logo file when chosen.
 */
export default function BusinessForm({ mode, initial = {}, onSubmit, busy, error, submitLabel }) {
  const [f, setF] = useState({
    businessName: initial.businessName || '',
    ownerName: initial.ownerName || '',
    email: initial.email || '',
    password: '',
    confirm: '',
    phone: initial.phone || '',
    address: initial.address || '',
    city: initial.city || '',
    country: initial.country || 'Nigeria',
    website: initial.website || '',
    taxId: initial.taxId || '',
    currency: initial.currency || 'NGN',
    receiptPrefix: initial.receiptPrefix || 'RCT',
    invoicePrefix: initial.invoicePrefix || 'INV',
    quotationPrefix: initial.quotationPrefix || 'QUO',
    theme: initial.theme || 'classic',
    footerNote: initial.footerNote || '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [preview, setPreview] = useState(initial.logoDataUrl || null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [localError, setLocalError] = useState('');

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
    if (mode === 'register' && f.password !== f.confirm) {
      setLocalError('Passwords do not match');
      return;
    }
    setLocalError('');
    const fd = new FormData();
    for (const [key, value] of Object.entries(f)) {
      if (mode === 'settings' && (key === 'email' || key === 'password')) continue;
      if (mode === 'guest' && key === 'password') continue;
      if (key === 'confirm') {
        if (mode === 'register') fd.append('confirmPassword', value);
        continue;
      }
      fd.append(key, value);
    }
    if (logoFile) fd.append('logo', logoFile);
    if (removeLogo) fd.append('removeLogo', 'true');
    onSubmit(fd);
  }

  return (
    <form onSubmit={submit} className="form" aria-busy={busy}>
      <fieldset>
        <legend>Business logo</legend>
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
        <legend>Business details</legend>
        <div className="grid">
          <label className="span-2">
            Business name *
            <input value={f.businessName} onChange={set('businessName')} required maxLength={120} />
          </label>
          <label>
            Owner / contact name
            <input value={f.ownerName} onChange={set('ownerName')} maxLength={120} />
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
            Reg / Tax ID (RC, TIN)
            <input value={f.taxId} onChange={set('taxId')} maxLength={60} />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Document style</legend>
        <p className="hint">How your receipts, invoices and quotations look as PDFs. You can change it any time.</p>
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
          <label>
            Receipt number prefix
            <input value={f.receiptPrefix} onChange={set('receiptPrefix')} maxLength={6} />
          </label>
          <label>
            Invoice number prefix
            <input value={f.invoicePrefix} onChange={set('invoicePrefix')} maxLength={6} />
          </label>
          <label>
            Quotation number prefix
            <input value={f.quotationPrefix} onChange={set('quotationPrefix')} maxLength={6} />
          </label>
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

      {mode === 'register' && (
        <fieldset>
          <legend>Your account</legend>
          <div className="grid">
            <label>
              Email *
              <input type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
            </label>
            <label>
              Password * (8+ characters)
              <input
                type="password"
                value={f.password}
                onChange={set('password')}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm password *
              <input
                type="password"
                value={f.confirm}
                onChange={set('confirm')}
                required
                minLength={8}
                autoComplete="new-password"
                aria-invalid={Boolean(f.confirm) && f.confirm !== f.password}
              />
              {f.confirm && f.confirm !== f.password && <span className="hint-bad">Passwords do not match yet</span>}
            </label>
          </div>
        </fieldset>
      )}

      {mode === 'guest' && (
        <label>
          Business email (optional, printed on the receipt)
          <input type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        </label>
      )}

      {mode === 'settings' && <p className="hint">Signed in as {initial.email}</p>}
      {(localError || error) && (
        <p className="error" role="alert">
          {localError || error}
        </p>
      )}
      <button className="btn btn-block" disabled={busy}>
        {busy ? 'Please wait…' : submitLabel}
      </button>
    </form>
  );
}
