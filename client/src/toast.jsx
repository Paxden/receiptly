import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from './components/Icon.jsx';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

const MAX_VISIBLE = 3;

// Short messages for the result of an action ("Saved", "Could not send"). Form validation stays inline next
// to the field. The same message is never shown twice at once, so a double tap cannot stack duplicates.
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind, message) => {
      if (!message) return;
      setItems((list) => {
        if (list.some((t) => t.kind === kind && t.message === message)) return list;
        const id = (nextId.current += 1);
        timers.current.set(id, setTimeout(() => dismiss(id), kind === 'error' ? 7000 : 4000));
        return [...list, { id, kind, message }].slice(-MAX_VISIBLE);
      });
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (m) => push('success', m),
      error: (m) => push('error', m),
      info: (m) => push('info', m),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
            <Icon name={t.kind === 'error' ? 'ban' : t.kind === 'success' ? 'check' : 'receipt'} />
            <span>{t.message}</span>
            <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
