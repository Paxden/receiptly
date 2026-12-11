import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Icon from './Icon.jsx';

function Mark({ b }) {
  return b.logoDataUrl ? <img src={b.logoDataUrl} alt="" className="brand-logo" /> : <span className="brand-dot" aria-hidden="true" />;
}

// Shows the active company in the top bar; opens a list to switch or add one.
export default function CompanySwitcher() {
  const { business, businesses, switchBusiness } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  function pick(id) {
    setOpen(false);
    if (id !== business.id) {
      switchBusiness(id);
      navigate('/documents');
    }
  }

  return (
    <div className="switcher" ref={box} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        className="switcher-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Mark b={business} />
        <span className="brand-name">{business.businessName}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <ul className="switcher-menu" role="listbox" aria-label="Choose a company">
          {businesses.map((b) => (
            <li key={b.id} role="option" aria-selected={b.id === business.id}>
              <button type="button" className={b.id === business.id ? 'on' : ''} onClick={() => pick(b.id)}>
                <Mark b={b} />
                <span>{b.businessName}</span>
                {b.id === business.id && <Icon name="check" size={16} />}
              </button>
            </li>
          ))}
          <li role="presentation">
            <button
              type="button"
              className="add"
              onClick={() => {
                setOpen(false);
                navigate('/settings?new=1');
              }}
            >
              <Icon name="plus" size={16} /> <span>Add company</span>
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
