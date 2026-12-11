import { lazy, Suspense, useState } from 'react';
import Icon from './components/Icon.jsx';
import CompanySwitcher from './components/CompanySwitcher.jsx';
import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const NewReceipt = lazy(() => import('./pages/NewReceipt.jsx'));
const ReceiptView = lazy(() => import('./pages/ReceiptView.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const Onboarding = lazy(() => import('./pages/Onboarding.jsx'));
const Guest = lazy(() => import('./pages/Guest.jsx'));
const Sign = lazy(() => import('./pages/Sign.jsx'));
const Landing = lazy(() => import('./pages/Landing.jsx'));
import PoweredBy from './components/PoweredBy.jsx';
import { PageSkeleton } from './components/Skeleton.jsx';

function Shell() {
  const { logout } = useAuth();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <CompanySwitcher />
          <nav className="nav top-nav" aria-label="Main">
            <NavLink to="/documents" end>
              <Icon name="receipt" /> Documents
            </NavLink>
            <NavLink to="/documents/new">
              <Icon name="plus" /> New document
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
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
        <PoweredBy className="page-powered" />
      </main>
      {/* phones: the four main places stay one thumb-tap away */}
      <nav className="bottom-nav" aria-label="Main">
        <NavLink to="/documents" end>
          <Icon name="receipt" size={22} />
          <span>Documents</span>
        </NavLink>
        <NavLink to="/documents/new">
          <Icon name="plus" size={22} />
          <span>Create</span>
        </NavLink>
        <NavLink to="/settings">
          <Icon name="settings" size={22} />
          <span>Settings</span>
        </NavLink>
        <button type="button" onClick={logout}>
          <Icon name="logout" size={22} />
          <span>Sign out</span>
        </button>
      </nav>
    </>
  );
}


// the list restarts from scratch whenever the company changes
function CompanyDocuments() {
  const { business } = useAuth();
  return <Dashboard key={business.id} />;
}

// An account with no company yet starts in setup; "Start writing documents" ends it.
function Gate() {
  const { business } = useAuth();
  const [setup, setSetup] = useState(() => !business);
  if (setup)
    return (
      <Suspense fallback={<main className="container"><PageSkeleton /></main>}>
        <Onboarding onDone={() => setSetup(false)} />
      </Suspense>
    );
  return <Shell />;
}

function Protected() {
  const { loading } = useAuth();
  if (loading) return <main className="container"><PageSkeleton label="Loading your account" /></main>;
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />;
  return <Gate />;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <main className="container"><PageSkeleton label="Loading" /></main>;
  return user ? <Navigate to="/documents" replace /> : children;
}

// The front door: visitors see the landing page, signed-in owners go straight to their documents.
function Home() {
  const { user, loading } = useAuth();
  if (loading) return <main className="container"><PageSkeleton label="Loading" /></main>;
  return user ? <Navigate to="/documents" replace /> : <Landing />;
}

export default function App() {
  return (
    <Suspense fallback={<main className="container"><PageSkeleton /></main>}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/sign/:token" element={<Sign />} />
      <Route path="/guest" element={<GuestOnly><Guest /></GuestOnly>} />
      <Route element={<Protected />}>
        <Route path="/documents" element={<CompanyDocuments />} />
        <Route path="/documents/new" element={<NewReceipt />} />
        <Route path="/receipts/new" element={<Navigate to="/documents/new?type=receipt" replace />} />
        <Route path="/receipts/:id" element={<ReceiptView />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
