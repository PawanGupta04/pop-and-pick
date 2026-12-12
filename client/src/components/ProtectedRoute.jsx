import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from './Navbar';
import Footer from './Footer';

export default function ProtectedRoute({ allowedRoles, allowedEmails, children }) {
  const { user, isAuthenticated, isLoading, getWorkspaceRoute } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-gutter-lg">
          <div className="glass-panel rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="w-8 h-8 rounded-full border-2 border-forest border-t-transparent animate-spin" />
            <p className="font-label text-label-md text-graphite-muted">Verifying session…</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const loginTarget = location.pathname.startsWith('/admin') ? '/admin' : '/auth?mode=signin';
    return <Navigate to={loginTarget} state={{ from: location }} replace />;
  }

  const roleAllowed = !allowedRoles || allowedRoles.length === 0 || allowedRoles.includes(user.role);
  const emailAllowed =
    !allowedEmails ||
    allowedEmails.length === 0 ||
    allowedEmails.map((e) => e.toLowerCase()).includes(String(user.email || '').trim().toLowerCase());

  if (!roleAllowed || !emailAllowed) {
    const homeRoute = getWorkspaceRoute(user.role);
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-gutter-lg">
          <div className="max-w-md w-full glass-panel rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-tint text-amber-ink">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-amber-ink uppercase">403 • Access Restricted</span>
              <h1 className="font-headline text-headline-md text-graphite">
                Unauthorized Workspace
              </h1>
              <p className="font-body text-body-md text-graphite-muted">
                You are signed in as <strong className="text-graphite">{user.role}</strong>, which cannot access this route.
              </p>
            </div>
            <Link
              to={homeRoute}
              className="inline-flex items-center justify-center px-gutter-xl h-11 rounded-full bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover transition-all"
            >
              Go to {user.workspaceLabel}
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return children;
}
