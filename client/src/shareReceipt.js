// Sends the receipt PDF itself on WhatsApp.
// Phones: the share sheet opens with the PDF attached; pick WhatsApp and the customer.
// Computers (no file sharing): the PDF downloads and WhatsApp opens at the customer's chat to attach it.
// (A plain wa.me link can only carry text; sending a file by itself needs the paid WhatsApp Business API.)

function pdfFile(blob, filename) {
  return new File([blob], filename, { type: 'application/pdf' });
}

export function canShareFiles() {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [pdfFile(new Blob(['x']), 'x.pdf')] });
  } catch {
    return false;
  }
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Resolves with 'shared', 'downloaded' or 'cancelled'.
 * `tab` is an already-open blank tab (opened inside the click, so popup blockers allow it) for the fallback.
 */
export async function sharePdfFile({ blob, filename, text, fallbackUrl, tab }) {
  const file = pdfFile(blob, filename);
  if (canShareFiles()) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // the browser refused (for example the tap was too long ago): fall back to download + chat
    }
  }
  download(blob, filename);
  if (tab && !tab.closed) {
    tab.opener = null;
    tab.location.href = fallbackUrl;
  } else {
    window.open(fallbackUrl, '_blank', 'noopener');
  }
  return 'downloaded';
}
