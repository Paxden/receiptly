import { useState } from 'react';
import Icon from './components/Icon.jsx';
import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import NewReceipt from './pages/NewReceipt.jsx';
import ReceiptView from './pages/ReceiptView.jsx';
import Settings from './pages/Settings.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Guest from './pages/Guest.jsx';
import Sign from './pages/Sign.jsx';

function Shell() {
  const { business, logout } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
        <div className="topbar-inner">
          <div className="brand">
            {business.logoDataUrl ? (
              <img src={business.logoDataUrl} alt="" className="brand-logo" />
            ) : (
              <span className="brand-dot" aria-hidden="true" />
            )}
            <span className="brand-name">{business.businessName}</span>
          </div>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} size={24} />
          </button>
          <nav
            id="main-nav"
            className={`nav${open ? ' open' : ''}`}
            aria-label="Main"
            onClick={(e) => e.target.closest('a, button') && setOpen(false)}
          >
            <NavLink to="/" end>
              <Icon name="receipt" /> Receipts
            </NavLink>
            <NavLink to="/receipts/new">
              <Icon name="plus" /> New receipt
            </NavLink>
            <NavLink to="/settings">
              <Icon name="settings" /> Settings
            </NavLink>
            <button type="button" className="link-btn" onClick={logout}>
              <Icon name="logout" /> Sign out
            </button>
          </nav>
        </div>
      </header>
      <main className="container" id="main">
        <Outlet />
      </main>
    </>
  );
}

function Protected() {
  const { business, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  if (!business) return <Navigate to="/login" replace />;
  return <Shell />;
}

function GuestOnly({ children }) {
  const { business, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  return business ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/sign/:token" element={<Sign />} />
      <Route path="/guest" element={<GuestOnly><Guest /></GuestOnly>} />
      <Route element={<Protected />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/receipts/new" element={<NewReceipt />} />
        <Route path="/receipts/:id" element={<ReceiptView />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
