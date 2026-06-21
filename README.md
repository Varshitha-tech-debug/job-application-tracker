# 💼 Job Application Tracker + Auto-fill Assistant

> A full-stack web app + Chrome Extension to track internship/job applications and auto-fill ATS forms with one click.

![CI](https://github.com/yourusername/job-application-tracker/actions/workflows/ci.yml/badge.svg)
![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js)
![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?style=flat-square&logo=sqlite)
![Chrome Extension](https://img.shields.io/badge/Chrome-Extension%20MV3-4285F4?style=flat-square&logo=googlechrome)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?style=flat-square&logo=jsonwebtokens)
![Tests](https://img.shields.io/badge/Tests-37%20passing-22d3a5?style=flat-square&logo=jest)

---

## 🚀 Live Demo

> **[🌐 Dashboard →](https://your-dashboard.vercel.app)** &nbsp;|&nbsp; **[🔌 API Health →](https://your-backend.onrender.com/health)**
>
> Or try it instantly — click **"Try Demo"** on the login page (no signup needed).

---

## ✨ Features

### 🖥️ Web Dashboard
- **Kanban Board** — drag cards across Applied → OA Test → Interview → Offer → Rejected
- **Stats Page** — weekly activity chart, status donut chart, top companies bar chart (Recharts)
- **Profile Editor** — store personal info + common essay answers for auto-fill
- **JWT Authentication** — secure register/login, session persists across refreshes
- **Toast Notifications** — instant feedback on every action (save, delete, status change)
- **Confirm Modal** — proper delete confirmation dialog (no ugly browser prompts)

### 🧩 Chrome Extension (Manifest V3)
- **One-click Save** — detect company + role from any job page and save to your board
- **Auto-fill Forms** — fill Greenhouse / Lever / LinkedIn Easy Apply forms from your saved profile
- **Smart Field Matching** — label-text → attribute fuzzy match → aria-label (3-layer fallback)
- **React-compatible Fill** — uses native input value setter + synthetic events so React-controlled forms update correctly

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│            Chrome Extension             │
│  ┌──────────┐  ┌────────────────────┐  │
│  │  Popup   │  │  Content Script    │  │
│  │ (Login,  │  │  (autofill.js)     │  │
│  │  Save,   │  │  Greenhouse/Lever/ │  │
│  │  Fill)   │  │  LinkedIn detect   │  │
│  └────┬─────┘  └────────┬───────────┘  │
│       │                 │               │
│  ┌────▼─────────────────▼───────────┐  │
│  │     Service Worker (MV3)         │  │
│  │  Auth token storage + API proxy  │  │
│  └──────────────┬───────────────────┘  │
└─────────────────│───────────────────────┘
                  │ HTTP (JWT Bearer)
┌─────────────────▼───────────────────────┐
│         Express REST API (:5000)        │
│                                         │
│  POST /auth/register  POST /auth/login  │
│  GET/PUT /profile                       │
│  GET/POST/PUT/DELETE /applications      │
│  POST /demo/login  GET /health          │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │  SQLite (better-sqlite3)          │  │
│  │  users │ profiles │ applications  │  │
│  │  status_history (audit log)       │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
                  │
┌─────────────────▼───────────────────────┐
│      React Dashboard (:5173)            │
│                                         │
│  /          → Kanban Board (DnD)        │
│  /stats     → Analytics Charts         │
│  /profile   → Profile + Auto-fill Data │
│  /login     → Auth                     │
└─────────────────────────────────────────┘
```

---

## 🚀 Quick Start (Local)

### Prerequisites
- Node.js 18+  
- Chrome browser

### 1. Clone & Install
```bash
git clone https://github.com/yourusername/job-application-tracker.git
cd job-application-tracker
```

### 2. Backend
```bash
cd backend
cp .env.example .env          # fill in JWT_SECRET (any random string ≥ 32 chars)
npm install
npm run dev                   # runs on http://localhost:5000
```

### 3. Dashboard
```bash
cd dashboard
npm install
npm run dev                   # runs on http://localhost:5173
```

### 4. Chrome Extension
1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** → select the `extension/` folder
4. Click the 💼 icon in the toolbar → sign in with your dashboard credentials

---

## 🧪 Running Tests

```bash
cd backend
npm test
```

```
Test Suites: 3 passed, 3 total
Tests:       37 passed, 37 total

✓ POST /auth/register — success, duplicate, validation (5 tests)
✓ POST /auth/login — success, wrong password, user enumeration (4 tests)
✓ JWT middleware — missing token, malformed token (2 tests)
✓ GET/POST/PUT/DELETE /applications — CRUD + IDOR + cascade (18 tests)
✓ GET/PUT /profile — partial update, common_answers merge (8 tests)
```

Tests use an **in-memory SQLite database** — no setup required, no test data leaks into production.

---

## 🚢 Deploy in 5 Minutes

### Backend → Render (free)
1. Push to GitHub
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your repo → select `backend/` as root directory
4. Render auto-detects the `render.yaml` config
5. Add `JWT_SECRET` in the Render dashboard (Environment tab)

### Dashboard → Vercel (free)
1. Go to [vercel.com](https://vercel.com) → New Project
2. Import your repo → set **Root Directory** to `dashboard/`
3. Add `VITE_API_URL=https://your-backend.onrender.com` as an env variable
4. Deploy — `vercel.json` handles SPA routing automatically

### With Docker (PostgreSQL stack)
```bash
docker compose up    # starts backend + PostgreSQL
```

---

## 📁 Project Structure

```
job-application-tracker/
│
├── .github/workflows/ci.yml   # GitHub Actions: tests + lint + build
│
├── backend/                   # Node.js + Express API
│   ├── src/
│   │   ├── config/db.js       # SQLite adapter (pg-compatible shim)
│   │   ├── db/schema.sql      # Database schema (auto-applied on start)
│   │   ├── middleware/auth.js # JWT verification middleware
│   │   └── routes/
│   │       ├── auth.js        # Register + Login
│   │       ├── profile.js     # Profile CRUD
│   │       ├── applications.js# Applications CRUD + status history
│   │       └── demo.js        # One-click demo seeding
│   ├── tests/
│   │   ├── auth.test.js       # 11 auth integration tests
│   │   ├── applications.test.js # 18 CRUD + security tests
│   │   └── profile.test.js    # 8 profile tests
│   └── render.yaml            # Render deployment config
│
├── dashboard/                 # React + Vite SPA
│   └── src/
│       ├── api/index.js       # Axios client with JWT interceptor
│       ├── context/
│       │   ├── AuthContext.jsx
│       │   └── ToastContext.jsx  # Global toast notifications
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── ApplicationModal.jsx
│       │   ├── ConfirmModal.jsx   # Replaces browser confirm()
│       │   └── ProtectedRoute.jsx
│       └── pages/
│           ├── Board.jsx      # Kanban with drag-and-drop
│           ├── Stats.jsx      # Recharts analytics
│           └── Profile.jsx    # Profile + common answers
│
├── extension/                 # Chrome Extension MV3
│   ├── manifest.json
│   ├── background/service_worker.js  # Auth storage + API proxy
│   ├── popup/popup.html/css/js       # Extension UI
│   └── content/autofill.js           # ATS form detection + filling
│
└── docker-compose.yml         # PostgreSQL local dev stack
```

---

## 🔧 API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Create account + empty profile |
| POST | `/auth/login` | No | Login → JWT (7-day expiry) |
| POST | `/demo/login` | No | One-click demo with 8 seeded apps |
| GET | `/profile` | JWT | Get user profile |
| PUT | `/profile` | JWT | Update profile + merge common_answers |
| GET | `/applications` | JWT | List all (newest first) |
| POST | `/applications` | JWT | Add + auto-insert status history |
| GET | `/applications/:id` | JWT | Get one + full status timeline |
| PUT | `/applications/:id` | JWT | Update (triggers history on status change) |
| DELETE | `/applications/:id` | JWT | Delete (cascades history) |
| GET | `/health` | No | Uptime check |

---

## 🧠 Technical Highlights

### Database Portability
`src/config/db.js` is a **pg-compatible shim** — all routes call `pool.query()` and `pool.connect()` exactly as they would against PostgreSQL. To switch databases, replace only this one file. SQLite is used locally for zero-dependency setup; the `docker-compose.yml` runs the full PostgreSQL stack.

### Chrome Extension Auto-fill Strategy
Auto-fill uses a **3-layer fallback**:
1. **Label text matching** — finds `<label>` whose text contains "first name", "linkedin", etc.
2. **Input attribute matching** — checks `name`, `id`, `placeholder`, `aria-label`
3. **common_answers** — matches essay question labels against your saved key-value pairs

React-controlled inputs need the **native input value setter trick** — setting `.value` directly is ignored by React's synthetic event system, so we use `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set`.

### Security Model
- Passwords hashed with **bcryptjs** (salt rounds: 12 — ~250ms, resists brute force)
- JWTs expire in 7 days, signed with `HS256`
- **Every** application query scopes by `user_id` — no IDOR vulnerabilities
- CORS origin whitelist via environment variable
- Same `401 Invalid credentials` for unknown email and wrong password — prevents user enumeration

### Testing Strategy
Integration tests (Jest + Supertest) run against an **in-memory SQLite** database set via `DB_PATH=:memory:`. No mocking, no fixtures files — tests hit real Express routes and real SQL. `--runInBand` ensures serial execution (SQLite doesn't like concurrent writes).

---

## 📊 Database Schema

```sql
users          → id, email, password_hash, created_at
profiles       → id, user_id (UNIQUE FK), first_name, last_name, phone,
                 linkedin_url, resume_url, common_answers (JSON), updated_at
applications   → id, user_id (FK), company, role, job_url,
                 status (applied|oa_test|interview|offer|rejected),
                 applied_date, last_updated, notes
status_history → id, application_id (FK), status, changed_at  ← audit log
```

Foreign keys enforced via `PRAGMA foreign_keys = ON`. `ON DELETE CASCADE` handles cleanup automatically.

---

## 🛣️ Roadmap

- [x] Backend API (Express + SQLite + JWT)
- [x] React Dashboard (Kanban + Stats + Profile)
- [x] Chrome Extension — Save application from any page
- [x] Chrome Extension — Auto-fill (Greenhouse, Lever, LinkedIn)
- [x] Integration test suite (37 tests, 3 suites)
- [x] GitHub Actions CI (test + lint + build)
- [x] Deployment config (Render + Vercel + Docker)
- [ ] Generic fuzzy-match form detection (non-ATS pages)
- [ ] Follow-up reminder emails (nodemailer + cron)
- [ ] Resume auto-attach support

---

## 💡 What I Learned Building This

- **Chrome Extension MV3 architecture** — service workers terminate when idle, so all state lives in `chrome.storage.local`, not JS variables. Message passing between popup → service worker → content script requires careful async handling.
- **The SQLite → PostgreSQL adapter pattern** — abstracting the DB layer behind a `pool.query()` interface means zero route changes when upgrading databases. The shim handles parameter conversion (`$1` → `?`) and `RETURNING` clauses.
- **React input filling** — setting `.value` directly doesn't trigger React's synthetic events. You need the native `HTMLInputElement.prototype` value setter + dispatching `input`, `change`, and `blur` events.
- **IDOR prevention** — every single application query includes `AND user_id = $N`. It's easy to forget, so the test suite has a dedicated IDOR test for each route.
- **Integration testing strategy** — testing against a real in-memory DB (no mocks) catches SQL bugs that unit tests miss, like the `ON CONFLICT` parameter-count issue I fixed in `profile.js`.

---

## 👩‍💻 Author

Built by **Varsha** — CSE student building production-quality portfolio projects.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0077B5?style=flat-square&logo=linkedin)](https://linkedin.com/in/yourprofile)
[![GitHub](https://img.shields.io/badge/GitHub-Follow-181717?style=flat-square&logo=github)](https://github.com/yourusername)
