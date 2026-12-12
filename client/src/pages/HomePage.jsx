import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Compass,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Music,
  Play,
  QrCode,
  RefreshCw,
  School,
  ShoppingBag,
  Store,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SkeletonCard from '../components/SkeletonCard';
import VideoPlayer from '../components/VideoPlayer';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { handleImageError } from '../utils/image';
import { getGoogleMapsDirectionsUrl } from '../utils/maps';
import { formatEventSchedule } from '../utils/date';

const CITY_PILLS = ['all', 'Kolkata', 'Mumbai', 'Delhi', 'Pune'];

const CATEGORY_PILLS = [
  { id: 'all', label: 'All Events', Icon: null },
  { id: 'Concerts', label: 'Concerts', Icon: Music },
  { id: 'College Festivals', label: 'College Festivals', Icon: School },
  { id: 'Food Festivals', label: 'Food Festivals', Icon: Utensils },
  { id: 'Exhibitions & Flea Markets', label: 'Exhibitions & Flea Markets', Icon: ShoppingBag },
];

export default function HomePage() {
  const { user } = useAuth();
  const location = useLocation();
  const {
    userLocation,
    hasLocation,
    detectingLocation,
    detectNearMe,
    clearLocation,
  } = useLocationContext();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCity, setActiveCity] = useState('all');
  const [activeCategory, setActiveCategory] = useState('all');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [trailerMuted, setTrailerMuted] = useState(true);

  const nearMeActive = hasLocation && activeCity === 'all';

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        city: activeCity,
        category: activeCategory,
        q: searchQuery.trim(),
      };
      if (nearMeActive) {
        params.lat = userLocation.lat;
        params.lng = userLocation.lng;
        params.radius = 25;
      }
      const res = await api.events.list(params);
      const list = Array.isArray(res) ? res : res?.events || [];
      setEvents(list);
    } catch (err) {
      setError(err?.message || 'Failed to load events from the server.');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [activeCity, activeCategory, searchQuery, nearMeActive, userLocation.lat, userLocation.lng]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEvents();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchEvents]);

  useEffect(() => {
    if (location.hash) {
      const target = document.querySelector(location.hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    }
  }, [location.hash]);

  const featuredEvent = useMemo(
    () => events.find((e) => e.featured) || events.find((e) => e.status === 'live') || events[0] || null,
    [events]
  );

  const hasActiveFilter =
    activeCategory !== 'all' || activeCity !== 'all' || Boolean(searchQuery.trim()) || nearMeActive;

  const liveEvents = useMemo(
    () =>
      events.filter(
        (e) => e.status === 'live' && (hasActiveFilter || e.id !== featuredEvent?.id)
      ),
    [events, featuredEvent, hasActiveFilter]
  );

  const upcomingEvents = useMemo(
    () => events.filter((e) => e.status === 'upcoming'),
    [events]
  );

  const handleNearMe = async () => {
    setActiveCity('all');
    const detected = await detectNearMe();
    if (detected) {
      document.getElementById('live-events')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents();
    document.getElementById('live-events')?.scrollIntoView({ behavior: 'smooth' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setActiveCity('all');
    setActiveCategory('all');
    clearLocation();
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main id="home" className="page-main">
        {/* Hero Section with Discovery & Search */}
        <section className="page-section">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center self-start gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-violet-tint border border-violet-accent/25 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-violet-accent" aria-hidden="true" />
                <span className="font-label text-label-sm text-violet-ink uppercase tracking-wider">
                  Live Event Discovery
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-[58px] md:leading-[62px] tracking-tight text-graphite text-balance">
                Discover live events. Shop every stall from your phone.
              </h1>

              <p className="font-body text-body-lg text-graphite-muted max-w-prose text-pretty">
                Explore concerts, college festivals, food carnivals, and flea markets near you. Browse digital vendor booths, order online, and collect directly at the venue.
              </p>

              <form
                onSubmit={handleSearchSubmit}
                className="w-full glass-panel rounded-xl p-gutter-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
              >
                <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-gutter-sm pl-1 pr-1 sm:pr-gutter-sm">
                  <button
                    type="button"
                    onClick={handleNearMe}
                    disabled={detectingLocation}
                    aria-pressed={nearMeActive}
                    className={`inline-flex items-center gap-1.5 px-2.5 sm:px-gutter-sm h-9 rounded-lg font-label text-label-sm transition-all shrink-0 disabled:opacity-70 ${
                      nearMeActive
                        ? 'bg-forest text-accent-fg font-bold'
                        : 'bg-mist-soft text-graphite-muted hover:text-graphite'
                    }`}
                  >
                    {detectingLocation ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <LocateFixed
                        className={`w-4 h-4 ${nearMeActive ? 'text-accent-fg' : 'text-forest'}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{detectingLocation ? 'Locating…' : 'Near Me'}</span>
                  </button>
                  <span className="h-5 w-px bg-mist shrink-0 hidden sm:inline-block" aria-hidden="true" />
                  <label htmlFor="event-search-input" className="sr-only">
                    Search events or venues
                  </label>
                  <input
                    id="event-search-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search events or venues..."
                    className="w-full min-w-0 truncate border-0 bg-transparent p-gutter-xs font-body text-body-md text-graphite placeholder:text-graphite-muted focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-champagne inline-flex items-center justify-center gap-gutter-xs w-full sm:w-auto px-gutter-lg h-11 rounded-xl text-label-lg shrink-0"
                >
                  <span>Find Events</span>
                </button>
              </form>

              {nearMeActive && userLocation.cityLabel && (
                <div className="inline-flex items-center self-start gap-2 px-3.5 py-1.5 rounded-full glass-badge-neutral border border-forest/35 font-label text-label-sm text-forest-ink">
                  <LocateFixed className="w-3.5 h-3.5 text-forest" aria-hidden="true" />
                  <span>Showing events near {userLocation.cityLabel}</span>
                  <button
                    type="button"
                    onClick={clearLocation}
                    aria-label="Clear detected location"
                    className="ml-1 text-graphite-muted hover:text-graphite"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-label text-label-sm text-graphite-muted mr-gutter-xs">
                    Popular cities:
                  </span>
                  {CITY_PILLS.map((city) => {
                    const active = activeCity === city && !(city === 'all' && nearMeActive);
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          setActiveCity(city);
                          if (city !== 'all' || nearMeActive) {
                            clearLocation();
                          }
                        }}
                        className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-all ${
                          active
                            ? 'bg-forest text-accent-fg shadow-sm'
                            : 'glass-badge-neutral text-graphite hover:border-forest'
                        }`}
                      >
                        {city === 'all' ? 'All Cities' : city}
                      </button>
                    );
                  })}
                </div>
                <Link
                  to="/discover"
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full glass-badge-neutral text-graphite hover:border-forest hover:text-forest-ink font-label text-label-sm transition-all shrink-0"
                >
                  <MapIcon className="w-4 h-4 text-forest" aria-hidden="true" />
                  <span>Explore on Map</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right Editorial Featured Event Frame */}
            <div className="lg:col-span-5">
              {loading ? (
                <SkeletonCard />
              ) : featuredEvent ? (
                <div className="relative glass-card rounded-2xl overflow-hidden animate-fade-up">
                  <div className="relative h-80 md:h-96 overflow-hidden bg-mist-soft group">
                    <img
                      src={featuredEvent.image || '/images/hero-karan-aujla.jpg'}
                      alt={featuredEvent.title}
                      onError={handleImageError}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10]/85 via-[#0B0C10]/15 to-transparent pointer-events-none" />
                    <div className="absolute top-gutter-md left-gutter-md right-gutter-md flex flex-wrap items-center justify-between gap-2 z-10">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="glass-badge-live inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm uppercase tracking-wider">
                          <span className="w-2 h-2 rounded-full bg-pure-white live-dot-glow animate-pulse" aria-hidden="true" />
                          <span>{featuredEvent.status === 'live' ? 'LIVE NOW' : 'FEATURED'}</span>
                        </span>
                        <span className="glass-badge-neutral px-3 py-1 rounded-full font-mono text-mono-sm text-graphite tabular-nums">
                          {featuredEvent.boothsCount ?? 0} Booths
                        </span>
                      </div>
                      {featuredEvent.trailerUrl && (
                        <button
                          type="button"
                          onClick={() => setTrailerOpen(true)}
                          className="glass-badge-neutral inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-label-sm text-graphite hover:border-forest hover:text-forest-ink transition-all shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Watch Trailer</span>
                        </button>
                      )}
                    </div>
                    {/* Floating Glass Preview Pill inside Hero Artwork */}
                    <div className="absolute bottom-gutter-md left-gutter-md right-gutter-md z-10 glass-panel rounded-xl p-gutter-md flex items-center justify-between gap-gutter-md">
                      <div className="min-w-0">
                        <p className="font-display text-title-lg text-graphite truncate">
                          {featuredEvent.title}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted truncate">
                          {featuredEvent.shortVenue || featuredEvent.venue}
                        </p>
                        {formatEventSchedule(featuredEvent) && (
                          <p className="font-mono text-mono-sm text-forest-ink truncate mt-0.5 tabular-nums">
                            {formatEventSchedule(featuredEvent)}
                          </p>
                        )}
                      </div>
                      <Link
                        to={`/events/${featuredEvent.id}`}
                        className="btn-champagne inline-flex items-center justify-center px-gutter-md h-10 rounded-full text-label-md shrink-0"
                      >
                        Explore
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="glass-card rounded-2xl p-8 text-center">
                  <p className="font-title text-title-md text-graphite">Featured Event</p>
                  <p className="font-body text-body-sm text-graphite-muted mt-1">
                    {error ? 'Waiting for API connection…' : 'No featured events currently active.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Event Categories Filter Bar */}
        <section id="categories" className="page-section">
          <div className="max-w-7xl mx-auto border-y border-mist py-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-graphite">Browse by Event Type</h2>
              <p className="font-body text-body-sm text-graphite-muted">
                Filter live and upcoming pop-up marketplaces by category.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              {CATEGORY_PILLS.map(({ id, label, Icon }) => {
                const active = activeCategory === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveCategory(id)}
                    className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full font-label text-label-md transition-all ${
                      active
                        ? 'bg-forest text-accent-fg shadow-sm'
                        : 'glass-badge-neutral text-graphite hover:border-forest'
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live & Upcoming Events */}
        <section id="live-events" className="page-section">
          <div className="max-w-7xl mx-auto flex flex-col gap-12 md:gap-14">
            {error && (
              <div
                role="alert"
                className="glass-panel rounded-xl p-gutter-lg border-amber-ink/30 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm text-amber-ink">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-title text-title-md">Unable to Load Events</p>
                    <p className="font-body text-body-sm">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={fetchEvents}
                  className="inline-flex items-center gap-gutter-xs px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all shrink-0"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* Live Events Row */}
            <div className="flex flex-col gap-gutter-lg">
              <div>
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite">
                  Live Events
                </h2>
                <p className="font-body text-body-md text-graphite-muted mt-gutter-xs">
                  Stalls are open right now. Order from your spot and collect at the counter.
                </p>
              </div>

              {loading ? (
                <div className="tile-grid-2">
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : liveEvents.length > 0 ? (
                <div className="tile-grid-2">
                  {liveEvents.map((ev) => (
                    <article
                      key={ev.id}
                      className="group h-full glass-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-forest"
                    >
                      <div>
                        <div className="relative h-60 overflow-hidden bg-mist-soft">
                          <img
                            src={ev.image}
                            alt={ev.title}
                            onError={handleImageError}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute top-gutter-md left-gutter-md">
                            <span className="glass-badge-live inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm uppercase tracking-wider">
                              <span className="w-2 h-2 rounded-full bg-pure-white live-dot-glow animate-pulse" aria-hidden="true" />
                              <span>LIVE</span>
                            </span>
                          </div>
                        </div>
                        <div className="p-6 md:p-7 flex flex-col gap-4">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="px-gutter-md py-gutter-xs rounded-full bg-mist-soft font-label text-label-sm text-graphite">
                              {ev.categoryLabel || ev.category}
                            </span>
                            <span className="px-gutter-md py-gutter-xs rounded-full bg-lime-badge/90 dark:bg-violet-tint font-label text-label-sm text-[#161329] dark:text-violet-ink tabular-nums">
                              {ev.boothsCount ?? 0} Digital Booths Open
                            </span>
                            {ev.distanceKm !== undefined && (
                              <span className="px-gutter-md py-gutter-xs rounded-full glass-badge-neutral font-mono text-mono-sm text-forest-ink tabular-nums">
                                {ev.distanceKm} km away
                              </span>
                            )}
                          </div>
                          <h3 className="font-headline text-headline-md text-graphite">{ev.title}</h3>
                          <div className="flex flex-col gap-1.5 text-graphite-muted">
                            <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm">
                              <MapPin className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                              {ev.venue}
                            </span>
                            {formatEventSchedule(ev) && (
                              <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm tabular-nums">
                                <Calendar className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                                {formatEventSchedule(ev)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <footer className="px-6 md:px-7 pb-6 md:pb-7 pt-5 border-t border-mist flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <a
                          href={getGoogleMapsDirectionsUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 w-full sm:w-auto px-gutter-md h-10 rounded-full glass-badge-neutral text-graphite font-label text-label-sm hover:border-forest transition-colors"
                        >
                          <span>Get Directions</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                        <Link
                          to={`/events/${ev.id}`}
                          className="inline-flex items-center justify-center gap-gutter-xs w-full sm:w-auto px-gutter-lg h-11 rounded-full bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover hover:-translate-y-0.5 transition-all"
                        >
                          <span>Explore Event Stalls</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </footer>
                    </article>
                  ))}
                </div>
              ) : (
                !error && (
                  <div className="glass-card rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                    <p className="font-body text-body-md text-graphite-muted">
                      No additional live events match this filter.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all"
                    >
                      Reset Filters
                    </button>
                  </div>
                )
              )}
            </div>

            {/* Upcoming & Featured Events Grid */}
            <div className="flex flex-col gap-gutter-lg pt-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite">
                    Upcoming &amp; Featured Events
                  </h2>
                  <p className="font-body text-body-md text-graphite-muted mt-gutter-xs">
                    Preview participating vendor booths and pre-order before gates open.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                  Showing {upcomingEvents.length} {upcomingEvents.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              {loading ? (
                <div className="tile-grid-3">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : upcomingEvents.length > 0 ? (
                <div className="tile-grid-3">
                  {upcomingEvents.map((ev) => (
                    <article
                      key={ev.id}
                      className="group h-full glass-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-forest"
                    >
                      <div>
                        <div className="relative h-52 overflow-hidden bg-mist-soft">
                          <img
                            src={ev.image}
                            alt={ev.title}
                            onError={handleImageError}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute top-gutter-md left-gutter-md">
                            <span className="glass-badge-neutral px-gutter-md py-gutter-xs rounded-full font-label text-label-sm text-graphite uppercase tracking-wider">
                              UPCOMING
                            </span>
                          </div>
                        </div>
                        <div className="p-6 md:p-7 flex flex-col gap-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-label text-label-sm text-violet-ink">
                              {ev.categoryLabel || ev.category}
                            </span>
                            <div className="flex items-center gap-2">
                              {ev.distanceKm !== undefined && (
                                <span className="font-mono text-mono-sm text-forest-ink tabular-nums">
                                  {ev.distanceKm} km away
                                </span>
                              )}
                              <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                                {ev.boothsCount ?? 0} Vendors
                              </span>
                            </div>
                          </div>
                          <h3 className="font-title text-title-lg text-graphite">{ev.title}</h3>
                          <div className="flex flex-col gap-2 text-graphite-muted">
                            <p className="inline-flex items-center gap-gutter-xs font-body text-body-sm">
                              <MapPin className="w-4 h-4 shrink-0 text-forest" aria-hidden="true" />
                              {ev.venue}
                            </p>
                            <p className="inline-flex items-center gap-gutter-xs font-body text-body-sm tabular-nums">
                              <Calendar className="w-4 h-4 shrink-0 text-forest" aria-hidden="true" />
                              {formatEventSchedule(ev)}
                            </p>
                          </div>
                        </div>
                      </div>
                      <footer className="px-6 md:px-7 pb-6 md:pb-7 pt-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <a
                          href={getGoogleMapsDirectionsUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 w-full sm:w-auto px-4 h-10 rounded-full glass-badge-neutral text-graphite font-label text-label-sm hover:border-forest transition-all shrink-0 whitespace-nowrap"
                        >
                          <span>Get Directions</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                        <Link
                          to={`/events/${ev.id}`}
                          className="inline-flex items-center justify-center gap-gutter-xs w-full sm:flex-1 sm:min-w-[140px] px-4 h-10 rounded-full bg-mist-soft text-graphite font-label text-label-md hover:bg-forest hover:text-accent-fg transition-all whitespace-nowrap"
                        >
                          <span>Explore Event</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </footer>
                    </article>
                  ))}
                </div>
              ) : (
                !error && (
                  <div className="glass-card rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                    <p className="font-title text-title-md text-graphite">
                      No upcoming events match your current filter.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all"
                    >
                      Reset All Filters
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="page-section">
          <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-7 md:p-10 lg:p-12 flex flex-col gap-8">
            <div className="max-w-2xl flex flex-col gap-2">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite text-balance">
                From discovery to stall pickup in three steps
              </h2>
              <p className="font-body text-body-md text-graphite-muted text-pretty">
                Every physical stall at a POP &amp; PICK event has a synced digital booth so you spend more time at the stage and less time in line.
              </p>
            </div>

            <div className="tile-grid-3">
              <article className="h-full rounded-2xl bg-off-white/75 dark:bg-[#0B0B10]/60 border border-mist p-7 flex flex-col gap-4">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-violet-tint text-violet-ink">
                  <Compass className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="font-title text-title-lg text-graphite">Discover an event</h3>
                <p className="font-body text-body-md text-graphite-muted">
                  Select the concert, festival, or flea market you are attending to view all participating venue stalls.
                </p>
              </article>

              <article className="h-full rounded-2xl bg-off-white/75 dark:bg-[#0B0B10]/60 border border-mist p-7 flex flex-col gap-4">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-violet-tint text-violet-ink">
                  <Store className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="font-title text-title-lg text-graphite">Explore digital vendor booths</h3>
                <p className="font-body text-body-md text-graphite-muted">
                  Browse food menus, official tour merch, and independent crafts with live stock counts and transparent pricing.
                </p>
              </article>

              <article className="h-full rounded-2xl bg-off-white/75 dark:bg-[#0B0B10]/60 border border-mist p-7 flex flex-col gap-4">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-violet-tint text-violet-ink">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="font-title text-title-lg text-graphite">Order online &amp; collect at the stall</h3>
                <p className="font-body text-body-md text-graphite-muted">
                  Pay securely from your phone and walk up to the express pickup counter with your digital order pass.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Partner Entry Points (hidden for signed-in attendees) */}
        {user?.role !== 'attendee' && (
        <section id="partners" className="page-section">
          <div className="tile-grid-2 max-w-7xl mx-auto">
            <article className="h-full glass-card rounded-2xl p-7 md:p-9 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-gutter-md">
                <span className="inline-flex items-center self-start px-gutter-md py-gutter-xs rounded-full bg-mist-soft font-label text-label-sm text-graphite uppercase tracking-wider">
                  For Event Organizers
                </span>
                <h2 className="font-headline text-headline-md text-graphite text-balance">
                  Bring your entire venue marketplace online.
                </h2>
                <p className="font-body text-body-md text-graphite-muted text-pretty">
                  Create your event hub, invite participating stalls, reduce crowd bottlenecks around food and merch zones, and monitor live pickup volume.
                </p>
                <ul className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <li className="flex items-center gap-gutter-sm font-body text-body-sm text-graphite">
                    <Check className="w-4 h-4 text-emerald shrink-0" aria-hidden="true" />
                    Centralized vendor onboarding &amp; stall directory
                  </li>
                  <li className="flex items-center gap-gutter-sm font-body text-body-sm text-graphite">
                    <Check className="w-4 h-4 text-emerald shrink-0" aria-hidden="true" />
                    Shorter physical queues across high-traffic zones
                  </li>
                </ul>
              </div>
              <div>
                <Link
                  to="/auth?role=organizer"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl h-11 rounded-full border border-mist text-graphite font-label text-label-lg hover:border-forest hover:text-forest-ink transition-all"
                >
                  <span>Host an Event</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>

            <article className="h-full glass-card rounded-2xl p-7 md:p-9 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-gutter-md">
                <span className="inline-flex items-center self-start px-gutter-md py-gutter-xs rounded-full bg-violet-tint font-label text-label-sm text-violet-ink uppercase tracking-wider">
                  For Stall Vendors
                </span>
                <h2 className="font-headline text-headline-md text-graphite text-balance">
                  Your stall deserves the spotlight.
                </h2>
                <p className="font-body text-body-md text-graphite-muted text-pretty">
                  Join upcoming events, launch a digital booth in minutes, upload products, set your own prices, manage live stock, and receive pre-paid orders.
                </p>
                <div className="rounded-lg overflow-hidden border border-mist h-40 bg-mist-soft">
                  <img
                    src="/images/partner-vendor-handover.jpg"
                    alt="Vendor handing a pre-paid order to an attendee at a pop-up stall"
                    onError={handleImageError}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div>
                <Link
                  to="/auth?role=vendor"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl h-11 rounded-full bg-forest text-accent-fg font-label text-label-lg hover:bg-forest-hover hover:-translate-y-0.5 transition-all"
                >
                  <span>Start Selling</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>
        </section>
        )}
      </main>

      <Footer />

      {trailerOpen && featuredEvent?.trailerUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Event Trailer — ${featuredEvent.title}`}
          className="fixed inset-0 z-50 bg-[#0B0C10]/92 flex items-center justify-center p-gutter-md"
        >
          <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto bg-[#13151D] border border-pure-white/15 shadow-subtle rounded-xl overflow-hidden flex flex-col">
            <div className="px-gutter-lg py-gutter-sm border-b border-mist flex items-center justify-between gap-gutter-sm">
              <span className="font-title text-title-md text-graphite truncate">
                {featuredEvent.title} — Promo Trailer
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTrailerMuted((m) => !m)}
                  className="inline-flex items-center gap-1 px-3 h-8 rounded-full glass-badge-neutral font-label text-label-sm text-graphite"
                >
                  {trailerMuted ? (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{trailerMuted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTrailerOpen(false)}
                  aria-label="Close trailer modal"
                  className="p-1.5 rounded-full glass-badge-neutral text-graphite hover:border-forest"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-b-xl bg-[#0B0B10]">
              <VideoPlayer
                src={featuredEvent.trailerUrl || featuredEvent.promoVideoUrl}
                poster={featuredEvent.bannerImage || featuredEvent.image}
                title={`${featuredEvent.title} — Promo Trailer`}
                autoplay
                mute={trailerMuted}
                className="w-full h-full bg-[#0B0B10]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
