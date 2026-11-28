import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const INK = '#1b3350';
const HEIGHT = 180;
const MAX_CHARS = 75000; // stays under the server's 100kb body limit

// A drawing area for finger or mouse. Calls onSave(pngDataUrl) when the person confirms.
export default function SignaturePad({ onSave, onCancel, busy, saveLabel = 'Save signature' }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    const dpr = window.devicePixelRatio || 1;
    const width = wrap.current.clientWidth;
    c.width = width * dpr;
    c.height = HEIGHT * dpr;
    c.style.width = `${width}px`;
    c.style.height = `${HEIGHT}px`;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
  }, []);

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  function down(e) {
    e.preventDefault();
    canvas.current.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = canvas.current.getContext('2d');
    const [x, y] = point(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y); // a tap leaves a dot
    ctx.stroke();
    setHasInk(true);
  }
  function move(e) {
    if (!drawing.current) return;
    const ctx = canvas.current.getContext('2d');
    const [x, y] = point(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  const up = () => {
    drawing.current = false;
  };

  function clear() {
    const c = canvas.current;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    setHasInk(false);
  }

  function save() {
    const c = canvas.current;
    // export at a fixed small size so the image stays light whatever the screen is
    for (const w of [600, 400, 280]) {
      const out = document.createElement('canvas');
      out.width = w;
      out.height = Math.round((w * c.height) / c.width);
      out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
      const url = out.toDataURL('image/png');
      if (url.length <= MAX_CHARS) return onSave(url);
    }
  }

  return (
    <div className="sig">
      <div className="sig-wrap" ref={wrap}>
        <canvas
          ref={canvas}
          className="sig-canvas"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Signature drawing area. Draw with your finger or mouse."
        />
        {!hasInk && <span className="sig-hint">Sign here</span>}
      </div>
      <div className="actions">
        <button type="button" className="btn" onClick={save} disabled={!hasInk || busy}>
          <Icon name="check" /> {busy ? 'Saving…' : saveLabel}
        </button>
        <button type="button" className="btn btn-secondary" onClick={clear} disabled={!hasInk || busy}>
          Clear
        </button>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
