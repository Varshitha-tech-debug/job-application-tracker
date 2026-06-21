/**
 * src/api/index.js
 *
 * Centralized API client using axios.
 * - Automatically attaches JWT from localStorage to every request
 * - Redirects to /login on 401 (token expired)
 * - All API calls go through this — never use fetch() directly in components
 */

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach token ──
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor: handle 401 globally ──
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ── Auth ──
export const register = (data) => api.post('/auth/register', data);
export const login    = (data) => api.post('/auth/login', data);

// ── Profile ──
export const getProfile    = ()     => api.get('/profile');
export const updateProfile = (data) => api.put('/profile', data);

// ── Applications ──
export const getApplications    = ()         => api.get('/applications');
export const getApplication     = (id)       => api.get(`/applications/${id}`);
export const createApplication  = (data)     => api.post('/applications', data);
export const updateApplication  = (id, data) => api.put(`/applications/${id}`, data);
export const deleteApplication  = (id)       => api.delete(`/applications/${id}`);

export default api;
