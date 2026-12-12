import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { loadRazorpayCheckoutScript } from '../utils/razorpay';
import { handleImageError } from '../utils/image';

export default function CartDrawer() {
  const navigate = useNavigate();
  const { isAuthenticated, user, openAuthModal } = useAuth();
  const {
    cartItems,
    activeBoothId,
    activeBoothName,
    orderMode,
    setOrderMode,
    totalItems,
    subtotal,
    platformFee,
    gst,
    totalPayable,
    addItem,
    decrementItem,
    clearCart,
    checkout,
    verifyPaymentAndClear,
    isDrawerOpen,
    closeDrawer,
  } = useCart();

  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  if (!isDrawerOpen) return null;

  const handleRazorpayCheckout = async () => {
    setCheckoutError('');
    if (!isAuthenticated) {
      closeDrawer();
      openAuthModal('signin');
      return;
    }

    setCheckingOut(true);
    try {
      const checkoutRes = await checkout(activeBoothId);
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
          description: activeBoothName || 'Digital Booth Order',
          order_id: razorpayOrder.id,
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: user?.phone || '',
          },
          theme: { color: '#E8C99B' },
          handler: async (paymentResult) => {
            try {
              const verifiedOrder = await verifyPaymentAndClear({
                orderId: order.id,
                razorpay_order_id: paymentResult.razorpay_order_id,
                razorpay_payment_id: paymentResult.razorpay_payment_id,
                razorpay_signature: paymentResult.razorpay_signature,
              });
              navigate(`/orders/${verifiedOrder?.orderCode || orderCode}`);
              resolve();
            } catch (verifyErr) {
              reject(verifyErr);
            }
          },
          modal: {
            ondismiss: () => {
              reject(new Error('Razorpay checkout closed before completion.'));
            },
          },
        });

        rzp.on('payment.failed', (failure) => {
          reject(
            new Error(failure?.error?.description || 'Razorpay payment failed. Please try again.')
          );
        });
        rzp.open();
      });
    } catch (err) {
      setCheckoutError(err?.message || 'Unable to process payment.');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Booth Cart"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-[#0B0C10]/70 backdrop-blur-md"
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-[95vw] sm:w-full max-w-md h-full max-h-screen glass-panel border-y-0 border-r-0 rounded-none sm:rounded-l-2xl p-5 sm:p-gutter-lg flex flex-col justify-between overflow-y-auto animate-fade-up">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between pb-gutter-md border-b border-mist dark:border-pure-white/15">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-badge-neutral text-forest">
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-headline-md text-graphite">
                  Your Selection ({totalItems})
                </h2>
                {activeBoothName && (
                  <p className="font-body text-body-sm text-graphite-muted truncate max-w-[220px]">
                    {activeBoothName}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close cart drawer"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full glass-badge-neutral text-graphite hover:border-forest"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {cartItems.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full glass-badge-neutral inline-flex items-center justify-center text-graphite-muted">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </span>
              <p className="font-display text-headline-md text-graphite">Your bag is empty</p>
              <p className="font-body text-body-sm text-graphite-muted max-w-xs">
                Explore curated pop-up stalls and tap + Add to reserve items for express counter pickup.
              </p>
              <Link
                to="/discover"
                onClick={closeDrawer}
                className="btn-champagne inline-flex items-center justify-center px-gutter-lg h-10 rounded-full text-label-md"
              >
                Explore Events
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15">
                <button
                  type="button"
                  onClick={() => setOrderMode('preorder')}
                  className={`py-2 px-3 rounded-full font-label text-label-sm transition-all ${
                    orderMode === 'preorder'
                      ? 'bg-pure-white/[0.14] text-graphite border border-pure-white/20'
                      : 'text-graphite-muted hover:text-graphite'
                  }`}
                >
                  Pre-Order Hold
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode('onsite')}
                  className={`py-2 px-3 rounded-full font-label text-label-sm transition-all ${
                    orderMode === 'onsite'
                      ? 'bg-pure-white/[0.14] text-graphite border border-pure-white/20'
                      : 'text-graphite-muted hover:text-graphite'
                  }`}
                >
                  On-Site QR
                </button>
              </div>

              <div className="flex flex-col divide-y divide-mist dark:divide-pure-white/10">
                {cartItems.map((item) => (
                  <div key={item.id} className="py-gutter-md flex items-center gap-gutter-sm">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        onError={handleImageError}
                        className="w-14 h-14 rounded-xl object-cover border border-pure-white/15 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-title-md text-graphite truncate">{item.name}</p>
                      <p className="font-mono text-mono-sm text-forest-ink tabular-nums">
                        ₹{item.price * item.qty}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full glass-badge-neutral px-2 py-1">
                      <button
                        type="button"
                        onClick={() => decrementItem(item.id)}
                        aria-label={`Remove one ${item.name}`}
                        className="w-6 h-6 rounded-full inline-flex items-center justify-center text-graphite hover:text-forest"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-mono-sm tabular-nums min-w-[16px] text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          addItem({ id: item.id, name: item.name, price: item.price, inStock: true }, item.boothId)
                        }
                        aria-label={`Add one ${item.name}`}
                        className="w-6 h-6 rounded-full inline-flex items-center justify-center text-graphite hover:text-forest"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="pt-gutter-lg border-t border-mist dark:border-pure-white/15 flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1.5 font-body text-body-sm text-graphite-muted">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-graphite tabular-nums">₹{subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Platform Convenience Fee</span>
                <span className="font-mono text-graphite tabular-nums">₹{platformFee}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span className="font-mono text-graphite tabular-nums">₹{gst}</span>
              </div>
              <div className="flex justify-between pt-2 mt-1 border-t border-mist dark:border-pure-white/10 font-title text-title-lg text-graphite">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums text-forest-ink">₹{totalPayable}</span>
              </div>
            </div>

            {checkoutError && (
              <p role="alert" className="font-body text-body-sm text-amber-ink">
                {checkoutError}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearCart}
                aria-label="Clear cart"
                className="inline-flex items-center justify-center w-12 h-12 rounded-full glass-badge-neutral text-graphite-muted hover:text-amber-ink shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={checkingOut}
                onClick={handleRazorpayCheckout}
                className="btn-champagne flex-1 inline-flex items-center justify-center gap-2 h-12 rounded-full text-label-lg disabled:opacity-50"
              >
                <span>
                  {checkingOut
                    ? 'Launching Razorpay…'
                    : isAuthenticated
                    ? `Pay ₹${totalPayable} via Razorpay`
                    : `Sign In to Pay ₹${totalPayable}`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
