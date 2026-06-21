/**
 * content/autofill.js
 *
 * Content script injected on Greenhouse, Lever, and LinkedIn job pages.
 *
 * Responsibilities:
 *   1. Extract job info from the current page (company, role, platform)
 *   2. Fill form fields with profile data when triggered by popup
 *
 * How field matching works:
 *   Each ATS renders fields differently. We use a priority system:
 *     a) Platform-specific selectors (most reliable — exact CSS selectors)
 *     b) Label-text matching (find <label> whose text contains our keyword)
 *     c) Attribute fuzzy match (name/id/placeholder contains our keyword)
 *
 * This layered approach means we don't break when ATS vendors tweak their CSS,
 * and we handle new field types automatically via the attribute fallback.
 */

// ── Platform Detection ────────────────────────────────────────────────────────

const PLATFORM = detectPlatform();

function detectPlatform() {
  const host = window.location.hostname;
  if (host.includes('greenhouse.io'))  return 'Greenhouse';
  if (host.includes('lever.co'))       return 'Lever';
  if (host.includes('linkedin.com'))   return 'LinkedIn';
  return 'Unknown';
}

// ── Job Info Extraction ────────────────────────────────────────────────────────
/**
 * Extract company + role from the current ATS page.
 * Each ATS has different DOM structure — we try specific selectors first,
 * fall back to generic <h1> / <title> parsing.
 */
function extractJobInfo() {
  const info = { platform: PLATFORM, company: '', role: '' };

  if (PLATFORM === 'Greenhouse') {
    info.company = document.querySelector('#header .company-name')?.textContent?.trim()
                || document.querySelector('.company-name')?.textContent?.trim()
                || '';
    info.role    = document.querySelector('#header .app-title')?.textContent?.trim()
                || document.querySelector('h1.app-title')?.textContent?.trim()
                || document.title.split(' - ')[0]?.trim()
                || '';
  }

  if (PLATFORM === 'Lever') {
    // Lever: "Role at Company" in the h2
    const heading = document.querySelector('.posting-headline h2')?.textContent?.trim()
                 || document.querySelector('h2.posting-categories')?.textContent?.trim()
                 || '';
    // Try to parse "Role at Company"
    const atIdx = heading.lastIndexOf(' at ');
    if (atIdx > -1) {
      info.role    = heading.slice(0, atIdx).trim();
      info.company = heading.slice(atIdx + 4).trim();
    } else {
      info.role = heading || document.title.split(' - ')[0]?.trim() || '';
      info.company = document.querySelector('.posting-headline h3')?.textContent?.trim() || '';
    }
  }

  if (PLATFORM === 'LinkedIn') {
    info.company = document.querySelector('.job-details-jobs-unified-top-card__company-name a')?.textContent?.trim()
                || document.querySelector('.topcard__org-name-link')?.textContent?.trim()
                || '';
    info.role    = document.querySelector('.job-details-jobs-unified-top-card__job-title h1')?.textContent?.trim()
                || document.querySelector('.topcard__title')?.textContent?.trim()
                || '';
  }

  // Final fallback: parse title "Role | Company" or "Role - Company"
  if (!info.company || !info.role) {
    const parts = document.title.split(/[\|\-–—]/);
    if (parts.length >= 2) {
      info.role    = info.role    || parts[0].trim();
      info.company = info.company || parts[1].trim();
    }
  }

  return info;
}

// ── Field Filling ──────────────────────────────────────────────────────────────
/**
 * Field map: keys are profile fields, values are arrays of search terms.
 * We search for these terms in label text, input name/id/placeholder attributes.
 *
 * Order matters — more specific terms first.
 */
const FIELD_MAP = {
  first_name:   ['first name', 'first-name', 'firstname', 'given name', 'fname'],
  last_name:    ['last name',  'last-name',  'lastname',  'family name', 'surname', 'lname'],
  phone:        ['phone', 'mobile', 'telephone', 'cell'],
  linkedin_url: ['linkedin', 'linkedin url', 'linkedin profile'],
  resume_url:   ['resume url', 'portfolio', 'website', 'personal site'],
  email:        ['email', 'e-mail'],
};

/**
 * Get value for a profile key.
 * Supports top-level profile fields AND common_answers (key-value store).
 */
function getProfileValue(profile, fieldKey) {
  // Direct fields
  if (profile[fieldKey] != null) return profile[fieldKey];
  // Derived: full_name
  if (fieldKey === 'full_name') {
    return [profile.first_name, profile.last_name].filter(Boolean).join(' ');
  }
  // common_answers (e.g. "why_cs", "biggest_strength")
  if (profile.common_answers && profile.common_answers[fieldKey]) {
    return profile.common_answers[fieldKey];
  }
  return null;
}

/**
 * Find a form field element by matching label text or input attributes.
 * Returns the input/textarea element or null.
 */
function findFieldByTerms(terms) {
  // 1. Search by label text
  const labels = document.querySelectorAll('label');
  for (const label of labels) {
    const text = label.textContent.toLowerCase().trim();
    if (terms.some(t => text.includes(t))) {
      // label[for] → find the input it references
      if (label.htmlFor) {
        const el = document.getElementById(label.htmlFor);
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
          return el;
        }
      }
      // Label wraps input
      const nested = label.querySelector('input, textarea, select');
      if (nested) return nested;
    }
  }

  // 2. Search by input name/id/placeholder attributes
  const inputs = document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=file]), textarea');
  for (const input of inputs) {
    const attrs = [
      (input.name        || '').toLowerCase(),
      (input.id          || '').toLowerCase(),
      (input.placeholder || '').toLowerCase(),
      (input.getAttribute('aria-label') || '').toLowerCase(),
    ].join(' ');

    if (terms.some(t => attrs.includes(t))) return input;
  }

  return null;
}

/**
 * Fill a DOM input with a value, triggering React/Vue/Angular's synthetic events.
 * Simply setting .value = x is NOT enough for React-controlled inputs —
 * we must dispatch 'input' and 'change' events so the framework updates state.
 */
function fillField(el, value) {
  if (!el || !value) return false;

  // React tracks the input's native value descriptor
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype, 'value'
  )?.set;
  const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype, 'value'
  )?.set;

  const setter = el.tagName === 'TEXTAREA' ? nativeTextAreaValueSetter : nativeInputValueSetter;

  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }

  // Dispatch events to trigger framework re-renders
  el.dispatchEvent(new Event('input',  { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('blur',   { bubbles: true }));

  return true;
}

/**
 * Main auto-fill function.
 * Loops through FIELD_MAP, finds matching inputs, fills them.
 * Also handles common_answers for essay-style questions.
 */
function autofill(profile) {
  let filled = 0;

  // 1. Standard fields from FIELD_MAP
  for (const [profileKey, terms] of Object.entries(FIELD_MAP)) {
    const value = getProfileValue(profile, profileKey);
    if (!value) continue;

    const el = findFieldByTerms(terms);
    if (el && fillField(el, value)) filled++;
  }

  // 2. Common answers — match by key as search term
  if (profile.common_answers) {
    for (const [key, value] of Object.entries(profile.common_answers)) {
      const terms = [key.toLowerCase().replace(/_/g, ' '), key.toLowerCase()];
      const el = findFieldByTerms(terms);
      if (el && fillField(el, value)) filled++;
    }
  }

  return filled;
}

// ── Message Listener ─────────────────────────────────────────────────────────
// The popup sends messages here to trigger actions on the current page.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'GET_JOB_INFO') {
    sendResponse(extractJobInfo());
    return true;
  }

  if (message.action === 'AUTOFILL') {
    const filled = autofill(message.profile);
    sendResponse({ filled });
    return true;
  }
});

// ── Auto-detect on page load ──────────────────────────────────────────────────
// Log the detected platform to the console (helps with debugging in dev)
console.log(`[JobTracker] Detected platform: ${PLATFORM}`, extractJobInfo());
