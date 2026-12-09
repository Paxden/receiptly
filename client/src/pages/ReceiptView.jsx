import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import SignaturePad from '../components/SignaturePad.jsx';
import api, { errorMessage } from '../api.js';
import { formatDate, formatMoney } from '../money.js';
import { canShareFiles, sharePdfFile } from '../shareReceipt.js';
import { DOC_TYPES, docTypeOf, pdfName } from '../docTypes.js';
import { PageSkeleton } from '../components/Skeleton.jsx';
import { useToast } from '../toast.jsx';

export default function ReceiptView() {
  const { id } = useParams();
  const { state } = useLocation();
  const toast = useToast();
  const sendingRef = useRef(false);
  const [receipt, setReceipt] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfBlob, setPdfBlob] = useState(null); // kept ready so sharing can start straight from the tap
  const [share, setShare] = useState(null);
  const [copied, setCopied] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signBusy, setSignBusy] = useState(false);
  const [error, setError] = useState('');

  const loadPdf = useCallback(async (signal) => {
    const res = await api.get(`/receipts/${id}/pdf`, { responseType: 'blob', signal });
    setPdfBlob(res.data);
    setPdfUrl(URL.createObjectURL(res.data));
  }, [id]);

  // the document, its PDF and its share links all load at once; leaving the page cancels them
  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get(`/receipts/${id}`, { signal: ctrl.signal })
      .then((res) => setReceipt(res.data.receipt))
      .catch((err) => !ctrl.signal.aborted && setError(errorMessage(err)));
    loadPdf(ctrl.signal).catch((err) => {
      if (!ctrl.signal.aborted) toast.error('Could not load the PDF preview.');
      void err;
    });
    api
      .get(`/receipts/${id}/share`, { signal: ctrl.signal })
      .then((res) => setShare(res.data))
      .catch(() => {});
    return () => ctrl.abort();
  }, [id, loadPdf, toast]);

  // the creation message arrives with the navigation
  useEffect(() => {
    if (state?.flash) toast.success(state.flash);
  }, [state, toast]);

  // Free the previous blob URL whenever it changes or the page unmounts
  useEffect(() => () => pdfUrl && URL.revokeObjectURL(pdfUrl), [pdfUrl]);

  async function markShared() {
    try {
      const { data } = await api.post(`/receipts/${id}/shared`);
      setReceipt((prev) => ({ ...prev, sharedAt: data.receipt.sharedAt }));
    } catch {
      /* the share itself already happened; the badge is a nicety */
    }
  }

  async function saveSignature(signature) {
    if (signBusy) return;
    setSignBusy(true);
    try {
      const { data } = await api.post(`/receipts/${id}/signature`, { signature });
      setReceipt(data.receipt);
      setSigning(false);
      toast.success('Signature added.');
      await loadPdf();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSignBusy(false);
    }
  }

  // The customer may have signed from their own phone since this page loaded.
  async function checkSignature() {
    try {
      const { data } = await api.get(`/receipts/${id}`);
      setReceipt(data.receipt);
      if (data.receipt.signedAt) {
        toast.success('The customer has signed.');
        await loadPdf();
      } else {
        toast.info('Not signed yet.');
      }
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function sendEmail() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setEmailing(true);
    try {
      const { data } = await api.post(`/receipts/${id}/send`);
      setReceipt(data.receipt);
      toast.success(data.message);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      sendingRef.current = false;
      setEmailing(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Link copied.');
      markShared();
    } catch {
      toast.error('Could not copy. Long-press the link to copy it instead.');
    }
  }

  async function sendPdf() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    // open the fallback tab inside the tap itself, so the browser does not block it
    const tab = canShareFiles() ? null : window.open('', '_blank');
    try {
      const result = await sharePdfFile({
        blob: pdfBlob,
        filename: pdfName(receipt),
        text: share.fileMessage,
        fallbackUrl: share.fileWhatsappUrl,
        tab,
      });
      if (result !== 'cancelled') markShared();
      if (result === 'downloaded') {
        toast.info('PDF downloaded. In the WhatsApp chat that opened, tap the paperclip and attach it.');
      }
    } catch {
      tab?.close();
      toast.error('Could not send the PDF. Download it and attach it in WhatsApp instead.');
    } finally {
      sendingRef.current = false;
    }
  }

  const fileShare = canShareFiles();

  async function voidReceipt() {
    if (!window.confirm(`Void this ${t.noun}? It stays on record but is marked VOID and excluded from your totals.`)) {
      return;
    }
    try {
      const { data } = await api.post(`/receipts/${id}/void`);
      setReceipt(data.receipt);
      toast.success(`${t.label} voided.`);
      await loadPdf();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const t = DOC_TYPES[docTypeOf(receipt)];

  if (!receipt) return error ? <p className="error" role="alert">{error}</p> : <PageSkeleton label="Loading document" />;

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/documents" className="muted">
            <Icon name="back" /> All documents
          </Link>
          <h1>
            {receipt.receiptNumber} <span className="type-tag">{t.label}</span> {receipt.status === 'void' && <span className="badge bad">Void</span>}
          </h1>
          <p className="muted">
            {receipt.customerName} · {formatDate(receipt.date)} · {formatMoney(receipt.total, receipt.currency)}
          </p>
        </div>
        <div className="actions">
          {pdfUrl && (
            <a className="btn" href={pdfUrl} download={pdfName(receipt)}>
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

      {error && <p className="error" role="alert">{error}</p>}

      {receipt.status !== 'void' && (
        <section className="card share-card" aria-labelledby="share-title">
          <h2 id="share-title">Send to {receipt.customerName}</h2>
          <div className="actions">
            <button type="button" className="btn btn-whatsapp" onClick={sendPdf} disabled={!share || !pdfBlob}>
              <Icon name="share" /> Send PDF on WhatsApp
            </button>
            {share?.emailEnabled && receipt.customerEmail && (
              <button type="button" className="btn btn-secondary" onClick={sendEmail} disabled={emailing}>
                <Icon name="mail" /> {emailing ? 'Sending…' : receipt.emailedAt ? 'Email again' : 'Email PDF'}
              </button>
            )}
          </div>
          <p className="hint">
            {fileShare
              ? `Your phone's share sheet opens with the PDF attached. Choose WhatsApp, then ${receipt.customerName}.`
              : `The PDF downloads and WhatsApp opens${share?.hasPhone ? ` at ${receipt.customerName}'s chat` : ''}. Tap the paperclip, choose Document and pick the PDF.`}
            {receipt.sharedAt && ` Last shared ${new Date(receipt.sharedAt).toLocaleString()}.`}
            {receipt.emailedAt && ` Last emailed to ${receipt.emailedTo} on ${new Date(receipt.emailedAt).toLocaleString()}.`}
          </p>
          <details className="more-ways">
            <summary>Send a link instead</summary>
            <div className="actions">
              <a
                className="btn btn-secondary"
                href={share?.whatsappUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!share}
                onClick={markShared}
              >
                <Icon name="share" /> WhatsApp link message
              </a>
              <button type="button" className="btn btn-secondary" onClick={copyLink} disabled={!share}>
                <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Link copied' : 'Copy link'}
              </button>
            </div>
          </details>
        </section>
      )}

      {receipt.status !== 'void' && (
        <section className="card share-card" aria-labelledby="sig-title">
          <h2 id="sig-title">{receipt.docType === 'quotation' ? 'Customer acceptance' : 'Customer signature'}</h2>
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
                is added to the {t.noun} and you can send the finished PDF. A {t.noun} can be signed once.
              </p>
            </>
          )}
        </section>
      )}

      {pdfUrl && <iframe title={`${t.label} PDF`} src={pdfUrl} className="pdf-frame" loading="lazy" />}
    </>
  );
}
