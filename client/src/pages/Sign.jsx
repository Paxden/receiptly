import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errorMessage } from '../api.js';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import SignaturePad from '../components/SignaturePad.jsx';
import { formatDate, formatMoney } from '../money.js';

// Public page the customer opens from WhatsApp: check the document, draw a signature, done.
export default function Sign() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  useEffect(() => {
    api
      .get(`/public/sign/${token}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [token]);

  async function save(signature) {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/public/sign/${token}`, { signature });
      setDone(res.data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const money = (n) => formatMoney(n, data.currency);
  const noun = (data?.docLabel || 'Receipt').toLowerCase();
  const isQuote = data?.docType === 'quotation';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Logo tone="light" />
        </div>
      </header>
      <main className="container narrow-page" id="main">
        {!data && !error && <p className="muted center">Loading…</p>}
        {!data && error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {data && (
          <section className="card">
            <h1>{isQuote ? 'Accept your quotation' : `Confirm your ${noun}`}</h1>
            <p className="muted">
              {data.businessName} · {data.receiptNumber} · {formatDate(data.date)}
            </p>

            <div className="table-wrap">
              <table className="items-table">
                <thead>
                  <tr>
                    <th scope="col">S/N</th>
                    <th scope="col">Description</th>
                    <th scope="col" className="num">Qty</th>
                    <th scope="col" className="num">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((it, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{it.description}</td>
                      <td className="num">{it.unit ? `${it.quantity} ${it.unit}` : it.quantity}</td>
                      <td className="num">{money(it.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="sign-total">
              Total <strong>{money(data.total)}</strong>
            </p>

            {done || data.signed ? (
              <div className="success" role="status">
                <p>
                  <Icon name="check" /> {done || `This ${noun} was signed on ${formatDate(data.signedAt)}.`}
                </p>
              </div>
            ) : data.status === 'void' ? (
              <p className="error" role="alert">
                This {noun} has been voided and can no longer be signed.
              </p>
            ) : (
              <>
                <h2 className="sign-title">Sign below, {data.customerName}</h2>
                <p className="hint">{isQuote ? `By signing you accept this quotation from ${data.businessName}.` : 'By signing you confirm you received the items above.'}</p>
                <SignaturePad onSave={save} busy={busy} saveLabel="Confirm and sign" />
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
              </>
            )}
          </section>
        )}
      </main>
    </>
  );
}
