import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Film, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import MediaUploader from './MediaUploader';
import api from '../services/api';
import { handleImageError } from '../utils/image';

const EMPTY_FORM = {
  name: '',
  stageRole: 'Headliner',
  setTime: '',
  credentials: '',
  bio: '',
  photoUrl: '/images/hero-karan-aujla.jpg',
  isVerified: true,
  instagram: '',
  spotify: '',
  youtube: '',
};

export default function LineupManagerModal({
  isOpen,
  onClose,
  event,
  onEventUpdated,
  allowVerifyToggle = true,
}) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [bannerUrl, setBannerUrl] = useState('');
  const [trailerUrl, setTrailerUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    setBannerUrl(event.bannerImage || event.image || '');
    setTrailerUrl(event.trailerUrl || '');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback('');
    setError('');
  }, [event?.id, isOpen]);

  if (!isOpen || !event) return null;

  const performers = Array.isArray(event.performers) ? event.performers : [];

  const handleSaveMedia = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.events.updateMedia(event.id, {
        bannerImage: bannerUrl.trim(),
        heroImage: bannerUrl.trim(),
        trailerUrl: trailerUrl.trim(),
      });
      if (res?.event && onEventUpdated) {
        onEventUpdated(res.event);
      }
      setFeedback('Event banner & trailer media saved.');
    } catch (err) {
      setError(err?.message || 'Unable to update event media.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPerformer = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Performer name is required.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        name: form.name.trim(),
        stageRole: form.stageRole.trim(),
        setTime: form.setTime.trim(),
        credentials: form.credentials.trim(),
        bio: form.bio.trim(),
        photoUrl: form.photoUrl.trim() || '/images/hero-karan-aujla.jpg',
        isVerified: Boolean(form.isVerified),
        socials: {
          instagram: form.instagram.trim(),
          spotify: form.spotify.trim(),
          youtube: form.youtube.trim(),
        },
      };

      const res = editingId
        ? await api.events.updatePerformer(event.id, editingId, payload)
        : await api.events.addPerformer(event.id, payload);

      if (res?.event && onEventUpdated) {
        onEventUpdated(res.event);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      setFeedback(editingId ? 'Performer credentials updated.' : 'Performer added to lineup.');
    } catch (err) {
      setError(err?.message || 'Unable to save performer credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleEditPerformer = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name || '',
      stageRole: p.stageRole || 'Headliner',
      setTime: p.setTime || '',
      credentials: p.credentials || '',
      bio: p.bio || '',
      photoUrl: p.photoUrl || '/images/hero-karan-aujla.jpg',
      isVerified: p.isVerified !== false,
      instagram: p.socials?.instagram || '',
      spotify: p.socials?.spotify || '',
      youtube: p.socials?.youtube || '',
    });
    setFeedback('');
    setError('');
  };

  const handleToggleVerified = async (p) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.events.updatePerformer(event.id, p.id, {
        isVerified: !p.isVerified,
      });
      if (res?.event && onEventUpdated) {
        onEventUpdated(res.event);
      }
    } catch (err) {
      setError(err?.message || 'Unable to update verification badge.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePerformer = async (performerId) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.events.deletePerformer(event.id, performerId);
      if (res?.event && onEventUpdated) {
        onEventUpdated(res.event);
      }
      if (editingId === performerId) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      setFeedback('Performer removed from lineup.');
    } catch (err) {
      setError(err?.message || 'Unable to remove performer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lineup-manager-heading"
      className="fixed inset-0 z-50 bg-[#0B0B10]/80 backdrop-blur-md flex items-center justify-center p-gutter-md overflow-y-auto"
    >
      <div className="w-[95vw] sm:w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-panel rounded-xl p-5 sm:p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-mist">
          <div>
            <span className="font-label text-label-sm uppercase tracking-wider text-violet-ink">
              Lineup, Credentials &amp; Cloud Media
            </span>
            <h2 id="lineup-manager-heading" className="font-headline text-headline-md text-graphite mt-1">
              {event.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lineup manager"
            className="p-2 rounded-full glass-badge-neutral text-graphite hover:border-forest"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-lg bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm font-body text-body-sm text-amber-ink">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-lg bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm font-body text-body-sm text-emerald-ink">
            {feedback}
          </div>
        )}

        {/* Section 1: Event Banner & Trailer Video */}
        <form onSubmit={handleSaveMedia} className="glass-card rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-forest" aria-hidden="true" />
            <h3 className="font-title text-title-lg text-graphite">
              Event Banner &amp; Promo Trailer (ImageKit CDN)
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <MediaUploader
                accept="image"
                folder="/pop-and-pick/events"
                label="Upload Event Banner Image"
                currentUrl={bannerUrl}
                onUploadSuccess={(url) => setBannerUrl(url)}
                onClear={() => setBannerUrl('')}
              />
              <input
                type="url"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder="Or paste banner image URL"
                className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <MediaUploader
                accept="video"
                folder="/pop-and-pick/trailers"
                label="Upload Event Trailer Video (MP4/WebM)"
                currentUrl={trailerUrl}
                onUploadSuccess={(url) => setTrailerUrl(url)}
                onClear={() => setTrailerUrl('')}
              />
              <input
                type="url"
                value={trailerUrl}
                onChange={(e) => setTrailerUrl(e.target.value)}
                placeholder="Or paste CDN trailer video URL (.mp4 / .webm)"
                className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save Banner & Trailer'}
            </button>
          </div>
        </form>

        {/* Section 2: Current Lineup + Add/Edit Performer Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Existing Performers List */}
          <div className="lg:col-span-6 flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-lg text-graphite">
              Confirmed Lineup ({performers.length})
            </h3>
            {performers.length === 0 ? (
              <div className="glass-card rounded-xl p-gutter-lg text-center font-body text-body-sm text-graphite-muted">
                No headliners or speakers added yet.
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {performers.map((p) => (
                  <div
                    key={p.id || p.name}
                    className="glass-card rounded-xl p-gutter-md flex items-start justify-between gap-gutter-sm"
                  >
                    <div className="flex items-start gap-gutter-sm min-w-0">
                      <img
                        src={p.photoUrl || '/images/hero-karan-aujla.jpg'}
                        alt={p.name}
                        onError={handleImageError}
                        className="w-12 h-12 rounded-lg object-cover border border-mist shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-title text-title-md text-graphite truncate">
                            {p.name}
                          </span>
                          {p.isVerified && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald shrink-0" />
                          )}
                        </div>
                        <p className="font-label text-label-sm text-violet-ink">
                          {p.stageRole}
                          {p.setTime ? ` • ${p.setTime}` : ''}
                        </p>
                        {p.credentials && (
                          <p className="font-body text-body-sm text-graphite-muted truncate">
                            {p.credentials}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {allowVerifyToggle && (
                        <button
                          type="button"
                          onClick={() => handleToggleVerified(p)}
                          title={p.isVerified ? 'Unverify Performer' : 'Verify Performer'}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            p.isVerified
                              ? 'border-emerald/40 bg-emerald-tint text-emerald-ink'
                              : 'border-mist text-graphite-muted hover:text-graphite'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEditPerformer(p)}
                        aria-label={`Edit ${p.name}`}
                        className="p-1.5 rounded-lg border border-mist text-graphite-muted hover:text-graphite hover:border-forest"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePerformer(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="p-1.5 rounded-lg border border-mist text-graphite-muted hover:text-amber-ink hover:border-amber-ink"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add / Edit Performer Form */}
          <form
            onSubmit={handleSubmitPerformer}
            className="lg:col-span-6 glass-card rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-graphite">
                {editingId ? 'Edit Performer Credentials' : 'Add Headliner / Speaker'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="font-label text-label-sm text-graphite-muted hover:text-graphite"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Performer Name (e.g., Karan Aujla)"
              className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-body text-body-sm text-graphite focus:border-forest focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-gutter-xs">
              <input
                type="text"
                value={form.stageRole}
                onChange={(e) => setForm((f) => ({ ...f, stageRole: e.target.value }))}
                placeholder="Stage Role (e.g., Headliner)"
                className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-body text-body-sm text-graphite focus:border-forest focus:outline-none"
              />
              <input
                type="text"
                value={form.setTime}
                onChange={(e) => setForm((f) => ({ ...f, setTime: e.target.value }))}
                placeholder="Set Time (e.g., 9:15 PM – 11:00 PM)"
                className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={form.credentials}
              onChange={(e) => setForm((f) => ({ ...f, credentials: e.target.value }))}
              placeholder="Credentials (e.g., JUNO Winner • 2B+ Streams)"
              className="h-10 px-gutter-sm rounded-lg bg-off-white border border-mist font-body text-body-sm text-graphite focus:border-forest focus:outline-none"
            />

            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
              placeholder="Short bio & performance highlight..."
              className="p-gutter-sm rounded-lg bg-off-white border border-mist font-body text-body-sm text-graphite focus:border-forest focus:outline-none"
            />

            <MediaUploader
              accept="image"
              folder="/pop-and-pick/performers"
              label="Performer Headshot (ImageKit)"
              currentUrl={form.photoUrl}
              onUploadSuccess={(url) => setForm((f) => ({ ...f, photoUrl: url }))}
            />

            <div className="grid grid-cols-3 gap-gutter-xs">
              <input
                type="url"
                value={form.instagram}
                onChange={(e) => setForm((f) => ({ ...f, instagram: e.target.value }))}
                placeholder="Instagram URL"
                className="h-9 px-2 rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
              <input
                type="url"
                value={form.spotify}
                onChange={(e) => setForm((f) => ({ ...f, spotify: e.target.value }))}
                placeholder="Spotify URL"
                className="h-9 px-2 rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
              <input
                type="url"
                value={form.youtube}
                onChange={(e) => setForm((f) => ({ ...f, youtube: e.target.value }))}
                placeholder="YouTube URL"
                className="h-9 px-2 rounded-lg bg-off-white border border-mist font-mono text-mono-sm text-graphite focus:border-forest focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 font-body text-body-sm text-graphite pt-1">
              <input
                type="checkbox"
                checked={form.isVerified}
                onChange={(e) => setForm((f) => ({ ...f, isVerified: e.target.checked }))}
                className="accent-forest w-4 h-4"
              />
              <span>Mark as Verified Performer</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex items-center justify-center gap-1.5 w-full h-11 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all disabled:opacity-60"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{editingId ? 'Save Performer Changes' : 'Add to Event Lineup'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
