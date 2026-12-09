import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import PoweredBy from './PoweredBy.jsx';

const TEETH = 22;
const ZIGZAG = ['0,0']
  .concat(
    Array.from({ length: TEETH }, (_, i) => {
      const w = 264 / TEETH;
      return `${(i + 0.5) * w},9 ${(i + 1) * w},0`;
    }),
  )
  .join(' ');

// Decorative sample only: hidden from assistive tech.
function Slip() {
  return (
    <div className="slip-wrap" aria-hidden="true">
      <div className="slip">
        <div className="slip-head">
          <span className="slip-logo" />
          <div>
            <strong>Your Business Ltd</strong>
            <span>12 Market Road, Ibadan</span>
          </div>
        </div>
        <div className="slip-meta">
          <span>Receipt RCT-00042</span>
          <span>23 Nov 2026</span>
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
          <span>Total</span>
          <span>NGN 32,500.00</span>
        </div>
        <span className="stamp">PAID</span>
        <svg className="slip-edge" viewBox="0 0 264 9" preserveAspectRatio="none" focusable="false">
          <polygon points={ZIGZAG} />
        </svg>
      </div>
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children, footer, wide = false }) {
  return (
    <div className={`auth${wide ? ' auth-wide' : ''}`}>
      <aside className="auth-panel">
        <Link to="/" aria-label="Receiptly home">
          <Logo tone="light" />
        </Link>
        <div className="auth-pitch">
          <h2>Documents your customers will keep.</h2>
          <p>Add your logo once. Every receipt, invoice and quotation goes out as a clean PDF with your business name on it.</p>
        </div>
        <Slip />
      </aside>
      <main className="auth-main">
        <div className="auth-form-wrap">
          <h1>{title}</h1>
          <p className="lede">{subtitle}</p>
          {children}
          <p className="auth-foot">{footer}</p>
          <PoweredBy className="auth-powered" />
        </div>
      </main>
    </div>
  );
}
