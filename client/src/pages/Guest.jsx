import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api.js';
import BusinessForm from '../components/BusinessForm.jsx';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import ReceiptForm from '../components/ReceiptForm.jsx';
import { computeTotals, formatMoney } from '../money.js';
import { normalizePhone } from '../phone.js';
import { canShareFiles, sharePdfFile } from '../shareReceipt.js';
import PoweredBy from '../components/PoweredBy.jsx';
import { useToast } from '../toast.jsx';
import { DOC_TYPES, DOC_TYPE_KEYS, fileMessage } from '../docTypes.js';

// Guest mode: no account. Business details stay on this device (localStorage), the receipt PDF
// is made by the server on request and nothing is saved there.
const PROFILE_KEY = 'receiptly.guest.profile';
const COUNTER_KEY = 'receiptly.guest.counter'; // receipts; invoices and quotations get their own suffix
const counterKey = (type) => (type === 'receipt' ? COUNTER_KEY : `${COUNTER_KEY}.${type}`);
const PREFIX_FIELD = { receipt: ['receiptPrefix', 'RCT'], invoice: ['invoicePrefix', 'INV'], quotation: ['quotationPrefix', 'QUO'] };

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};
const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or storage full: guest mode still works, it just won't remember */
  }
};

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Errors for blob requests arrive as a Blob; read the JSON message out of it.
async function guestError(err) {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message || 'Could not create the document';
    } catch {
      return 'Could not create the document';
    }
  }
  return errorMessage(err);
}

export default function Guest() {
  const [profile, setProfile] = useState(() => readJson(PROFILE_KEY)); // { fields, logoDataUrl }
  const [step, setStep] = useState(() => (readJson(PROFILE_KEY)?.fields?.businessName ? 'receipt' : 'business'));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [docType, setDocType] = useState('receipt');

  // free the blob URL when it changes or the page closes
  useEffect(() => () => result?.url && URL.revokeObjectURL(result.url), [result]);

  async function saveBusiness(fd) {
    const fields = {};
    for (const [k, v] of fd.entries()) if (typeof v === 'string' && k !== 'removeLogo') fields[k] = v;
    const file = fd.get('logo');
    let logoDataUrl = profile?.logoDataUrl || null;
    if (file instanceof File && file.size) logoDataUrl = await readAsDataUrl(file);
    else if (fd.get('removeLogo') === 'true') logoDataUrl = null;
    const next = { fields, logoDataUrl };
    setProfile(next);
    writeJson(PROFILE_KEY, next);
    setError('');
    setStep('receipt');
  }

  async function createReceipt(payload) {
    setBusy(true);
    setError('');
    try {
      const { fields, logoDataUrl } = profile;
      const type = payload.docType || docType;
      const counter = (Number(localStorage.getItem(counterKey(type))) || 0) + 1;
      const [prefixField, prefixDefault] = PREFIX_FIELD[type];
      const receiptNumber = `${fields[prefixField] || prefixDefault}-${String(counter).padStart(5, '0')}`;

      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.append(k, v);
      fd.append('receiptNumber', receiptNumber);
      fd.append('receipt', JSON.stringify(payload));
      if (logoDataUrl) {
        const blob = await (await fetch(logoDataUrl)).blob();
        fd.append('logo', blob, blob.type === 'image/png' ? 'logo.png' : 'logo.jpg');
      }

      const res = await api.post('/guest/receipt', fd, { responseType: 'blob' });
      try {
        localStorage.setItem(counterKey(type), String(counter));
      } catch {
        /* ignore */
      }
      const totals = computeTotals(payload.items, {
        discount: Number(payload.discount) || 0,
        taxRate: Number(payload.taxRate) || 0,
      });
      setResult({
        blob: res.data,
        url: URL.createObjectURL(res.data),
        receiptNumber,
        docType: type,
        dueDate: payload.dueDate,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        total: totals.total,
      });
      setStep('done');
    } catch (err) {
      setError(await guestError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" aria-label="Receiptly home">
            <Logo tone="light" />
          </Link>
          <nav className="nav nav-always" aria-label="Account">
            <Link to="/login">Sign in</Link>
            <Link to="/register">Create account</Link>
          </nav>
        </div>
      </header>
      <main className="container" id="main">
        <p className="notice">
          <strong>Guest mode.</strong> Nothing is saved on our servers, so download each document when it is ready.
          Your business details are remembered on this device only.
        </p>

        {step === 'business' && (
          <div className="card narrow">
            <h1>Your business</h1>
            <p className="lede">These details print on every document.</p>
            <BusinessForm
              mode="guest"
              initial={{ ...(profile?.fields || {}), logoDataUrl: profile?.logoDataUrl }}
              onSubmit={saveBusiness}
              busy={false}
              error={error}
              submitLabel="Continue"
            />
          </div>
        )}

        {step === 'receipt' && profile && (
          <>
            <p className="guest-who">
              Documents from <strong>{profile.fields.businessName}</strong>{' '}
              <button type="button" className="link-btn" onClick={() => setStep('business')}>
                Edit business details
              </button>
            </p>
            <div className="chips" role="group" aria-label="Document type">
              {DOC_TYPE_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`chip${docType === k ? ' is-on' : ''}`}
                  aria-pressed={docType === k}
                  onClick={() => {
                    setDocType(k);
                    setError('');
                  }}
                >
                  {DOC_TYPES[k].label}
                </button>
              ))}
            </div>
            <ReceiptForm
              key={`${formKey}-${docType}`}
              docType={docType}
              currency={profile.fields.currency || 'NGN'}
              heading={`Write ${/^[aeiou]/.test(DOC_TYPES[docType].noun) ? 'an' : 'a'} ${DOC_TYPES[docType].noun}`}
              onSubmit={createReceipt}
              busy={busy}
              error={error}
              submitLabel={`Create ${DOC_TYPES[docType].noun}`}
            />
          </>
        )}

        {step === 'done' && result && (
          <GuestResult
            result={result}
            profile={profile}
            onAnother={() => {
              setResult(null);
              setFormKey((k) => k + 1);
              setStep('receipt');
            }}
          />
        )}
        <PoweredBy className="page-powered" />
      </main>
    </>
  );
}

function GuestResult({ result, profile, onAnother }) {
  const toast = useToast();
  const { fields } = profile;
  const T = DOC_TYPES[result.docType || 'receipt'];
  const filename = `${T.label}-${result.receiptNumber}.pdf`;
  const total = formatMoney(result.total, fields.currency || 'NGN');
  const phone = normalizePhone(result.customerPhone, fields.country);
  const text = fileMessage({
    businessName: fields.businessName,
    docType: result.docType || 'receipt',
    number: result.receiptNumber,
    customerName: result.customerName,
    total,
    dueDate: result.dueDate,
  });
  const waUrl = `https://wa.me/${phone || ''}?text=${encodeURIComponent(text)}`;

  const fileShare = canShareFiles();

  async function sendPdf() {
    const tab = fileShare ? null : window.open('', '_blank');
    try {
      const out = await sharePdfFile({ blob: result.blob, filename, text, fallbackUrl: waUrl, tab });
      if (out === 'downloaded') toast.info('PDF downloaded. In the WhatsApp chat that opened, tap the paperclip and attach it.');
    } catch {
      tab?.close();
      toast.error('Could not send the PDF. Download it and attach it in WhatsApp instead.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{result.receiptNumber}</h1>
          <p className="muted">
            {result.customerName} · {total}
          </p>
        </div>
        <div className="actions">
          <a className="btn" href={result.url} download={filename}>
            <Icon name="download" /> Download PDF
          </a>
          <button type="button" className="btn btn-secondary" onClick={onAnother}>
            <Icon name="plus" /> New document
          </button>
        </div>
      </div>

      <section className="card share-card" aria-labelledby="g-share">
        <h2 id="g-share">Send to {result.customerName}</h2>
        <div className="actions">
          <button type="button" className="btn btn-whatsapp" onClick={sendPdf}>
            <Icon name="share" /> Send PDF on WhatsApp
          </button>
        </div>
        <p className="hint">
          {fileShare
            ? `Your phone's share sheet opens with the PDF attached. Choose WhatsApp, then ${result.customerName}. `
            : 'The PDF downloads and WhatsApp opens. Tap the paperclip, choose Document and pick the PDF. '}
          {!phone && 'No valid phone number was entered, so WhatsApp will ask you to pick the contact.'}
        </p>
      </section>

      <section className="card upsell">
        <h2>Want to keep your documents?</h2>
        <p>
          An account saves every receipt, invoice and quotation, lets you send one again any time from your list, and
          shares it with a private link.
        </p>
        <Link to="/register" className="btn">
          Create an account
        </Link>
      </section>

      <iframe title={`${T.label} PDF`} src={result.url} className="pdf-frame" />
    </>
  );
}
