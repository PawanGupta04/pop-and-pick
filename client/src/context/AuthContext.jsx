import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY, getAuthToken } from '../services/api';
import { disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

const WORKSPACE_BY_ROLE = {
  attendee: { route: '/dashboard', label: 'Attendee Dashboard' },
  vendor: { route: '/vendor/dashboard', label: 'Vendor Operations' },
  organizer: { route: '/organizer/dashboard', label: 'Organizer Studio' },
  admin: { route: '/admin/dashboard', label: 'Admin Control Panel' },
};

function getStoredUser() {
  try {
    const token = getAuthToken();
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.role) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const name = rawUser.name || rawUser.fullName || rawUser.email || 'Account';
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  const meta = WORKSPACE_BY_ROLE[rawUser.role] || WORKSPACE_BY_ROLE.attendee;
  return {
    ...rawUser,
    name,
    shortName: rawUser.shortName || name,
    initials: rawUser.initials || initials || 'PP',
    workspaceRoute: meta.route,
    workspaceLabel: meta.label,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => normalizeUser(getStoredUser()));
  const [isLoading, setIsLoading] = useState(() => Boolean(getAuthToken()));
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('signin');

  const openAuthModal = useCallback((tab = 'signin') => {
    setAuthModalTab(tab === 'signup' ? 'signup' : 'signin');
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const persistSession = useCallback((token, rawUser) => {
    const normalized = normalizeUser(rawUser);
    try {
      if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
      if (normalized) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage errors
    }
    setUser(normalized);
    return normalized;
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    disconnectSocket();
    setUser(null);
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    api.auth
      .me()
      .then((res) => {
        if (!active) return;
        const me = res?.user || res;
        if (me && me.role) {
          persistSession(token, me);
        } else {
          logout();
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401 || err?.status === 403) {
          logout();
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [logout, persistSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('pop-pick:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('pop-pick:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = async (credentials) => {
    const res = await api.auth.login(credentials);
    if (res?.otpRequired) {
      return { otpRequired: true, challenge: res };
    }
    const token = res?.token || res?.accessToken;
    const authUser = res?.user;
    if (!token || !authUser) {
      throw new Error('Invalid authentication response from server.');
    }
    return { otpRequired: false, user: persistSession(token, authUser) };
  };

  const adminLogin = async (credentials) => {
    return api.auth.adminLogin(credentials);
  };

  const adminVerify = async (payload) => {
    const res = await api.auth.adminVerify(payload);
    const token = res?.token || res?.accessToken;
    const authUser = res?.user;
    if (!token || !authUser) {
      throw new Error('Invalid admin verification response from server.');
    }
    return persistSession(token, authUser);
  };

  const register = async ({ name, email, phone, password, role }) => {
    const res = await api.auth.register({ name, email, phone, password, role });
    if (res?.otpRequired) {
      return { otpRequired: true, challenge: res };
    }
    const token = res?.token || res?.accessToken;
    const authUser = res?.user;
    if (!token || !authUser) {
      throw new Error('Invalid registration response from server.');
    }
    return { otpRequired: false, user: persistSession(token, authUser) };
  };

  const verifyOtp = async (payload) => {
    const res = await api.auth.verifyOtp(payload);
    const token = res?.token || res?.accessToken;
    const authUser = res?.user;
    if (!token || !authUser) {
      throw new Error('Invalid OTP verification response from server.');
    }
    return persistSession(token, authUser);
  };

  const resendOtp = async (payload) => {
    return api.auth.resendOtp(payload);
  };

  const forgotPassword = async (payload) => {
    return api.auth.forgotPassword(payload);
  };

  const resetPassword = async (payload) => {
    const res = await api.auth.resetPassword(payload);
    if (res?.adminPortalRequired) {
      return { adminPortalRequired: true, message: res.message };
    }
    const token = res?.token || res?.accessToken;
    const authUser = res?.user;
    if (!token || !authUser) {
      throw new Error('Invalid password reset response from server.');
    }
    return { adminPortalRequired: false, user: persistSession(token, authUser) };
  };

  const getWorkspaceRoute = (roleKey) => {
    return (WORKSPACE_BY_ROLE[roleKey] || WORKSPACE_BY_ROLE.attendee).route;
  };

  const updateSessionUser = useCallback(
    (rawUser) => {
      if (!rawUser) return null;
      const token = getAuthToken();
      return persistSession(token, rawUser);
    },
    [persistSession]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && getAuthToken()),
        isLoading,
        login,
        adminLogin,
        adminVerify,
        register,
        verifyOtp,
        resendOtp,
        forgotPassword,
        resetPassword,
        logout,
        getWorkspaceRoute,
        updateSessionUser,
        isAuthModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
