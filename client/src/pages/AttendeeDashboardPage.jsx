import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit3,
  Heart,
  Home,
  LayoutDashboard,
  MapPin,
  Plus,
  QrCode,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import MediaUploader from '../components/MediaUploader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import api from '../services/api';
import { handleImageError } from '../utils/image';

const TABS = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'orders', label: 'My Passes & Orders', Icon: QrCode },
  { id: 'wishlist', label: 'Saved', Icon: Heart },
  { id: 'profile', label: 'Profile', Icon: UserIcon },
];

const AVATAR_PRESETS = [
  '/images/hero-karan-aujla.jpg',
  '/images/booth-subko-brew.jpg',
  '/images/booth-kala-ghoda.jpg',
  '/images/event-indie-flea.jpg',
];

const EMPTY_ADDRESS = {
  fullName: '',
  phone: '',
  streetAddress: '',
  landmark: '',
  city: '',
  state: '',
  pinCode: '',
  addressType: 'Home',
  isDefault: false,
};

export default function AttendeeDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );

  const { user, updateSessionUser } = useAuth();
  const { addItem, openDrawer } = useCart();

  const [orders, setOrders] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [qrModalOrder, setQrModalOrder] = useState(null);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    username: user?.username || '',
    avatarUrl: user?.avatarUrl || '',
    bio: user?.bio || '',
    phone: user?.phone || '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  // Address manager state
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [addressBusy, setAddressBusy] = useState(false);

  // Password change state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && TABS.some((t) => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams(tabId === 'overview' ? {} : { tab: tabId }, { replace: true });
  };

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    try {
      const [profileRes, ordersRes, eventsRes] = await Promise.all([
        api.users.getProfile(),
        api.orders.listMyOrders(),
        api.events.list({ status: 'upcoming' }),
      ]);
      if (profileRes?.user) {
        updateSessionUser(profileRes.user);
        setProfileForm({
          name: profileRes.user.name || '',
          username: profileRes.user.username || '',
          avatarUrl: profileRes.user.avatarUrl || '',
          bio: profileRes.user.bio || '',
          phone: profileRes.user.phone || '',
        });
      }
      setOrders(Array.isArray(ordersRes) ? ordersRes : ordersRes?.orders || []);
      setUpcomingEvents(Array.isArray(eventsRes) ? eventsRes : eventsRes?.events || []);
    } catch {
      // Keep UI functional with current session user if one call fails
    } finally {
      setLoadingData(false);
    }
  }, [updateSessionUser]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activePasses = useMemo(
    () => orders.filter((o) => o.status !== 'collected' && o.status !== 'cancelled'),
    [orders]
  );

  const savedWishlist = useMemo(() => user?.wishlist || [], [user?.wishlist]);
  const savedAddresses = useMemo(() => user?.addresses || [], [user?.addresses]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage('');
    setProfileError('');
    try {
      const res = await api.users.updateProfile(profileForm);
      if (res?.user) {
        updateSessionUser(res.user);
      }
      setProfileMessage('Profile updated and synced across your session.');
    } catch (err) {
      setProfileError(err?.message || 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setAddressBusy(true);
    setProfileError('');
    try {
      const res = editingAddressId
        ? await api.users.updateAddress(editingAddressId, addressForm)
        : await api.users.addAddress(addressForm);
      if (res?.user) {
        updateSessionUser(res.user);
      }
      setAddressForm(EMPTY_ADDRESS);
      setEditingAddressId(null);
      setAddressFormOpen(false);
    } catch (err) {
      setProfileError(err?.message || 'Unable to save address.');
    } finally {
      setAddressBusy(false);
    }
  };

  const handleSetDefaultAddress = async (addrId) => {
    setAddressBusy(true);
    try {
      const res = await api.users.updateAddress(addrId, { isDefault: true });
      if (res?.user) updateSessionUser(res.user);
    } finally {
      setAddressBusy(false);
    }
  };

  const handleDeleteAddress = async (addrId) => {
    setAddressBusy(true);
    try {
      const res = await api.users.deleteAddress(addrId);
      if (res?.user) updateSessionUser(res.user);
    } finally {
      setAddressBusy(false);
    }
  };

  const handleMoveToCart = (item) => {
    if (!item.boothId) return;
    addItem(
      {
        id: item.itemId,
        name: item.title,
        price: Number(item.price || 0),
        image: item.imageUrl,
        inStock: true,
      },
      item.boothId,
      item.boothName || ''
    );
    openDrawer();
  };

  const handleRemoveWishlist = async (itemId) => {
    try {
      const res = await api.users.removeWishlist(itemId);
      if (res?.user) updateSessionUser(res.user);
    } catch {
      // ignore
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (!passwordForm.newPassword || passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await api.users.updatePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordMessage(res?.message || 'Password updated successfully.');
    } catch (err) {
      setPasswordError(err?.message || 'Unable to update password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main className="page-main page-section">
        <div className="workspace-grid">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 glass-panel rounded-2xl p-6 md:p-7 flex flex-col gap-6 lg:sticky lg:top-24">
            <div className="flex items-center gap-3 pb-gutter-md border-b border-mist dark:border-pure-white/10">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  onError={handleImageError}
                  className="w-12 h-12 rounded-full object-cover border border-forest/50 shrink-0"
                />
              ) : (
                <span className="btn-champagne inline-flex items-center justify-center w-12 h-12 rounded-full font-label text-title-md shrink-0">
                  {user?.initials}
                </span>
              )}
              <div className="min-w-0">
                <p className="font-title text-title-md text-graphite truncate">{user?.name}</p>
                <p className="font-mono text-[11px] text-forest-ink uppercase">
                  {user?.username ? `@${user.username}` : user?.role}
                </p>
              </div>
            </div>

            <nav
              aria-label="Dashboard Sections"
              className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar pb-1 lg:pb-0"
            >
              {TABS.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchTab(id)}
                    className={`flex items-center gap-2.5 lg:gap-3 px-3.5 py-2.5 rounded-xl text-left font-label text-label-md transition-all shrink-0 ${
                      active
                        ? 'btn-champagne'
                        : 'text-graphite-muted hover:text-graphite hover:bg-pure-white/[0.06]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Dashboard Content */}
          <section className="lg:col-span-9 tile-stack">
            {activeTab === 'overview' && (
              <div className="tile-stack animate-fade-up">
                <div className="glass-panel rounded-2xl p-7 md:p-9 flex flex-col gap-6">
                  <span className="font-label text-label-sm uppercase tracking-widest text-forest-ink">
                    Personal Atelier &amp; Pass Hub
                  </span>
                  <h1 className="font-display text-display-lg-mobile md:text-[38px] md:leading-[42px] text-graphite">
                    Welcome back, {user?.shortName}
                  </h1>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 md:gap-6 pt-5 border-t border-mist dark:border-pure-white/10">
                    <div className="glass-card rounded-2xl p-5 md:p-6">
                      <span className="font-label text-label-sm text-graphite-muted">Active QR Passes</span>
                      <p className="font-display text-headline-lg text-forest-ink tabular-nums mt-1">
                        {activePasses.length}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl p-5 md:p-6">
                      <span className="font-label text-label-sm text-graphite-muted">Total Orders</span>
                      <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                        {orders.length}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl p-5 md:p-6">
                      <span className="font-label text-label-sm text-graphite-muted">Saved Picks</span>
                      <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                        {savedWishlist.length}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl p-5 md:p-6">
                      <span className="font-label text-label-sm text-graphite-muted">Upcoming Events</span>
                      <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                        {upcomingEvents.length}
                      </p>
                    </div>
                  </div>
                </div>

                {loadingData ? (
                  <SkeletonCard variant="row" />
                ) : activePasses.length > 0 ? (
                  <div className="glass-card rounded-2xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                    <div>
                      <span className="font-mono text-mono-sm text-emerald-ink uppercase">
                        Active Express Pass #{activePasses[0].orderCode}
                      </span>
                      <h2 className="font-title text-title-lg text-graphite mt-1">
                        {activePasses[0].boothName} • {activePasses[0].eventName}
                      </h2>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Status: {activePasses[0].status.toUpperCase()} • PIN {activePasses[0].pickupPin}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQrModalOrder(activePasses[0])}
                      className="btn-champagne inline-flex items-center justify-center gap-2 px-gutter-lg h-11 rounded-full text-label-md shrink-0"
                    >
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                      <span>Show QR Pass</span>
                    </button>
                  </div>
                ) : (
                  <div className="glass-card rounded-2xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                    <div>
                      <h2 className="font-title text-title-lg text-graphite">
                        Ready for your next pop-up?
                      </h2>
                      <p className="font-body text-body-sm text-graphite-muted mt-1">
                        Browse live concerts, curated markets, and artisan booths near you.
                      </p>
                    </div>
                    <Link
                      to="/discover"
                      className="btn-champagne inline-flex items-center justify-center gap-2 px-gutter-lg h-11 rounded-full text-label-md shrink-0"
                    >
                      <span>Explore Live Events</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                )}

                {upcomingEvents.length > 0 && (
                  <div className="flex flex-col gap-gutter-md">
                    <h2 className="font-display text-headline-md text-graphite">
                      Upcoming Curated Events
                    </h2>
                    <div className="tile-grid-cards">
                      {upcomingEvents.slice(0, 2).map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/events/${ev.id}`}
                          className="glass-card rounded-2xl p-6 flex items-center gap-5"
                        >
                          <img
                            src={ev.image}
                            alt={ev.title}
                            onError={handleImageError}
                            className="w-20 h-20 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-forest-ink uppercase">
                              {ev.date}
                            </span>
                            <h3 className="font-title text-title-md text-graphite truncate">
                              {ev.title}
                            </h3>
                            <p className="font-body text-body-sm text-graphite-muted truncate">
                              {ev.shortVenue || ev.venue}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="tile-stack animate-fade-up">
                <h1 className="font-display text-headline-lg text-graphite">
                  My Orders &amp; Event Passes
                </h1>
                {loadingData ? (
                  <SkeletonCard variant="row" />
                ) : orders.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                    <ShoppingBag className="w-8 h-8 text-graphite-muted" aria-hidden="true" />
                    <p className="font-title text-title-lg text-graphite">No paid orders yet</p>
                    <Link
                      to="/discover"
                      className="btn-champagne inline-flex items-center px-gutter-lg h-10 rounded-full text-label-md"
                    >
                      Discover Booths
                    </Link>
                  </div>
                ) : (
                  orders.map((ord) => (
                    <article
                      key={ord.id}
                      className="glass-card rounded-2xl p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-title-md font-bold text-graphite">
                            #{ord.orderCode}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full glass-badge-neutral font-mono text-[11px] uppercase text-forest-ink">
                            {ord.status}
                          </span>
                          {ord.txnId && (
                            <span className="font-mono text-[11px] text-graphite-muted">
                              Txn #{ord.txnId}
                            </span>
                          )}
                        </div>
                        <p className="font-title text-title-md text-graphite">
                          {ord.boothName} • {ord.eventName}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted">
                          {(ord.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')} • Total ₹
                          {ord.total}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setQrModalOrder(ord)}
                          className="inline-flex items-center gap-1.5 px-gutter-md h-10 rounded-full glass-badge-neutral font-label text-label-sm text-graphite hover:border-forest"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>QR Pass</span>
                        </button>
                        <Link
                          to={`/orders/${ord.orderCode}`}
                          className="btn-champagne inline-flex items-center px-gutter-md h-10 rounded-full text-label-sm"
                        >
                          Full Tracker
                        </Link>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {activeTab === 'wishlist' && (
              <div className="flex flex-col gap-gutter-md animate-fade-up">
                <h1 className="font-display text-headline-lg text-graphite">Saved Picks</h1>
                {savedWishlist.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                    <Heart className="w-8 h-8 text-graphite-muted" aria-hidden="true" />
                    <p className="font-title text-title-lg text-graphite">No saved items yet</p>
                    <p className="font-body text-body-sm text-graphite-muted">
                      Tap the heart icon on any digital booth item to save it for later.
                    </p>
                  </div>
                ) : (
                  <div className="tile-grid-cards">
                    {savedWishlist.map((item) => (
                      <article
                        key={item.itemId}
                        className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              onError={handleImageError}
                              className="w-full h-44 object-cover"
                            />
                          )}
                          <div className="p-gutter-md">
                            <p className="font-mono text-[11px] text-graphite-muted uppercase">
                              {item.boothName || 'Saved Item'}
                            </p>
                            <h2 className="font-display text-headline-md text-graphite mt-0.5">
                              {item.title}
                            </h2>
                            <p className="font-mono text-title-md text-forest-ink mt-1">
                              ₹{item.price}
                            </p>
                          </div>
                        </div>
                        <div className="px-gutter-md pb-gutter-md flex items-center gap-2">
                          {item.boothId && (
                            <button
                              type="button"
                              onClick={() => handleMoveToCart(item)}
                              className="btn-champagne flex-1 h-10 rounded-full text-label-sm"
                            >
                              Move to Cart
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveWishlist(item.itemId)}
                            className="inline-flex items-center justify-center w-10 h-10 rounded-full glass-badge-neutral text-graphite-muted hover:text-[#FF6B6B]"
                            aria-label={`Remove ${item.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="flex flex-col gap-gutter-lg animate-fade-up">
                {profileError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="font-body text-body-sm">{profileError}</p>
                  </div>
                )}
                {profileMessage && (
                  <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm font-body text-body-sm text-emerald-ink">
                    {profileMessage}
                  </div>
                )}

                {/* Profile Customizer Form */}
                <form
                  onSubmit={handleSaveProfile}
                  className="glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-mist dark:border-pure-white/10">
                    <h1 className="font-display text-headline-md text-graphite">
                      Profile Customization
                    </h1>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-tint text-emerald-ink font-mono text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified Email
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-name" className="font-label text-label-md text-graphite">
                        Display Name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        value={profileForm.name}
                        onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-username" className="font-label text-label-md text-graphite">
                        Username Handle
                      </label>
                      <input
                        id="prof-username"
                        type="text"
                        value={profileForm.username}
                        onChange={(e) =>
                          setProfileForm((f) => ({ ...f, username: e.target.value }))
                        }
                        placeholder="e.g., pawan_atelier"
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-mono text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-email" className="font-label text-label-md text-graphite">
                        Email Address
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        disabled
                        value={user?.email || ''}
                        className="h-11 px-4 rounded-xl bg-mist-soft/50 border border-mist font-body text-body-md text-graphite-muted cursor-not-allowed"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-phone" className="font-label text-label-md text-graphite">
                        Mobile Number
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="+91 98765 43210"
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="prof-bio" className="font-label text-label-md text-graphite">
                      Short Bio
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={2}
                      maxLength={300}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm((f) => ({ ...f, bio: e.target.value }))}
                      placeholder="Collector of indie drops, live gigs, and artisan pours..."
                      className="p-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-start">
                    <MediaUploader
                      accept="image"
                      folder="/pop-and-pick/avatars"
                      label="Upload Profile Avatar (ImageKit)"
                      currentUrl={profileForm.avatarUrl}
                      onUploadSuccess={(url) => setProfileForm((f) => ({ ...f, avatarUrl: url }))}
                      onClear={() => setProfileForm((f) => ({ ...f, avatarUrl: '' }))}
                    />
                    <div className="flex flex-col gap-2">
                      <span className="font-label text-label-sm text-graphite">
                        Or Choose Gallery Avatar Preset
                      </span>
                      <div className="flex items-center gap-3">
                        {AVATAR_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setProfileForm((f) => ({ ...f, avatarUrl: preset }))}
                            className={`w-12 h-12 rounded-full overflow-hidden border-2 transition-all ${
                              profileForm.avatarUrl === preset
                                ? 'border-forest scale-105'
                                : 'border-transparent opacity-75 hover:opacity-100'
                            }`}
                          >
                            <img src={preset} alt="Preset avatar" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="btn-champagne px-gutter-xl h-11 rounded-full text-label-md disabled:opacity-50"
                    >
                      {profileSaving ? 'Saving Profile…' : 'Save Profile Changes'}
                    </button>
                  </div>
                </form>

                {/* Saved Delivery Addresses Manager */}
                <div className="glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-mist dark:border-pure-white/10">
                    <div>
                      <h2 className="font-display text-headline-md text-graphite">
                        Saved Delivery Addresses
                      </h2>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Manage shipping &amp; home/work addresses for merch drops.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddressId(null);
                        setAddressForm({
                          ...EMPTY_ADDRESS,
                          fullName: user?.name || '',
                          phone: user?.phone || '',
                        });
                        setAddressFormOpen((v) => !v);
                      }}
                      className="btn-champagne inline-flex items-center gap-1.5 px-gutter-md h-10 rounded-full text-label-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add New Address</span>
                    </button>
                  </div>

                  {addressFormOpen && (
                    <form
                      onSubmit={handleSaveAddress}
                      className="glass-card rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <input
                          type="text"
                          required
                          value={addressForm.fullName}
                          onChange={(e) =>
                            setAddressForm((a) => ({ ...a, fullName: e.target.value }))
                          }
                          placeholder="Full Name"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                        />
                        <input
                          type="tel"
                          required
                          value={addressForm.phone}
                          onChange={(e) => setAddressForm((a) => ({ ...a, phone: e.target.value }))}
                          placeholder="Phone Number"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        value={addressForm.streetAddress}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, streetAddress: e.target.value }))
                        }
                        placeholder="Street Address, House / Flat No."
                        className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                        <input
                          type="text"
                          value={addressForm.landmark}
                          onChange={(e) =>
                            setAddressForm((a) => ({ ...a, landmark: e.target.value }))
                          }
                          placeholder="Landmark"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                        />
                        <input
                          type="text"
                          required
                          value={addressForm.city}
                          onChange={(e) => setAddressForm((a) => ({ ...a, city: e.target.value }))}
                          placeholder="City"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                        />
                        <input
                          type="text"
                          required
                          value={addressForm.state}
                          onChange={(e) => setAddressForm((a) => ({ ...a, state: e.target.value }))}
                          placeholder="State"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-body-sm text-graphite"
                        />
                        <input
                          type="text"
                          required
                          value={addressForm.pinCode}
                          onChange={(e) =>
                            setAddressForm((a) => ({ ...a, pinCode: e.target.value }))
                          }
                          placeholder="PIN Code"
                          className="h-10 px-3 rounded-lg bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist font-mono text-body-sm text-graphite"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          {['Home', 'Work', 'Other'].map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setAddressForm((a) => ({ ...a, addressType: type }))}
                              className={`px-3 py-1 rounded-full font-label text-label-sm ${
                                addressForm.addressType === type
                                  ? 'bg-forest text-accent-fg'
                                  : 'glass-badge-neutral text-graphite'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                          <label className="inline-flex items-center gap-1.5 ml-2 font-body text-body-sm text-graphite">
                            <input
                              type="checkbox"
                              checked={addressForm.isDefault}
                              onChange={(e) =>
                                setAddressForm((a) => ({ ...a, isDefault: e.target.checked }))
                              }
                            />
                            <span>Default</span>
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAddressFormOpen(false)}
                            className="px-4 h-9 rounded-full glass-badge-neutral font-label text-label-sm text-graphite"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={addressBusy}
                            className="btn-champagne px-5 h-9 rounded-full text-label-sm"
                          >
                            {addressBusy ? 'Saving…' : 'Save Address'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {savedAddresses.length === 0 ? (
                    <p className="font-body text-body-sm text-graphite-muted">
                      No delivery addresses saved yet.
                    </p>
                  ) : (
                    <div className="tile-grid-cards">
                      {savedAddresses.map((addr) => (
                        <article
                          key={addr.id}
                          className={`glass-card rounded-2xl p-6 flex flex-col justify-between gap-4 ${
                            addr.isDefault ? 'border-forest/60' : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-label text-label-sm text-forest-ink uppercase">
                                <Home className="w-3.5 h-3.5" />
                                {addr.addressType}
                              </span>
                              {addr.isDefault && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-tint text-emerald-ink font-mono text-[10px] uppercase">
                                  <Star className="w-3 h-3 fill-current" />
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="font-title text-title-md text-graphite mt-1">
                              {addr.fullName} • {addr.phone}
                            </p>
                            <p className="font-body text-body-sm text-graphite-muted mt-0.5">
                              {addr.streetAddress}
                              {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city}, {addr.state}{' '}
                              - {addr.pinCode}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-mist dark:border-pure-white/10">
                            {!addr.isDefault ? (
                              <button
                                type="button"
                                disabled={addressBusy}
                                onClick={() => handleSetDefaultAddress(addr.id)}
                                className="font-label text-label-sm text-forest-ink hover:underline"
                              >
                                Set as Default
                              </button>
                            ) : (
                              <span className="font-mono text-[11px] text-graphite-muted">
                                Primary Delivery
                              </span>
                            )}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAddressId(addr.id);
                                  setAddressForm(addr);
                                  setAddressFormOpen(true);
                                }}
                                aria-label="Edit address"
                                className="p-1.5 rounded-lg glass-badge-neutral text-graphite-muted hover:text-graphite"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(addr.id)}
                                aria-label="Delete address"
                                className="p-1.5 rounded-lg glass-badge-neutral text-graphite-muted hover:text-[#FF6B6B]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                {/* Change Password Card */}
                <form
                  onSubmit={handleUpdatePassword}
                  className="glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-mist dark:border-pure-white/10">
                    <div>
                      <h2 className="font-display text-headline-md text-graphite">
                        Password &amp; Security
                      </h2>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Update the password used for your attendee sign-in.
                      </p>
                    </div>
                  </div>
                  {passwordError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm text-amber-ink font-body text-body-sm"
                    >
                      {passwordError}
                    </div>
                  )}
                  {passwordMessage && (
                    <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm text-emerald-ink font-body text-body-sm">
                      {passwordMessage}
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-cur-pw" className="font-label text-label-md text-graphite">
                        Current Password
                      </label>
                      <input
                        id="prof-cur-pw"
                        type="password"
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                        }
                        placeholder="••••••••"
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-new-pw" className="font-label text-label-md text-graphite">
                        New Password
                      </label>
                      <input
                        id="prof-new-pw"
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                        }
                        placeholder="Min 8 characters"
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="prof-conf-pw" className="font-label text-label-md text-graphite">
                        Confirm Password
                      </label>
                      <input
                        id="prof-conf-pw"
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                        }
                        placeholder="Repeat new password"
                        className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite focus:border-forest focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={passwordSaving}
                      className="btn-champagne px-gutter-xl h-11 rounded-full text-label-md disabled:opacity-50"
                    >
                      {passwordSaving ? 'Updating Password…' : 'Update Password'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(qrModalOrder)}
        onClose={() => setQrModalOrder(null)}
        eyebrow={`Express Pickup Pass • #${qrModalOrder?.orderCode || ''}`}
        title={qrModalOrder?.boothName || ''}
        description={qrModalOrder?.eventName || ''}
      >
        {qrModalOrder && (
          <div className="flex flex-col items-center gap-gutter-md text-center">
            <div className="bg-pure-white rounded-xl p-4 shadow-sm">
              <QRCodeSVG
                value={`${window.location.origin}/vendor/dashboard?verifyOrder=${encodeURIComponent(
                  qrModalOrder.orderCode
                )}&pin=${encodeURIComponent(qrModalOrder.pickupPin)}`}
                size={180}
                level="M"
                fgColor="#0B0B10"
                bgColor="#FFFFFF"
              />
            </div>
            <div>
              <span className="font-label text-label-sm uppercase text-graphite-muted">
                4-Digit Backup PIN
              </span>
              <p className="font-mono text-headline-md font-bold tracking-widest text-graphite mt-1">
                {String(qrModalOrder.pickupPin || '').split('').join(' ')}
              </p>
            </div>
            <Link
              to={`/orders/${qrModalOrder.orderCode}`}
              onClick={() => setQrModalOrder(null)}
              className="btn-champagne w-full inline-flex items-center justify-center h-11 rounded-full text-label-md"
            >
              Open Live Order Tracker
            </Link>
          </div>
        )}
      </InfoModal>
    </div>
  );
}
