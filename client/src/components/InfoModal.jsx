import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function InfoModal({
  isOpen,
  onClose,
  eyebrow = 'POP & PICK',
  title,
  description,
  actionLabel = 'Got It',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md"
    >
      <div
        className="fixed inset-0 bg-[#0B0C10]/70 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-[95vw] sm:w-full max-w-lg max-h-[90vh] overflow-y-auto glass-panel rounded-2xl p-5 sm:p-gutter-xl flex flex-col gap-gutter-md animate-fade-up">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase tracking-wider text-forest-ink">
              {eyebrow}
            </span>
            <h3 id="info-modal-title" className="font-display text-headline-md text-graphite mt-gutter-xs">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-badge-neutral text-graphite hover:border-forest transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {description && (
          <p className="font-body text-body-md text-graphite-muted">{description}</p>
        )}

        {children}

        {!children && (
          <button
            type="button"
            onClick={onClose}
            className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
