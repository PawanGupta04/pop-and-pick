import { useState } from 'react';
import { AlertCircle, LocateFixed, Search, X } from 'lucide-react';
import { useLocationContext } from '../context/LocationContext';

export default function LocationFallbackToast() {
  const {
    toastOpen,
    locationError,
    searchingCity,
    searchCityManually,
    dismissToast,
  } = useLocationContext();

  const [cityInput, setCityInput] = useState('');
  const [formError, setFormError] = useState('');

  if (!toastOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!cityInput.trim()) {
      setFormError('Enter a city name, e.g. Kolkata or Mumbai.');
      return;
    }
    try {
      await searchCityManually(cityInput);
      setCityInput('');
    } catch (err) {
      setFormError(err?.message || 'Unable to locate that city.');
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 left-5 sm:left-auto sm:w-[400px] z-50 glass-panel rounded-2xl p-4 border border-amber-ink/35 shadow-subtle animate-fade-up flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 text-amber-ink">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <p className="font-label text-label-md text-graphite">Set Your Location</p>
            <p className="font-body text-body-sm text-graphite-muted">
              {locationError || 'Type your city to discover nearby live events.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss location prompt"
          className="inline-flex items-center justify-center w-7 h-7 rounded-full glass-badge-neutral text-graphite-muted hover:text-graphite shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 text-graphite-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="e.g. Kolkata, Mumbai, Delhi..."
            aria-label="Enter city name"
            className="w-full h-10 pl-8 pr-3 rounded-xl bg-off-white/80 dark:bg-pure-white/[0.06] border border-mist dark:border-pure-white/15 font-body text-body-sm text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={searchingCity}
          className="btn-champagne inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl font-label text-label-sm shrink-0 disabled:opacity-50"
        >
          <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{searchingCity ? 'Finding…' : 'Set City'}</span>
        </button>
      </form>

      {formError && (
        <p className="font-body text-[12px] text-amber-ink">{formError}</p>
      )}
    </div>
  );
}
