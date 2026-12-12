import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit3,
  IndianRupee,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  ScanLine,
  Store,
  Trash2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import MediaUploader from '../components/MediaUploader';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  joinBoothRoom,
  onOrderNew,
  onOrderStatusUpdated,
  onStockUpdated,
} from '../services/socket';
import { handleImageError } from '../utils/image';

const VENDOR_TABS = [
  { id: 'orders', label: 'Live Stall Orders Queue', Icon: ScanLine },
  { id: 'products', label: 'Menu & Products', Icon: Package },
  { id: 'profile', label: 'My Booth Profile', Icon: Store },
  { id: 'apply', label: 'Apply to Events', Icon: Calendar },
  { id: 'earnings', label: 'My Stall Earnings', Icon: IndianRupee },
];

const ORDER_TABS = [
  { id: 'all', label: 'All Active' },
  { id: 'new', label: 'New' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready for Pickup' },
  { id: 'collected', label: 'Completed' },
];

const NEXT_STATUS = {
  new: 'preparing',
  placed: 'preparing',
  preparing: 'ready',
  ready: 'collected',
};

const EMPTY_PRODUCT = {
  name: '',
  description: '',
  price: '',
  stockCount: 25,
  category: 'Specials',
  imageUrl: '',
  isAvailable: true,
};

export default function VendorDashboardPage() {
  const [searchParams] = useSearchParams();
  const queryOrder = searchParams.get('verifyOrder') || '';
  const queryPin = (searchParams.get('pin') || '').replace(/\D/g, '').slice(0, 4);

  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('orders');
  const [booths, setBooths] = useState([]);
  const [selectedBoothId, setSelectedBoothId] = useState('');
  const [orders, setOrders] = useState([]);
  const [applications, setApplications] = useState([]);
  const [allEvents, setAllEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [orderFilter, setOrderFilter] = useState('all');
  const [verifyOrderCode, setVerifyOrderCode] = useState(queryOrder);
  const [pinDigits, setPinDigits] = useState([
    queryPin[0] || '',
    queryPin[1] || '',
    queryPin[2] || '',
    queryPin[3] || '',
  ]);
  const [modalInfo, setModalInfo] = useState(null);
  const pinRefs = useRef([]);

  // Booth Profile form state
  const [profileForm, setProfileForm] = useState({
    displayName: '',
    category: '',
    description: '',
    bannerImage: '',
    avgPrepMinutes: 5,
  });

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);

  // Event application modal state
  const [applyTargetEvent, setApplyTargetEvent] = useState(null);
  const [applyForm, setApplyForm] = useState({
    businessName: user?.name || '',
    category: 'Food & Beverage',
    requestedZone: 'Zone B',
    summary: '',
  });

  const booth = useMemo(
    () => booths.find((b) => b.id === selectedBoothId) || booths[0] || null,
    [booths, selectedBoothId]
  );

  useEffect(() => {
    if (queryOrder) setVerifyOrderCode(queryOrder);
    if (queryPin.length === 4) {
      setActiveTab('orders');
      setPinDigits([queryPin[0], queryPin[1], queryPin[2], queryPin[3]]);
      setTimeout(() => {
        document.getElementById('qr-scanner-card')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [queryOrder, queryPin]);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [boothData, appsData, eventsData] = await Promise.all([
        api.vendor.getBooth(),
        api.vendor.listApplications(),
        api.events.list({ status: 'all' }),
      ]);

      const loadedList = Array.isArray(boothData?.booths)
        ? boothData.booths
        : boothData?.booth
        ? [boothData.booth]
        : [];
      setBooths(loadedList);

      const primary = loadedList[0] || null;
      setSelectedBoothId((prev) =>
        prev && loadedList.some((b) => b.id === prev) ? prev : primary?.id || ''
      );

      setApplications(Array.isArray(appsData?.applications) ? appsData.applications : []);
      const evs = Array.isArray(eventsData?.events) ? eventsData.events : [];
      setAllEvents(evs.filter((ev) => ev.status === 'live' || ev.status === 'upcoming'));

      if (!primary) {
        setActiveTab('apply');
      }
    } catch (err) {
      setError(err.message || 'Unable to load vendor booth operations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const loadBoothOrders = useCallback(async (boothId) => {
    if (!boothId) {
      setOrders([]);
      return;
    }
    try {
      const ordersData = await api.orders.listByBooth(boothId);
      const list = Array.isArray(ordersData) ? ordersData : ordersData?.orders || [];
      setOrders(list);
    } catch {
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    if (!booth) return;
    setProfileForm({
      displayName: booth.displayName || booth.name || '',
      category: booth.category || '',
      description: booth.description || '',
      bannerImage: booth.bannerImage || booth.image || '',
      avgPrepMinutes: booth.avgPrepMinutes || 4,
    });
    loadBoothOrders(booth.id);
  }, [booth?.id, loadBoothOrders]);

  useEffect(() => {
    if (!booth?.id) return undefined;
    joinBoothRoom(booth.id);

    const unsubNew = onOrderNew((newOrder) => {
      const incoming = newOrder?.order || newOrder;
      if (!incoming?.id) return;
      setOrders((prev) => (prev.some((o) => o.id === incoming.id) ? prev : [incoming, ...prev]));
    });

    const unsubStatus = onOrderStatusUpdated((payload) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === payload?.orderId || o.orderCode === payload?.orderCode || o.id === payload?.id
            ? { ...o, status: payload.status || o.status }
            : o
        )
      );
    });

    const unsubStock = onStockUpdated((payload) => {
      if (payload?.boothId && payload.boothId !== booth.id) return;
      setBooths((prev) =>
        prev.map((b) =>
          b.id !== booth.id
            ? b
            : {
                ...b,
                items: (b.items || []).map((item) =>
                  item.id === payload?.itemId
                    ? {
                        ...item,
                        inStock:
                          typeof payload.inStock === 'boolean' ? payload.inStock : item.inStock,
                        stock: typeof payload.stock === 'number' ? payload.stock : item.stock,
                      }
                    : item
                ),
              }
        )
      );
    });

    return () => {
      unsubNew();
      unsubStatus();
      unsubStock();
    };
  }, [booth?.id]);

  const counts = useMemo(() => {
    const newCount = orders.filter((o) => o.status === 'new' || o.status === 'placed').length;
    const prepCount = orders.filter((o) => o.status === 'preparing').length;
    const readyCount = orders.filter((o) => o.status === 'ready').length;
    const collectedCount = orders.filter((o) => o.status === 'collected').length;
    return {
      all: newCount + prepCount + readyCount,
      new: newCount,
      preparing: prepCount,
      ready: readyCount,
      collected: collectedCount,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') {
      return orders.filter((o) => o.status !== 'collected' && o.status !== 'cancelled');
    }
    if (orderFilter === 'new') {
      return orders.filter((o) => o.status === 'new' || o.status === 'placed');
    }
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const menuItems = useMemo(() => (Array.isArray(booth?.items) ? booth.items : []), [booth?.items]);
  const acceptingOrders = booth?.acceptingOrders ?? true;

  const earningsSummary = useMemo(() => {
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
    const gross = paidOrders.reduce((s, o) => s + Number(o.subtotal ?? o.total ?? 0), 0);
    const fee = Math.round(gross * 0.06);
    const net = Math.max(0, gross - fee);
    return {
      gross,
      fee,
      net,
      paidCount: paidOrders.length,
      completedCount: paidOrders.filter((o) => o.status === 'collected').length,
      paidOrders,
    };
  }, [orders]);

  const appliedEventIds = useMemo(
    () => new Set(applications.map((a) => String(a.eventId))),
    [applications]
  );

  const handleToggleAccepting = async () => {
    if (!booth?.id || actionBusy) return;
    const nextValue = !acceptingOrders;
    setActionBusy(true);
    try {
      await api.booths.toggleAcceptingOrders(booth.id, nextValue);
      setBooths((prev) =>
        prev.map((b) => (b.id === booth.id ? { ...b, acceptingOrders: nextValue } : b))
      );
    } catch (err) {
      setModalInfo({
        title: 'Unable to Update Order Acceptance',
        description: err.message || 'Please check your connection and try again.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveBoothProfile = async (e) => {
    e.preventDefault();
    if (!booth?.id || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.vendor.updateBooth(booth.id, {
        ...profileForm,
        avgPrepMinutes: Number(profileForm.avgPrepMinutes) || 4,
      });
      if (res?.booth) {
        setBooths((prev) =>
          prev.map((b) => (b.id === booth.id ? { ...b, ...res.booth } : b))
        );
      }
      setModalInfo({
        title: 'Booth Profile Saved',
        description: `${profileForm.displayName} profile details are updated for attendees.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Profile Update Failed',
        description: err.message || 'Unable to update booth profile.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handlePinChange = (idx, value) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    setPinDigits((prev) => {
      const next = [...prev];
      next[idx] = clean;
      return next;
    });
    if (clean && idx < 3) pinRefs.current[idx + 1]?.focus();
  };

  const handlePinKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !pinDigits[idx] && idx > 0) {
      pinRefs.current[idx - 1]?.focus();
    }
  };

  const handleFillPin = (order) => {
    const pinStr = String(order.pickupPin || order.pin || '');
    setVerifyOrderCode(order.orderCode || order.id || '');
    setPinDigits([pinStr[0] || '', pinStr[1] || '', pinStr[2] || '', pinStr[3] || '']);
    document.getElementById('qr-scanner-card')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleVerifyHandover = async () => {
    const enteredPin = pinDigits.join('');
    if (enteredPin.length < 4 || !booth?.id) {
      setModalInfo({
        title: 'Enter 4-Digit Backup PIN',
        description: 'Enter all 4 digits of the customer backup PIN to complete handover.',
      });
      return;
    }
    setActionBusy(true);
    try {
      const res = await api.orders.verifyHandover({
        boothId: booth.id,
        orderCode: verifyOrderCode || undefined,
        pin: enteredPin,
      });
      const updatedOrder = res?.order || res;
      if (updatedOrder?.id) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === updatedOrder.id ? { ...o, ...updatedOrder, status: 'collected' } : o
          )
        );
      }
      setPinDigits(['', '', '', '']);
      setVerifyOrderCode('');
      setModalInfo({
        title: `Handover Verified (PIN ${enteredPin})`,
        description: `Order #${updatedOrder?.orderCode || ''} marked Collected.`,
      });
    } catch (err) {
      setModalInfo({
        title: `Verification Failed (PIN ${enteredPin})`,
        description: err.message || 'No active order matched that PIN for your booth.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAdvance = async (order) => {
    const next = NEXT_STATUS[order.status];
    if (!next || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.orders.updateStatus(order.id, next);
      const updated = res?.order || res;
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, ...(updated || {}), status: next } : o))
      );
    } catch (err) {
      setModalInfo({
        title: 'Status Update Failed',
        description: err.message || 'Unable to update order status.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleStock = async (item) => {
    if (!booth?.id || actionBusy) return;
    const nextInStock = !item.inStock;
    setActionBusy(true);
    try {
      const res = await api.booths.toggleItemStock(booth.id, item.id, nextInStock);
      const updated = res?.item || res?.product;
      setBooths((prev) =>
        prev.map((b) =>
          b.id !== booth.id
            ? b
            : {
                ...b,
                items: (b.items || []).map((m) =>
                  m.id === item.id ? { ...m, ...(updated || {}), inStock: nextInStock } : m
                ),
              }
        )
      );
    } catch (err) {
      setModalInfo({
        title: 'Stock Update Failed',
        description: err.message || 'Unable to update stock status.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const openProductModal = (product = null) => {
    setEditingProduct(product);
    if (product) {
      setProductForm({
        name: product.name || '',
        description: product.description || '',
        price: String(product.price ?? ''),
        stockCount: Number(product.stockCount ?? product.stock ?? 25),
        category: product.category || 'Specials',
        imageUrl: product.imageUrl || product.image || '',
        isAvailable: product.isAvailable !== false,
      });
    } else {
      setProductForm(EMPTY_PRODUCT);
    }
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!booth?.id || actionBusy) return;
    setActionBusy(true);
    try {
      const payload = {
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: Number(productForm.price),
        stockCount: Number(productForm.stockCount),
        category: productForm.category.trim() || 'Specials',
        imageUrl: productForm.imageUrl.trim() || undefined,
        isAvailable: Boolean(productForm.isAvailable),
      };

      if (editingProduct) {
        const res = await api.booths.updateProduct(editingProduct.id, payload);
        const updated = res?.product || res?.item;
        setBooths((prev) =>
          prev.map((b) =>
            b.id !== booth.id
              ? b
              : {
                  ...b,
                  items: (b.items || []).map((m) =>
                    m.id === editingProduct.id ? updated || { ...m, ...payload } : m
                  ),
                }
          )
        );
      } else {
        const res = await api.booths.addMenuItem(booth.id, payload);
        const created = res?.product || res?.item;
        if (created) {
          setBooths((prev) =>
            prev.map((b) =>
              b.id === booth.id ? { ...b, items: [...(b.items || []), created] } : b
            )
          );
        }
      }
      setProductModalOpen(false);
      setEditingProduct(null);
    } catch (err) {
      setModalInfo({
        title: 'Product Save Failed',
        description: err.message || 'Unable to save menu item.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteProduct = async (item) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await api.booths.deleteProduct(item.id);
      setBooths((prev) =>
        prev.map((b) =>
          b.id !== booth?.id
            ? b
            : { ...b, items: (b.items || []).filter((m) => m.id !== item.id) }
        )
      );
    } catch (err) {
      setModalInfo({
        title: 'Delete Failed',
        description: err.message || 'Unable to delete menu item.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleApplyToEvent = async (e) => {
    e.preventDefault();
    if (!applyTargetEvent || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await api.vendor.applyToEvent({
        eventId: applyTargetEvent.id,
        businessName: applyForm.businessName.trim(),
        category: applyForm.category.trim(),
        requestedZone: applyForm.requestedZone.trim(),
        summary: applyForm.summary.trim(),
      });
      if (res?.application) {
        setApplications((prev) => [
          {
            ...res.application,
            eventTitle: applyTargetEvent.title,
            eventVenue: applyTargetEvent.shortVenue || applyTargetEvent.venue,
            eventCity: applyTargetEvent.city,
          },
          ...prev,
        ]);
      }
      setApplyTargetEvent(null);
      setModalInfo({
        title: 'Stall Application Submitted',
        description: `Your application for ${applyTargetEvent.title} is now pending organizer approval.`,
      });
    } catch (err) {
      setModalInfo({
        title: 'Application Failed',
        description: err.message || 'Unable to submit booth application.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleNavbarSection = (sectionId) => {
    const tabMap = {
      'live-orders': 'orders',
      'stock-panel': 'products',
      'booth-profile': 'profile',
      'apply-events': 'apply',
      earnings: 'earnings',
    };
    if (tabMap[sectionId]) setActiveTab(tabMap[sectionId]);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar
        activeSection={activeTab}
        onSectionClick={handleNavbarSection}
        ordersCountBadge={counts.all}
      />

      <main className="page-main page-section">
        {loading ? (
          <div className="max-w-7xl mx-auto tile-stack">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : error ? (
          <div className="max-w-2xl mx-auto glass-card rounded-2xl p-8 flex flex-col items-center text-center gap-5">
            <AlertCircle className="w-10 h-10 text-amber-ink" />
            <h1 className="font-headline text-headline-md text-graphite">
              Vendor Operations Unavailable
            </h1>
            <p className="font-body text-body-md text-graphite-muted">{error}</p>
            <button
              type="button"
              onClick={loadWorkspace}
              className="inline-flex items-center gap-2 px-6 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            {/* Vendor Header Strip */}
            <section className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-sm uppercase tracking-wider text-forest-ink">
                    Stall Vendor Workspace • {user?.name}
                  </span>
                  <h1 className="font-display text-display-lg-mobile md:text-[32px] md:leading-[38px] text-graphite">
                    {booth ? booth.displayName || booth.name : 'Stall Partner Studio'}
                  </h1>
                  {booth && (
                    <p className="font-body text-body-sm text-graphite-muted">
                      Active Booth: {booth.eventName} ({booth.shortStall || booth.stallCode} • Zone{' '}
                      {booth.zone})
                    </p>
                  )}
                </div>

                {booth && (
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {booths.length > 1 && (
                      <select
                        value={booth.id}
                        onChange={(e) => setSelectedBoothId(e.target.value)}
                        className="h-10 px-4 rounded-full bg-surface border border-mist dark:border-pure-white/15 font-label text-label-sm text-graphite"
                      >
                        {booths.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.displayName} ({b.eventName})
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleToggleAccepting}
                      aria-pressed={acceptingOrders}
                      className={`inline-flex items-center gap-3 px-4 h-11 rounded-full border font-label text-label-md transition-colors ${
                        acceptingOrders
                          ? 'bg-emerald-tint border-emerald/25 text-emerald-ink'
                          : 'bg-amber-tint border-mist text-amber-ink'
                      }`}
                    >
                      <span>Accepting Orders: {acceptingOrders ? 'ON' : 'PAUSED'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Role-Tailored Navigation Tabs */}
              <div className="flex items-center gap-2 pt-4 border-t border-mist dark:border-pure-white/10 overflow-x-auto whitespace-nowrap no-scrollbar pb-1">
                {VENDOR_TABS.map(({ id, label, Icon }) => {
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
                      {id === 'orders' && booth && (
                        <span className="font-mono text-mono-sm opacity-85">({counts.all})</span>
                      )}
                      {id === 'products' && booth && (
                        <span className="font-mono text-mono-sm opacity-85">({menuItems.length})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Tab 1: Live Stall Orders Queue */}
            {activeTab === 'orders' && (
              <section id="live-orders" className="workspace-grid">
                <div className="lg:col-span-8 tile-stack">
                  {!booth ? (
                    <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
                      <Store className="w-8 h-8 text-graphite-muted" />
                      <p className="font-title text-title-md text-graphite">
                        No approved event booth yet
                      </p>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Apply to an upcoming or live event to get assigned a digital stall.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('apply')}
                        className="btn-champagne px-6 h-10 rounded-full text-label-md"
                      >
                        Apply to Events
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar pb-1">
                        {ORDER_TABS.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setOrderFilter(tab.id)}
                            className={`px-4 py-2 rounded-full font-label text-label-md transition-all shrink-0 ${
                              orderFilter === tab.id
                                ? 'bg-forest text-accent-fg'
                                : 'glass-badge-neutral text-graphite hover:border-forest'
                            }`}
                          >
                            {tab.label} ({counts[tab.id]})
                          </button>
                        ))}
                      </div>

                      {filteredOrders.length === 0 ? (
                        <div className="glass-card rounded-2xl p-8 text-center">
                          <p className="font-title text-title-md text-graphite">
                            No orders in this queue right now.
                          </p>
                        </div>
                      ) : (
                        filteredOrders.map((order) => {
                          const itemsText = (order.items || [])
                            .map((i) => `${i.qty || i.quantity || 1}× ${i.name}`)
                            .join(', ');
                          const orderPin = String(order.pickupPin || order.pin || '');
                          return (
                            <article
                              key={order.id}
                              className="glass-card rounded-2xl p-6 flex flex-col gap-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-title-lg font-bold text-graphite">
                                    #{order.orderCode}
                                  </span>
                                  <span className="font-title text-title-md text-graphite">
                                    {order.customerName}
                                  </span>
                                  {order.placedAgo && (
                                    <span className="font-body text-body-sm text-graphite-muted">
                                      • {order.placedAgo}
                                    </span>
                                  )}
                                </div>
                                <span className="px-3 py-1 rounded-full bg-forest-tint font-mono text-mono-sm text-forest-ink uppercase">
                                  {order.status === 'placed' ? 'NEW ORDER' : order.status}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 py-3 border-y border-mist">
                                <p className="font-body text-body-md text-graphite">{itemsText}</p>
                                <span className="font-mono text-mono-sm text-graphite-muted">
                                  ₹{order.total} Paid
                                </span>
                              </div>
                              <div className="flex flex-wrap justify-end gap-2">
                                {order.status === 'ready' && orderPin && (
                                  <button
                                    type="button"
                                    onClick={() => handleFillPin(order)}
                                    className="px-4 h-10 rounded-full border border-mist text-graphite font-label text-label-sm"
                                  >
                                    Fill PIN ({orderPin})
                                  </button>
                                )}
                                {order.status !== 'collected' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleAdvance(order)}
                                    className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover disabled:opacity-60"
                                  >
                                    <span>
                                      {order.status === 'new' || order.status === 'placed'
                                        ? 'Start Preparing'
                                        : order.status === 'preparing'
                                        ? 'Mark Ready'
                                        : 'Complete Order'}
                                    </span>
                                    <ArrowRight className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })
                      )}
                    </>
                  )}
                </div>

                {/* Counter Handover QR/PIN Verifier */}
                {booth && (
                  <div className="lg:col-span-4">
                    <article
                      id="qr-scanner-card"
                      className="glass-panel rounded-2xl p-6 flex flex-col gap-4"
                    >
                      <div>
                        <h2 className="font-headline text-headline-md text-graphite">
                          Counter Handover
                        </h2>
                        <p className="font-body text-body-sm text-graphite-muted mt-1">
                          Enter the customer’s 4-digit pickup PIN to mark their order completed.
                        </p>
                      </div>
                      <div className="h-28 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.04] border border-mist flex flex-col items-center justify-center gap-2">
                        <QrCode className="w-7 h-7 text-forest" />
                        <span className="font-mono text-mono-sm text-graphite-muted">
                          {verifyOrderCode ? `Order #${verifyOrderCode}` : 'Ready for Pickup PIN'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {pinDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              pinRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handlePinChange(idx, e.target.value)}
                            onKeyDown={(e) => handlePinKeyDown(idx, e)}
                            aria-label={`PIN digit ${idx + 1}`}
                            className="h-12 text-center font-mono text-title-lg font-bold text-graphite bg-off-white dark:bg-pure-white/[0.06] border border-mist rounded-lg focus:border-forest focus:outline-none"
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleVerifyHandover}
                        className="w-full h-11 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover disabled:opacity-60"
                      >
                        Verify &amp; Complete Handover
                      </button>
                    </article>
                  </div>
                )}
              </section>
            )}

            {/* Tab 2: Menu / Products (Add/Edit/Delete/Stock Toggle) */}
            {activeTab === 'products' && (
              <section id="stock-panel" className="tile-stack">
                {!booth ? (
                  <div className="glass-card rounded-2xl p-8 text-center">
                    <p className="font-title text-title-md text-graphite">
                      Once an organizer approves your stall application, your booth menu manager opens here.
                    </p>
                  </div>
                ) : (
                  <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="font-headline text-headline-md text-graphite">
                          Stall Menu &amp; Live Stock ({menuItems.length})
                        </h2>
                        <p className="font-body text-body-sm text-graphite-muted">
                          Add dishes/merch, update pricing &amp; stock counts, or pause availability live.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openProductModal(null)}
                        className="btn-champagne inline-flex items-center gap-2 px-5 h-10 rounded-full text-label-md"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Product</span>
                      </button>
                    </div>

                    {menuItems.length === 0 ? (
                      <p className="font-body text-body-md text-graphite-muted py-6 text-center">
                        No products listed in this booth yet. Click “Add Product” to publish items.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {menuItems.map((item) => {
                          const isOn = Boolean(item.inStock);
                          return (
                            <article
                              key={item.id}
                              className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between"
                            >
                              <div>
                                <img
                                  src={item.imageUrl || item.image || '/images/menu-classic-smash.jpg'}
                                  alt={item.name}
                                  onError={handleImageError}
                                  className="w-full h-36 object-cover"
                                />
                                <div className="p-5 flex flex-col gap-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <h3 className="font-title text-title-md text-graphite">
                                      {item.name}
                                    </h3>
                                    <span className="font-mono text-title-md text-forest-ink shrink-0">
                                      ₹{item.price}
                                    </span>
                                  </div>
                                  <p className="font-body text-body-sm text-graphite-muted line-clamp-2">
                                    {item.description}
                                  </p>
                                  <p className="font-mono text-mono-sm text-graphite-muted">
                                    Stock: {item.availableStock ?? item.stock ?? item.stockCount ?? 0} •{' '}
                                    {item.category}
                                  </p>
                                </div>
                              </div>
                              <div className="px-5 pb-5 flex items-center justify-between gap-2 border-t border-mist pt-3">
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => handleToggleStock(item)}
                                  className={`px-3 py-1.5 rounded-full font-label text-label-sm border ${
                                    isOn
                                      ? 'bg-emerald-tint border-emerald/30 text-emerald-ink'
                                      : 'bg-amber-tint border-amber/30 text-amber-ink'
                                  }`}
                                >
                                  {isOn ? 'In Stock' : 'Paused / Out'}
                                </button>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openProductModal(item)}
                                    aria-label={`Edit ${item.name}`}
                                    className="p-2 rounded-full glass-badge-neutral text-graphite hover:border-forest"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() => handleDeleteProduct(item)}
                                    aria-label={`Delete ${item.name}`}
                                    className="p-2 rounded-full glass-badge-neutral text-graphite hover:text-[#FF6B6B]"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Tab 3: My Booth Profile */}
            {activeTab === 'profile' && (
              <section id="booth-profile">
                {!booth ? (
                  <div className="glass-card rounded-2xl p-8 text-center">
                    <p className="font-title text-title-md text-graphite">
                      No active booth profile yet. Apply to an event first to launch your digital booth.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveBoothProfile}
                    className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-5 max-w-3xl"
                  >
                    <div>
                      <h2 className="font-headline text-headline-md text-graphite">
                        My Booth Profile
                      </h2>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Customize how your digital stall appears to festival attendees.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="font-label text-label-md text-graphite">
                          Booth Display Name
                        </label>
                        <input
                          type="text"
                          required
                          value={profileForm.displayName}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, displayName: e.target.value }))
                          }
                          className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-graphite"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="font-label text-label-md text-graphite">
                          Stall Category
                        </label>
                        <input
                          type="text"
                          value={profileForm.category}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, category: e.target.value }))
                          }
                          className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-graphite"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="font-label text-label-md text-graphite">
                          Avg Prep Time (minutes)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={profileForm.avgPrepMinutes}
                          onChange={(e) =>
                            setProfileForm((p) => ({ ...p, avgPrepMinutes: e.target.value }))
                          }
                          className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist font-mono text-graphite"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="font-label text-label-md text-graphite">
                        Booth Description
                      </label>
                      <textarea
                        rows={3}
                        value={profileForm.description}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, description: e.target.value }))
                        }
                        className="p-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist text-graphite"
                      />
                    </div>
                    <MediaUploader
                      accept="image"
                      folder="/pop-and-pick/booths"
                      label="Booth Cover Banner (Optional)"
                      currentUrl={profileForm.bannerImage}
                      onUploadSuccess={(url) =>
                        setProfileForm((p) => ({ ...p, bannerImage: url }))
                      }
                      onClear={() => setProfileForm((p) => ({ ...p, bannerImage: '' }))}
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="btn-champagne px-7 h-11 rounded-full text-label-md disabled:opacity-60"
                      >
                        {actionBusy ? 'Saving…' : 'Save Booth Profile'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* Tab 4: Apply to Events */}
            {activeTab === 'apply' && (
              <section id="apply-events" className="tile-stack">
                {applications.length > 0 && (
                  <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-4">
                    <h2 className="font-headline text-headline-md text-graphite">
                      My Submitted Stall Applications ({applications.length})
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {applications.map((app) => (
                        <article
                          key={app.id}
                          className="glass-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-title text-title-md text-graphite">
                              {app.eventTitle || app.businessName}
                            </p>
                            <p className="font-body text-body-sm text-graphite-muted">
                              {app.eventVenue || app.requestedZone} • {app.category}
                            </p>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full font-mono text-mono-sm uppercase ${
                              app.canonicalStatus === 'approved'
                                ? 'bg-emerald-tint text-emerald-ink'
                                : app.canonicalStatus === 'rejected'
                                ? 'bg-mist-soft text-graphite-muted'
                                : 'bg-amber-tint text-amber-ink'
                            }`}
                          >
                            {app.canonicalStatus || app.status}
                          </span>
                        </article>
                      ))}
                    </div>
                  </div>
                )}

                <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-5">
                  <div>
                    <h2 className="font-headline text-headline-md text-graphite">
                      Open Pop-Up &amp; Festival Events
                    </h2>
                    <p className="font-body text-body-sm text-graphite-muted">
                      Apply to set up a physical counter and digital booth at upcoming events.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {allEvents.map((ev) => {
                      const alreadyApplied = appliedEventIds.has(String(ev.id));
                      return (
                        <article
                          key={ev.id}
                          className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between"
                        >
                          <div>
                            <img
                              src={ev.image}
                              alt={ev.title}
                              onError={handleImageError}
                              className="w-full h-36 object-cover"
                            />
                            <div className="p-5 flex flex-col gap-1.5">
                              <span className="font-mono text-mono-sm uppercase text-forest-ink">
                                {ev.city} • {ev.date}
                              </span>
                              <h3 className="font-title text-title-md text-graphite">{ev.title}</h3>
                              <p className="font-body text-body-sm text-graphite-muted">
                                {ev.shortVenue || ev.venue}
                              </p>
                            </div>
                          </div>
                          <div className="px-5 pb-5">
                            {alreadyApplied ? (
                              <span className="inline-flex items-center justify-center gap-1.5 w-full h-10 rounded-full bg-emerald-tint text-emerald-ink font-label text-label-sm">
                                <CheckCircle2 className="w-4 h-4" />
                                Applied
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setApplyTargetEvent(ev);
                                  setApplyForm({
                                    businessName: booth?.displayName || user?.name || '',
                                    category: booth?.category || 'Food & Beverage',
                                    requestedZone: 'Zone B',
                                    summary: booth?.description || '',
                                  });
                                }}
                                className="btn-champagne w-full h-10 rounded-full text-label-md"
                              >
                                Apply for Stall
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Tab 5: My Stall Earnings */}
            {activeTab === 'earnings' && (
              <section id="earnings" className="tile-stack">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div className="glass-panel rounded-2xl p-6">
                    <span className="font-label text-label-sm uppercase text-graphite-muted">
                      Gross Stall Sales
                    </span>
                    <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                      ₹{earningsSummary.gross.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="glass-panel rounded-2xl p-6">
                    <span className="font-label text-label-sm uppercase text-graphite-muted">
                      Net Vendor Payout (94%)
                    </span>
                    <p className="font-display text-headline-lg text-forest-ink tabular-nums mt-1">
                      ₹{earningsSummary.net.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="glass-panel rounded-2xl p-6">
                    <span className="font-label text-label-sm uppercase text-graphite-muted">
                      Completed Handovers
                    </span>
                    <p className="font-display text-headline-lg text-graphite tabular-nums mt-1">
                      {earningsSummary.completedCount} / {earningsSummary.paidCount} Orders
                    </p>
                  </div>
                </div>

                <div className="glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-4">
                  <h2 className="font-headline text-headline-md text-graphite">
                    Stall Settlement Ledger
                  </h2>
                  {earningsSummary.paidOrders.length === 0 ? (
                    <p className="font-body text-body-md text-graphite-muted">
                      No paid stall orders recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <div className="flex flex-col divide-y divide-mist min-w-0">
                        {earningsSummary.paidOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-mono-sm font-semibold text-graphite">
                                #{ord.orderCode} • {ord.customerName}
                              </p>
                              <p className="font-body text-body-sm text-graphite-muted">
                                {(ord.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-title-md text-forest-ink tabular-nums">
                                ₹{Number(ord.subtotal ?? ord.total ?? 0).toLocaleString('en-IN')}
                              </p>
                              <p className="font-mono text-[11px] uppercase text-graphite-muted">
                                {ord.status}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
        eyebrow="Vendor Operations"
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
        actionLabel="Done"
      />

      <InfoModal
        isOpen={productModalOpen}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        eyebrow={booth?.displayName || 'Booth Inventory'}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        description="Only products belonging to your booth are managed here."
      >
        <form onSubmit={handleSaveProduct} className="flex flex-col gap-3">
          <input
            type="text"
            required
            value={productForm.name}
            onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Product Name"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="number"
              required
              min="1"
              value={productForm.price}
              onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
              placeholder="Price (₹)"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist font-mono text-graphite"
            />
            <input
              type="number"
              required
              min="0"
              value={productForm.stockCount}
              onChange={(e) => setProductForm((p) => ({ ...p, stockCount: e.target.value }))}
              placeholder="Stock Count"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist font-mono text-graphite"
            />
          </div>
          <input
            type="text"
            value={productForm.category}
            onChange={(e) => setProductForm((p) => ({ ...p, category: e.target.value }))}
            placeholder="Category (e.g., Snacks, Beverages, Crafts)"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <textarea
            rows={2}
            value={productForm.description}
            onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Short description..."
            className="p-3 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <MediaUploader
            accept="image"
            folder="/pop-and-pick/products"
            label="Product Image (Optional)"
            currentUrl={productForm.imageUrl}
            onUploadSuccess={(url) => setProductForm((p) => ({ ...p, imageUrl: url }))}
            onClear={() => setProductForm((p) => ({ ...p, imageUrl: '' }))}
          />
          <button
            type="submit"
            disabled={actionBusy}
            className="btn-champagne w-full h-11 rounded-full text-label-md disabled:opacity-60"
          >
            {actionBusy ? 'Saving…' : editingProduct ? 'Update Product' : 'Publish Product'}
          </button>
        </form>
      </InfoModal>

      <InfoModal
        isOpen={Boolean(applyTargetEvent)}
        onClose={() => setApplyTargetEvent(null)}
        eyebrow="Event Stall Application"
        title={applyTargetEvent?.title || ''}
        description={`${applyTargetEvent?.shortVenue || ''} • ${applyTargetEvent?.date || ''}`}
      >
        <form onSubmit={handleApplyToEvent} className="flex flex-col gap-3">
          <input
            type="text"
            required
            value={applyForm.businessName}
            onChange={(e) => setApplyForm((f) => ({ ...f, businessName: e.target.value }))}
            placeholder="Brand / Stall Name"
            className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={applyForm.category}
              onChange={(e) => setApplyForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Category"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            />
            <input
              type="text"
              value={applyForm.requestedZone}
              onChange={(e) => setApplyForm((f) => ({ ...f, requestedZone: e.target.value }))}
              placeholder="Preferred Zone (e.g., Zone B)"
              className="h-11 px-4 rounded-xl bg-off-white border border-mist text-graphite"
            />
          </div>
          <textarea
            rows={3}
            value={applyForm.summary}
            onChange={(e) => setApplyForm((f) => ({ ...f, summary: e.target.value }))}
            placeholder="Describe your menu or products..."
            className="p-3 rounded-xl bg-off-white border border-mist text-graphite"
          />
          <button
            type="submit"
            disabled={actionBusy}
            className="btn-champagne w-full h-11 rounded-full text-label-md disabled:opacity-60"
          >
            {actionBusy ? 'Submitting…' : 'Submit Stall Application'}
          </button>
        </form>
      </InfoModal>
    </div>
  );
}
