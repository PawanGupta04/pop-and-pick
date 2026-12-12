import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Clock, Eye, Heart, Info, QrCode, RefreshCw, Timer } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import InfoModal from '../components/InfoModal';
import SkeletonCard from '../components/SkeletonCard';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { joinBoothRoom, onStockUpdated } from '../services/socket';
import { handleImageError } from '../utils/image';
import { loadRazorpayCheckoutScript } from '../utils/razorpay';

export default function BoothMenuPage() {
  const { boothId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, openAuthModal } = useAuth();
  const {
    cart,
    cartItems,
    activeBoothId,
    setActiveBoothId,
    orderMode,
    setOrderMode,
    platformFee,
    addItem,
    decrementItem,
    checkout,
    verifyPaymentAndClear,
  } = useCart();

  const [booth, setBooth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [wishlist, setWishlist] = useState({});
  const [quickViewItem, setQuickViewItem] = useState(null);

  const fetchBooth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.booths.getById(boothId);
      setBooth(res?.booth || res);
      setActiveBoothId(boothId);
    } catch (err) {
      setError(err?.message || 'Failed to load booth menu.');
    } finally {
      setLoading(false);
    }
  }, [boothId, setActiveBoothId]);

  useEffect(() => {
    setSelectedCategory('all');
    fetchBooth();
  }, [fetchBooth]);

  useEffect(() => {
    if (!boothId) return undefined;
    joinBoothRoom(boothId);
    const unsub = onStockUpdated((payload) => {
      if (!payload || (payload.boothId && payload.boothId !== boothId)) return;
      setBooth((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: (prev.items || []).map((item) =>
            item.id === payload.itemId
              ? {
                  ...item,
                  inStock: payload.inStock !== undefined ? payload.inStock : item.inStock,
                  stock: payload.stock !== undefined ? payload.stock : item.stock,
                }
              : item
          ),
        };
      });
    });
    return unsub;
  }, [boothId]);

  const categories = useMemo(() => {
    if (booth?.categories?.length) return booth.categories;
    const unique = Array.from(new Set((booth?.items || []).map((i) => i.category).filter(Boolean)));
    return [{ id: 'all', label: 'All Items' }, ...unique.map((c) => ({ id: c, label: c }))];
  }, [booth]);

  const visibleItems = useMemo(() => {
    const items = booth?.items || [];
    if (selectedCategory === 'all') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [booth, selectedCategory]);

  const boothCartItems = useMemo(() => {
    if (!booth) return [];
    if (activeBoothId !== booth.id && cartItems.length > 0 && cartItems[0]?.boothId !== booth.id) {
      return [];
    }
    return cartItems;
  }, [activeBoothId, booth, cartItems]);

  const displaySubtotal = boothCartItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const displayFee = boothCartItems.length > 0 ? platformFee : 0;
  const displayGst = boothCartItems.length > 0 ? Math.round((displaySubtotal + displayFee) * 0.05) : 0;
  const displayTotal = displaySubtotal + displayFee + displayGst;

  const handleCheckout = async () => {
    setCheckoutError('');
    if (!isAuthenticated) {
      openAuthModal('signin');
      return;
    }

    setCheckingOut(true);
    try {
      const checkoutRes = await checkout(booth.id);
      const order = checkoutRes?.order || checkoutRes;
      const razorpayOrder = checkoutRes?.razorpayOrder;
      const envRzpKey = import.meta.env.VITE_RAZORPAY_KEY_ID || '';
      const fallbackRzpKey = envRzpKey && !envRzpKey.startsWith('[PASTE_') ? envRzpKey : '';
      const razorpayKey = checkoutRes?.razorpayKeyId || fallbackRzpKey;

      if (!razorpayOrder?.id || !razorpayKey) {
        throw new Error('Razorpay payment session could not be initialized.');
      }

      const RazorpayCheckout = await loadRazorpayCheckoutScript();
      const orderCode = order?.orderCode || order?.id;

      await new Promise((resolve, reject) => {
        const rzp = new RazorpayCheckout({
          key: razorpayKey,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency || 'INR',
          name: 'POP & PICK',
          description: `${booth.name} (${booth.stallCode || booth.shortStall})`,
          order_id: razorpayOrder.id,
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: user?.phone || '',
          },
          theme: {
            color: '#C6F432',
          },
          handler: async (paymentResult) => {
            try {
              const verifiedOrder = await verifyPaymentAndClear({
                orderId: order.id,
                razorpay_order_id: paymentResult.razorpay_order_id,
                razorpay_payment_id: paymentResult.razorpay_payment_id,
                razorpay_signature: paymentResult.razorpay_signature,
              });
              const finalCode = verifiedOrder?.orderCode || orderCode;
              navigate(`/orders/${finalCode}`);
              resolve();
            } catch (verifyErr) {
              reject(verifyErr);
            }
          },
          modal: {
            ondismiss: () => {
              reject(new Error('Razorpay payment was closed before completion.'));
            },
          },
        });

        rzp.on('payment.failed', (failure) => {
          reject(
            new Error(
              failure?.error?.description || 'Razorpay payment failed. Please try again.'
            )
          );
        });

        rzp.open();
      });
    } catch (err) {
      setCheckoutError(err?.message || 'Unable to complete payment. Please try again.');
    } finally {
      setCheckingOut(false);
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
                  <p className="font-title text-title-md">Unable to Load Digital Booth</p>
                  <p className="font-body text-body-sm">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchBooth}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg h-10 rounded-full bg-forest text-accent-fg font-label text-label-md shrink-0"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </section>
        )}

        {loading && !booth ? (
          <section className="page-section">
            <div className="workspace-grid">
              <div className="lg:col-span-8 tile-grid-cards">
                <SkeletonCard />
                <SkeletonCard />
              </div>
              <div className="lg:col-span-4">
                <SkeletonCard variant="row" />
              </div>
            </div>
          </section>
        ) : booth && (
          <>
            {/* Vendor Booth Header Banner */}
            <section aria-labelledby="vendor-booth-title" className="page-section">
              <div className="max-w-7xl mx-auto glass-panel rounded-2xl p-7 md:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-8 flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="glass-badge-live inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-pure-white live-dot-glow animate-pulse" aria-hidden="true" />
                      <span>{booth.acceptingOrders === false ? 'PAUSED' : 'OPEN FOR ORDERS'}</span>
                    </span>
                    <span className="glass-badge-neutral px-gutter-md py-gutter-xs rounded-full font-mono text-mono-sm text-graphite uppercase">
                      {booth.stallCode} • ZONE {booth.zone}
                    </span>
                    <span className="px-gutter-md py-gutter-xs rounded-full bg-violet-tint font-label text-label-sm text-violet-ink">
                      {booth.category}
                    </span>
                  </div>

                  <h1
                    id="vendor-booth-title"
                    className="font-display text-display-lg-mobile md:text-[40px] md:leading-[46px] md:tracking-[-1px] text-graphite"
                  >
                    {booth.name}
                  </h1>

                  <p className="font-body text-body-lg text-graphite-muted max-w-2xl">
                    {booth.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm pt-gutter-sm border-t border-mist text-graphite-muted">
                    <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-forest-ink tabular-nums">
                      <Clock className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      Est. pickup wait: {booth.waitMinutes === 0 ? 'Instant pickup' : `~${booth.waitMinutes ?? 4} mins`}
                    </span>
                    <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm">
                      <Timer className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      Pickup Window: Hold for 15 mins after ready
                    </span>
                    <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm">
                      <QrCode className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      Accepts Pre-Order &amp; On-Site QR
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-4 flex justify-start lg:justify-end">
                  <div className="w-full max-w-xs aspect-square rounded-lg overflow-hidden border border-mist bg-mist-soft">
                    <img
                      src={booth.image}
                      alt={`${booth.name} physical stall counter`}
                      onError={handleImageError}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Main Two-Column Ordering Layout */}
            <section aria-label="Booth Menu and Order Summary" className="page-section">
              <div className="workspace-grid">
                <div className="lg:col-span-8 flex flex-col gap-7">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    {categories.map((cat) => {
                      const active = selectedCategory === cat.id;
                      const label =
                        cat.id === 'all'
                          ? `${cat.label} (${(booth.items || []).length})`
                          : cat.label;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`px-gutter-md py-gutter-sm rounded-full font-label text-label-md transition-all ${
                            active
                              ? 'bg-forest text-accent-fg shadow-sm'
                              : 'glass-badge-neutral text-graphite hover:border-forest'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="tile-grid-cards">
                    {visibleItems.map((item, idx) => {
                      const qty = cart[item.id]?.qty || 0;
                      const soldOut = !item.inStock || item.stock === 0;
                      const isWishlisted = Boolean(wishlist[item.id]);

                      return (
                        <article
                          key={item.id}
                          style={{ animationDelay: `${idx * 60}ms` }}
                          className={`group animate-fade-up h-full rounded-2xl overflow-hidden flex flex-col justify-between ${
                            soldOut ? 'bg-mist-soft/50 border border-mist' : 'glass-card'
                          }`}
                        >
                          <div>
                            <div className="relative h-52 overflow-hidden bg-mist-soft">
                              <img
                                src={item.image}
                                alt={item.name}
                                onError={handleImageError}
                                className={`w-full h-full object-cover transition-transform duration-500 ${
                                  soldOut ? 'grayscale opacity-60' : 'group-hover:scale-105'
                                }`}
                              />
                              <div className="absolute top-gutter-sm left-gutter-sm flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setWishlist((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                                    if (isAuthenticated) {
                                      try {
                                        await api.users.toggleWishlist({
                                          itemId: item.id,
                                          boothId: booth.id,
                                          boothName: booth.name,
                                          eventId: booth.eventId,
                                          title: item.name,
                                          price: item.price,
                                          imageUrl: item.image,
                                          kind: 'product',
                                        });
                                      } catch {
                                        // ignore wishlist sync failure
                                      }
                                    }
                                  }}
                                  aria-label={`Save ${item.name} to wishlist`}
                                  className={`w-8 h-8 rounded-full glass-badge-neutral inline-flex items-center justify-center transition-colors ${
                                    isWishlisted ? 'text-violet-accent' : 'text-graphite hover:text-forest'
                                  }`}
                                >
                                  <Heart
                                    className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuickViewItem(item)}
                                  aria-label={`Quick view ${item.name}`}
                                  className="w-8 h-8 rounded-full glass-badge-neutral inline-flex items-center justify-center text-graphite hover:text-forest transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                              <div className="absolute top-gutter-sm right-gutter-sm">
                                {soldOut ? (
                                  <span className="glass-badge-neutral px-gutter-sm py-1 rounded-full font-mono text-mono-sm text-graphite">
                                    Sold Out
                                  </span>
                                ) : item.lowStock || (item.stock !== undefined && item.stock <= 5) ? (
                                  <span className="px-gutter-sm py-1 rounded-full bg-amber-tint/90 backdrop-blur-md border border-pure-white/40 font-mono text-mono-sm text-amber-ink tabular-nums">
                                    Low Stock: {item.stock} left
                                  </span>
                                ) : (
                                  <span className="px-gutter-sm py-1 rounded-full bg-emerald-tint/90 backdrop-blur-md border border-pure-white/40 font-mono text-mono-sm text-emerald-ink tabular-nums">
                                    {item.stock ?? 'In'} stock
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="p-6 md:p-7 flex flex-col gap-2.5">
                              <h2
                                className={`font-display text-headline-md ${
                                  soldOut ? 'text-graphite-muted' : 'text-graphite'
                                }`}
                              >
                                {item.name}
                              </h2>
                              <p className="font-body text-body-sm text-graphite-muted leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <footer className="px-6 md:px-7 pb-6 md:pb-7 pt-3 flex items-center justify-between gap-4">
                            <span
                              className={`font-title text-title-lg tabular-nums ${
                                soldOut ? 'text-graphite-muted' : 'text-graphite'
                              }`}
                            >
                              ₹{item.price}
                            </span>

                            {soldOut ? (
                              <button
                                type="button"
                                disabled
                                className="inline-flex items-center justify-center px-gutter-md h-10 rounded-full bg-mist border border-mist text-graphite-muted font-label text-label-md cursor-not-allowed"
                              >
                                Out of Stock
                              </button>
                            ) : qty > 0 ? (
                              <div className="inline-flex items-center h-10 rounded-full bg-forest text-accent-fg px-gutter-xs gap-gutter-sm shadow-sm">
                                <button
                                  type="button"
                                  onClick={() => decrementItem(item.id)}
                                  aria-label={`Decrease quantity of ${item.name}`}
                                  className="w-8 h-8 rounded-full hover:bg-forest-hover inline-flex items-center justify-center font-label text-label-lg"
                                >
                                  −
                                </button>
                                <span className="font-label text-label-md tabular-nums min-w-[16px] text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => addItem(item, booth.id, booth.name)}
                                  aria-label={`Increase quantity of ${item.name}`}
                                  className="w-8 h-8 rounded-full hover:bg-forest-hover inline-flex items-center justify-center font-label text-label-lg"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => addItem(item, booth.id, booth.name)}
                                className="inline-flex items-center justify-center px-gutter-lg h-10 rounded-full border border-forest text-forest-ink font-label text-label-md hover:bg-forest hover:text-accent-fg transition-all"
                              >
                                + Add
                              </button>
                            )}
                          </footer>
                        </article>
                      );
                    })}
                  </div>
                </div>

                {/* Sticky Order & Pickup Summary Card */}
                <aside id="order-summary" aria-label="Your Booth Order" className="lg:col-span-4 lg:sticky lg:top-24">
                  <div className="glass-panel rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                    <div>
                      <h2 className="font-headline text-headline-md text-graphite">Your Booth Order</h2>
                      <p className="font-body text-body-sm text-graphite-muted mt-gutter-xs">
                        {booth.name} • {booth.shortStall || booth.stallCode}
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Order Mode"
                      className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-off-white border border-mist"
                    >
                      <button
                        type="button"
                        onClick={() => setOrderMode('preorder')}
                        className={`py-2 px-gutter-xs rounded-md font-label text-label-sm transition-colors text-center ${
                          orderMode === 'preorder'
                            ? 'bg-surface border border-mist text-graphite shadow-sm'
                            : 'text-graphite-muted hover:text-graphite'
                        }`}
                      >
                        Pre-Order (Reserve Stock)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderMode('onsite')}
                        className={`py-2 px-gutter-xs rounded-md font-label text-label-sm transition-colors text-center ${
                          orderMode === 'onsite'
                            ? 'bg-surface border border-mist text-graphite shadow-sm'
                            : 'text-graphite-muted hover:text-graphite'
                        }`}
                      >
                        On-Site QR Pickup
                      </button>
                    </div>

                    <div className="rounded-lg bg-off-white border border-mist p-gutter-md flex items-start gap-gutter-sm">
                      <Info className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="font-body text-body-sm text-graphite-muted">
                        {orderMode === 'onsite'
                          ? `Show your instant QR Pickup Pass at ${booth.shortStall || booth.stallCode} counter as soon as you pay.`
                          : 'Stock is reserved for 15 minutes once your order is marked Ready for Pickup.'}
                      </p>
                    </div>

                    <div className="flex flex-col gap-gutter-sm py-gutter-sm border-y border-mist">
                      {boothCartItems.length === 0 ? (
                        <p className="font-body text-body-sm text-graphite-muted">
                          No items selected from this booth yet. Click + Add on any item to start your order.
                        </p>
                      ) : (
                        boothCartItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-gutter-sm font-body text-body-md text-graphite"
                          >
                            <span>
                              {item.qty}× {item.name}
                            </span>
                            <span className="font-mono text-mono-sm tabular-nums shrink-0">
                              ₹{item.price * item.qty}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between font-body text-body-sm text-graphite-muted">
                        <span>Item Subtotal</span>
                        <span className="font-mono text-mono-sm text-graphite tabular-nums">
                          ₹{displaySubtotal}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-body text-body-sm text-graphite-muted">
                        <span>Platform &amp; Convenience Fee</span>
                        <span className="font-mono text-mono-sm text-graphite tabular-nums">
                          ₹{displayFee}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-body text-body-sm text-graphite-muted">
                        <span>GST (5%)</span>
                        <span className="font-mono text-mono-sm text-graphite tabular-nums">
                          ₹{displayGst}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-gutter-sm mt-gutter-xs border-t border-mist font-title text-title-lg text-graphite">
                        <span>Total Payable</span>
                        <span className="tabular-nums">₹{displayTotal}</span>
                      </div>
                    </div>

                    {checkoutError && (
                      <p role="alert" className="font-body text-body-sm text-amber-ink">
                        {checkoutError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={boothCartItems.length === 0 || checkingOut || booth.acceptingOrders === false}
                      onClick={handleCheckout}
                      className="btn-champagne inline-flex items-center justify-center gap-gutter-xs w-full h-12 rounded-full text-label-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>
                        {checkingOut
                          ? 'Processing Order…'
                          : isAuthenticated
                          ? `Pay ₹${displayTotal} via Razorpay`
                          : `Sign In to Pay ₹${displayTotal}`}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <p className="text-center font-mono text-mono-sm text-graphite-muted">
                      Secured by Razorpay • Instant QR Pickup Pass
                    </p>
                  </div>
                </aside>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />

      <InfoModal
        isOpen={Boolean(quickViewItem)}
        onClose={() => setQuickViewItem(null)}
        eyebrow={`${booth?.name || 'Booth'} • ${quickViewItem?.category || 'Showcase'}`}
        title={quickViewItem?.name || ''}
        description={quickViewItem?.description || ''}
      >
        {quickViewItem && (
          <div className="flex flex-col gap-gutter-md">
            <img
              src={quickViewItem.image}
              alt={quickViewItem.name}
              onError={handleImageError}
              className="w-full h-48 rounded-xl object-cover border border-pure-white/15"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-title-lg text-forest-ink tabular-nums">
                ₹{quickViewItem.price}
              </span>
              <button
                type="button"
                disabled={!quickViewItem.inStock || quickViewItem.stock === 0}
                onClick={() => {
                  addItem(quickViewItem, booth.id, booth.name);
                  setQuickViewItem(null);
                }}
                className="btn-champagne px-gutter-lg h-10 rounded-full text-label-md disabled:opacity-50"
              >
                Add to Bag
              </button>
            </div>
          </div>
        )}
      </InfoModal>
    </div>
  );
}
