/**
 * background/service_worker.js
 *
 * Manifest V3 Service Worker — the extension's "brain".
 * Handles:
 *   1. Auth token storage and retrieval (chrome.storage.local)
 *   2. API calls on behalf of popup (avoids CORS issues from content scripts)
 *   3. Relaying profile data to content scripts for auto-fill
 *
 * Why a service worker instead of a background page?
 * MV3 requires service workers — they're event-driven and terminate when idle.
 * This means we CAN'T keep state in JS variables; we use chrome.storage.local.
 */

// Production API URL — update this after deploying to Render.
// For local development, open the extension popup and it auto-detects localhost.
const PROD_API_BASE = 'https://job-tracker-api.onrender.com';
const DEV_API_BASE  = 'http://localhost:5000';

/** Get the API base URL — honours a developer override stored in extension storage */
async function getApiBase() {
  const { dev_mode } = await chrome.storage.local.get('dev_mode');
  return dev_mode ? DEV_API_BASE : PROD_API_BASE;
}

// ─── Message Router ──────────────────────────────────────────────────────────
// All popup and content script messages come here.
// Each message has an `action` field that routes it to the right handler.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'LOGIN':
      handleLogin(message.payload).then(sendResponse);
      break;
    case 'LOGOUT':
      handleLogout().then(sendResponse);
      break;
    case 'GET_AUTH':
      getAuth().then(sendResponse);
      break;
    case 'SAVE_APPLICATION':
      handleSaveApplication(message.payload).then(sendResponse);
      break;
    case 'GET_PROFILE':
      handleGetProfile().then(sendResponse);
      break;
    default:
      sendResponse({ error: 'Unknown action: ' + message.action });
  }
  // Return true to keep the message channel open for async responses
  return true;
});

// ─── Handlers ────────────────────────────────────────────────────────────────

async function handleLogin({ email, password }) {
  const apiBase = await getApiBase();
  try {
    const res = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Login failed' };

    // Store token in chrome.storage.local — persists across sessions
    await chrome.storage.local.set({ token: data.token, user: data.user });
    return { success: true, user: data.user };
  } catch (err) {
    return { error: 'Cannot reach server. Is it running?' };
  }
}

async function handleLogout() {
  await chrome.storage.local.remove(['token', 'user']);
  return { success: true };
}

async function getAuth() {
  const { token, user } = await chrome.storage.local.get(['token', 'user']);
  return { token: token || null, user: user || null };
}

async function handleSaveApplication({ company, role, job_url, notes }) {
  const apiBase = await getApiBase();
  const { token } = await chrome.storage.local.get('token');
  if (!token) return { error: 'Not logged in' };

  try {
    const res = await fetch(`${apiBase}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ company, role, job_url, notes }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Save failed' };
    return { success: true, application: data.application };
  } catch (err) {
    return { error: 'Cannot reach server. Is it running?' };
  }
}

async function handleGetProfile() {
  const apiBase = await getApiBase();
  const { token } = await chrome.storage.local.get('token');
  if (!token) return { error: 'Not logged in' };

  try {
    const res = await fetch(`${apiBase}/profile`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Failed to load profile' };
    return { success: true, profile: data.profile };
  } catch (err) {
    return { error: 'Cannot reach server.' };
  }
}
