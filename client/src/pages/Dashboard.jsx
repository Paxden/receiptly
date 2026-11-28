import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { canShareFiles, sharePdfFile } from '../shareReceipt.js';
import api, { errorMessage } from '../api.js';
import { formatDate, formatMoney } from '../money.js';

function statusBadge(r) {
  if (r.status === 'void') return <span className="badge bad">Void</span>;
  if (r.sharedAt || r.emailedAt) return <span className="badge good">{r.sharedAt ? 'Shared' : 'Emailed'}</span>;
  return <span className="badge">Issued</span>;
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [data, setData] = useState({ receipts: [], total: 0, pages: 1 });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api
      .get('/receipts/stats')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        setLoading(true);
        api
          .get('/receipts', { params: { q, page } })
          .then((res) => {
            setData(res.data);
            setError('');
          })
          .catch((err) => setError(errorMessage(err)))
          .finally(() => setLoading(false));
      },
      q ? 300 : 0,
    );
    return () => clearTimeout(timer);
  }, [q, page]);

  const patch = (id, fields) =>
    setData((d) => ({ ...d, receipts: d.receipts.map((r) => (r._id === id ? { ...r, ...fields } : r)) }));

  // Send the PDF from the list. Phones get the share sheet with the file attached; computers get the PDF
  // downloaded and WhatsApp opened at the customer's chat. The fallback tab is opened inside the tap.
  async function shareWhatsApp(r) {
    const tab = canShareFiles() ? null : window.open('', '_blank');
    setBusyId(r._id);
    setError('');
    setNotice('');
    try {
      const [{ data: share }, pdf] = await Promise.all([
        api.get(`/receipts/${r._id}/share`),
        api.get(`/receipts/${r._id}/pdf`, { responseType: 'blob' }),
      ]);
      const result = await sharePdfFile({
        blob: pdf.data,
        filename: `Receipt-${r.receiptNumber}.pdf`,
        text: share.fileMessage,
        fallbackUrl: share.fileWhatsappUrl,
        tab,
      });
      if (result !== 'cancelled') {
        const res = await api.post(`/receipts/${r._id}/shared`);
        patch(r._id, { sharedAt: res.data.receipt.sharedAt });
      }
      if (result === 'downloaded') setNotice('PDF downloaded. In the WhatsApp chat that opened, tap the paperclip and attach it.');
    } catch (err) {
      tab?.close();
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function emailReceipt(r) {
    setBusyId(r._id);
    setError('');
    setNotice('');
    try {
      const { data: res } = await api.post(`/receipts/${r._id}/send`);
      patch(r._id, { emailedAt: res.receipt.emailedAt, emailedTo: res.receipt.emailedTo });
      setNotice(res.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Receipts</h1>
        <Link to="/receipts/new" className="btn">
          <Icon name="plus" /> New receipt
        </Link>
      </div>

      {stats && (
        <div className="stats">
          <div className="card stat">
            <span className="muted">This month</span>
            <strong>{formatMoney(stats.thisMonth.total, stats.currency)}</strong>
            <span className="muted">{stats.thisMonth.count} receipts</span>
          </div>
          <div className="card stat">
            <span className="muted">All time</span>
            <strong>{formatMoney(stats.allTime.total, stats.currency)}</strong>
            <span className="muted">{stats.allTime.count} receipts</span>
          </div>
        </div>
      )}

      <div className="card">
        <div className="search-box">
        <Icon name="search" className="search-icon" />
        <input
          className="search"
          placeholder="Search by customer, email or receipt number"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
        {!loading && data.receipts.length === 0 && !error && (
          <p className="muted center pad">
            {q ? 'No receipts match your search.' : 'No receipts yet. Create your first one.'}
          </p>
        )}
        {data.receipts.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th className="num">Total</th>
                  <th className="col-status">Status</th>
                  <th className="num">
                    <span className="sr-only">Send</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.receipts.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <Link to={`/receipts/${r._id}`}>{r.receiptNumber}</Link>
                    </td>
                    <td>{formatDate(r.date)}</td>
                    <td>
                      {r.customerName}
                      <span className="status-inline">{statusBadge(r)}</span>
                    </td>
                    <td className="num">{formatMoney(r.total, r.currency)}</td>
                    <td className="col-status">{statusBadge(r)}</td>
                    <td className="row-actions">
                      {r.status !== 'void' && (
                        <>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Send PDF on WhatsApp"
                            aria-label={`Send receipt ${r.receiptNumber} PDF on WhatsApp`}
                            disabled={busyId === r._id}
                            onClick={() => shareWhatsApp(r)}
                          >
                            <Icon name="share" />
                          </button>
                          {r.customerEmail && (
                            <button
                              type="button"
                              className="icon-btn"
                              title={`Email to ${r.customerEmail}`}
                              aria-label={`Email receipt ${r.receiptNumber} to ${r.customerEmail}`}
                              disabled={busyId === r._id}
                              onClick={() => emailReceipt(r)}
                            >
                              <Icon name="mail" />
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.pages > 1 && (
          <div className="pager">
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <Icon name="prev" /> Previous
            </button>
            <span className="muted">
              Page {data.page || page} of {data.pages}
            </span>
            <button className="btn btn-secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
              Next <Icon name="next" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
