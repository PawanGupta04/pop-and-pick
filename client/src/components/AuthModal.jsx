import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthExperience from './AuthExperience';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    authModalTab,
    closeAuthModal,
    getWorkspaceRoute,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isAuthModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account Authentication"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md"
    >
      <div
        className="fixed inset-0 bg-[#0B0C10]/75 backdrop-blur-xl transition-opacity"
        onClick={closeAuthModal}
        aria-hidden="true"
      />
      <div className="relative z-10 w-[95vw] sm:w-full max-w-lg max-h-[90vh] overflow-y-auto glass-panel rounded-2xl p-5 sm:p-gutter-lg md:p-gutter-xl shadow-subtle animate-fade-up">
        <div className="flex items-center justify-between mb-gutter-md">
          <span className="font-display text-title-lg tracking-wide text-forest-ink">
            POP &amp; PICK
          </span>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-badge-neutral text-graphite hover:border-forest"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <AuthExperience
          initialMode={authModalTab}
          onAuthSuccess={(authenticatedUser) => {
            closeAuthModal();
            if (authenticatedUser.role !== 'attendee') {
              navigate(getWorkspaceRoute(authenticatedUser.role), { replace: true });
            } else if (location.pathname === '/auth') {
              navigate('/', { replace: true });
            }
          }}
        />
      </div>
    </div>
  );
}
