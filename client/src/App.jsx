import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { LocationProvider } from './context/LocationContext';

import HomePage from './pages/HomePage';
import MapDiscoveryPage from './pages/MapDiscoveryPage';
import EventDetailsPage from './pages/EventDetailsPage';
import BoothMenuPage from './pages/BoothMenuPage';
import PickupPassPage from './pages/PickupPassPage';
import AuthPage from './pages/AuthPage';
import AttendeeDashboardPage from './pages/AttendeeDashboardPage';
import VendorDashboardPage from './pages/VendorDashboardPage';
import OrganizerHubPage from './pages/OrganizerHubPage';
import AdminPortalPage from './pages/AdminPortalPage';
import AdminLoginPage from './pages/AdminLoginPage';
import ProtectedRoute from './components/ProtectedRoute';
import AuthModal from './components/AuthModal';
import CartDrawer from './components/CartDrawer';
import LocationFallbackToast from './components/LocationFallbackToast';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

function GalleryAmbientOrbs() {
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {/* Champagne Gold Ambient Orb */}
      <div
        className="animate-orb-slow absolute -top-36 -right-28 w-[600px] h-[600px] rounded-full blur-3xl opacity-45 dark:opacity-100"
        style={{
          background:
            'radial-gradient(circle, rgba(232, 201, 155, 0.20) 0%, rgba(232, 201, 155, 0) 68%)',
        }}
      />
      {/* Iridescent Rose-Quartz Ambient Orb */}
      <div
        className="animate-orb-reverse absolute top-[35%] -left-40 w-[560px] h-[560px] rounded-full blur-3xl opacity-40 dark:opacity-100"
        style={{
          background:
            'radial-gradient(circle, rgba(217, 155, 130, 0.16) 0%, rgba(217, 155, 130, 0) 68%)',
        }}
      />
      {/* Muted Sapphire Depth Orb */}
      <div
        className="animate-orb-slow absolute -bottom-44 right-[15%] w-[620px] h-[620px] rounded-full blur-3xl opacity-35 dark:opacity-100"
        style={{
          background:
            'radial-gradient(circle, rgba(74, 111, 165, 0.22) 0%, rgba(74, 111, 165, 0) 70%)',
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <ScrollToTop />
          <div className="relative min-h-screen">
            <GalleryAmbientOrbs />
            <div className="relative z-10">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/discover" element={<MapDiscoveryPage />} />
                <Route path="/events/:eventId" element={<EventDetailsPage />} />
                <Route path="/booths/:boothId" element={<BoothMenuPage />} />
                <Route
                  path="/orders/:orderId"
                  element={
                    <ProtectedRoute>
                      <PickupPassPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/auth" element={<AuthPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['attendee']}>
                      <AttendeeDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/vendor/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['vendor']}>
                      <VendorDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/organizer/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['organizer']}>
                      <OrganizerHubPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/organizer/hub"
                  element={<Navigate to="/organizer/dashboard" replace />}
                />
                <Route path="/admin" element={<AdminLoginPage />} />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute
                      allowedRoles={['admin']}
                      allowedEmails={['pawanprasadgupta821@gmail.com']}
                    >
                      <AdminPortalPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/oversight"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <AuthModal />
            <CartDrawer />
            <LocationFallbackToast />
          </div>
        </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
