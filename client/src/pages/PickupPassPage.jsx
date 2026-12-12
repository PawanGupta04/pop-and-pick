import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import { api } from '../services/api';
import { joinOrderRoom, onOrderStatusUpdated } from '../services/socket';
import { openGoogleMapsDirections } from '../utils/maps';

const STEP_INDEX = {
  new: 0,
  placed: 0,
  preparing: 1,
  ready: 2,
  collected: 3,
};

function computeSecondsRemaining(order) {
  if (!order) return 0;
  if (typeof order.holdSeconds === 'number') return Math.max(0, order.holdSeconds);
  if (order.holdExpiresAt) {
    const diff = Math.floor((new Date(order.holdExpiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  }
  return 15 * 60;
}

export default function PickupPassPage() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [modalInfo, setModalInfo] = useState(null);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.orders.getById(orderId);
      const loaded = data?.order || data;
      setOrder(loaded);
      setSecondsLeft(computeSecondsRemaining(loaded));
    } catch (err) {
      setError(err.message || 'Unable to load your Express Pickup Pass.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (!order) return undefined;
    const roomKey = order.orderCode || order.id || orderId;
    joinOrderRoom(roomKey);

    const unsubscribe = onOrderStatusUpdated((payload) => {
      const matches =
        payload?.orderId === order.id ||
        payload?.orderCode === order.orderCode ||
        payload?.id === order.id ||
        payload?.orderId === orderId;
      if (!matches) return;

      setOrder((prev) => {
        if (!prev) return prev;
        const nextStatus = payload.status || prev.status;
        return {
          ...prev,
          status: nextStatus,
          prepStartedAt: payload.prepStartedAt || prev.prepStartedAt,
          readyAt: payload.readyAt || prev.readyAt,
          collectedAt: payload.collectedAt || prev.collectedAt,
          holdSeconds:
            typeof payload.holdSeconds === 'number' ? payload.holdSeconds : prev.holdSeconds,
        };
      });
    });

    return unsubscribe;
  }, [order?.id, order?.orderCode, orderId]);

  useEffect(() => {
    if (!order || order.status === 'collected') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [order?.status]);

  const orderCode = order?.orderCode || order?.id || orderId;
  const pickupPin = String(order?.pickupPin || order?.pin || '').padStart(4, '0');
  const qrPayload = useMemo(() => {
    if (!order) return '';
    return `${window.location.origin}/vendor/dashboard?verifyOrder=${encodeURIComponent(
      orderCode
    )}&pin=${encodeURIComponent(pickupPin)}`;
  }, [order, orderCode, pickupPin]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedCountdown = `${minutes}:${seconds < 10 ? '0' : ''}${seconds} remaining`;
  const formattedPin = pickupPin ? pickupPin.split('').join(' ') : '— — — —';
  const currentStepIdx = STEP_INDEX[order?.status || 'new'] ?? 0;

  const items = Array.isArray(order?.items) ? order.items : [];
  const totalItemCount = items.reduce((sum, item) => sum + (item.qty || item.quantity || 1), 0);

  const steps = order
    ? [
        {
          title: 'Order Placed & Paid',
          subtitle: `${order.placedAt || 'Confirmed'} • Verified via Razorpay (${
            order.mode === 'onsite' ? 'On-Site QR' : 'Pre-Order'
          })`,
        },
        {
          title: `Preparing at ${order.stallCode || 'Booth'}`,
          subtitle: `${order.prepStartedAt || 'In queue'} • ${
            order.boothName || 'Vendor Booth'
          } is preparing your items`,
        },
        {
          title: 'Ready for Express Pickup',
          subtitle: `Head to ${order.stallCode || 'the booth'} counter when notified`,
        },
        {
          title: 'Collected',
          subtitle: 'QR scanned & order handed over',
        },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main id="my-orders" className="flex-1 flex flex-col gap-gutter-xl py-gutter-xl md:py-section-sm">
        {loading ? (
          <section className="px-gutter-md md:px-gutter-xl">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
              <div className="lg:col-span-7">
                <SkeletonCard />
              </div>
              <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>
          </section>
        ) : error || !order ? (
          <section className="page-section">
            <div className="max-w-2xl mx-auto glass-card rounded-2xl p-8 flex flex-col items-center text-center gap-5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-tint text-amber-ink">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="font-headline text-headline-md text-graphite">
                Pickup Pass Unavailable
              </h1>
              <p className="font-body text-body-md text-graphite-muted max-w-md">
                {error || 'We could not find an active Express Pickup Pass for this order ID.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={loadOrder}
                  className="inline-flex items-center gap-gutter-xs px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md hover:bg-forest-hover transition-colors"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <Link
                  to="/discover"
                  className="inline-flex items-center justify-center px-gutter-lg h-10 rounded-full border border-mist text-graphite font-label text-label-md hover:border-forest hover:text-forest-ink transition-colors"
                >
                  Back to Events
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Top Payment Confirmation Banner */}
            <section aria-label="Payment Confirmation Status" className="page-section">
              <div className="max-w-7xl mx-auto">
                <div className="inline-flex w-full items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-emerald-tint border border-emerald/25 text-emerald-ink text-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald shrink-0" aria-hidden="true" />
                  <p className="font-label text-label-md">
                    ✓ Payment Confirmed{order.txnId ? ` via Razorpay (Txn #${order.txnId})` : ''} • Live Socket.io Sync Active
                  </p>
                </div>
              </div>
            </section>

            {/* Two-Column Main Layout */}
            <section aria-label="Express Pickup Pass and Live Order Tracker" className="px-gutter-md md:px-gutter-xl">
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
                {/* Left Column: Digital Express Pickup Pass Card */}
                <div className="lg:col-span-7">
                  <article className="glass-card rounded-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
                    {/* Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b border-mist">
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-forest text-accent-fg font-label text-label-sm uppercase tracking-wider">
                        EXPRESS PICKUP PASS
                      </span>
                      <span className="font-mono text-title-lg font-bold text-graphite tabular-nums">
                        #{orderCode}
                      </span>
                    </div>

                    {/* Centerpiece Scannable QR Module */}
                    <div className="glass-panel rounded-xl p-gutter-lg md:p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
                      <div
                        className="bg-pure-white border border-pure-white/80 rounded-lg p-gutter-md shadow-sm"
                        aria-label={`Scannable QR code for order ${orderCode}`}
                      >
                        <QRCodeSVG
                          value={qrPayload}
                          size={196}
                          level="M"
                          fgColor="#0B0B10"
                          bgColor="#FFFFFF"
                        />
                      </div>

                      <div className="flex flex-col items-center gap-gutter-xs">
                        <span className="font-label text-label-sm uppercase tracking-wider text-graphite-muted">
                          4-Digit Backup PIN
                        </span>
                        <span className="font-mono text-headline-md font-bold tracking-widest text-graphite tabular-nums pl-1">
                          {formattedPin}
                        </span>
                      </div>

                      <p className="font-body text-body-sm text-graphite-muted max-w-sm">
                        Show this QR code at the Express Pickup Counter of {order.stallCode || order.boothName}
                      </p>
                    </div>

                    {/* Pickup Window & Stock Reservation Box */}
                    <div className="bg-off-white border border-mist border-l-4 border-l-forest rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm uppercase tracking-wider text-forest-ink">
                        COLLECTION WINDOW &amp; STOCK HOLD
                      </span>
                      <p className="font-mono text-title-lg font-semibold text-graphite tabular-nums">
                        {order.status === 'collected' ? 'Order Collected • Handover Complete' : formattedCountdown}
                      </p>
                      <p className="font-body text-body-sm text-graphite-muted">
                        Your items are reserved. Please collect within 15 minutes of Ready status to avoid auto-cancellation.
                      </p>
                    </div>

                    {/* Stall Location Details */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-gutter-sm border-t border-mist">
                      <div className="flex flex-col gap-gutter-xs">
                        <p className="font-title text-title-md text-graphite">
                          {order.boothName}
                          {order.stallCode ? ` • ${order.stallCode}` : ''}
                          {order.zoneName ? ` • ${order.zoneName}` : ''}
                        </p>
                        <p className="font-body text-body-sm text-graphite-muted">
                          {order.eventName}
                          {order.venueName ? ` • ${order.venueName}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openGoogleMapsDirections({
                            location: order.eventLocation,
                            venueName: order.eventVenueName || order.venueName || order.eventName,
                            city: order.eventCity,
                          })
                        }
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-10 rounded-full border border-graphite text-graphite font-label text-label-md hover:bg-graphite hover:text-surface transition-colors shrink-0"
                      >
                        <span>Navigate to Venue</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                </div>

                {/* Right Column: Live Order Tracker & Receipt Summary */}
                <div className="lg:col-span-5 tile-stack">
                  {/* Card 1: Real-Time Order Progress */}
                  <article className="glass-card rounded-2xl p-6 md:p-7 flex flex-col gap-6">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <h1 className="font-headline text-headline-md text-graphite">
                        Live Preparation Status
                      </h1>
                      <span className="px-gutter-md py-gutter-xs rounded-full bg-violet-tint font-mono text-mono-sm text-violet-ink tabular-nums">
                        {order.status === 'collected'
                          ? 'Collected'
                          : order.status === 'ready'
                          ? 'Ready at Counter'
                          : order.status === 'preparing'
                          ? 'Preparing Now'
                          : 'Order Queued'}
                      </span>
                    </div>

                    {/* Vertical 4-Step Progress Timeline */}
                    <ol className="flex flex-col gap-gutter-md">
                      {steps.map((step, idx) => {
                        const isCompleted = idx < currentStepIdx || order.status === 'collected';
                        const isActive = idx === currentStepIdx && order.status !== 'collected';
                        const isLast = idx === steps.length - 1;

                        return (
                          <li key={step.title} className="flex items-start gap-gutter-md">
                            <div className="flex flex-col items-center">
                              {isCompleted ? (
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald text-pure-white shrink-0">
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                </span>
                              ) : isActive ? (
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-violet-tint border-2 border-forest shrink-0">
                                  <span className="w-2.5 h-2.5 rounded-full bg-forest animate-pulse" aria-hidden="true" />
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-mist-soft border border-mist shrink-0">
                                  <span className="w-2 h-2 rounded-full bg-mist" aria-hidden="true" />
                                </span>
                              )}
                              {!isLast && (
                                <span
                                  className={`w-px h-7 mt-1 ${
                                    idx < currentStepIdx ? 'bg-emerald' : 'bg-mist'
                                  }`}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <div className="flex flex-col gap-0.5 pt-0.5">
                              <span
                                className={`font-title text-title-md ${
                                  isCompleted
                                    ? 'text-graphite'
                                    : isActive
                                    ? 'text-forest-ink'
                                    : 'text-graphite-muted'
                                }`}
                              >
                                {step.title}
                              </span>
                              <span className="font-body text-body-sm text-graphite-muted">
                                {step.subtitle}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ol>

                    {order.status === 'collected' && (
                      <div className="pt-gutter-sm border-t border-mist">
                        <span className="font-mono text-mono-sm text-forest-ink">
                          Handover verified via QR / PIN
                        </span>
                      </div>
                    )}
                  </article>

                  {/* Card 2: Order Summary & Receipt */}
                  <article className="glass-card rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                    <h2 className="font-title text-title-lg text-graphite">
                      Items Ordered ({totalItemCount})
                    </h2>

                    <div className="flex flex-col gap-gutter-sm">
                      {items.map((item, idx) => {
                        const qty = item.qty || item.quantity || 1;
                        return (
                          <div
                            key={item.id || `${item.name}-${idx}`}
                            className="flex items-center justify-between gap-gutter-sm font-body text-body-md text-graphite"
                          >
                            <span>
                              {qty}× {item.name}
                            </span>
                            <span className="font-mono text-mono-sm tabular-nums">
                              ₹{(item.price || 0) * qty}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-gutter-md border-t border-mist flex flex-col gap-gutter-sm">
                      <p className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                        Subtotal ₹{order.subtotal ?? 0} • Platform Fee ₹{order.platformFee ?? 0} • GST ₹{order.gst ?? 0}
                      </p>
                      <div className="flex items-center justify-between font-title text-title-lg text-graphite">
                        <span>Total Paid</span>
                        <span className="tabular-nums">₹{order.total ?? 0}</span>
                      </div>
                    </div>

                    <div className="pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() =>
                          setModalInfo({
                            title: `GST Tax Invoice — #${orderCode}`,
                            description: `Invoice #INV-${orderCode} for ₹${order.total ?? 0} (incl. GST ₹${
                              order.gst ?? 0
                            }) issued by ${order.boothName} & POP & PICK Marketplace${
                              order.customerEmail ? ` has been sent to ${order.customerEmail}` : ''
                            }.`,
                          })
                        }
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg h-10 rounded-full border border-mist text-graphite font-label text-label-md hover:border-forest hover:text-forest-ink transition-colors"
                      >
                        <ReceiptText className="w-4 h-4" aria-hidden="true" />
                        <span>Download GST Receipt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModalInfo({
                            title: `Pickup Support — ${order.eventName || 'Event'}`,
                            description: `Need help finding ${
                              order.stallCode || order.boothName
                            } or extending your 15-minute hold? Visit the POP & PICK Help Desk near your zone entrance.`,
                          })
                        }
                        className="font-label text-label-md text-graphite-muted hover:text-forest-ink underline underline-offset-4 transition-colors"
                      >
                        Need help with pickup?
                      </button>
                    </div>
                  </article>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(modalInfo)}
        onClose={() => setModalInfo(null)}
        eyebrow={`Order #${orderCode}`}
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
      />
    </div>
  );
}
