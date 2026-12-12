import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import InfoModal from './InfoModal';

export default function Navbar({ activeSection, onSectionClick, ordersCountBadge }) {
  const { isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout, getWorkspaceRoute, openAuthModal } = useAuth();
  const { totalItems, openDrawer } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 84, right: 24 });
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  const triggerBtnRef = useRef(null);
  const portalMenuRef = useRef(null);

  const path = location.pathname;
  const isAuthPage = path === '/auth';
  const isDiscoverPage = path === '/discover';
  const isEventDetails = path.startsWith('/events/');
  const isBoothPage = path.startsWith('/booths/');
  const isOrderPage = path.startsWith('/orders/');
  const isVendorPortal = path.startsWith('/vendor/');
  const isOrganizerHub = path.startsWith('/organizer/');
  const isAdminPortal = path.startsWith('/admin/');

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.hash, location.search]);

  useEffect(() => {
    const updatePosition = () => {
      if (!triggerBtnRef.current) return;
      const rect = triggerBtnRef.current.getBoundingClientRect();
      setMenuPosition({
        top: Math.round(rect.bottom + 12),
        right: Math.max(16, Math.round(window.innerWidth - rect.right)),
      });
    };

    if (userMenuOpen) {
      updatePosition();
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
    }

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (
        triggerBtnRef.current?.contains(e.target) ||
        portalMenuRef.current?.contains(e.target)
      ) {
        return;
      }
      setUserMenuOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  let breadcrumb = null;
  if (isDiscoverPage) {
    breadcrumb = { label: 'Gallery Home', to: '/' };
  } else if (isEventDetails || isAuthPage) {
    breadcrumb = { label: 'All Events', to: '/' };
  } else if (isBoothPage || isOrderPage) {
    breadcrumb = { label: 'Events', to: '/discover' };
  }

  let portalBadge = null;
  if (isVendorPortal) {
    portalBadge = { label: 'VENDOR ATELIER' };
  } else if (isOrganizerHub) {
    portalBadge = { label: 'ORGANIZER STUDIO' };
  } else if (isAdminPortal) {
    portalBadge = { label: 'ADMIN CONTROL' };
  }

  let centerLinks = [
    { label: 'Discover', to: '/discover', active: isDiscoverPage || isEventDetails },
    { label: 'Categories', to: '/#categories', active: false },
    { label: 'How It Works', to: '/#how-it-works', active: false },
  ];

  if (isAuthenticated && user?.role === 'attendee' && !isAuthPage) {
    centerLinks = [
      { label: 'Discover', to: '/discover', active: isDiscoverPage || isEventDetails },
      {
        label: 'My Passes & Orders',
        to: '/dashboard?tab=orders',
        active: path === '/dashboard' && (!location.search || location.search.includes('orders')),
      },
      {
        label: 'Saved',
        to: '/dashboard?tab=wishlist',
        active: path === '/dashboard' && location.search.includes('wishlist'),
      },
      {
        label: 'Profile',
        to: '/dashboard?tab=profile',
        active: path === '/dashboard' && location.search.includes('profile'),
      },
    ];
  } else if (isAuthenticated && user?.role === 'vendor' && !isVendorPortal && !isAuthPage) {
    centerLinks = [
      { label: 'Discover', to: '/discover', active: isDiscoverPage || isEventDetails },
      { label: 'Vendor Dashboard', to: '/vendor/dashboard', active: false },
    ];
  } else if (isAuthenticated && user?.role === 'organizer' && !isOrganizerHub && !isAuthPage) {
    centerLinks = [
      { label: 'Discover', to: '/discover', active: isDiscoverPage || isEventDetails },
      { label: 'Organizer Studio', to: '/organizer/dashboard', active: false },
    ];
  } else if (
    isAuthenticated &&
    user?.role === 'admin' &&
    user?.email?.toLowerCase() === 'pawanprasadgupta821@gmail.com' &&
    !isAdminPortal &&
    !isAuthPage
  ) {
    centerLinks = [
      { label: 'Discover', to: '/discover', active: isDiscoverPage || isEventDetails },
      { label: 'Admin Console', to: '/admin/dashboard', active: false },
    ];
  }

  if (isVendorPortal) {
    centerLinks = [
      {
        label: `Orders Queue (${ordersCountBadge ?? 0})`,
        href: '#live-orders',
        id: 'live-orders',
        active: (activeSection || 'live-orders') === 'live-orders',
      },
      { label: 'Menu & Stock', href: '#stock-panel', id: 'stock-panel', active: activeSection === 'stock-panel' },
      { label: 'Booth Profile', href: '#booth-profile', id: 'booth-profile', active: activeSection === 'booth-profile' },
      { label: 'Apply to Events', href: '#apply-events', id: 'apply-events', active: activeSection === 'apply-events' },
      { label: 'Earnings', href: '#earnings', id: 'earnings', active: activeSection === 'earnings' },
    ];
  } else if (isOrganizerHub) {
    centerLinks = [
      {
        label: 'My Events',
        href: '#event-overview',
        id: 'event-overview',
        active: (activeSection || 'event-overview') === 'event-overview',
      },
      {
        label: `Booth Applications (${ordersCountBadge ?? 0})`,
        href: '#applications-queue',
        id: 'applications-queue',
        active: activeSection === 'applications-queue',
      },
      {
        label: 'Pass & Footfall Stats',
        href: '#footfall-stats',
        id: 'footfall-stats',
        active: activeSection === 'footfall-stats',
      },
    ];
  } else if (isAdminPortal) {
    centerLinks = [
      {
        label: 'All Events',
        href: '#admin-console',
        id: 'events',
        active: (activeSection || 'events') === 'events',
      },
      {
        label: 'All Users',
        href: '#admin-console',
        id: 'users',
        active: activeSection === 'users',
      },
      {
        label: 'Vendor Booths',
        href: '#admin-console',
        id: 'booths',
        active: activeSection === 'booths',
      },
      {
        label: 'Orders & Revenue',
        href: '#admin-console',
        id: 'orders',
        active: activeSection === 'orders',
      },
    ];
  }

  const handleWorkspaceLinkClick = (e, link) => {
    if (link.href && onSectionClick) {
      e.preventDefault();
      onSectionClick(link.id);
      const target = document.querySelector(link.href);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
      setMobileOpen(false);
    }
  };

  const dropdownPortal =
    userMenuOpen && isAuthenticated && user
      ? createPortal(
          <div
            ref={portalMenuRef}
            role="menu"
            style={{
              position: 'fixed',
              top: `${menuPosition.top}px`,
              right: `${menuPosition.right}px`,
              zIndex: 9999,
              background: 'rgba(14, 16, 22, 0.95)',
              backdropFilter: 'blur(28px) saturate(180%)',
              WebkitBackdropFilter: 'blur(28px) saturate(180%)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
            }}
            className="w-72 rounded-2xl p-2 flex flex-col gap-1 animate-fade-up"
          >
            <div className="px-3 py-2.5 border-b border-white/15 mb-1 flex items-center gap-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-9 h-9 rounded-full object-cover border border-[#E8C99B]/50 shrink-0"
                />
              ) : (
                <span className="btn-champagne inline-flex items-center justify-center w-9 h-9 rounded-full font-label text-label-sm shrink-0">
                  {user.initials}
                </span>
              )}
              <div className="min-w-0">
                <p className="font-title text-title-md text-[#F7F5F0] truncate">{user.name}</p>
                <p className="font-mono text-[11px] text-[#E8C99B] uppercase tracking-wider">
                  Role: {user.role}
                </p>
              </div>
            </div>

            {user.role === 'admin' &&
              user.email?.toLowerCase() === 'pawanprasadgupta821@gmail.com' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/admin/dashboard');
                }}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] bg-[#E8C99B]/15 border border-[#E8C99B]/35 hover:bg-[#E8C99B]/25 transition-colors mb-1"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                  <span>Admin Control Panel</span>
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#E8C99B]/20 text-[#E8C99B]">
                  Admin
                </span>
              </button>
            )}

            {user.role === 'attendee' && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/discover');
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                  <span>Discover (Map + Events)</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/dashboard?tab=orders');
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
                >
                  <QrCode className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                  <span>My Passes &amp; Orders</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/dashboard?tab=wishlist');
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                  <span>Saved</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/dashboard?tab=profile');
                  }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                  <span>Profile</span>
                </button>
              </>
            )}

            {user.role === 'vendor' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/vendor/dashboard');
                }}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
              >
                <Store className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                <span>Vendor Operations</span>
              </button>
            )}

            {user.role === 'organizer' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/organizer/dashboard');
                }}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                <span>Organizer Studio</span>
              </button>
            )}

            {user.role !== 'attendee' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/discover');
                }}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#F7F5F0] hover:bg-white/10 transition-colors"
              >
                <QrCode className="w-4 h-4 text-[#E8C99B] shrink-0" aria-hidden="true" />
                <span>Explore Events</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                logout();
                setUserMenuOpen(false);
                navigate('/');
              }}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left font-label text-label-md text-[#FF6B6B] hover:bg-white/10 transition-colors border-t border-white/15 mt-1 pt-2.5"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="sticky top-4 z-40 page-section pointer-events-none">
        <header className="max-w-7xl mx-auto glass-panel rounded-2xl pointer-events-auto">
          <nav
            aria-label="Primary Navigation"
            className="px-3 sm:px-gutter-md md:px-gutter-lg h-16 flex items-center justify-between gap-2 sm:gap-gutter-md"
          >
            {/* Left: Editorial Serif Wordmark + Breadcrumb / Portal Pill */}
            <div className="flex items-center gap-2 sm:gap-gutter-sm md:gap-gutter-md min-w-0">
              <Link
                to="/"
                className="inline-flex items-center gap-2 sm:gap-2.5 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest rounded-lg py-1"
              >
                <span className="btn-champagne inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl shrink-0">
                  <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-[18px] sm:text-[22px] font-semibold tracking-wide text-graphite whitespace-nowrap">
                  POP &amp; PICK
                </span>
              </Link>

              {portalBadge && (
                <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full glass-badge-neutral font-mono text-[11px] uppercase tracking-widest text-forest-ink shrink-0">
                  {portalBadge.label}
                </span>
              )}

              {breadcrumb && (
                <>
                  <span className="hidden sm:inline-block h-4 w-px bg-mist dark:bg-pure-white/15 shrink-0" aria-hidden="true" />
                  <Link
                    to={breadcrumb.to}
                    className="hidden sm:inline-flex items-center gap-1.5 font-label text-label-md text-graphite-muted hover:text-forest-ink transition-colors truncate"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{breadcrumb.label}</span>
                  </Link>
                </>
              )}
            </div>

            {/* Center Minimal Category Navigation */}
            {!isAuthPage && (
              <ul className="hidden lg:flex items-center gap-gutter-md xl:gap-gutter-lg">
                {centerLinks.map((link) => (
                  <li key={link.label} className="shrink-0">
                    {link.to ? (
                      <Link
                        to={link.to}
                        aria-current={link.active ? 'page' : undefined}
                        className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-all ${
                          link.active
                            ? 'bg-pure-white/[0.10] text-forest-ink border border-pure-white/15'
                            : 'text-graphite-muted hover:text-graphite'
                        }`}
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        onClick={(e) => handleWorkspaceLinkClick(e, link)}
                        aria-current={link.active ? 'page' : undefined}
                        className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-all ${
                          link.active
                            ? 'bg-pure-white/[0.10] text-forest-ink border border-pure-white/15'
                            : 'text-graphite-muted hover:text-graphite'
                        }`}
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!isAuthPage && !isVendorPortal && !isOrganizerHub && !isAdminPortal && (
                <button
                  type="button"
                  onClick={() => navigate('/discover')}
                  aria-label="Search live events and booths"
                  className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full glass-badge-neutral text-graphite-muted hover:text-graphite hover:border-forest transition-colors"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                aria-pressed={isDark}
                className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full glass-badge-neutral text-graphite-muted hover:text-graphite hover:border-forest transition-colors"
              >
                {isDark ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {isAuthPage ? (
                <button
                  type="button"
                  onClick={() => setHelpModalOpen(true)}
                  className="font-label text-label-md text-graphite-muted hover:text-forest-ink transition-colors px-gutter-sm"
                >
                  Support
                </button>
              ) : (
                <>
                  {!isVendorPortal && !isOrganizerHub && !isAdminPortal && !isOrderPage && (
                    <button
                      type="button"
                      onClick={openDrawer}
                      className="relative inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-full glass-badge-neutral text-graphite hover:border-forest transition-colors"
                      aria-label={`Open shopping bag (${totalItems} items)`}
                    >
                      <ShoppingBag className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />
                      <span className="font-mono text-mono-sm tabular-nums">{totalItems}</span>
                    </button>
                  )}

                  {isAuthenticated && user ? (
                    <button
                      ref={triggerBtnRef}
                      type="button"
                      onClick={() => setUserMenuOpen((v) => !v)}
                      aria-expanded={userMenuOpen}
                      aria-haspopup="menu"
                      className="hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3.5 h-10 rounded-full glass-badge-neutral text-graphite hover:border-forest transition-colors"
                    >
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-7 h-7 rounded-full object-cover border border-forest/50"
                        />
                      ) : (
                        <span className="btn-champagne inline-flex items-center justify-center w-7 h-7 rounded-full font-label text-label-sm">
                          {user.initials}
                        </span>
                      )}
                      <span className="font-label text-label-md max-w-[140px] truncate">
                        {user.shortName}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-graphite-muted" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAuthModal('signin')}
                      className="btn-champagne hidden sm:inline-flex items-center justify-center px-5 h-10 rounded-full text-label-md"
                    >
                      Sign In
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    aria-label="Open navigation menu"
                    aria-expanded={mobileOpen}
                    className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full glass-badge-neutral text-graphite hover:border-forest transition-colors"
                  >
                    <Menu className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </nav>
        </header>
      </div>

      {dropdownPortal}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && !isAuthPage && (
        <div role="dialog" aria-modal="true" aria-label="Mobile Navigation" className="fixed inset-0 z-[9998]">
          <div
            className="fixed inset-0 bg-[#0B0C10]/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            style={{
              background: 'rgba(14, 16, 22, 0.96)',
              backdropFilter: 'blur(28px) saturate(180%)',
              borderLeft: '1px solid rgba(255, 255, 255, 0.16)',
            }}
            className="fixed top-0 right-0 h-full w-full sm:w-80 max-w-full p-5 sm:p-gutter-lg flex flex-col justify-between z-10 overflow-y-auto"
          >
            <div className="flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-semibold text-[#F7F5F0]">
                  {portalBadge ? portalBadge.label : 'POP & PICK'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-white/20 text-[#F7F5F0]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Mobile links" className="flex flex-col gap-1.5">
                {breadcrumb && (
                  <Link
                    to={breadcrumb.to}
                    className="min-h-[44px] flex items-center px-4 py-2.5 rounded-xl bg-white/10 font-label text-label-lg text-[#E8C99B]"
                  >
                    ← {breadcrumb.label}
                  </Link>
                )}

                {centerLinks.map((link) =>
                  link.to ? (
                    <Link
                      key={link.label}
                      to={link.to}
                      className="min-h-[44px] flex items-center px-4 py-2.5 rounded-xl font-label text-label-lg text-[#F7F5F0] hover:bg-white/10"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      key={link.label}
                      href={link.href}
                      onClick={(e) => handleWorkspaceLinkClick(e, link)}
                      className="min-h-[44px] flex items-center px-4 py-2.5 rounded-xl font-label text-label-lg text-[#F7F5F0] hover:bg-white/10"
                    >
                      {link.label}
                    </a>
                  )
                )}
              </nav>
            </div>

            <div className="flex flex-col gap-gutter-sm pt-gutter-lg border-t border-white/15">
              {isAuthenticated && user ? (
                <>
                  <div className="px-2 py-1">
                    <p className="font-title text-title-md text-[#F7F5F0]">{user.name}</p>
                    <p className="font-mono text-mono-sm text-[#E8C99B] uppercase">
                      Signed in as {user.role}
                    </p>
                  </div>
                  {user.role === 'admin' &&
                    user.email?.toLowerCase() === 'pawanprasadgupta821@gmail.com' && (
                    <Link
                      to="/admin/dashboard"
                      className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
                    >
                      Admin Control Panel
                    </Link>
                  )}
                  {user.role === 'attendee' && (
                    <Link
                      to="/dashboard"
                      className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
                    >
                      Attendee Dashboard
                    </Link>
                  )}
                  {user.role === 'vendor' && (
                    <Link
                      to="/vendor/dashboard"
                      className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
                    >
                      Vendor Operations
                    </Link>
                  )}
                  {user.role === 'organizer' && (
                    <Link
                      to="/organizer/dashboard"
                      className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
                    >
                      Organizer Studio
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                      navigate('/');
                    }}
                    className="inline-flex items-center justify-center w-full h-11 rounded-full bg-white/10 font-label text-label-lg text-[#FF6B6B]"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal('signin');
                  }}
                  className="btn-champagne inline-flex items-center justify-center w-full h-11 rounded-full text-label-lg"
                >
                  Sign In / Join
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      <InfoModal
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        eyebrow="POP & PICK Support"
        title="Pickup & Account Help"
        description="Need help accessing an Express QR Pickup Pass or verifying your Partner KYC? Contact support@popandpick.in."
      />
    </>
  );
}
