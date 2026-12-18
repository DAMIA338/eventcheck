import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const COLD_START_THRESHOLD_MS = 3000;
const TOKEN_STORAGE_KEY = 'eventcheck_token';

// Track active requests that exceeded 3s so the ColdStartBanner stays accurate across concurrent calls.
const pendingTimers = new Map();
const slowRequests = new Set();
const coldStartListeners = new Set();
let requestSequence = 0;

function notifyColdStartListeners() {
  const isColdStarting = slowRequests.size > 0;
  coldStartListeners.forEach((listener) => listener(isColdStarting));
}

export function subscribeColdStart(listener) {
  coldStartListeners.add(listener);
  listener(slowRequests.size > 0);
  return () => {
    coldStartListeners.delete(listener);
  };
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const reqId = ++requestSequence;
    config.metadata = { reqId };

    const timer = window.setTimeout(() => {
      slowRequests.add(reqId);
      notifyColdStartListeners();
    }, COLD_START_THRESHOLD_MS);
    pendingTimers.set(reqId, timer);

    return config;
  },
  (error) => Promise.reject(error)
);

function clearRequestTracking(config) {
  const reqId = config?.metadata?.reqId;
  if (!reqId) return;

  const timer = pendingTimers.get(reqId);
  if (timer) {
    window.clearTimeout(timer);
    pendingTimers.delete(reqId);
  }

  if (slowRequests.delete(reqId)) {
    notifyColdStartListeners();
  }
}

api.interceptors.response.use(
  (response) => {
    clearRequestTracking(response.config);
    return response;
  },
  (error) => {
    clearRequestTracking(error.config);
    return Promise.reject(error);
  }
);

export function extractApiError(error, fallback = 'Une erreur est survenue.') {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item.msg || JSON.stringify(item)).join(' • ');
  }
  return error?.message || fallback;
}

export default api;
