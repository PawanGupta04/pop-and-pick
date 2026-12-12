import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import NearbyOsmMap from '../components/NearbyOsmMap';
import api from '../services/api';
import { getGoogleMapsDirectionsUrl } from '../utils/maps';
import { formatEventSchedule } from '../utils/date';
import { useTheme } from '../context/ThemeContext';
import { useLocationContext } from '../context/LocationContext';

const RADIUS_OPTIONS = [5, 10, 25, 50];
const QUICK_CITIES = [
  'Kolkata, West Bengal',
  'Mumbai, Maharashtra',
  'New Delhi, Delhi',
  'Bangalore, Karnataka',
  'Pune, Maharashtra',
];

export default function MapDiscoveryPage() {
  const { isDark } = useTheme();
  const {
    userLocation,
    hasLocation,
    detectingLocation,
    searchingCity,
    detectNearMe,
    searchCityManually,
  } = useLocationContext();

  const [events, setEvents] = useState([]);
  const [withinRadiusCount, setWithinRadiusCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [radiusKm, setRadiusKm] = useState(25);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('split');
  const [mobilePane, setMobilePane] = useState('list');
  const [selectedEventId, setSelectedEventId] = useState(null);

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [manualCityInput, setManualCityInput] = useState('');
  const [manualCityError, setManualCityError] = useState('');

  const fetchNearbyEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        category: categoryFilter,
        status: statusFilter,
      };
      if (hasLocation) {
        params.lat = userLocation.lat;
        params.lng = userLocation.lng;
        params.radius = radiusKm;
      }

      const res = await api.events.list(params);
      const list = Array.isArray(res) ? res : res?.events || [];
      setEvents(list);
      setWithinRadiusCount(
        typeof res?.withinRadiusCount === 'number' ? res.withinRadiusCount : null
      );

      if (list.length > 0) {
        setSelectedEventId((prev) => (list.some((e) => e.id === prev) ? prev : list[0].id));
      } else {
        setSelectedEventId(null);
      }
    } catch (err) {
      setError(err?.message || 'Failed to load nearby events.');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [hasLocation, userLocation.lat, userLocation.lng, radiusKm, categoryFilter, statusFilter]);

  useEffect(() => {
    fetchNearbyEvents();
  }, [fetchNearbyEvents]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

  const handleManualCitySubmit = async (e) => {
    e.preventDefault();
    setManualCityError('');
    if (!manualCityInput.trim()) {
      setManualCityError('Please enter a city name.');
      return;
    }
    try {
      await searchCityManually(manualCityInput);
      setManualCityInput('');
      setLocationModalOpen(false);
    } catch (err) {
      setManualCityError(err?.message || 'Could not locate that city.');
    }
  };

  const handleQuickCitySelect = async (city) => {
    setManualCityError('');
    try {
      await searchCityManually(city);
      setLocationModalOpen(false);
    } catch (err) {
      setManualCityError(err?.message || 'Could not locate that city.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main id="map-discovery" className="page-main">
        {/* Location & Distance Filter Bar */}
        <section aria-label="Location and Distance Filters" className="page-section">
          <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-3.5 sm:gap-4">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="inline-flex items-center justify-between sm:justify-start gap-2 px-3 sm:px-gutter-md h-10 rounded-full glass-badge-neutral min-w-0 w-full sm:w-auto">
                <div className="inline-flex items-center gap-2 min-w-0">
                  <LocateFixed className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-sm sm:text-label-md text-graphite truncate">
                    Location: {userLocation.cityLabel || 'Tap Near Me'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setManualCityError('');
                    setLocationModalOpen(true);
                  }}
                  className="font-label text-label-sm sm:text-label-md text-forest-ink hover:underline ml-1 shrink-0"
                >
                  Change
                </button>
              </div>

              <button
                type="button"
                onClick={detectNearMe}
                disabled={detectingLocation}
                className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-gutter-md h-10 rounded-full bg-forest text-accent-fg font-label text-label-sm hover:bg-forest-hover transition-all disabled:opacity-70 shrink-0"
              >
                {detectingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{detectingLocation ? 'Locating…' : 'Near Me'}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-gutter-sm">
              <div role="group" aria-label="Distance Radius" className="flex flex-wrap items-center gap-1.5">
                {RADIUS_OPTIONS.map((km) => {
                  const active = radiusKm === km;
                  return (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setRadiusKm(km)}
                      className={`px-3 sm:px-gutter-md h-9 rounded-full font-label text-label-sm transition-all ${
                        active
                          ? 'bg-forest text-accent-fg shadow-sm'
                          : 'bg-surface border border-mist text-graphite hover:border-forest'
                      }`}
                    >
                      {km} km
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <label htmlFor="map-cat-select" className="sr-only">
                  Category
                </label>
                <select
                  id="map-cat-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="flex-1 sm:flex-initial min-w-[148px] px-4 py-2 rounded-full bg-surface border border-mist dark:border-pure-white/15 font-label text-label-sm leading-tight whitespace-nowrap text-graphite focus:border-forest focus:outline-none cursor-pointer"
                >
                  <option value="all">All Categories</option>
                  <option value="Concerts">Concerts</option>
                  <option value="College Festivals">College Festivals</option>
                  <option value="Food Festivals">Food Festivals</option>
                  <option value="Exhibitions & Flea Markets">Exhibitions &amp; Flea Markets</option>
                </select>

                <label htmlFor="map-status-select" className="sr-only">
                  Status
                </label>
                <select
                  id="map-status-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="flex-1 sm:flex-initial min-w-[156px] px-4 py-2 rounded-full bg-surface border border-mist dark:border-pure-white/15 font-label text-label-sm leading-tight whitespace-nowrap text-graphite focus:border-forest focus:outline-none cursor-pointer"
                >
                  <option value="all">Live &amp; Upcoming</option>
                  <option value="live">Live Now Only</option>
                  <option value="upcoming">Upcoming</option>
                </select>
              </div>
            </div>

            <div
              role="group"
              aria-label="Desktop View Mode"
              className="hidden lg:inline-flex p-1 rounded-full glass-badge-neutral shrink-0 self-start lg:self-auto"
            >
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`px-gutter-md h-8 rounded-full font-label text-label-sm transition-colors ${
                  viewMode === 'split'
                    ? 'bg-forest text-accent-fg shadow-sm'
                    : 'text-graphite-muted hover:text-graphite'
                }`}
              >
                Split Map + List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-gutter-md h-8 rounded-full font-label text-label-sm transition-colors ${
                  viewMode === 'list'
                    ? 'bg-forest text-accent-fg shadow-sm'
                    : 'text-graphite-muted hover:text-graphite'
                }`}
              >
                List Only
              </button>
            </div>
          </div>
        </section>

        {/* Sticky Mobile List/Map View Switcher */}
        <div className="lg:hidden sticky top-24 z-30 page-section pointer-events-none">
          <div className="max-w-7xl mx-auto flex justify-center">
            <div
              role="group"
              aria-label="Mobile View Switcher"
              className="pointer-events-auto inline-grid grid-cols-2 p-1 rounded-full glass-panel shadow-subtle w-full max-w-xs"
            >
              <button
                type="button"
                onClick={() => setMobilePane('list')}
                className={`h-10 rounded-full font-label text-label-sm transition-all ${
                  mobilePane === 'list'
                    ? 'bg-forest text-accent-fg shadow-sm'
                    : 'text-graphite-muted hover:text-graphite'
                }`}
              >
                List View ({events.length})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('map')}
                className={`h-10 rounded-full font-label text-label-sm transition-all ${
                  mobilePane === 'map'
                    ? 'bg-forest text-accent-fg shadow-sm'
                    : 'text-graphite-muted hover:text-graphite'
                }`}
              >
                Map View
              </button>
            </div>
          </div>
        </div>

        {/* Split-Screen Discovery Workspace */}
        <section aria-label="Nearby Events List and Map" className="page-section">
          <div className="workspace-grid">
            {/* Left Column: Nearby Events List */}
            <div
              className={`${
                mobilePane === 'list' ? 'block' : 'hidden lg:block'
              } ${
                viewMode === 'list' ? 'lg:col-span-12' : 'lg:col-span-5'
              } tile-stack`}
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-graphite">
                  Nearby Events
                </h1>
                <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                  {hasLocation && withinRadiusCount !== null && withinRadiusCount < 3
                    ? `Nearest ${events.length} ${events.length === 1 ? 'event' : 'events'}`
                    : `${events.length} ${events.length === 1 ? 'event' : 'events'}${
                        hasLocation ? ` within ${radiusKm} km` : ''
                      }`}
                </span>
              </div>

              {error && (
                <div role="alert" className="glass-panel rounded-xl p-gutter-lg border-amber-ink/30 flex flex-col gap-gutter-sm text-amber-ink">
                  <div className="flex items-center gap-gutter-xs font-title text-title-md">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Map Discovery Unavailable</span>
                  </div>
                  <p className="font-body text-body-sm">{error}</p>
                  <button
                    type="button"
                    onClick={fetchNearbyEvents}
                    className="self-start inline-flex items-center gap-1 px-gutter-md h-9 rounded-full bg-forest text-accent-fg font-label text-label-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              {loading ? (
                <div className="flex flex-col gap-gutter-md">
                  <SkeletonCard variant="row" />
                  <SkeletonCard variant="row" />
                </div>
              ) : events.length === 0 ? (
                !error && (
                  <div className="glass-card rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                    <p className="font-title text-title-md text-graphite">
                      No events found for this filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setRadiusKm(50);
                        setCategoryFilter('all');
                        setStatusFilter('all');
                      }}
                      className="px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-all"
                    >
                      Reset Filters
                    </button>
                  </div>
                )
              ) : (
                <div
                  className={`grid gap-7 md:gap-8 ${
                    viewMode === 'list' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'
                  }`}
                >
                  {events.map((ev) => {
                    const isSelected = selectedEvent?.id === ev.id;
                    return (
                      <article
                        key={ev.id}
                        onClick={() => setSelectedEventId(ev.id)}
                        className={`cursor-pointer glass-card rounded-2xl p-6 md:p-7 flex flex-col justify-between gap-5 ${
                          isSelected
                            ? 'border-2 border-forest'
                            : 'border border-mist hover:border-forest'
                        }`}
                      >
                        <div className="flex flex-col gap-gutter-md">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            {ev.status === 'live' ? (
                              <span className="glass-badge-live inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full font-label text-label-sm uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-pure-white live-dot-glow animate-pulse" aria-hidden="true" />
                                LIVE NOW
                              </span>
                            ) : (
                              <span className="px-gutter-sm py-1 rounded-full bg-mist-soft border border-mist font-label text-label-sm text-graphite uppercase tracking-wider">
                                UPCOMING • {ev.date}
                              </span>
                            )}
                            {ev.distanceKm !== undefined && (
                              <span className="px-gutter-sm py-1 rounded-full bg-mist-soft font-mono text-mono-sm text-forest-ink tabular-nums">
                                {ev.distanceKm} km away
                              </span>
                            )}
                            <span className="px-gutter-sm py-1 rounded-full bg-lime-badge/90 dark:bg-violet-tint font-label text-label-sm text-[#161329] dark:text-violet-ink tabular-nums">
                              {ev.boothsCount ?? 0} Digital Booths
                            </span>
                          </div>

                          <div>
                            <h2 className="font-title text-title-lg text-graphite">{ev.title}</h2>
                            <div className="flex flex-col gap-1 mt-1">
                              <p className="font-body text-body-sm text-graphite-muted flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                                <span>{ev.shortVenue || ev.venue}</span>
                              </p>
                              {formatEventSchedule(ev) && (
                                <p className="font-body text-body-sm text-graphite-muted flex items-center gap-1.5 tabular-nums">
                                  <Calendar className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                                  <span>{formatEventSchedule(ev)}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-mist"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={getGoogleMapsDirectionsUrl(ev)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 px-gutter-md h-9 rounded-full border border-mist text-graphite font-label text-label-sm hover:border-graphite transition-colors"
                          >
                            <span>Get Directions</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                          <Link
                            to={`/events/${ev.id}`}
                            className={`inline-flex items-center justify-center gap-1 px-gutter-lg h-9 rounded-full font-label text-label-sm transition-all ${
                              isSelected
                                ? 'bg-forest text-accent-fg hover:bg-forest-hover'
                                : 'border border-mist bg-surface text-graphite hover:border-forest hover:text-forest-ink'
                            }`}
                          >
                            <span>{ev.status === 'live' ? 'Explore Stalls' : 'Preview Booths'}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Interactive Dark Leaflet/OSM Map */}
            <div
              className={`${
                mobilePane === 'map' ? 'block' : 'hidden'
              } ${viewMode === 'split' ? 'lg:block' : 'lg:hidden'} lg:col-span-7 lg:sticky lg:top-24`}
            >
              <NearbyOsmMap
                isDark={isDark}
                events={events}
                selectedEvent={selectedEvent}
                onSelectEvent={setSelectedEventId}
                userLocation={userLocation}
                radiusKm={radiusKm}
                onRecenter={detectNearMe}
                invalidateKey={`${mobilePane}-${viewMode}-${events.length}`}
              />
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <InfoModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        eyebrow="POP & PICK Discovery Area"
        title="Change Discovery Location"
        description="Search any city or neighborhood worldwide (via OpenStreetMap Nominatim), or pick a quick preset:"
      >
        <div className="flex flex-col gap-gutter-md">
          <form onSubmit={handleManualCitySubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-graphite-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={manualCityInput}
                onChange={(e) => setManualCityInput(e.target.value)}
                placeholder="Type city e.g. Kolkata, Salt Lake..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-off-white border border-mist font-body text-body-sm text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searchingCity}
              className="btn-champagne px-4 h-10 rounded-xl font-label text-label-sm shrink-0 disabled:opacity-50"
            >
              {searchingCity ? 'Finding…' : 'Set City'}
            </button>
          </form>

          {manualCityError && (
            <p className="font-body text-body-sm text-amber-ink">{manualCityError}</p>
          )}

          <div className="flex flex-col gap-gutter-xs">
            {QUICK_CITIES.map((city) => (
              <button
                key={city}
                type="button"
                disabled={searchingCity}
                onClick={() => handleQuickCitySelect(city)}
                className={`px-gutter-md py-gutter-sm rounded-lg border text-left font-label text-label-md transition-colors disabled:opacity-50 ${
                  userLocation.cityLabel &&
                  city.toLowerCase().includes(userLocation.cityLabel.split(',')[0].toLowerCase())
                    ? 'border-forest bg-forest-tint text-forest-ink'
                    : 'border-mist bg-off-white text-graphite hover:border-forest'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>
      </InfoModal>
    </div>
  );
}
