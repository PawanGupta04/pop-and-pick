const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export const TOKEN_STORAGE_KEY = 'pop-pick-token';
export const USER_STORAGE_KEY = 'pop-pick-user';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      `Unable to reach POP & PICK API (${API_BASE_URL}). Verify the backend server is running.`,
      0
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401) {
      try {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('pop-pick:unauthorized'));
    }
    const message =
      payload?.message || payload?.error || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return payload;
}

export const api = {
  auth: {
    register: (data) =>
      request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    login: (data) =>
      request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    adminLogin: (data) =>
      request('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    adminVerify: (data) =>
      request('/auth/admin/verify', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    sendOtp: (data) =>
      request('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    verifyOtp: (data) =>
      request('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    resendOtp: (data) =>
      request('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    forgotPassword: (data) =>
      request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    resetPassword: (data) =>
      request('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    me: () => request('/auth/me'),
  },

  events: {
    list: (params) => request(`/events${buildQuery(params)}`),
    getById: (eventId) => request(`/events/${encodeURIComponent(eventId)}`),
    create: (data) =>
      request('/events', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (eventId) =>
      request(`/events/${encodeURIComponent(eventId)}`, {
        method: 'DELETE',
      }),
    listReviews: (eventId) =>
      request(`/events/${encodeURIComponent(eventId)}/reviews`),
    addReview: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/reviews`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    deleteReview: (eventId, reviewId) =>
      request(`/events/${encodeURIComponent(eventId)}/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
      }),
    updatePin: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/pin`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    updateAutomation: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/automation`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    updateMedia: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/media`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    addPerformer: (eventId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/performers`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updatePerformer: (eventId, performerId, data) =>
      request(`/events/${encodeURIComponent(eventId)}/performers/${encodeURIComponent(performerId)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    deletePerformer: (eventId, performerId) =>
      request(`/events/${encodeURIComponent(eventId)}/performers/${encodeURIComponent(performerId)}`, {
        method: 'DELETE',
      }),
  },

  media: {
    getUploadAuth: () => request('/media/auth'),
  },

  booths: {
    listByEvent: (eventId, params) =>
      request(`/events/${encodeURIComponent(eventId)}/booths${buildQuery(params)}`),
    getById: (boothId) => request(`/booths/${encodeURIComponent(boothId)}`),
    getMine: () => request('/vendor/booth'),
    toggleAcceptingOrders: (boothId, acceptingOrders) =>
      request(`/booths/${encodeURIComponent(boothId)}/accepting`, {
        method: 'PATCH',
        body: JSON.stringify({ acceptingOrders }),
      }),
    toggleItemStock: (boothId, itemId, inStock) =>
      request(`/booths/${encodeURIComponent(boothId)}/items/${encodeURIComponent(itemId)}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ inStock }),
      }),
    addMenuItem: (boothId, data) =>
      request(`/booths/${encodeURIComponent(boothId)}/items`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateProduct: (productId, data) =>
      request(`/booths/products/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    deleteProduct: (productId) =>
      request(`/booths/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      }),
    updateProfile: (boothId, data) =>
      request(`/vendor/booth/${encodeURIComponent(boothId)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },

  vendor: {
    getBooth: () => request('/vendor/booth'),
    updateBooth: (boothId, data) =>
      request(`/vendor/booth/${encodeURIComponent(boothId)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    listApplications: () => request('/vendor/applications'),
    applyToEvent: (data) =>
      request('/applications', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  orders: {
    checkout: (data) =>
      request('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    verifyPayment: (data) =>
      request('/orders/verify-payment', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    create: (data) =>
      request('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getById: (orderId) => request(`/orders/${encodeURIComponent(orderId)}`),
    listMyOrders: () => request('/orders/me'),
    listByBooth: (boothId, params) =>
      request(`/booths/${encodeURIComponent(boothId)}/orders${buildQuery(params)}`),
    updateStatus: (orderId, status) =>
      request(`/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    verifyHandover: (data) =>
      request('/orders/verify-handover', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  organizer: {
    listEvents: () => request('/organizer/events'),
    listEventOrders: (eventId) =>
      request(`/organizer/events/${encodeURIComponent(eventId)}/orders`),
    createBooth: (eventId, data) =>
      request(`/organizer/events/${encodeURIComponent(eventId)}/booths`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    listApplications: (eventId, params) =>
      request(`/organizer/events/${encodeURIComponent(eventId)}/applications${buildQuery(params)}`),
    approveApplication: (applicationId, stallCode) =>
      request(`/organizer/applications/${encodeURIComponent(applicationId)}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ stallCode }),
      }),
    declineApplication: (applicationId) =>
      request(`/organizer/applications/${encodeURIComponent(applicationId)}/decline`, {
        method: 'PATCH',
      }),
  },

  users: {
    getProfile: () => request('/users/profile'),
    updateProfile: (data) =>
      request('/users/profile', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    updatePassword: (data) =>
      request('/users/password', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    addAddress: (data) =>
      request('/users/addresses', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateAddress: (addressId, data) =>
      request(`/users/addresses/${encodeURIComponent(addressId)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    deleteAddress: (addressId) =>
      request(`/users/addresses/${encodeURIComponent(addressId)}`, {
        method: 'DELETE',
      }),
    toggleWishlist: (data) =>
      request('/users/wishlist', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    removeWishlist: (itemId) =>
      request(`/users/wishlist/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      }),
    requestOrganizerAccess: (data) =>
      request('/users/organizer-request', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  admin: {
    getOverview: () => request('/admin/overview'),
    listQueue: (params) => request(`/admin/queue${buildQuery(params)}`),
    listEvents: () => request('/admin/events'),
    toggleEventFeature: (eventId, featured) =>
      request(`/admin/events/${encodeURIComponent(eventId)}/feature`, {
        method: 'PATCH',
        body: JSON.stringify({ featured }),
      }),
    deleteEvent: (eventId) =>
      request(`/admin/events/${encodeURIComponent(eventId)}`, {
        method: 'DELETE',
      }),
    listUsers: () => request('/admin/users'),
    updateUserRole: (userId, role) =>
      request(`/admin/users/${encodeURIComponent(userId)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    updateUserStatus: (userId, isSuspended) =>
      request(`/admin/users/${encodeURIComponent(userId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuspended }),
      }),
    listBooths: () => request('/admin/booths'),
    deleteBooth: (boothId) =>
      request(`/admin/booths/${encodeURIComponent(boothId)}`, {
        method: 'DELETE',
      }),
    listReviews: () => request('/admin/reviews'),
    deleteReview: (reviewId) =>
      request(`/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
      }),
    listOrders: () => request('/admin/orders'),
    approveEvent: (eventId) =>
      request(`/admin/events/${encodeURIComponent(eventId)}/approve`, {
        method: 'PATCH',
      }),
    requestEventChanges: (eventId, reason) =>
      request(`/admin/events/${encodeURIComponent(eventId)}/request-changes`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
    verifyOrganizer: (organizerId) =>
      request(`/admin/organizers/${encodeURIComponent(organizerId)}/verify`, {
        method: 'PATCH',
      }),
    rejectOrganizer: (organizerId) =>
      request(`/admin/organizers/${encodeURIComponent(organizerId)}/reject`, {
        method: 'PATCH',
      }),
    clearVendorFlag: (vendorId) =>
      request(`/admin/vendors/${encodeURIComponent(vendorId)}/clear-flag`, {
        method: 'PATCH',
      }),
    updateMonetization: (data) =>
      request('/admin/monetization', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    updatePolicies: (data) =>
      request('/admin/policies', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },
};

export default api;
