/**
 * popup/popup.js
 *
 * Controls the extension popup UI.
 * Communicates with the background service worker via chrome.runtime.sendMessage().
 *
 * Why message passing instead of direct fetch?
 * - Content Security Policy in MV3 restricts what popups can do directly.
 * - The service worker owns auth tokens — popup just asks for them.
 * - Centralizing API calls in the background prevents duplicated auth logic.
 */

// ── DOM references ───────────────────────────────────────────────────────────
const viewLogin  = document.getElementById('view-login');
const viewMain   = document.getElementById('view-main');
const loginError = document.getElementById('login-error');
const saveSuccess = document.getElementById('save-success');
const saveError   = document.getElementById('save-error');

// ── Utility helpers ──────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const show = (el) => el.classList.remove('hidden');
const hide = (el) => el.classList.add('hidden');

function showError(el, msg)   { el.textContent = msg; show(el); }
function clearBanners()       { hide(saveSuccess); hide(saveError); hide(loginError); }

/** Send a message to the service worker and await the response */
function msg(action, payload = {}) {
  return new Promise(resolve => chrome.runtime.sendMessage({ action, payload }, resolve));
}

// ── Boot: check login state ──────────────────────────────────────────────────
(async () => {
  const { token, user } = await msg('GET_AUTH');

  if (token) {
    showMainView(user);
    detectPageInfo();
  } else {
    show(viewLogin);
  }
})();

// ── Login ────────────────────────────────────────────────────────────────────
$('btn-login').addEventListener('click', async () => {
  clearBanners();
  const email    = $('login-email').value.trim();
  const password = $('login-password').value;

  if (!email || !password) { showError(loginError, 'Please enter email and password'); return; }

  $('btn-login').textContent = 'Signing in…';
  $('btn-login').disabled    = true;

  const res = await msg('LOGIN', { email, password });

  $('btn-login').textContent = 'Sign In';
  $('btn-login').disabled    = false;

  if (res.error) { showError(loginError, res.error); return; }

  hide(viewLogin);
  showMainView(res.user);
  detectPageInfo();
});

// ── Logout ───────────────────────────────────────────────────────────────────
$('btn-logout').addEventListener('click', async () => {
  await msg('LOGOUT');
  hide(viewMain);
  show(viewLogin);
  $('login-email').value    = '';
  $('login-password').value = '';
});

// ── Show main view ────────────────────────────────────────────────────────────
function showMainView(user) {
  show(viewMain);
  hide(viewLogin);
}

// ── Detect current page info ──────────────────────────────────────────────────
/**
 * Ask the active tab's content script to extract job info.
 * If no content script is injected (non-ATS page), we fall back to tab title/URL parsing.
 */
async function detectPageInfo() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  const url  = tab.url  || '';
  const title = tab.title || '';

  // Try to ask content script first (if it's injected on this page)
  let info = null;
  try {
    info = await chrome.tabs.sendMessage(tab.id, { action: 'GET_JOB_INFO' });
  } catch (_) {
    // Content script not present on this page — use heuristics
  }

  if (info && info.company) {
    $('detected-company').textContent = info.company;
    $('detected-role').textContent    = info.role || '';
    $('save-company').value           = info.company;
    $('save-role').value              = info.role || '';

    // Show auto-fill section only on supported ATS pages
    $('autofill-status').textContent = `✅ ${info.platform} detected — auto-fill ready`;
  } else {
    // Heuristic: try to extract company from domain
    const domain  = url ? new URL(url).hostname.replace('www.', '') : '';
    const company = domain.split('.')[0];
    const role    = title.replace(/[\|\-–—].*/, '').trim(); // text before separator

    $('detected-company').textContent = company || 'Unknown site';
    $('detected-role').textContent    = '';
    $('save-company').value           = company || '';
    $('save-role').value              = role.length < 60 ? role : '';
    $('autofill-status').textContent  = '⚠️ Auto-fill only works on Greenhouse, Lever, or LinkedIn';
  }

  // Set job URL
  $('save-company').dataset.jobUrl = url;
}

// ── Save Application ─────────────────────────────────────────────────────────
$('btn-save').addEventListener('click', async () => {
  clearBanners();
  const company = $('save-company').value.trim();
  const role    = $('save-role').value.trim();
  const notes   = $('save-notes').value.trim();
  const job_url = $('save-company').dataset.jobUrl || '';

  if (!company) { showError(saveError, 'Company name is required'); return; }
  if (!role)    { showError(saveError, 'Role/title is required');    return; }

  $('btn-save').textContent = 'Saving…';
  $('btn-save').disabled    = true;

  const res = await msg('SAVE_APPLICATION', { company, role, job_url, notes });

  $('btn-save').textContent = '💾 Save Application';
  $('btn-save').disabled    = false;

  if (res.error) { showError(saveError, res.error); return; }

  show(saveSuccess);
  $('save-notes').value = '';
  setTimeout(() => hide(saveSuccess), 3000);
});

// ── Auto-fill ────────────────────────────────────────────────────────────────
$('btn-autofill').addEventListener('click', async () => {
  clearBanners();

  // 1. Fetch profile from service worker
  const profileRes = await msg('GET_PROFILE');
  if (profileRes.error) { showError(saveError, profileRes.error); return; }

  const profile = profileRes.profile;

  // 2. Get active tab and send fill command to content script
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  try {
    const result = await chrome.tabs.sendMessage(tab.id, {
      action: 'AUTOFILL',
      profile,
    });

    if (result?.filled > 0) {
      $('autofill-status').textContent = `✅ Filled ${result.filled} field(s) successfully`;
    } else {
      $('autofill-status').textContent = '⚠️ No fillable fields found on this page';
    }
  } catch (err) {
    showError(saveError, 'Auto-fill failed — make sure you are on a supported page');
  }
});

// ── Dashboard link ────────────────────────────────────────────────────────────
$('link-dashboard').addEventListener('click', async (e) => {
  e.preventDefault();
  // In dev mode, open localhost dashboard; in production, open the deployed Vercel URL
  const { dev_mode } = await chrome.storage.local.get('dev_mode');
  const url = dev_mode
    ? 'http://localhost:5173'
    : 'https://<your-dashboard>.vercel.app'; // ← replace with your Vercel URL after deploy
  chrome.tabs.create({ url });
});
