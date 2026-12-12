import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import LineupManagerModal from '../components/LineupManagerModal';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const ADMIN_TABS = [
  { id: 'events', label: 'All Events' },
  { id: 'users', label: 'All Users' },
  { id: 'booths', label: 'All Vendor Booths' },
  { id: 'orders', label: 'Platform Orders & Revenue' },
];

export default function AdminPortalPage() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('events');

  const [overview, setOverview] = useState(null);
  const [queueItems, setQueueItems] = useState([]);
  const [allEvents, setAllEvents] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [allBooths, setAllBooths] = useState([]);
  const [platformOrders, setPlatformOrders] = useState([]);
  const [allReviews, setAllReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [commissionRate, setCommissionRate] = useState('6.0');
  const [pendingCommissionRate, setPendingCommissionRate] = useState('6.0');
  const [policies, setPolicies] = useState({
    requireApproval: true,
    autoArchive: true,
    enforceKyc: true,
  });
  const [modalInfo, setModalInfo] = useState(null);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [lineupEvent, setLineupEvent] = useState(null);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, queueRes, eventsRes, usersRes, boothsRes, ordersRes, reviewsRes] =
        await Promise.all([
          api.admin.getOverview(),
          api.admin.listQueue(),
          api.admin.listEvents(),
          api.admin.listUsers(),
          api.admin.listBooths(),
          api.admin.listOrders(),
          api.admin.listReviews(),
        ]);
      const ov = overviewRes?.overview || overviewRes || {};
      setOverview(ov);
      setQueueItems(Array.isArray(queueRes?.items) ? queueRes.items : []);
      setAllEvents(Array.isArray(eventsRes?.events) ? eventsRes.events : []);
      setUsersList(Array.isArray(usersRes?.users) ? usersRes.users : []);
      setAllBooths(Array.isArray(boothsRes?.booths) ? boothsRes.booths : []);
      setPlatformOrders(Array.isArray(ordersRes?.orders) ? ordersRes.orders : []);
      setAllReviews(Array.isArray(reviewsRes?.reviews) ? reviewsRes.reviews : []);

      if (ov.commissionRate !== undefined && ov.commissionRate !== null) {
        const strRate = String(ov.commissionRate);
        setCommissionRate(strRate);
        setPendingCommissionRate(strRate);
      }
      if (ov.policies) {
        setPolicies({
          requireApproval: ov.policies.requireApproval ?? true,
          autoArchive: ov.policies.autoArchive ?? true,
          enforceKyc: ov.policies.enforceKyc ?? true,
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load platform governance console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const counts = useMemo(() => {
    const pendingEvents = allEvents.filter((e) => e.status === 'pending').length;
    const pendingOrgs = queueItems.filter(
      (i) => i.tab === 'organizers' && i.status === 'pending'
    ).length;
    return {
      pendingEvents,
      pendingOrgs,
      activeEventsTotal: overview?.activeEventsCount ?? allEvents.length,
      verifiedOrgsTotal: overview?.verifiedOrganizersCount ?? 0,
      verifiedVendorsTotal: overview?.verifiedVendorsCount ?? 0,
      totalUsers: overview?.totalUsersCount ?? usersList.length,
    };
  }, [allEvents, queueItems, overview, usersList.length]);

  const pendingOrganizerQueue = useMemo(
    () => queueItems.filter((i) => i.tab === 'organizers' && i.status === 'pending'),
    [queueItems]
  );

  const handleApproveEvent = async (ev) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.admin.approveEvent(ev.id);
      const updated = res?.event;
      setAllEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id ? { ...item, status: updated?.status || 'upcoming' } : item
        )
      );
      setModalInfo({
        title: 'Event Approved & Published',
        description: `${ev.title} is now live on POP & PICK discovery.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Approval Failed',
        description: err.message || 'Unable to approve event.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleFeatured = async (ev) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.admin.toggleEventFeature(ev.id, !ev.featured);
      const nextFeatured = res?.event?.featured ?? !ev.featured;
      setAllEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, featured: nextFeatured } : item))
      );
    } catch (err) {
      setModalInfo({
        title: 'Feature Update Failed',
        description: err.message || 'Unable to toggle featured flag.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleForceDeleteEvent = async (ev) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.admin.deleteEvent(ev.id);
      setAllEvents((prev) => prev.filter((item) => item.id !== ev.id));
      setAllBooths((prev) => prev.filter((b) => String(b.eventId) !== String(ev.id)));
      setAllReviews((prev) => prev.filter((r) => String(r.eventId) !== String(ev.id)));
      setModalInfo({
        title: 'Event Force Deleted',
        description: `${ev.title} and all linked booths, products, and applications were deleted.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Delete Failed',
        description: err.message || 'Unable to force delete event.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyOrganizer = async (orgId, queueId) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.admin.verifyOrganizer(orgId);
      setQueueItems((prev) => prev.filter((q) => q.id !== queueId));
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === orgId
            ? { ...u, role: 'organizer', isVerified: true, verificationStatus: 'verified' }
            : u
        )
      );
      setModalInfo({
        title: 'Organizer Verified',
        description: 'Organizer KYC has been approved.',
      });
    } catch (err) {
      setModalInfo({
        title: 'Verification Failed',
        description: err.message || 'Unable to verify organizer.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleChangeUserRole = async (userItem, nextRole) => {
    if (actionBusy || userItem.role === nextRole) return;
    setActionBusy(true);
    try {
      const res = await api.admin.updateUserRole(userItem.id, nextRole);
      if (res?.user) {
        setUsersList((prev) => prev.map((u) => (u.id === userItem.id ? res.user : u)));
      }
      setModalInfo({
        title: 'User Role Updated',
        description: `${userItem.name || userItem.email} is now assigned "${nextRole}".`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Role Update Failed',
        description: err.message || 'Unable to update user role.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleUserStatus = async (userItem) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.admin.updateUserStatus(userItem.id, !userItem.isSuspended);
      if (res?.user) {
        setUsersList((prev) => prev.map((u) => (u.id === userItem.id ? res.user : u)));
      }
      setModalInfo({
        title: res?.user?.isSuspended ? 'Account Suspended' : 'Account Activated',
        description: `${userItem.name || userItem.email} is now ${
          res?.user?.isSuspended ? 'suspended' : 'active'
        }.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Status Update Failed',
        description: err.message || 'Unable to update account status.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteBooth = async (booth) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.admin.deleteBooth(booth.id);
      setAllBooths((prev) => prev.filter((b) => b.id !== booth.id));
      setModalInfo({
        title: 'Vendor Booth Deleted',
        description: `${booth.displayName} (${booth.stallCode}) and its products were removed.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Booth Delete Failed',
        description: err.message || 'Unable to delete booth.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteReview = async (rev) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.admin.deleteReview(rev.id);
      setAllReviews((prev) => prev.filter((r) => r.id !== rev.id));
    } catch (err) {
      setModalInfo({
        title: 'Review Delete Failed',
        description: err.message || 'Unable to remove review.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const togglePolicy = async (key) => {
    if (actionBusy) return;
    const nextPolicies = { ...policies, [key]: !policies[key] };
    setActionBusy(true);
    try {
      await api.admin.updatePolicies(nextPolicies);
      setPolicies(nextPolicies);
    } catch (err) {
      setModalInfo({
        title: 'Policy Update Failed',
        description: err.message || 'Unable to save system policy.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveCommission = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.admin.updateMonetization({ commissionRate: Number(pendingCommissionRate) });
      setCommissionRate(pendingCommissionRate);
      setFeeModalOpen(false);
      setModalInfo({
        title: 'Commission Tier Saved',
        description: `Platform transaction fee updated to ${pendingCommissionRate}%.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Update Failed',
        description: err.message || 'Unable to update commission tier.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleNavbarSection = (sectionId) => {
    if (['events', 'users', 'booths', 'orders'].includes(sectionId)) {
      setActiveTab(sectionId);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar
        activeSection={activeTab}
        onSectionClick={handleNavbarSection}
        ordersCountBadge={counts.pendingEvents + counts.pendingOrgs}
      />

      <main id="admin-console" className="page-main page-section">
        {loading ? (
          <div className="max-w-7xl mx-auto tile-stack">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : error ? (
          <div className="max-w-2xl mx-auto glass-card rounded-2xl p-8 flex flex-col items-center text-center gap-5">
            <AlertCircle className="w-10 h-10 text-amber-ink" />
            <h1 className="font-headline text-headline-md text-graphite">
              Admin Console Unavailable
            </h1>
            <p className="font-body text-body-md text-graphite-muted">{error}</p>
            <button
              type="button"
              onClick={loadPortal}
              className="inline-flex items-center gap-2 px-6 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            {/* Superuser Header + KPI Strip */}
            <section className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-forest-ink">
                    <ShieldCheck className="w-4 h-4" />
                    Admin Superuser Console
                  </span>
                  <h1 className="font-display text-display-lg-mobile md:text-[32px] md:leading-[38px] text-graphite">
                    POP &amp; PICK Platform Control
                  </h1>
                  <p className="font-body text-body-md text-graphite-muted">
                    Full superuser oversight across events, user roles &amp; suspensions, vendor booths, orders, and reviews.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={loadPortal}
                    className="inline-flex items-center gap-2 px-4 h-10 rounded-full glass-badge-neutral font-label text-label-sm text-graphite hover:border-forest"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingCommissionRate(commissionRate);
                      setFeeModalOpen(true);
                    }}
                    className="btn-champagne inline-flex items-center gap-2 px-5 h-10 rounded-full text-label-md"
                  >
                    <IndianRupee className="w-4 h-4" />
                    <span>Fee: {commissionRate}%</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-mist dark:border-pure-white/10">
                <div className="glass-card rounded-xl p-4">
                  <span className="font-label text-label-sm uppercase text-graphite-muted">
                    Total Events
                  </span>
                  <p className="font-headline text-headline-md text-graphite tabular-nums mt-1">
                    {allEvents.length} ({counts.pendingEvents} pending)
                  </p>
                </div>
                <div className="glass-card rounded-xl p-4">
                  <span className="font-label text-label-sm uppercase text-graphite-muted">
                    Registered Users
                  </span>
                  <p className="font-headline text-headline-md text-graphite tabular-nums mt-1">
                    {counts.totalUsers} Users
                  </p>
                </div>
                <div className="glass-card rounded-xl p-4">
                  <span className="font-label text-label-sm uppercase text-graphite-muted">
                    Vendor Booths
                  </span>
                  <p className="font-headline text-headline-md text-graphite tabular-nums mt-1">
                    {allBooths.length} Booths
                  </p>
                </div>
                <div className="glass-card rounded-xl p-4">
                  <span className="font-label text-label-sm uppercase text-graphite-muted">
                    Platform GMV / Rev
                  </span>
                  <p className="font-headline text-headline-md text-forest-ink tabular-nums mt-1">
                    ₹{Number(overview?.gmv30d || 0).toLocaleString('en-IN')} / ₹
                    {Number(overview?.commissionRevenue || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              {/* Primary 4 Tabs */}
              <div className="flex items-center gap-2 pt-3 border-t border-mist dark:border-pure-white/10 overflow-x-auto whitespace-nowrap no-scrollbar pb-1">
                {ADMIN_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  let countLabel = '';
                  if (tab.id === 'events') countLabel = ` (${allEvents.length})`;
                  if (tab.id === 'users') countLabel = ` (${usersList.length})`;
                  if (tab.id === 'booths') countLabel = ` (${allBooths.length})`;
                  if (tab.id === 'orders') countLabel = ` (${platformOrders.length})`;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-2.5 rounded-full font-label text-label-md transition-all shrink-0 ${
                        active
                          ? 'bg-forest text-accent-fg shadow-sm'
                          : 'glass-badge-neutral text-graphite hover:border-forest'
                      }`}
                    >
                      {tab.label}
                      {countLabel}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Tab 1: All Events (Approve / Feature / Force Delete) */}
            {activeTab === 'events' && (
              <section className="tile-stack">
                {pendingOrganizerQueue.length > 0 && (
                  <div className="glass-panel rounded-2xl p-6 flex flex-col gap-3">
                    <h2 className="font-title text-title-lg text-graphite">
                      Pending Organizer KYC Verifications ({pendingOrganizerQueue.length})
                    </h2>
                    {pendingOrganizerQueue.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2 border-t border-mist"
                      >
                        <div>
                          <p className="font-title text-title-md text-graphite">{item.title}</p>
                          <p className="font-body text-body-sm text-graphite-muted">
                            {item.subtitleValue} {item.verifiedTag ? `• ${item.verifiedTag}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleVerifyOrganizer(item.entityId, item.id)}
                          className="btn-champagne px-4 h-9 rounded-full text-label-sm"
                        >
                          Verify Organizer
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {allEvents.map((ev) => (
                    <article
                      key={ev.id}
                      className="glass-card rounded-2xl p-6 flex flex-col justify-between gap-4"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`px-3 py-1 rounded-full font-mono text-mono-sm uppercase ${
                              ev.status === 'pending'
                                ? 'bg-amber-tint text-amber-ink'
                                : 'bg-emerald-tint text-emerald-ink'
                            }`}
                          >
                            {ev.status}
                          </span>
                          <div className="flex items-center gap-2">
                            {ev.featured && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-forest-tint text-forest-ink font-mono text-[11px] uppercase">
                                <Star className="w-3 h-3 fill-current" />
                                Featured
                              </span>
                            )}
                            <span className="font-mono text-mono-sm text-graphite-muted">
                              {ev.boothsCount ?? 0} Booths
                            </span>
                          </div>
                        </div>
                        <h2 className="font-title text-title-lg text-graphite">{ev.title}</h2>
                        <p className="font-body text-body-sm text-graphite-muted">
                          {ev.venueName} • {ev.city} • {ev.date}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted">
                          Organizer: {ev.organizerName || 'Partner'}{' '}
                          {ev.organizerEmail ? `(${ev.organizerEmail})` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-mist">
                        <div className="flex flex-wrap items-center gap-2">
                          {ev.status === 'pending' && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleApproveEvent(ev)}
                              className="px-4 h-9 rounded-full bg-forest text-accent-fg font-label text-label-sm hover:bg-forest-hover disabled:opacity-60"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleToggleFeatured(ev)}
                            className={`inline-flex items-center gap-1 px-3.5 h-9 rounded-full border font-label text-label-sm ${
                              ev.featured
                                ? 'border-forest text-forest-ink bg-forest-tint'
                                : 'border-mist text-graphite hover:border-forest'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{ev.featured ? 'Unfeature' : 'Feature'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setLineupEvent(ev)}
                            className="inline-flex items-center gap-1 px-3.5 h-9 rounded-full border border-violet-accent/40 text-violet-ink font-label text-label-sm hover:bg-violet-tint"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Lineup</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleForceDeleteEvent(ev)}
                          className="inline-flex items-center gap-1 px-3.5 h-9 rounded-full border border-[#FF6B6B]/40 text-[#FF6B6B] font-label text-label-sm hover:bg-[#FF6B6B]/10 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Force Delete</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Tab 2: All Users (Role & Status Control) */}
            {activeTab === 'users' && (
              <section className="tile-stack">
                {usersList.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <article
                      key={u.id}
                      className="glass-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-title text-title-md text-graphite">
                            {u.name || u.username || 'POP & PICK User'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-forest-tint border border-forest/25 font-mono text-mono-sm text-forest-ink uppercase">
                            {u.role}
                          </span>
                          {u.isSuspended ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FF6B6B]/15 border border-[#FF6B6B]/30 font-mono text-mono-sm text-[#FF6B6B] uppercase">
                              Suspended
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-tint font-mono text-mono-sm text-emerald-ink uppercase">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="font-body text-body-sm text-graphite-muted truncate">
                          {u.email} {u.phone ? `• ${u.phone}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <label className="sr-only" htmlFor={`role-${u.id}`}>
                          Role for {u.email}
                        </label>
                        <select
                          id={`role-${u.id}`}
                          disabled={actionBusy || isSelf}
                          value={u.role}
                          onChange={(e) => handleChangeUserRole(u, e.target.value)}
                          className="h-9 px-3.5 rounded-full bg-surface border border-mist font-label text-label-sm text-graphite disabled:opacity-60"
                        >
                          <option value="attendee">Attendee</option>
                          <option value="vendor">Vendor</option>
                          <option value="organizer">Organizer</option>
                          <option value="admin">Admin</option>
                        </select>
                        {!isSelf && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleToggleUserStatus(u)}
                            className={`inline-flex items-center gap-1.5 px-4 h-9 rounded-full font-label text-label-sm border transition-colors ${
                              u.isSuspended
                                ? 'border-emerald/40 bg-emerald-tint text-emerald-ink'
                                : 'border-[#FF6B6B]/40 text-[#FF6B6B] hover:bg-[#FF6B6B]/10'
                            }`}
                          >
                            {u.isSuspended ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}

            {/* Tab 3: All Vendor Booths */}
            {activeTab === 'booths' && (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {allBooths.length === 0 ? (
                  <div className="md:col-span-2 glass-card rounded-2xl p-8 text-center">
                    <p className="font-title text-title-md text-graphite">
                      No vendor booths registered on the platform yet.
                    </p>
                  </div>
                ) : (
                  allBooths.map((booth) => (
                    <article
                      key={booth.id}
                      className="glass-card rounded-2xl p-6 flex flex-col justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-forest-ink uppercase">
                            <Store className="w-4 h-4" />
                            {booth.stallCode} • Zone {booth.zone}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase ${
                              booth.isAcceptingOrders
                                ? 'bg-emerald-tint text-emerald-ink'
                                : 'bg-amber-tint text-amber-ink'
                            }`}
                          >
                            {booth.isAcceptingOrders ? 'Accepting Orders' : 'Paused'}
                          </span>
                        </div>
                        <h2 className="font-title text-title-lg text-graphite">
                          {booth.displayName}
                        </h2>
                        <p className="font-body text-body-sm text-graphite-muted">
                          Event: {booth.eventName || 'Event Booth'} • {booth.productsCount ?? 0} menu items
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted">
                          Vendor: {booth.vendorName}{' '}
                          {booth.vendorEmail ? `(${booth.vendorEmail})` : ''}
                        </p>
                      </div>
                      <div className="flex justify-end pt-3 border-t border-mist">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleDeleteBooth(booth)}
                          className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full border border-[#FF6B6B]/40 text-[#FF6B6B] font-label text-label-sm hover:bg-[#FF6B6B]/10 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Force Delete Booth</span>
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </section>
            )}

            {/* Tab 4: Platform Orders, Revenue, Policies & Reviews */}
            {activeTab === 'orders' && (
              <section className="workspace-grid">
                <div className="lg:col-span-8 tile-stack">
                  <div className="glass-panel rounded-2xl p-6 flex flex-col gap-4">
                    <h2 className="font-headline text-headline-md text-graphite">
                      Recent Platform Orders ({platformOrders.length})
                    </h2>
                    {platformOrders.length === 0 ? (
                      <p className="font-body text-body-md text-graphite-muted">
                        No orders recorded yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <div className="flex flex-col divide-y divide-mist min-w-0">
                        {platformOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-mono text-mono-sm font-semibold text-graphite">
                                {ord.orderCode} • {ord.status.toUpperCase()} •{' '}
                                {ord.paymentStatus.toUpperCase()}
                              </p>
                              <p className="font-body text-body-sm text-graphite-muted">
                                {ord.eventName} • {ord.boothName} • {ord.customerName}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-title-md text-graphite tabular-nums">
                                ₹{Number(ord.total || 0).toLocaleString('en-IN')}
                              </p>
                              <p className="font-body text-body-sm text-graphite-muted">
                                {(ord.items || []).length} item(s)
                              </p>
                            </div>
                          </div>
                        ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reviews Moderation */}
                  <div className="glass-panel rounded-2xl p-6 flex flex-col gap-4">
                    <h2 className="font-headline text-headline-md text-graphite">
                      Attendee Reviews Moderation ({allReviews.length})
                    </h2>
                    {allReviews.length === 0 ? (
                      <p className="font-body text-body-sm text-graphite-muted">
                        No attendee reviews posted yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <div className="flex flex-col divide-y divide-mist min-w-0">
                        {allReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="py-3.5 flex flex-wrap items-start justify-between gap-3"
                          >
                            <div>
                              <p className="font-title text-title-sm text-graphite">
                                {rev.userName} • {rev.eventTitle} ({rev.rating}/5★)
                              </p>
                              <p className="font-body text-body-sm text-graphite-muted mt-0.5">
                                {rev.comment}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleDeleteReview(rev)}
                              className="inline-flex items-center gap-1 px-3 h-8 rounded-full border border-[#FF6B6B]/40 text-[#FF6B6B] font-label text-label-sm"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Monetization & Compliance Policies */}
                <div className="lg:col-span-4 flex flex-col gap-5">
                  <article className="glass-panel rounded-2xl p-6 flex flex-col gap-4">
                    <h2 className="font-headline text-headline-md text-graphite">
                      Monetization &amp; Revenue
                    </h2>
                    <div className="flex flex-col divide-y divide-mist">
                      <div className="py-2.5 flex justify-between text-body-sm">
                        <span className="text-graphite-muted">Commission Rate</span>
                        <span className="font-mono font-semibold text-graphite">
                          {commissionRate}%
                        </span>
                      </div>
                      <div className="py-2.5 flex justify-between text-body-sm">
                        <span className="text-graphite-muted">Organizer Pro Fee</span>
                        <span className="font-mono font-semibold text-graphite">
                          {overview?.proSubscriptionFee || '₹4,999 / month'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingCommissionRate(commissionRate);
                        setFeeModalOpen(true);
                      }}
                      className="w-full h-10 rounded-full border border-graphite text-graphite font-label text-label-md hover:bg-graphite hover:text-surface"
                    >
                      Configure Fee Tiers
                    </button>
                  </article>

                  <article className="glass-card rounded-2xl p-6 flex flex-col gap-4">
                    <h2 className="font-title text-title-lg text-graphite">
                      Platform Safeguards
                    </h2>
                    {[
                      { key: 'requireApproval', label: 'Require Admin Approval for Events' },
                      { key: 'autoArchive', label: 'Auto-Archive Expired Events' },
                      { key: 'enforceKyc', label: 'Enforce Mandatory Vendor KYC' },
                    ].map(({ key, label }) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 py-1"
                      >
                        <span className="font-body text-body-sm text-graphite">{label}</span>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => togglePolicy(key)}
                          className={`px-3 py-1 rounded-full font-mono text-mono-sm uppercase ${
                            policies[key]
                              ? 'bg-emerald-tint text-emerald-ink'
                              : 'bg-mist-soft text-graphite-muted'
                          }`}
                        >
                          {policies[key] ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    ))}
                  </article>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(modalInfo)}
        onClose={() => setModalInfo(null)}
        eyebrow="Platform Admin Console"
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
        actionLabel="Done"
      />

      <InfoModal
        isOpen={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        eyebrow="Monetization"
        title="Configure Fee Tiers"
        description="Set the standard commission applied across vendor orders."
      >
        <div className="flex flex-col gap-4">
          <div className="flex gap-2">
            {['5.0', '6.0', '7.5'].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPendingCommissionRate(rate)}
                className={`flex-1 h-10 rounded-full font-mono text-mono-sm ${
                  pendingCommissionRate === rate
                    ? 'bg-forest text-accent-fg'
                    : 'bg-off-white border border-mist text-graphite'
                }`}
              >
                {rate}%
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={handleSaveCommission}
            className="btn-champagne w-full h-11 rounded-full text-label-md"
          >
            {actionBusy ? 'Saving…' : 'Save Commission Tier'}
          </button>
        </div>
      </InfoModal>

      <LineupManagerModal
        isOpen={Boolean(lineupEvent)}
        onClose={() => setLineupEvent(null)}
        event={lineupEvent}
        allowVerifyToggle
        onEventUpdated={(updatedEv) => {
          setLineupEvent(updatedEv);
          setAllEvents((prev) =>
            prev.map((ev) => (ev.id === updatedEv.id ? { ...ev, ...updatedEv } : ev))
          );
        }}
      />
    </div>
  );
}
