import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AuthExperience from '../components/AuthExperience';
import { useAuth } from '../context/AuthContext';
import { handleImageError } from '../utils/image';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user, getWorkspaceRoute } = useAuth();

  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const roleParam = searchParams.get('role');
  const initialRole = ['attendee', 'vendor', 'organizer'].includes(roleParam)
    ? roleParam
    : 'attendee';

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getWorkspaceRoute(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, getWorkspaceRoute]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main className="flex-1 flex items-center py-gutter-xl md:py-section-sm px-gutter-md md:px-gutter-xl">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
          {/* Left Editorial Showcase */}
          <section
            aria-label="About POP & PICK Accounts"
            className="lg:col-span-5 glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col justify-between gap-gutter-lg animate-fade-up"
          >
            <div className="flex flex-col gap-gutter-lg">
              <div className="relative h-56 sm:h-64 rounded-xl overflow-hidden border border-mist dark:border-pure-white/15 bg-mist-soft">
                <img
                  src="/images/partner-vendor-handover.jpg"
                  alt="Attendee collecting an express pickup order at a POP & PICK booth"
                  onError={handleImageError}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-gutter-md left-gutter-md">
                  <span className="glass-badge-neutral inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-full font-label text-label-sm text-emerald-ink uppercase tracking-wider">
                    <span className="w-2 h-2 rounded-full bg-emerald live-dot-glow" aria-hidden="true" />
                    Curated Live Marketplaces
                  </span>
                </div>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-[40px] md:leading-[44px] text-graphite text-balance">
                One atelier pass for every live showcase.
              </h1>

              <ul className="flex flex-col gap-gutter-md">
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-forest-tint text-forest-ink shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-body text-body-md text-graphite-muted">
                    <strong className="font-semibold text-graphite">Attendees:</strong> Reserve limited drops and collect via QR.
                  </p>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-forest-tint text-forest-ink shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-body text-body-md text-graphite-muted">
                    <strong className="font-semibold text-graphite">Stall Vendors:</strong> Real-time inventory &amp; instant Razorpay settlement.
                  </p>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-forest-tint text-forest-ink shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-body text-body-md text-graphite-muted">
                    <strong className="font-semibold text-graphite">Organizers:</strong> Lineup verification, stall maps &amp; venue control.
                  </p>
                </li>
              </ul>
            </div>

            <p className="font-mono text-mono-sm text-graphite-muted pt-gutter-md border-t border-mist dark:border-pure-white/10">
              Encrypted verification • Instant QR pickup passes
            </p>
          </section>

          {/* Right Column: Frosted Auth Card */}
          <section
            aria-label="Sign In or Create Account"
            className="lg:col-span-7 glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col justify-center animate-fade-up"
          >
            <AuthExperience initialMode={initialMode} initialRole={initialRole} />
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
