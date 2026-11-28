import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import api, { errorMessage } from '../api.js';
import { computeTotals, formatMoney, round2, todayLocal } from '../money.js';

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'POS', 'Card', 'Cheque', 'Other'];
const emptyItem = () => ({ description: '', quantity: '1', unitPrice: '' });

export default function NewReceipt() {
  const { business } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    paymentMethod: 'Cash',
    discount: '',
    taxRate: '',
    notes: '',
    date: todayLocal(),
  });
  const [items, setItems] = useState([emptyItem()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const setItem = (index, key) => (e) =>
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, [key]: e.target.value } : it)));

  const totals = useMemo(
    () => computeTotals(items, { discount: Number(form.discount) || 0, taxRate: Number(form.taxRate) || 0 }),
    [items, form.discount, form.taxRate],
  );

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/receipts', { ...form, items });
      const id = data.receipt._id;
      navigate(`/receipts/${id}`, { state: { flash: 'Receipt created. Share it with your customer below.' } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card narrow form">
      <h1>New receipt</h1>

      <fieldset>
        <legend>Customer</legend>
        <div className="grid">
          <label className="span-2">
            Customer name *
            <input value={form.customerName} onChange={set('customerName')} required maxLength={120} />
          </label>
          <label>
            Email
            <input type="email" value={form.customerEmail} onChange={set('customerEmail')} />
          </label>
          <label>
            Phone
            <input value={form.customerPhone} onChange={set('customerPhone')} maxLength={40} />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Items sold</legend>
        <div className="items">
          {items.map((item, i) => (
            <div className="item-row" key={i}>
              <input
                placeholder="Item or service"
                value={item.description}
                onChange={setItem(i, 'description')}
                required
                maxLength={200}
                className="item-desc"
              />
              <input
                type="number"
                min="0.01"
                step="any"
                placeholder="Qty"
                value={item.quantity}
                onChange={setItem(i, 'quantity')}
                required
                className="item-qty"
              />
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Price"
                value={item.unitPrice}
                onChange={setItem(i, 'unitPrice')}
                required
                className="item-price"
              />
              <span className="item-total">
                {formatMoney(round2((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)), business.currency)}
              </span>
              <button
                type="button"
                className="link-btn danger"
                disabled={items.length === 1}
                onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label={`Remove item ${i + 1}`}
              >
                <Icon name="close" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={items.length >= 50}
          onClick={() => setItems((prev) => [...prev, emptyItem()])}
        >
          <Icon name="plus" /> Add item
        </button>
      </fieldset>

      <fieldset>
        <legend>Payment</legend>
        <div className="grid">
          <label>
            Payment method
            <select value={form.paymentMethod} onChange={set('paymentMethod')}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input type="date" value={form.date} onChange={set('date')} required />
          </label>
          <label>
            Discount ({business.currency})
            <input type="number" min="0" step="any" value={form.discount} onChange={set('discount')} />
          </label>
          <label>
            Tax / VAT (%)
            <input type="number" min="0" max="100" step="any" value={form.taxRate} onChange={set('taxRate')} />
          </label>
          <label className="span-2">
            Notes (optional)
            <textarea rows={2} maxLength={500} value={form.notes} onChange={set('notes')} />
          </label>
        </div>
      </fieldset>

      <div className="totals">
        <div>
          <span>Subtotal</span>
          <span>{formatMoney(totals.subtotal, business.currency)}</span>
        </div>
        {totals.discount > 0 && (
          <div>
            <span>Discount</span>
            <span>-{formatMoney(totals.discount, business.currency)}</span>
          </div>
        )}
        {Number(form.taxRate) > 0 && (
          <div>
            <span>Tax ({form.taxRate}%)</span>
            <span>{formatMoney(totals.tax, business.currency)}</span>
          </div>
        )}
        <div className="grand">
          <span>Total</span>
          <span>{formatMoney(totals.total, business.currency)}</span>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>
        <Icon name="receipt" /> {busy ? 'Creating…' : 'Create receipt'}
      </button>
    </form>
  );
}
