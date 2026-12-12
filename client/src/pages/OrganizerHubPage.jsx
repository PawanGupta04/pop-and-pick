import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  Edit3,
  MapPin,
  Pin,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import MediaUploader from '../components/MediaUploader';
import LineupManagerModal from '../components/LineupManagerModal';
import { api } from '../services/api';

const ORGANIZER_TABS = [
  { id: 'events', label: 'My Events & Trailers', Icon: Calendar },
  { id: 'applications', label: 'Vendor Booth Applications', Icon: Store },
  { id: 'stats', label: 'Event Pass & Footfall Stats', Icon: BarChart3 },
];

export default function OrganizerHubPage() {
  const [activeTab, setActiveTab] = useState('events');
  const [eventsList, setEventsList] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [applications, setApplications] = useState([]);
  const [eventOrders, setEventOrders] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingApps, setLoadingApps] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [appFilter, setAppFilter] = useState('pending');
  const [selectedStalls, setSelectedStalls] = useState({});
  const [modalInfo, setModalInfo] = useState(null);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    category: 'Concerts',
    venueName: '',
    city: 'Kolkata',
    dateLabel: '',
    bannerImage: '',
    trailerUrl: '',
    totalSlots: 50,
  });

  const [lineupModalOpen, setLineupModalOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinVenueInput, setPinVenueInput] = useState('');
  const [pinCoordsInput, setPinCoordsInput] = useState('');

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setError('');
    try {
      const data = await api.organizer.listEvents();
      const list = Array.isArray(data) ? data : data?.events || [];
      setEventsList(list);
      setSelectedEventId((prev) => {
        if (prev && list.some((e) => e.id === prev)) return prev;
        return list[0]?.id || '';
      });
    } catch (err) {
      setError(err.message || 'Unable to load your organized events.');
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const loadApplications = useCallback(async (eventId) => {
    if (!eventId) {
      setApplications([]);
      return;
    }
    setLoadingApps(true);
    try {
      const data = await api.organizer.listApplications(eventId);
      setApplications(Array.isArray(data?.applications) ? data.applications : []);
    } catch {
      setApplications([]);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  const loadEventOrders = useCallback(async (eventId) => {
    if (!eventId) {
      setEventOrders([]);
      return;
    }
    setLoadingStats(true);
    try {
      const ordersRes = await api.organizer.listEventOrders(eventId);
      setEventOrders(Array.isArray(ordersRes?.orders) ? ordersRes.orders : []);
    } catch {
      setEventOrders([]);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    loadApplications(selectedEventId);
    loadEventOrders(selectedEventId);
  }, [selectedEventId, loadApplications, loadEventOrders]);

  const activeEvent = useMemo(
    () => eventsList.find((e) => e.id === selectedEventId) || eventsList[0] || null,
    [eventsList, selectedEventId]
  );

  const counts = useMemo(() => {
    const pending = applications.filter((a) => a.status === 'pending').length;
    const approved = applications.filter((a) => a.status === 'approved').length;
    const waitlisted = applications.filter((a) => a.status === 'waitlisted').length;
    return {
      pending,
      approved: activeEvent?.approvedBoothsCount ?? approved,
      approvedListCount: approved,
      waitlisted,
    };
  }, [applications, activeEvent?.approvedBoothsCount]);

  const visibleApplications = useMemo(
    () => applications.filter((a) => a.status === appFilter),
    [applications, appFilter]
  );

  const openCreateEventModal = () => {
    setEditingEvent(null);
    setEventForm({
      title: '',
      description: '',
      category: 'Concerts',
      venueName: '',
      city: 'Kolkata',
      dateLabel: '',
      bannerImage: '',
      trailerUrl: '',
      totalSlots: 50,
    });
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev) => {
    setEditingEvent(ev);
    setEventForm({
      title: ev.title || '',
      description: ev.description || '',
      category: ev.category || 'Concerts',
      venueName: ev.venueName || ev.venue || '',
      city: ev.city || 'Kolkata',
      dateLabel: ev.date || '',
      bannerImage: ev.bannerImage || ev.image || '',
      trailerUrl: ev.trailerUrl || '',
      totalSlots: ev.totalSlots || 50,
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!eventForm.title.trim() || actionBusy) return;
    setActionBusy(true);
    try {
      const payload = {
        title: eventForm.title.trim(),
        description: eventForm.description.trim(),
        category: eventForm.category,
        venueName: eventForm.venueName.trim() || 'TBA Venue',
        shortVenue: eventForm.venueName.trim() || 'TBA Venue',
        city: eventForm.city.trim() || 'Kolkata',
        date: eventForm.dateLabel.trim() || 'Upcoming',
        dateLabel: eventForm.dateLabel.trim() || 'Upcoming',
        bannerImage: eventForm.bannerImage.trim() || undefined,
        trailerUrl: eventForm.trailerUrl.trim() || undefined,
        totalSlots: Number(eventForm.totalSlots) || 50,
      };

      if (editingEvent) {
        const res = await api.events.update(editingEvent.id, payload);
        const updated = res?.event || res;
        if (updated?.id) {
          setEventsList((prev) =>
            prev.map((ev) => (ev.id === editingEvent.id ? { ...ev, ...updated } : ev))
          );
        }
        setEventModalOpen(false);
        setModalInfo({
          title: 'Event Updated',
          description: `${payload.title} details and media have been saved.`,
        });
      } else {
        const res = await api.events.create(payload);
        const created = res?.event || res;
        if (created?.id) {
          setEventsList((prev) => [created, ...prev]);
          setSelectedEventId(created.id);
        }
        setEventModalOpen(false);
        setModalInfo({
          title: 'Event Hub Created',
          description: `${payload.title} was created and submitted for Admin approval.`,
        });
      }
    } catch (err) {
      setModalInfo({
        title: editingEvent ? 'Update Failed' : 'Creation Failed',
        description: err.message || 'Unable to save event.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteEvent = async (ev) => {
    if (!ev?.id || actionBusy) return;
    setActionBusy(true);
    try {
      await api.events.delete(ev.id);
      const nextList = eventsList.filter((item) => item.id !== ev.id);
      setEventsList(nextList);
      if (selectedEventId === ev.id) {
        setSelectedEventId(nextList[0]?.id || '');
      }
      setModalInfo({
        title: 'Event Deleted',
        description: `${ev.title} and its linked stall listings have been removed.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Delete Failed',
        description: err.message || 'Unable to delete this event.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveVendor = async (app) => {
    if (actionBusy) return;
    const fallbackStall =
      Array.isArray(app.stallOptions) && app.stallOptions[0]
        ? app.stallOptions[0].split(' ')[0]
        : app.assignedStall;
    const stallChoice = selectedStalls[app.id] || fallbackStall || 'B-01';

    setActionBusy(true);
    try {
      const res = await api.organizer.approveApplication(app.id, stallChoice);
      const updated = res?.application || res;
      setApplications((prev) =>
        prev.map((item) =>
          item.id === app.id
            ? {
                ...item,
                ...(updated || {}),
                status: 'approved',
                assignedStall: stallChoice,
                appliedAgo: `Approved • Stall ${stallChoice}`,
              }
            : item
        )
      );
      setModalInfo({
        title: `Vendor Approved — ${app.name}`,
        description: `${app.name} has been assigned Stall ${stallChoice}.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Approval Failed',
        description: err.message || 'Unable to approve vendor application.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeclineVendor = async (app) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.organizer.declineApplication(app.id);
      const updated = res?.application || res;
      setApplications((prev) =>
        prev.map((item) =>
          item.id === app.id
            ? {
                ...item,
                ...(updated || {}),
                status: updated?.status || 'waitlisted',
                appliedAgo: 'Declined / Waitlisted',
              }
            : item
        )
      );
    } catch (err) {
      setModalInfo({
        title: 'Action Failed',
        description: err.message || 'Unable to reject application.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const openPinModal = () => {
    if (!activeEvent) return;
    setPinVenueInput(activeEvent.shortVenue || activeEvent.venue || '');
    setPinCoordsInput(activeEvent.coordinatesText || '');
    setPinModalOpen(true);
  };

  const handleUpdatePin = async (e) => {
    e.preventDefault();
    if (!activeEvent?.id || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.events.updatePin(activeEvent.id, {
        shortVenue: pinVenueInput.trim(),
        venue: pinVenueInput.trim(),
        coordinatesText: pinCoordsInput.trim(),
      });
      const updated = res?.event || res;
      setEventsList((prev) =>
        prev.map((ev) => (ev.id === activeEvent.id ? { ...ev, ...(updated || {}) } : ev))
      );
      setPinModalOpen(false);
      setModalInfo({
        title: 'Venue Geo-Pin Updated',
        description: `Coordinates saved for ${activeEvent.title}.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Geo-Pin Update Failed',
        description: err.message || 'Unable to update venue coordinates.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleNavbarSection = (sectionId) => {
    const map = {
      'event-overview': 'events',
      'applications-queue': 'applications',
      'footfall-stats': 'stats',
    };
    if (map[sectionId]) setActiveTab(map[sectionId]);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar
        activeSection={activeTab}
        onSectionClick={handleNavbarSection}
        ordersCountBadge={counts.pending}
      />

      <main className="page-main page-section">
        {loadingEvents ? (
          <div className="max-w-7xl mx-auto tile-stack">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : error ? (
          <div className="max-w-2xl mx-auto glass-card rounded-2xl p-8 flex flex-col items-center text-center gap-5">
            <AlertCircle className="w-10 h-10 text-amber-ink" />
            <h1 className="font-headline text-headline-md text-graphite">
              Organizer Studio Unavailable
            </h1>
            <p className="font-body text-body-md text-graphite-muted">{error}</p>
            <button
              type="button"
              onClick={loadEvents}
              className="inline-flex items-center gap-2 px-6 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            {/* Organizer Header */}
            <section id="event-overview" className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-sm uppercase tracking-wider text-forest-ink">
                    Organizer Studio
                  </span>
                  <h1 className="font-display text-display-lg-mobile md:text-[32px] md:leading-[38px] text-graphite">
                    {activeEvent ? activeEvent.title : 'My Curated Pop-Up Events'}
                  </h1>
                  {eventsList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <label htmlFor="event-selector" className="sr-only">
                        Select event
                      </label>
                      <select
                        id="event-selector"
                        value={selectedEventId}
                        onChange={(e) => setSelectedEventId(e.target.value)}
                        className="w-full sm:w-auto max-w-full h-10 px-4 rounded-full bg-surface border border-mist dark:border-pure-white/15 font-label text-label-sm text-graphite"
                      >
                        {eventsList.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.title} ({ev.status.toUpperCase()})
                          </option>
                        ))}
                      </select>
                      {activeEvent && (
                        <span className="px-3 py-1 rounded-full bg-emerald-tint border border-emerald/25 font-mono text-mono-sm text-emerald-ink uppercase">
                          {activeEvent.status}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {activeEvent && (
                    <>
                      <button
                        type="button"
                        onClick={() => setLineupModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 h-11 rounded-full border border-violet-accent/40 text-violet-ink font-label text-label-md hover:bg-violet-tint"
                      >
                        <Users className="w-4 h-4" />
                        <span>Trailers &amp; Performers ({activeEvent.performers?.length || 0})</span>
                      </button>
                      <button
                        type="button"
                        onClick={openPinModal}
                        className="inline-flex items-center gap-2 px-4 h-11 rounded-full border border-mist text-graphite font-label text-label-md hover:border-forest"
                      >
                        <Pin className="w-4 h-4" />
                        <span>Venue Pin</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={openCreateEventModal}
                    className="btn-champagne inline-flex items-center gap-2 px-5 h-11 rounded-full text-label-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Event</span>
                  </button>
                </div>
              </div>

              {/* 3 Focused Tabs */}
              <div className="flex items-center gap-2 pt-4 border-t border-mist dark:border-pure-white/10 overflow-x-auto whitespace-nowrap no-scrollbar pb-1">
                {ORGANIZER_TABS.map(({ id, label, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full font-label text-label-md transition-all shrink-0 ${
                        active
                          ? 'bg-forest text-accent-fg shadow-sm'
                          : 'glass-badge-neutral text-graphite hover:border-forest'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{label}</span>
                      {id === 'events' && (
                        <span className="font-mono text-mono-sm opacity-85">({eventsList.length})</span>
                      )}
                      {id === 'applications' && (
                        <span className="font-mono text-mono-sm opacity-85">({counts.pending})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Tab 1: My Events (Create / Edit / Delete + Trailers & Performers) */}
            {activeTab === 'events' && (
              <section className="tile-stack">
                {eventsList.length === 0 ? (
                  <div className="glass-card rounded-2xl p-10 text-center flex flex-col items-center gap-4">
                    <Calendar className="w-9 h-9 text-graphite-muted" />
                    <h2 className="font-headline text-headline-md text-graphite">
                      No Events Created Yet
                    </h2>
                    <p className="font-body text-body-md text-graphite-muted max-w-md">
                      Launch your first event to accept vendor stall applications and track live attendance.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateEventModal}
                      className="btn-champagne px-6 h-11 rounded-full text-label-md"
                    >
                      + Create First Event
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {eventsList.map((ev) => (
                      <article
                        key={ev.id}
                        className={`glass-card rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                          ev.id === activeEvent?.id ? 'border-forest/60' : ''
                        }`}
                      >
                        <div className="flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="font-mono text-mono-sm uppercase text-forest-ink">
                                {ev.status} • {ev.city}
                              </span>
                              <h2 className="font-title text-title-lg text-graphite mt-0.5">
                                {ev.title}
                              </h2>
                            </div>
                            <span className="px-3 py-1 rounded-full glass-badge-neutral font-mono text-mono-sm text-graphite shrink-0">
                              {ev.approvedBoothsCount ?? 0} / {ev.totalSlots || 50} Booths
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-graphite-muted flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-forest shrink-0" />
                            {ev.venueName || ev.venue} • {ev.date}
                          </p>
                          <p className="font-body text-body-sm text-graphite-muted">
                            Performers: {ev.performers?.length || 0} • Trailer:{' '}
                            {ev.trailerUrl ? 'Configured ✓' : 'Not set'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-mist">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditEventModal(ev)}
                              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full border border-mist text-graphite font-label text-label-sm hover:border-forest"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Event</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEventId(ev.id);
                                setLineupModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full border border-violet-accent/40 text-violet-ink font-label text-label-sm hover:bg-violet-tint"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>Trailers &amp; Lineup</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleDeleteEvent(ev)}
                            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-[#FF6B6B]/40 text-[#FF6B6B] font-label text-label-sm hover:bg-[#FF6B6B]/10 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab 2: Vendor Booth Applications (Approve / Reject) */}
            {activeTab === 'applications' && (
              <section id="applications-queue" className="tile-stack">
                {!activeEvent ? (
                  <div className="glass-card rounded-2xl p-8 text-center">
                    <p className="font-title text-title-md text-graphite">
                      Create an event first to review incoming vendor booth applications.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <h2 className="font-headline text-headline-md text-graphite">
                        Applications for {activeEvent.title}
                      </h2>
                      <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar pb-1">
                        {[
                          { id: 'pending', label: `Pending Review (${counts.pending})` },
                          { id: 'approved', label: `Approved (${counts.approvedListCount})` },
                          { id: 'waitlisted', label: `Rejected (${counts.waitlisted})` },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setAppFilter(tab.id)}
                            className={`px-4 py-2 rounded-full font-label text-label-md transition-all shrink-0 ${
                              appFilter === tab.id
                                ? 'bg-forest text-accent-fg'
                                : 'glass-badge-neutral text-graphite hover:border-forest'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingApps ? (
                      <SkeletonCard />
                    ) : visibleApplications.length === 0 ? (
                      <div className="glass-card rounded-2xl p-8 text-center">
                        <p className="font-title text-title-md text-graphite">
                          No vendor booth applications in this queue.
                        </p>
                      </div>
                    ) : (
                      visibleApplications.map((app) => {
                        const stallOptions =
                          Array.isArray(app.stallOptions) && app.stallOptions.length > 0
                            ? app.stallOptions
                            : [app.assignedStall || 'B-01'];
                        return (
                          <article
                            key={app.id}
                            className="glass-card rounded-2xl p-6 flex flex-col gap-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-title text-title-lg text-graphite">{app.name}</h3>
                                {app.category && (
                                  <span className="px-3 py-1 rounded-full bg-mist-soft font-label text-label-sm text-graphite">
                                    {app.category}
                                  </span>
                                )}
                              </div>
                              <span className="px-3 py-1 rounded-full bg-forest-tint font-mono text-mono-sm text-forest-ink uppercase">
                                {app.status === 'approved'
                                  ? `STALL ${app.assignedStall}`
                                  : `REQUESTED: ${app.requestedZone || 'Zone B'}`}
                              </span>
                            </div>
                            <p className="font-body text-body-md text-graphite-muted py-3 border-y border-mist">
                              {app.summary || 'Vendor stall application'}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <select
                                value={
                                  selectedStalls[app.id] ||
                                  app.assignedStall ||
                                  stallOptions[0].split(' ')[0]
                                }
                                onChange={(e) =>
                                  setSelectedStalls((prev) => ({
                                    ...prev,
                                    [app.id]: e.target.value,
                                  }))
                                }
                                className="h-10 px-4 rounded-full bg-surface border border-mist font-mono text-mono-sm text-graphite"
                              >
                                {stallOptions.map((opt) => {
                                  const code = opt.split(' ')[0];
                                  return (
                                    <option key={opt} value={code}>
                                      Assign Stall: {opt}
                                    </option>
                                  );
                                })}
                              </select>
                              <div className="flex items-center gap-2">
                                {app.status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      onClick={() => handleDeclineVendor(app)}
                                      className="px-5 h-10 rounded-full border border-mist text-graphite font-label text-label-md hover:border-graphite disabled:opacity-60"
                                    >
                                      Reject
                                    </button>
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      onClick={() => handleApproveVendor(app)}
                                      className="px-5 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover disabled:opacity-60"
                                    >
                                      Approve &amp; Allocate Stall
                                    </button>
                                  </>
                                )}
                                {app.status === 'waitlisted' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleApproveVendor(app)}
                                    className="px-5 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover disabled:opacity-60"
                                  >
                                    Approve Now
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </>
                )}
              </section>
            )}

            {/* Tab 3: Event Pass & Footfall Stats */}
            {activeTab === 'stats' && (
              <section id="footfall-stats" className="tile-stack">
                {!activeEvent ? (
                  <div className="glass-card rounded-2xl p-8 text-center">
                    <p className="font-title text-title-md text-graphite">
                      Select an event to inspect pass issuance and footfall stats.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      <div className="glass-panel rounded-2xl p-6">
                        <span className="font-label text-label-sm uppercase text-graphite-muted">
                          Total Passes Issued
                        </span>
                        <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                          {activeEvent.passesCount ?? eventOrders.length}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted mt-1">
                          Active: {activeEvent.activePassesCount ?? 0} • Checked-in:{' '}
                          {activeEvent.collectedPassesCount ?? 0}
                        </p>
                      </div>
                      <div className="glass-panel rounded-2xl p-6">
                        <span className="font-label text-label-sm uppercase text-graphite-muted">
                          Approved Stalls
                        </span>
                        <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                          {counts.approved} / {activeEvent.totalSlots || 50}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted mt-1">
                          {counts.pending} pending vendor applications
                        </p>
                      </div>
                      <div className="glass-panel rounded-2xl p-6">
                        <span className="font-label text-label-sm uppercase text-graphite-muted">
                          Event Gross GMV
                        </span>
                        <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                          {activeEvent.gmv || '₹0'}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted mt-1">
                          Across {activeEvent.ordersCount || 0} orders
                        </p>
                      </div>
                      <div className="glass-panel rounded-2xl p-6">
                        <span className="font-label text-label-sm uppercase text-graphite-muted">
                          Organizer Share (8%)
                        </span>
                        <p className="font-display text-headline-lg text-forest-ink tabular-nums mt-1">
                          {activeEvent.organizerEarnings || '₹0'}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted mt-1">
                          For {activeEvent.shortVenue || activeEvent.city}
                        </p>
                      </div>
                    </div>

                    <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-4">
                      <h2 className="font-headline text-headline-md text-graphite">
                        Attendee Pass &amp; Footfall Log — {activeEvent.title}
                      </h2>
                      {loadingStats ? (
                        <SkeletonCard />
                      ) : eventOrders.length === 0 ? (
                        <div className="py-8 text-center flex flex-col items-center gap-2">
                          <ShoppingBag className="w-7 h-7 text-graphite-muted" />
                          <p className="font-body text-body-md text-graphite-muted">
                            No passes or pre-orders recorded for this event yet.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <div className="flex flex-col divide-y divide-mist min-w-0">
                            {eventOrders.map((ord) => (
                              <div
                                key={ord.id}
                                className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-mono text-mono-sm font-semibold text-graphite">
                                    #{ord.orderCode} • {ord.boothName}
                                  </p>
                                  <p className="font-body text-body-sm text-graphite-muted">
                                    {ord.customerName}
                                    {ord.placedAgo ? ` • ${ord.placedAgo}` : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="px-2.5 py-0.5 rounded-full bg-forest-tint font-mono text-mono-sm text-forest-ink uppercase">
                                    {ord.status}
                                  </span>
                                  <span className="font-mono text-title-md text-graphite tabular-nums">
                                    ₹{Number(ord.total || 0).toLocaleString('en-IN')}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(modalInfo)}
        onClose={() => setModalInfo(null)}
        eyebrow="Organizer Studio"
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
        actionLabel="Done"
      />

      <InfoModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        eyebrow="Organizer Studio"
        title={editingEvent ? 'Edit Event' : 'Create New Event'}
        description="Configure event details, venue location, banner, and promo trailer."
      >
        <form onSubmit={handleSaveEvent} className="flex flex-col gap-3">
          <input
            type="text"
            required
            value={eventForm.title}
            onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Event Title"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={eventForm.venueName}
              onChange={(e) => setEventForm((f) => ({ ...f, venueName: e.target.value }))}
              placeholder="Venue Name"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            />
            <input
              type="text"
              required
              value={eventForm.city}
              onChange={(e) => setEventForm((f) => ({ ...f, city: e.target.value }))}
              placeholder="City (e.g., Kolkata)"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={eventForm.category}
              onChange={(e) => setEventForm((f) => ({ ...f, category: e.target.value }))}
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            >
              <option value="Concerts">Concerts</option>
              <option value="College Festivals">College Festivals</option>
              <option value="Food Festivals">Food Festivals</option>
              <option value="Exhibitions & Flea Markets">Exhibitions &amp; Flea Markets</option>
            </select>
            <input
              type="text"
              value={eventForm.dateLabel}
              onChange={(e) => setEventForm((f) => ({ ...f, dateLabel: e.target.value }))}
              placeholder="Date (e.g., Dec 19-21, 2026)"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            />
          </div>
          <textarea
            rows={2}
            value={eventForm.description}
            onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Event description..."
            className="p-3 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <input
            type="url"
            value={eventForm.trailerUrl}
            onChange={(e) => setEventForm((f) => ({ ...f, trailerUrl: e.target.value }))}
            placeholder="Trailer YouTube/Video URL (Optional)"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <MediaUploader
            accept="image"
            folder="/pop-and-pick/events"
            label="Event Banner Image (Optional)"
            currentUrl={eventForm.bannerImage}
            onUploadSuccess={(url) => setEventForm((f) => ({ ...f, bannerImage: url }))}
            onClear={() => setEventForm((f) => ({ ...f, bannerImage: '' }))}
          />
          <button
            type="submit"
            disabled={actionBusy}
            className="btn-champagne w-full h-11 rounded-full text-label-md disabled:opacity-60"
          >
            {actionBusy ? 'Saving…' : editingEvent ? 'Save Event Changes' : 'Create Event'}
          </button>
        </form>
      </InfoModal>

      <InfoModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        eyebrow="Venue Geo-Pin"
        title="Update Venue Location"
        description="Update the display venue label and coordinates."
      >
        <form onSubmit={handleUpdatePin} className="flex flex-col gap-3">
          <input
            type="text"
            required
            value={pinVenueInput}
            onChange={(e) => setPinVenueInput(e.target.value)}
            placeholder="Short Venue Name"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <input
            type="text"
            value={pinCoordsInput}
            onChange={(e) => setPinCoordsInput(e.target.value)}
            placeholder="Coordinates"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist font-mono text-graphite"
          />
          <button
            type="submit"
            disabled={actionBusy}
            className="btn-champagne w-full h-11 rounded-full text-label-md disabled:opacity-60"
          >
            {actionBusy ? 'Saving…' : 'Save Venue Pin'}
          </button>
        </form>
      </InfoModal>

      <LineupManagerModal
        isOpen={lineupModalOpen}
        onClose={() => setLineupModalOpen(false)}
        event={activeEvent}
        onEventUpdated={(updatedEv) => {
          setEventsList((prev) =>
            prev.map((ev) => (ev.id === updatedEv.id ? { ...ev, ...updatedEv } : ev))
          );
        }}
      />
    </div>
  );
}
