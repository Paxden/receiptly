import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { canShareFiles, sharePdfFile } from '../shareReceipt.js';
import api, { errorMessage } from '../api.js';
import { TableSkeleton, Skeleton } from '../components/Skeleton.jsx';
import { useToast } from '../toast.jsx';
import { formatDate, formatMoney, formatMoneyShort } from '../money.js';
import { DOC_TYPES, DOC_TYPE_KEYS, docConfig, pdfName } from '../docTypes.js';

function statusBadge(r) {
  if (r.status === 'void') return <span className="badge bad">Void</span>;
  if (r.convertedTo) return <span className="badge good">Paid</span>;
  if (r.sharedAt || r.emailedAt) return <span className="badge good">{r.sharedAt ? 'Shared' : 'Emailed'}</span>;
  return <span className="badge">Issued</span>;
}


// One table row. Memoised: the list only re-renders the row whose data or busy state changed.
const DocRow = memo(function DocRow({ r, busy, onShare, onEmail, onOpen }) {
  const noun = docConfig(r).noun;
  return (
    // the whole row opens the document; the buttons inside keep their own jobs
    <tr className="row-link" onClick={(e) => !e.target.closest('a, button') && onOpen(r._id)}>
      <td>
        <Link to={`/receipts/${r._id}`}>{r.receiptNumber}</Link>
        <span className="type-tag">{docConfig(r).label}</span>
      </td>
      <td>{formatDate(r.date)}</td>
      <td>
        {r.customerName}
        <span className="status-inline">{statusBadge(r)}</span>
      </td>
      <td className="num" title={formatMoney(r.total, r.currency)}>
        {formatMoneyShort(r.total, r.currency)}
      </td>
      <td className="col-status">{statusBadge(r)}</td>
      <td className="row-actions">
        {r.status !== 'void' && (
          <>
            <button
              type="button"
              className="icon-btn"
              title="Send PDF on WhatsApp"
              aria-label={`Send ${noun} ${r.receiptNumber} PDF on WhatsApp`}
              disabled={busy}
              onClick={() => onShare(r)}
            >
              <Icon name="share" />
            </button>
            {r.customerEmail && (
              <button
                type="button"
                className="icon-btn"
                title={`Email to ${r.customerEmail}`}
                aria-label={`Email ${noun} ${r.receiptNumber} to ${r.customerEmail}`}
                disabled={busy}
                onClick={() => onEmail(r)}
              >
                <Icon name="mail" />
              </button>
            )}
          </>
        )}
      </td>
    </tr>
  );
});

export default function Dashboard() {
  const toast = useToast();
  const navigate = useNavigate();
  const openDoc = useCallback((id) => navigate(`/receipts/${id}`), [navigate]);
  const [stats, setStats] = useState(null);
  const [data, setData] = useState({ receipts: [], total: 0, pages: 1 });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const busyRef = useRef(false); // one share or email at a time, even on a fast double tap

  // totals and the list load at the same time; each request is cancelled if the page changes first
  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get('/receipts/stats', { signal: ctrl.signal })
      .then((res) => setStats(res.data))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(
      () => {
        setLoading(true);
        api
          .get('/receipts', { params: { q, page, type }, signal: ctrl.signal })
          .then((res) => {
            setData(res.data);
            setError('');
            setLoading(false);
          })
          .catch((err) => {
            if (ctrl.signal.aborted) return; // a newer search replaced this one
            setError(errorMessage(err));
            setLoading(false);
          });
      },
      q ? 300 : 0, // wait for a pause in typing before searching
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, page, type]);

  const patch = useCallback(
    (id, fields) => setData((d) => ({ ...d, receipts: d.receipts.map((r) => (r._id === id ? { ...r, ...fields } : r)) })),
    [],
  );

  // Send the PDF from the list. Phones get the share sheet with the file attached; computers get the PDF
  // downloaded and WhatsApp opened at the customer's chat. The fallback tab is opened inside the tap.
  const shareWhatsApp = useCallback(
    async (r) => {
      if (busyRef.current) return;
      busyRef.current = true;
      const tab = canShareFiles() ? null : window.open('', '_blank');
      setBusyId(r._id);
      try {
        const [{ data: share }, pdf] = await Promise.all([
          api.get(`/receipts/${r._id}/share`),
          api.get(`/receipts/${r._id}/pdf`, { responseType: 'blob' }),
        ]);
        const result = await sharePdfFile({
          blob: pdf.data,
          filename: pdfName(r),
          text: share.fileMessage,
          fallbackUrl: share.fileWhatsappUrl,
          tab,
        });
        if (result !== 'cancelled') {
          patch(r._id, { sharedAt: new Date().toISOString() }); // show "Shared" now, tell the server in the background
          api.post(`/receipts/${r._id}/shared`).catch(() => {});
        }
        if (result === 'downloaded') toast.info('PDF downloaded. In the WhatsApp chat that opened, tap the paperclip and attach it.');
      } catch (err) {
        tab?.close();
        toast.error(errorMessage(err));
      } finally {
        busyRef.current = false;
        setBusyId(null);
      }
    },
    [patch, toast],
  );

  const emailReceipt = useCallback(
    async (r) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusyId(r._id);
      try {
        const { data: res } = await api.post(`/receipts/${r._id}/send`);
        patch(r._id, { emailedAt: res.receipt.emailedAt, emailedTo: res.receipt.emailedTo });
        toast.success(res.message);
      } catch (err) {
        toast.error(errorMessage(err));
      } finally {
        busyRef.current = false;
        setBusyId(null);
      }
    },
    [patch, toast],
  );

  return (
    <>
      <div className="page-head">
        <h1>Documents</h1>
        <Link to="/documents/new" className="btn">
          <Icon name="plus" /> New document
        </Link>
      </div>

      {!stats && (
        <div className="stats" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="card stat stat-skeleton">
              <Skeleton width="40%" height={14} />
              <Skeleton width="60%" height={28} />
              <Skeleton width="30%" height={14} />
            </div>
          ))}
        </div>
      )}
      {stats && (
        <div className="stats">
          <div className="card stat">
            <span className="muted">This month</span>
            <strong title={formatMoney(stats.thisMonth.total, stats.currency)}>{formatMoneyShort(stats.thisMonth.total, stats.currency, 1e9)}</strong>
            <span className="muted">{stats.thisMonth.count} receipts</span>
          </div>
          <div className="card stat">
            <span className="muted">All time</span>
            <strong title={formatMoney(stats.allTime.total, stats.currency)}>{formatMoneyShort(stats.allTime.total, stats.currency, 1e9)}</strong>
            <span className="muted">{stats.allTime.count} receipts</span>
          </div>
        </div>
      )}

      <div className="card">
        <div className="chips" role="group" aria-label="Filter by type">
          {[['', 'All'], ...DOC_TYPE_KEYS.map((k) => [k, DOC_TYPES[k].plural])].map(([key, label]) => (
            <button
              key={key || 'all'}
              type="button"
              className={`chip${type === key ? ' is-on' : ''}`}
              aria-pressed={type === key}
              onClick={() => {
                setType(key);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="search-box">
        <Icon name="search" className="search-icon" />
        <input
          className="search"
          placeholder="Search by customer, email or number"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {loading && data.receipts.length === 0 && <TableSkeleton />}
        {!loading && data.receipts.length === 0 && !error && (
          <p className="muted center pad">
            {q || type ? 'Nothing matches your search.' : 'No documents yet. Create your first one.'}
          </p>
        )}
        {data.receipts.length > 0 && (
          <div className={`table-wrap${loading ? ' is-loading' : ''}`}>
            <table className="table">
              <thead>
                <tr>
                  <th>Number</th>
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
                  <DocRow key={r._id} r={r} busy={busyId === r._id} onShare={shareWhatsApp} onEmail={emailReceipt} onOpen={openDoc} />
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
