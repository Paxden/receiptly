import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import PoweredBy from '../components/PoweredBy.jsx';
import ThemeThumb from '../components/ThemeThumb.jsx';
import { DOC_TYPES, DOC_TYPE_KEYS, THEMES } from '../docTypes.js';

// What the sample slip shows for each document type. Sample figures only.
const SAMPLE = {
  receipt: { no: 'RCT-00042', side: 'Paid by', sideValue: 'Bank transfer', stamp: 'PAID', total: 'NGN 32,500.00' },
  invoice: { no: 'INV-00017', side: 'Due', sideValue: '16 Dec 2026', stamp: 'DUE', total: 'NGN 32,500.00' },
  quotation: { no: 'QUO-00008', side: 'Valid until', sideValue: '30 Dec 2026', stamp: 'OFFER', total: 'NGN 32,500.00' },
};

function HeroSlip() {
  const [type, setType] = useState('receipt');
  const t = DOC_TYPES[type];
  const s = SAMPLE[type];
  return (
    <div className="lp-demo">
      <div className="chips lp-tabs" role="tablist" aria-label="Document type">
        {DOC_TYPE_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={type === k}
            className={`chip${type === k ? ' is-on' : ''}`}
            onClick={() => setType(k)}
          >
            {DOC_TYPES[k].label}
          </button>
        ))}
      </div>
      <div className="lp-slip" role="tabpanel" aria-label={`Sample ${t.noun}`}>
        <div className="lp-slip-head">
          <span className="slip-logo" />
          <div>
            <strong>Amaka Fabrics Ltd</strong>
            <span>12 Market Road, Ibadan</span>
          </div>
          <span className="lp-slip-title">{t.label}</span>
        </div>
        <div className="slip-meta">
          <span>{s.no}</span>
          <span>
            {s.side}: {s.sideValue}
          </span>
        </div>
        <div className="slip-row">
          <span>Ankara fabric × 2</span>
          <span>25,000.00</span>
        </div>
        <div className="slip-row">
          <span>Tailoring</span>
          <span>7,500.00</span>
        </div>
        <div className="slip-total">
          <span>{t.totalLabel}</span>
          <span>{s.total}</span>
        </div>
        <span className="stamp" key={type}>
          {s.stamp}
        </span>
      </div>
      <p className="lp-demo-note" aria-live="polite">
        {t.blurb}
      </p>
    </div>
  );
}

const STEPS = [
  ['Add your business', 'Upload your logo, enter your details and pick how your documents look. You do this once.'],
  ['Write the document', 'Choose receipt, invoice or quotation. Add each item to the table with its quantity and price.'],
  ['Send the PDF', 'Share it on WhatsApp with the PDF attached, or email it. Send it again any time from your list.'],
];

const FEATURES = [
  ['Your logo on everything', 'Every PDF carries your logo, address, phone number and registration number.'],
  ['Customer signature', 'The customer signs on your phone or on their own, and the signature prints on the PDF.'],
  ['Numbered for you', 'Receipts, invoices and quotations each count up on their own, with a prefix you choose.'],
  ['No account needed to try', 'Write a document as a guest. Nothing is saved on our servers.'],
];

export default function Landing() {
  return (
    <div className="lp">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="lp-top">
        <div className="lp-wrap lp-top-inner">
          <Link to="/" aria-label="Receiptly home">
            <Logo />
          </Link>
          <nav className="lp-nav" aria-label="Account">
            <Link to="/login">Sign in</Link>
            <Link to="/register" className="btn">
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-inner">
            <div className="lp-hero-copy">
              <h1>Receipts, invoices and quotations that look like your business.</h1>
              <p className="lp-lede">
                Add your logo once. Write a document in a minute and send the PDF to your customer on WhatsApp.
              </p>
              <div className="lp-actions">
                <Link to="/register" className="btn">
                  <Icon name="plus" /> Create an account
                </Link>
                <Link to="/guest" className="btn btn-secondary">
                  Try it as a guest
                </Link>
              </div>
              <p className="lp-small">No account needed to try. Guest documents are not saved on our servers.</p>
            </div>
            <HeroSlip />
          </div>
        </section>

        <section className="lp-section" aria-labelledby="how">
          <div className="lp-wrap">
            <h2 id="how">From blank page to sent in three steps</h2>
            <ol className="lp-steps">
              {STEPS.map(([title, text]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section lp-section-paper" aria-labelledby="styles">
          <div className="lp-wrap">
            <h2 id="styles">Pick the style that suits you</h2>
            <p className="lp-section-lede">Three PDF styles to start. Change it in Settings and every document follows.</p>
            <ul className="lp-styles">
              {THEMES.map((t) => (
                <li key={t.key}>
                  <ThemeThumb theme={t.key} />
                  <strong>{t.name}</strong>
                  <span>{t.blurb}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="more">
          <div className="lp-wrap">
            <h2 id="more">Built for the way you sell</h2>
            <dl className="lp-features">
              {FEATURES.map(([title, text]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="lp-cta" aria-labelledby="cta">
          <div className="lp-wrap lp-cta-inner">
            <h2 id="cta">Write your first document today.</h2>
            <div className="lp-actions">
              <Link to="/register" className="btn">
                Create an account
              </Link>
              <Link to="/guest" className="btn btn-secondary">
                Try it as a guest
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-inner">
          <Logo size={24} />
          <nav aria-label="Footer">
            <Link to="/login">Sign in</Link>
            <Link to="/register">Create account</Link>
            <Link to="/guest">Guest mode</Link>
          </nav>
          <PoweredBy />
        </div>
      </footer>
    </div>
  );
}
