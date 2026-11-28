import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import SignaturePad from '../components/SignaturePad.jsx';
import api, { errorMessage } from '../api.js';
import { formatDate, formatMoney } from '../money.js';

export default function ReceiptView() {
  const { id } = useParams();
  const { state } = useLocation();
  const [receipt, setReceipt] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [share, setShare] = useState(null);
  const [copied, setCopied] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signBusy, setSignBusy] = useState(false);
  const [flash, setFlash] = useState(state?.flash || '');
  const [error, setError] = useState('');

  const loadPdf = useCallback(async () => {
    const res = await api.get(`/receipts/${id}/pdf`, { responseType: 'blob' });
    setPdfUrl(URL.createObjectURL(res.data));
  }, [id]);

  useEffect(() => {
    api
      .get(`/receipts/${id}`)
      .then((res) => {
        setReceipt(res.data.receipt);
      })
      .catch((err) => setError(errorMessage(err)));
    loadPdf().catch(() => setError((prev) => prev || 'Could not load the PDF preview.'));
  }, [id, loadPdf]);

  // Free the previous blob URL whenever it changes or the page unmounts
  useEffect(() => () => pdfUrl && URL.revokeObjectURL(pdfUrl), [pdfUrl]);

  useEffect(() => {
    api
      .get(`/receipts/${id}/share`)
      .then((res) => setShare(res.data))
      .catch(() => {});
  }, [id]);

  async function markShared() {
    try {
      const { data } = await api.post(`/receipts/${id}/shared`);
      setReceipt((prev) => ({ ...prev, sharedAt: data.receipt.sharedAt }));
    } catch {
      /* the share itself already happened; the badge is a nicety */
    }
  }

  async function saveSignature(signature) {
    setSignBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/receipts/${id}/signature`, { signature });
      setReceipt(data.receipt);
      setSigning(false);
      setFlash('Signature added to the receipt.');
      await loadPdf();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSignBusy(false);
    }
  }

  // The customer may have signed from their own phone since this page loaded.
  async function checkSignature() {
    setError('');
    try {
      const { data } = await api.get(`/receipts/${id}`);
      setReceipt(data.receipt);
      if (data.receipt.signedAt) {
        setFlash('The customer has signed.');
        await loadPdf();
      } else {
        setFlash('Not signed yet.');
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function sendEmail() {
    setEmailing(true);
    setError('');
    setFlash('');
    try {
      const { data } = await api.post(`/receipts/${id}/send`);
      setReceipt(data.receipt);
      setFlash(data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setEmailing(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      markShared();
    } catch {
      setError('Could not copy. Long-press the link to copy it instead.');
    }
  }

  // Phones can attach the actual PDF through the share sheet; desktops fall back to the link.
  async function sharePdfFile() {
    try {
      const res = await api.get(`/receipts/${id}/pdf`, { responseType: 'blob' });
      const file = new File([res.data], `Receipt-${receipt.receiptNumber}.pdf`, { type: 'application/pdf' });
      await navigator.share({ files: [file], text: share.message });
      markShared();
    } catch (err) {
      if (err?.name !== 'AbortError') setError('Could not open the share sheet. Use the WhatsApp button instead.');
    }
  }

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });

  async function voidReceipt() {
    if (!window.confirm('Void this receipt? It stays on record but is marked VOID and excluded from your totals.')) {
      return;
    }
    try {
      const { data } = await api.post(`/receipts/${id}/void`);
      setReceipt(data.receipt);
      await loadPdf();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (!receipt) return error ? <p className="error" role="alert">{error}</p> : <p className="muted center">Loading…</p>;

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/" className="muted">
            <Icon name="back" /> All receipts
          </Link>
          <h1>
            {receipt.receiptNumber} {receipt.status === 'void' && <span className="badge bad">Void</span>}
          </h1>
          <p className="muted">
            {receipt.customerName} · {formatDate(receipt.date)} · {formatMoney(receipt.total, receipt.currency)}
          </p>
        </div>
        <div className="actions">
          {pdfUrl && (
            <a className="btn" href={pdfUrl} download={`Receipt-${receipt.receiptNumber}.pdf`}>
              <Icon name="download" /> Download PDF
            </a>
          )}
          {receipt.status !== 'void' && (
            <button type="button" className="btn btn-danger" onClick={voidReceipt}>
              <Icon name="ban" /> Void
            </button>
          )}
        </div>
      </div>

      {flash && <p className="success" role="status">{flash}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {receipt.status !== 'void' && (
        <section className="card share-card" aria-labelledby="share-title">
          <h2 id="share-title">Send to {receipt.customerName}</h2>
          <div className="actions">
            <a
              className="btn btn-whatsapp"
              href={share?.whatsappUrl || undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!share}
              onClick={markShared}
            >
              <Icon name="share" /> Share on WhatsApp
            </a>
            {canShareFiles && (
              <button type="button" className="btn btn-secondary" onClick={sharePdfFile} disabled={!share}>
                <Icon name="download" /> Send PDF file
              </button>
            )}
            {share?.emailEnabled && receipt.customerEmail && (
              <button type="button" className="btn btn-secondary" onClick={sendEmail} disabled={emailing}>
                <Icon name="mail" /> {emailing ? 'Sending…' : receipt.emailedAt ? 'Email again' : 'Email PDF'}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={copyLink} disabled={!share}>
              <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Link copied' : 'Copy link'}
            </button>
          </div>
          <p className="hint">
            {share && !share.hasPhone
              ? 'No valid phone number on this receipt, so WhatsApp will ask you to pick the contact. '
              : ''}
            {canShareFiles
              ? 'Share on WhatsApp sends a message with a link to the PDF. To attach the real PDF file, tap Send PDF file and pick WhatsApp. '
              : 'WhatsApp cannot attach a file from a link, so this sends a link to the PDF. To send the file itself, download the PDF and attach it in the chat. '}
            {receipt.sharedAt && ` Last shared ${new Date(receipt.sharedAt).toLocaleString()}.`}
            {receipt.emailedAt && ` Last emailed to ${receipt.emailedTo} on ${new Date(receipt.emailedAt).toLocaleString()}.`}
          </p>
        </section>
      )}

      {receipt.status !== 'void' && (
        <section className="card share-card" aria-labelledby="sig-title">
          <h2 id="sig-title">Customer signature</h2>
          {receipt.signedAt ? (
            <p className="signed-line">
              <Icon name="check" /> Signed {receipt.signedVia === 'link' ? 'by the customer on their phone' : 'on this device'} on{' '}
              {new Date(receipt.signedAt).toLocaleString()}. It prints on the PDF.
            </p>
          ) : signing ? (
            <>
              <p className="hint">Hand the phone to {receipt.customerName} to sign.</p>
              <SignaturePad onSave={saveSignature} onCancel={() => setSigning(false)} busy={signBusy} />
            </>
          ) : (
            <>
              <div className="actions">
                <a
                  className="btn btn-whatsapp"
                  href={share?.sign?.whatsappUrl || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!share?.sign}
                >
                  <Icon name="share" /> Ask customer to sign
                </a>
                <button type="button" className="btn btn-secondary" onClick={() => setSigning(true)}>
                  <Icon name="edit" /> Sign on this device
                </button>
                <button type="button" className="btn btn-secondary" onClick={checkSignature}>
                  Check if signed
                </button>
              </div>
              <p className="hint">
                Ask customer to sign sends a link on WhatsApp where they draw their signature. Once they have signed, it
                is added to the receipt and you can send the finished PDF. A receipt can be signed once.
              </p>
            </>
          )}
        </section>
      )}

      {pdfUrl && <iframe title="Receipt PDF" src={pdfUrl} className="pdf-frame" />}
    </>
  );
}
