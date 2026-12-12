import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Pin,
  Play,
  QrCode,
  RefreshCw,
  ScanLine,
  Sparkles,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import VideoPlayer from '../components/VideoPlayer';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { onStockUpdated } from '../services/socket';
import { handleImageError } from '../utils/image';
import { openGoogleMapsDirections } from '../utils/maps';
import { formatEventSchedule } from '../utils/date';

const ZONE_FILTERS = [
  { id: 'all', label: 'All Stalls' },
  { id: 'A', label: 'Zone A: Main Stage' },
  { id: 'B', label: 'Zone B: Food Court' },
  { id: 'C', label: 'Zone C: Official Merch' },
  { id: 'D', label: 'Zone D: Indie Crafts' },
  { id: 'fast', label: 'Shortest Wait (<3 min)' },
];

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const { user, isAuthenticated, openAuthModal } = useAuth();

  const [event, setEvent] = useState(null);
  const [booths, setBooths] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeZone, setActiveZone] = useState('all');
  const [sortBy, setSortBy] = useState('popular');
  const [modalInfo, setModalInfo] = useState(null);
  const [trailerTheaterOpen, setTrailerTheaterOpen] = useState(false);
  const [trailerMuted, setTrailerMuted] = useState(true);
  const [selectedPerformer, setSelectedPerformer] = useState(null);
  const [activeClip, setActiveClip] = useState(null);

  const fetchEventAndBooths = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evRes, boothsRes, reviewsRes] = await Promise.all([
        api.events.getById(eventId),
        api.booths.listByEvent(eventId, {
          q: searchQuery.trim(),
          zone: activeZone,
          sort: sortBy,
        }),
        api.events.listReviews(eventId).catch(() => ({ reviews: [] })),
      ]);
      setEvent(evRes?.event || evRes);
      const boothList = Array.isArray(boothsRes) ? boothsRes : boothsRes?.booths || [];
      setBooths(boothList);
      setReviews(Array.isArray(reviewsRes?.reviews) ? reviewsRes.reviews : []);
    } catch (err) {
      setError(err?.message || 'Failed to load event details and booths.');
    } finally {
      setLoading(false);
    }
  }, [eventId, searchQuery, activeZone, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEventAndBooths();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchEventAndBooths]);

  useEffect(() => {
    const unsub = onStockUpdated((payload) => {
      if (!payload?.boothId) return;
      setBooths((prev) =>
        prev.map((b) => (b.id === payload.boothId ? { ...b, lowStock: Boolean(payload.lowStock) } : b))
      );
    });
    return unsub;
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEventAndBooths();
    document.getElementById('booths-grid')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal('signin');
      return;
    }
    if (!reviewComment.trim() || reviewBusy) return;
    setReviewBusy(true);
    setReviewError('');
    try {
      const res = await api.events.addReview(event?.id || eventId, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      if (res?.review) {
        setReviews((prev) => [res.review, ...prev]);
        setReviewComment('');
        setReviewRating(5);
      }
    } catch (err) {
      setReviewError(err?.message || 'Unable to submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDeleteReview = async (rev) => {
    if (reviewBusy) return;
    setReviewBusy(true);
    try {
      await api.events.deleteReview(event?.id || eventId, rev.id);
      setReviews((prev) => prev.filter((r) => r.id !== rev.id));
    } catch {
      // ignore
    } finally {
      setReviewBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main className="page-main">
        {error && (
          <section className="page-section">
            <div
              role="alert"
              className="max-w-7xl mx-auto glass-panel rounded-2xl p-6 md:p-7 border-amber-ink/30 flex flex-col sm:flex-row sm:items-center justify-between gap-5 text-amber-ink"
            >
              <div className="flex items-start gap-gutter-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-title text-title-md">Unable to Load Event</p>
                  <p className="font-body text-body-sm">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchEventAndBooths}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md shrink-0"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </section>
        )}

        {/* Event Hero & Venue Header Card */}
        {loading && !event ? (
          <section className="page-section">
            <div className="max-w-7xl mx-auto">
              <SkeletonCard variant="row" />
            </div>
          </section>
        ) : event && (
          <section aria-labelledby="event-hero-title" className="page-section">
            <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-7 md:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {event.status === 'live' ? (
                    <span className="glass-badge-live inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-pure-white live-dot-glow animate-pulse" aria-hidden="true" />
                      <span>LIVE NOW</span>
                    </span>
                  ) : (
                    <span className="px-gutter-md py-gutter-xs rounded-full bg-mist-soft border border-mist font-label text-label-sm text-graphite uppercase tracking-wider">
                      UPCOMING • {event.date}
                    </span>
                  )}
                  <span className="px-gutter-md py-gutter-xs rounded-full bg-mist-soft font-label text-label-sm text-graphite">
                    {event.categoryLabel || event.category}
                  </span>
                  <span className="px-gutter-md py-gutter-xs rounded-full bg-lime-badge/90 dark:bg-violet-tint font-label text-label-sm text-[#161329] dark:text-violet-ink tabular-nums">
                    {event.boothsCount ?? booths.length} Digital Booths Open
                  </span>
                </div>

                <h1
                  id="event-hero-title"
                  className="font-display text-display-lg-mobile md:text-[44px] md:leading-[50px] md:tracking-[-1.1px] text-graphite text-balance"
                >
                  {event.title}
                </h1>

                <div className="flex flex-col gap-gutter-sm text-graphite-muted">
                  <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs font-body text-body-md text-graphite">
                      <MapPin className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      {event.venue}
                    </span>
                    <span className="inline-flex items-center gap-gutter-xs font-body text-body-md tabular-nums">
                      <Calendar className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      {formatEventSchedule(event) || event.timeWindow || event.date}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-forest-ink tabular-nums">
                    <Zap className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                    Avg. stall pickup wait: {event.avgWait || '3–5 mins'}
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => openGoogleMapsDirections(event)}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-11 rounded-full border border-graphite text-graphite font-label text-label-lg hover:bg-graphite hover:text-surface transition-colors"
                    >
                      <Pin className="w-4 h-4" aria-hidden="true" />
                      <span>Get Venue Directions</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {event.trailerUrl && (
                      <button
                        type="button"
                        onClick={() => setTrailerTheaterOpen(true)}
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-11 rounded-full bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover transition-all"
                      >
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Watch Event Trailer</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setModalInfo({
                          title: `${event.shortVenue || event.venue} — Venue Zone Map`,
                          description:
                            'Zone A: Main Stage & Quick Bites • Zone B: Food Court & Coolers • Zone C: Official Merch • Zone D: Indie Crafts.',
                        })
                      }
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-11 rounded-full bg-surface border border-mist text-graphite font-label text-label-lg hover:border-forest hover:text-forest-ink transition-colors"
                    >
                      <MapIcon className="w-4 h-4 text-forest" aria-hidden="true" />
                      <span>View Venue Zone Map</span>
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-graphite-muted">
                    Order online &amp; pick up directly at assigned stall counters.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative h-64 sm:h-80 lg:h-96 rounded-xl overflow-hidden border border-mist bg-mist-soft">
                  <img
                    src={event.heroImage || event.image}
                    alt={`${event.title} stage and venue`}
                    onError={handleImageError}
                    className="w-full h-full object-cover"
                  />
                  {event.trailerUrl && (
                    <button
                      type="button"
                      onClick={() => setTrailerTheaterOpen(true)}
                      className="absolute bottom-gutter-md right-gutter-md glass-badge-neutral inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full font-label text-label-sm text-graphite hover:border-forest"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Play Trailer</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* AI Market Assistant & Stall Discovery Bar */}
        <section aria-label="AI Market Assistant and Stall Filters" className="px-gutter-md md:px-gutter-xl">
          <div className="max-w-7xl mx-auto glass-panel rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <form
              onSubmit={handleSearchSubmit}
              className="w-full bg-off-white/80 dark:bg-[#0B0B10]/65 border border-mist rounded-xl p-gutter-xs sm:p-gutter-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
            >
              <div className="flex-1 min-w-0 flex items-center gap-gutter-sm pl-gutter-sm pr-gutter-xs">
                <Sparkles className="w-5 h-5 text-violet-accent shrink-0" aria-hidden="true" />
                <label htmlFor="booth-search-input" className="sr-only">
                  Search participating booths
                </label>
                <input
                  id="booth-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search booths, cuisines, or zone..."
                  className="w-full min-w-0 truncate border-0 bg-transparent p-gutter-xs font-body text-body-md text-graphite placeholder:text-graphite-muted focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-11 rounded-lg bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover transition-all shrink-0"
              >
                <span>Search Booths</span>
              </button>
            </form>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md pt-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {ZONE_FILTERS.map((zone) => {
                  const active = activeZone === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setActiveZone(zone.id)}
                      className={`px-gutter-md py-gutter-sm rounded-full font-label text-label-md transition-all ${
                        active
                          ? 'bg-forest text-accent-fg shadow-sm'
                          : 'glass-badge-neutral text-graphite hover:border-forest'
                      }`}
                    >
                      {zone.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-gutter-sm shrink-0 self-start lg:self-auto">
                <label htmlFor="booth-sort-select" className="sr-only">
                  Sort booths
                </label>
                <select
                  id="booth-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-4 py-2 rounded-full bg-surface border border-mist dark:border-pure-white/15 font-label text-label-md leading-tight whitespace-nowrap text-graphite focus:border-forest focus:outline-none cursor-pointer"
                >
                  <option value="popular">Sort by: Popularity</option>
                  <option value="wait">Sort by: Shortest Wait</option>
                  <option value="zone">Sort by: Zone (A–D)</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Headliners & Performer Credentials Showcase */}
        {event && Array.isArray(event.performers) && event.performers.length > 0 && (
          <section aria-labelledby="lineup-title" className="page-section">
            <div className="max-w-7xl mx-auto flex flex-col gap-7">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="font-label text-label-sm uppercase tracking-wider text-violet-ink">
                    Verified Stage Lineup
                  </span>
                  <h2
                    id="lineup-title"
                    className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite mt-1"
                  >
                    Headliners &amp; Performer Credentials
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                  {event.performers.length}{' '}
                  {event.performers.length === 1 ? 'Artist' : 'Artists'} Confirmed
                </span>
              </div>

              <div className="tile-grid-3">
                {event.performers.map((performer, idx) => (
                  <article
                    key={performer.id || `${performer.name}-${idx}`}
                    className="glass-card rounded-2xl p-6 md:p-7 flex flex-col justify-between gap-5"
                  >
                    <div className="flex flex-col gap-gutter-md">
                      <div className="flex items-center gap-gutter-md">
                        <img
                          src={performer.photoUrl || '/images/hero-karan-aujla.jpg'}
                          alt={performer.name}
                          onError={handleImageError}
                          className="w-16 h-16 rounded-xl object-cover border border-mist shrink-0 bg-mist-soft"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-title text-title-lg text-graphite truncate">
                              {performer.name}
                            </h3>
                            {performer.isVerified && (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald shrink-0"
                                aria-label="Verified Performer"
                              />
                            )}
                          </div>
                          <p className="font-label text-label-sm text-violet-ink">
                            {performer.stageRole}
                            {performer.genre ? ` • ${performer.genre}` : ''}
                          </p>
                          {performer.setTime && (
                            <p className="font-mono text-mono-sm text-graphite-muted mt-0.5 tabular-nums">
                              {performer.setTime}
                            </p>
                          )}
                        </div>
                      </div>

                      {performer.credentials && (
                        <p className="font-mono text-mono-sm text-forest-ink bg-forest-tint/60 border border-forest/20 rounded-lg px-gutter-sm py-gutter-xs">
                          {performer.credentials}
                        </p>
                      )}

                      {performer.bio && (
                        <p className="font-body text-body-sm text-graphite-muted line-clamp-2">
                          {performer.bio}
                        </p>
                      )}
                    </div>

                    <div className="pt-gutter-sm border-t border-mist flex flex-wrap items-center justify-between gap-gutter-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        {(performer.videoUrl || performer.socials?.youtube) && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveClip({
                                title: `${performer.name} — Live Performance Clip`,
                                url: performer.videoUrl || performer.socials?.youtube,
                                poster: performer.photoUrl,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest text-accent-fg font-label text-label-sm hover:bg-forest-hover transition-colors"
                          >
                            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                            <span>Play Clip</span>
                          </button>
                        )}
                        {performer.socials?.instagram && (
                          <a
                            href={performer.socials.instagram}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-badge-neutral font-label text-label-sm text-graphite hover:border-forest"
                          >
                            <span>IG</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {performer.socials?.spotify && (
                          <a
                            href={performer.socials.spotify}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-badge-neutral font-label text-label-sm text-graphite hover:border-forest"
                          >
                            <span>Spotify</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPerformer(performer)}
                        className="font-label text-label-sm text-forest-ink hover:underline"
                      >
                        View Full Credentials →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Participating Digital Vendor Booths Grid */}
        <section aria-labelledby="booths-grid-title" className="page-section">
          <div className="max-w-7xl mx-auto flex flex-col gap-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <h2 id="booths-grid-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite">
                Participating Vendor Booths
              </h2>
              <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                Showing {booths.length} active stalls
              </span>
            </div>

            {loading ? (
              <div className="tile-grid-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : booths.length === 0 ? (
              !error && (
                <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center gap-5">
                  <p className="font-title text-title-md text-graphite">
                    No vendor booths match that search or zone filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveZone('all');
                    }}
                    className="px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all"
                  >
                    Show All Booths
                  </button>
                </div>
              )
            ) : (
              <div id="booths-grid" className="tile-grid-3">
                {booths.map((booth) => (
                  <article
                    key={booth.id}
                    className="group h-full glass-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-forest"
                  >
                    <div>
                      <div className="relative h-52 overflow-hidden bg-mist-soft">
                        <img
                          src={booth.image}
                          alt={booth.name}
                          onError={handleImageError}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-gutter-md left-gutter-md right-gutter-md flex flex-wrap items-center justify-between gap-gutter-xs">
                          <span className="glass-badge-neutral px-gutter-sm py-1 rounded-full font-mono text-mono-sm text-graphite uppercase">
                            {booth.stallCode} • ZONE {booth.zone}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full font-label text-label-sm tabular-nums ${
                              booth.lowStock
                                ? 'bg-amber-tint/90 backdrop-blur-md border border-pure-white/30 text-amber-ink'
                                : 'bg-emerald-tint/90 backdrop-blur-md border border-emerald/30 text-emerald-ink'
                            }`}
                          >
                            {booth.waitLabel || `• Open • ~${booth.waitMinutes ?? 3} min wait`}
                          </span>
                        </div>
                      </div>
                      <div className="p-6 md:p-7 flex flex-col gap-3">
                        <h3 className="font-title text-title-lg text-graphite">{booth.name}</h3>
                        <p className="font-body text-body-sm text-graphite-muted">{booth.category}</p>
                        {booth.badgeText && (
                          <div className="pt-1">
                            <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-mist-soft font-label text-label-sm text-graphite">
                              {booth.badgeText}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <footer className="px-6 md:px-7 pb-6 md:pb-7">
                      <Link
                        to={`/booths/${booth.id}`}
                        className="inline-flex items-center justify-center gap-gutter-xs w-full h-11 rounded-full bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover transition-all"
                      >
                        <span>Open Digital Booth</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </footer>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Attendee Event Reviews */}
        <section aria-label="Event Reviews" className="page-section">
          <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-7 md:p-9 flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-headline-md text-graphite">
                  Attendee Reviews ({reviews.length})
                </h2>
                <p className="font-body text-body-sm text-graphite-muted">
                  Verified feedback from POP &amp; PICK event attendees.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitReview} className="glass-card rounded-xl p-5 flex flex-col gap-3">
              {reviewError && (
                <p className="font-body text-body-sm text-amber-ink">{reviewError}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 text-forest-ink"
                    >
                      <Star
                        className={`w-5 h-5 ${star <= reviewRating ? 'fill-current' : 'opacity-30'}`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="btn-champagne px-5 h-9 rounded-full text-label-sm disabled:opacity-60"
                >
                  {isAuthenticated ? (reviewBusy ? 'Posting…' : 'Post Review') : 'Sign In to Review'}
                </button>
              </div>
              <textarea
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share how the stalls, vibe, and pickup queue felt..."
                className="p-3 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
              />
            </form>

            {reviews.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reviews.map((rev) => {
                  const canDelete = user?.role === 'admin' || user?.id === rev.userId;
                  return (
                    <article
                      key={rev.id}
                      className="glass-card rounded-xl p-5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-graphite">
                          {rev.userName}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-mono-sm text-forest-ink">
                            {rev.rating}/5 ★
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteReview(rev)}
                              aria-label="Delete review"
                              className="text-graphite-muted hover:text-[#FF6B6B]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="font-body text-body-sm text-graphite-muted">{rev.comment}</p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* On-Site QR Scan Callout Banner */}
        <section aria-label="On-Site QR Scan Callout" className="page-section">
          <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-7 md:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-gutter-md">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-forest-tint text-forest-ink shrink-0">
                <ScanLine className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-lg text-graphite">Already standing at a stall?</h2>
                <p className="font-body text-body-md text-graphite-muted max-w-2xl">
                  Scan the physical QR code on any stall counter to jump straight to its digital booth and skip the queue.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setModalInfo({
                  title: 'Scan Stall QR Code',
                  description:
                    'Point your smartphone camera at the POP & PICK placard on any physical stall counter to open its digital booth URL directly.',
                })
              }
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-xl h-11 rounded-full border border-graphite text-graphite font-label text-label-lg hover:bg-graphite hover:text-surface transition-colors shrink-0"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>Scan Stall QR Code</span>
            </button>
          </div>
        </section>
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(modalInfo)}
        onClose={() => setModalInfo(null)}
        eyebrow={event ? `POP & PICK • ${event.title}` : 'POP & PICK'}
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
        actionLabel="Continue"
      />

      <InfoModal
        isOpen={Boolean(selectedPerformer)}
        onClose={() => setSelectedPerformer(null)}
        eyebrow={`${selectedPerformer?.stageRole || 'Performer'}${
          selectedPerformer?.setTime ? ` • ${selectedPerformer.setTime}` : ''
        }`}
        title={selectedPerformer?.name || ''}
        description={selectedPerformer?.bio || selectedPerformer?.credentials || ''}
        actionLabel="Close"
      >
        {selectedPerformer && (
          <div className="flex flex-col gap-gutter-sm">
            {(selectedPerformer.videoUrl || selectedPerformer.socials?.youtube) && (
              <button
                type="button"
                onClick={() => {
                  const target = selectedPerformer;
                  setSelectedPerformer(null);
                  setActiveClip({
                    title: `${target.name} — Live Performance Clip`,
                    url: target.videoUrl || target.socials?.youtube,
                    poster: target.photoUrl,
                  });
                }}
                className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-11 rounded-full text-label-md"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch Performance Clip</span>
              </button>
            )}
            {selectedPerformer.credentials && (
              <div className="rounded-lg bg-forest-tint/70 border border-forest/20 p-gutter-sm font-mono text-mono-sm text-forest-ink">
                {selectedPerformer.credentials}
              </div>
            )}
            <div className="flex flex-wrap gap-gutter-sm">
              {selectedPerformer.socials?.instagram && (
                <a
                  href={selectedPerformer.socials.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-full border border-mist text-graphite font-label text-label-sm hover:border-forest"
                >
                  Instagram <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {selectedPerformer.socials?.spotify && (
                <a
                  href={selectedPerformer.socials.spotify}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-full border border-mist text-graphite font-label text-label-sm hover:border-forest"
                >
                  Spotify <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {selectedPerformer.socials?.youtube && (
                <a
                  href={selectedPerformer.socials.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-full border border-mist text-graphite font-label text-label-sm hover:border-forest"
                >
                  YouTube <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
      </InfoModal>

      {trailerTheaterOpen && event?.trailerUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Event Trailer — ${event.title}`}
          className="fixed inset-0 z-50 bg-[#0B0C10]/92 flex items-center justify-center p-gutter-md"
        >
          <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto bg-[#13151D] border border-pure-white/15 shadow-subtle rounded-xl flex flex-col">
            <div className="px-gutter-lg py-gutter-sm border-b border-mist flex items-center justify-between gap-gutter-sm">
              <span className="font-title text-title-md text-graphite truncate">
                {event.title} — Official Trailer
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTrailerMuted((m) => !m)}
                  className="inline-flex items-center gap-1 px-3 h-8 rounded-full glass-badge-neutral font-label text-label-sm text-graphite"
                >
                  {trailerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{trailerMuted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTrailerTheaterOpen(false)}
                  aria-label="Close trailer modal"
                  className="p-1.5 rounded-full glass-badge-neutral text-graphite hover:border-forest"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-b-xl bg-[#0B0B10]">
              <VideoPlayer
                src={event.trailerUrl || event.promoVideoUrl}
                poster={event.bannerImage || event.heroImage || event.image}
                title={`${event.title} — Official Trailer`}
                autoplay
                mute={trailerMuted}
                className="w-full h-full bg-[#0B0B10]"
              />
            </div>
          </div>
        </div>
      )}

      {activeClip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeClip.title}
          className="fixed inset-0 z-50 bg-[#0B0C10]/92 flex items-center justify-center p-gutter-md"
        >
          <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto bg-[#13151D] border border-pure-white/15 shadow-subtle rounded-xl flex flex-col">
            <div className="px-gutter-lg py-gutter-sm border-b border-mist flex items-center justify-between gap-gutter-sm">
              <span className="font-title text-title-md text-graphite truncate">
                {activeClip.title}
              </span>
              <button
                type="button"
                onClick={() => setActiveClip(null)}
                aria-label="Close performer video"
                className="p-1.5 rounded-full glass-badge-neutral text-graphite hover:border-forest shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-b-xl bg-[#0B0B10]">
              <VideoPlayer
                src={activeClip.url}
                poster={activeClip.poster}
                title={activeClip.title}
                autoplay
                className="w-full h-full bg-[#0B0B10]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
