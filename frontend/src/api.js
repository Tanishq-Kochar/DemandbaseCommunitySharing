const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const TOKEN_KEY = 'campusshare_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}

export const api = {
  // Auth
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request('/auth/me'),
  getDemoUsers: () => request('/auth/demo-users'),

  // Items
  getItems: ({ search = '', category = 'All', availableOnly = false } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category && category !== 'All') params.set('category', category);
    if (availableOnly) params.set('availableOnly', 'true');
    const qs = params.toString();
    return request(`/items${qs ? `?${qs}` : ''}`);
  },
  createItem: (payload) =>
    request('/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateItem: (id, payload) =>
    request(`/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteItem: (id) =>
    request(`/items/${id}`, {
      method: 'DELETE',
    }),

  // Borrow Requests
  createRequest: (payload) =>
    request('/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getIncomingRequests: () => request('/requests/incoming'),
  getOutgoingRequests: () => request('/requests/outgoing'),
  updateRequestStatus: (id, status) =>
    request(`/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateRequestDates: (id, { start_date, end_date }) =>
    request(`/requests/${id}/dates`, {
      method: 'PATCH',
      body: JSON.stringify({ start_date, end_date }),
    }),
  getRequestMessages: (id) => request(`/requests/${id}/messages`),
  sendRequestMessage: (id, message) =>
    request(`/requests/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // User stats
  getUserStats: (userId) => request(`/users/${userId}/stats`),
};
