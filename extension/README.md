# Chrome Extension — Load Instructions

## Loading into Chrome (Developer Mode)

1. Open Chrome → go to `chrome://extensions`
2. Toggle **"Developer mode"** ON (top-right switch)
3. Click **"Load unpacked"**
4. Select this folder: `Job Application Tracker/extension`
5. The **JobTracker** extension will appear with its icon

## Using the Extension

1. Make sure the backend is running: `cd backend && npm run dev`
2. Click the 💼 icon in Chrome's toolbar
3. Sign in with your JobTracker account (same credentials as the dashboard)
4. Browse to a job listing → click Save Application
5. Browse to a **Greenhouse / Lever / LinkedIn** application form → click Auto-fill Form

## Supported ATS Platforms (Phase 4)

| Platform | Job Info Detection | Auto-fill |
|----------|-------------------|-----------|
| Greenhouse | ✅ | ✅ |
| Lever | ✅ | ✅ |
| LinkedIn Easy Apply | ✅ | ✅ |

## File Structure

```
extension/
├── manifest.json              ← MV3 config (permissions, CSP, scripts)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── background/
│   └── service_worker.js      ← Auth storage + API proxy
├── popup/
│   ├── popup.html             ← Extension popup UI
│   ├── popup.css              ← Dark-theme styles
│   └── popup.js               ← Login, save, auto-fill trigger
└── content/
    └── autofill.js            ← Injected into ATS pages (detect + fill)
```

## How Auto-fill Works (Interview Explanation)

1. **Content script** (`autofill.js`) is injected into Greenhouse/Lever/LinkedIn pages
2. When you click "Auto-fill", the popup asks the **service worker** for your profile
3. The popup sends the profile to the **content script** via `chrome.tabs.sendMessage()`
4. The content script finds form fields by:
   - Label text matching (e.g. label containing "first name")
   - Input attribute matching (name/id/placeholder)
5. Fields are filled using the **native input value setter** + synthetic events to trigger React/Vue state updates
