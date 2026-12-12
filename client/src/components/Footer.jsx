import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import InfoModal from './InfoModal';

export default function Footer() {
  const { user } = useAuth();
  const [modalInfo, setModalInfo] = useState(null);
  const isAttendee = user?.role === 'attendee';

  return (
    <>
      <footer className="page-section py-12 md:py-14 border-t border-mist dark:border-pure-white/10 glass-panel rounded-none border-x-0 border-b-0">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
            <div className="md:col-span-5 flex flex-col gap-gutter-sm">
              <Link to="/" className="inline-flex items-center gap-gutter-sm self-start">
                <span className="btn-champagne inline-flex items-center justify-center w-8 h-8 rounded-xl">
                  <Store className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-2xl font-semibold tracking-wide text-graphite">
                  POP &amp; PICK
                </span>
              </Link>
              <p className="font-body text-body-sm text-graphite-muted max-w-sm">
                An event-centred marketplace connecting physical pop-up stalls with digital ordering and express venue pickup.
              </p>
            </div>

            <div className="md:col-span-2 flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-sm text-graphite uppercase tracking-wider">Explore</h3>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-graphite-muted">
                <li>
                  <Link to="/discover" className="hover:text-graphite transition-colors">
                    Live Events
                  </Link>
                </li>
                <li>
                  <Link to="/#categories" className="hover:text-graphite transition-colors">
                    Categories
                  </Link>
                </li>
                <li>
                  <Link to="/#how-it-works" className="hover:text-graphite transition-colors">
                    How It Works
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-sm text-graphite uppercase tracking-wider">
                Partners &amp; Support
              </h3>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-graphite-muted">
                {!isAttendee && (
                  <>
                    <li>
                      <Link to="/organizer/dashboard" className="hover:text-graphite transition-colors">
                        For Organizers
                      </Link>
                    </li>
                    <li>
                      <Link to="/vendor/dashboard" className="hover:text-graphite transition-colors">
                        For Stall Vendors
                      </Link>
                    </li>
                  </>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setModalInfo({
                        title: 'Express Pickup Support',
                        description:
                          'Need assistance with an active Express QR Pickup Pass, 15-minute stock hold, or Razorpay refund? Visit the POP & PICK Help Desk at your venue Zone Entrance or email support@popandpick.in.',
                      })
                    }
                    className="hover:text-graphite transition-colors text-left"
                  >
                    Pickup Support
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-sm text-graphite uppercase tracking-wider">Legal</h3>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-graphite-muted">
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setModalInfo({
                        title: 'Privacy Policy',
                        description:
                          'POP & PICK processes order details, Razorpay KYC tokens, and venue pickup PINs strictly for real-time stall fulfillment and GST invoicing.',
                      })
                    }
                    className="hover:text-graphite transition-colors text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      setModalInfo({
                        title: 'Terms of Use',
                        description:
                          'Pre-order stock holds remain reserved for 15 minutes once marked Ready for Pickup at the assigned physical booth.',
                      })
                    }
                    className="hover:text-graphite transition-colors text-left"
                  >
                    Terms of Use
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-gutter-lg border-t border-mist flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-sm">
            <p className="font-body text-body-sm text-graphite-muted">© 2026 POP &amp; PICK. All rights reserved.</p>
            <p className="font-mono text-mono-sm text-graphite-muted">Event-First Marketplace</p>
          </div>
        </div>
      </footer>

      <InfoModal
        isOpen={Boolean(modalInfo)}
        onClose={() => setModalInfo(null)}
        eyebrow="POP & PICK Marketplace"
        title={modalInfo?.title || ''}
        description={modalInfo?.description || ''}
      />
    </>
  );
}
