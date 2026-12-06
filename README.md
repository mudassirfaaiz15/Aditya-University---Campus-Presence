# Campus Presence — Real-Time Campus Presence Intelligence System

**Live:** https://aditya-campus-presence.vercel.app

A real-time faculty availability, placement-attendance and campus-assistant platform built as a final-year B.Tech IT project for Aditya University. Students see who is in their cabin right now; officials set their status once and everyone sees the same canonical state instantly; placement faculty run Excel-driven rosters and session attendance with analytics; and **Ask Campus** answers questions from live data.

### This edition — minimal liquid glass

This repository is the original Campus Presence project, rebuilt on the current platform with every feature and a calm, minimal, Apple-inspired design:

- **Photography:** the aerial campus view leads the home page and dashboard; the main-gate photograph sits beside sign-in and in the campus section. Each photo is served as AVIF with a WebP fallback at several sizes, never stretched by the browser, with a blurred placeholder that fades into the real image.
- **Type & colour:** Geist for all text, Instrument Serif italics for accents, Apple-style neutrals with a single lagoon-teal accent and a touch of copper. Fonts are self-hosted (no third-party font requests).
- **Logo:** a new glass app-icon mark — a white location pin with a copper "presence" dot — used for the favicon and installable app icons.
- **Liquid glass:** frosted, pointer-lit header, buttons, menus, dialogs and floating cards with a specular rim.
- **Motion:** inertial smooth scrolling, a hero photo that grows into place as you scroll, soft fade-and-rise reveals, page transitions and a reading-progress line — all on the GPU, all disabled for visitors who prefer reduced motion.

> Academic project. Not an official Aditya University system. Faculty data comes from the university's public websites; all student data is fictional.

## Screenshots

Captured from a local production build (same Supabase backend; Ask Campus answered by the live `/api/chat`) using the fictional demo accounts (`scripts/screenshots/capture.mjs`).

| | |
|---|---|
| ![Landing page](docs/screenshots/01-landing.png) | ![Sign in with three categories](docs/screenshots/02-login.png) |
| **Landing** | **Sign in — Student / Operator / Official** |
| ![Student dashboard](docs/screenshots/03-student-dashboard.png) | ![Cabin directory](docs/screenshots/04-directory.png) |
| **Student dashboard** | **Cabin directory (455 real profiles)** |
| ![Ask Campus](docs/screenshots/05-ask-campus.png) | ![Official dashboard](docs/screenshots/06-official-dashboard.png) |
| **Ask Campus — live lookup** | **Official — set availability** |
| ![Placement programs](docs/screenshots/07-programs.png) | ![Program analytics](docs/screenshots/08-analytics.png) |
| **Placement programs** | **Attendance analytics** |
| ![Session attendance](docs/screenshots/09-attendance.png) | ![Mobile dashboard](docs/screenshots/10-mobile-dashboard.png) |
| **Session attendance (bulk & individual)** | **Mobile** |
| ![Official calendar](docs/screenshots/11-calendar.png) | ![Presence menu](docs/screenshots/12-presence-menu.png) |
| **Official calendar** | **Teams-style presence menu** |

## Features

- **Three public sign-in categories** — Student (roll number), Operator (employee ID), Official (employee ID). No activation codes, no approval queues. Persistent sessions.
- **Canonical live status** — Available · Unavailable · In a meeting · On leave · At lunch · Unconfirmed. One database row per faculty member, versioned, broadcast over Supabase Realtime to every signed-in user. Teams-style avatar menu writes the same row.
- **Teams-style presence menu** for officials — pick a status, set how long it lasts (30 min, 1 h, 2 h, today, this week or a custom time), add a status message students can see, or reset it.
- **Official calendar** — day, work-week, week and month views. Officials add meetings, classes, events, deadlines and leave; private events stay private, public ones appear on their faculty profile. An event can switch the official's live status while it runs (e.g. *In a meeting*) and the previous status comes back automatically when it ends.
- **Automatic 5:00 PM IST reset** (Mon–Sat) and a one-minute expiry/calendar tick, both server-side with `pg_cron`.
- **Self-service profile linking** — right after an official registers or signs in, they search their name in the Cabin Directory and confirm *“Yes, this is me”*. The profile (photo, designation, cabin) becomes theirs, tied to their employee ID — no administrator approval. One profile per account; first claim wins; every link is audit-logged.
- **Operators** pick the officials they assist from the directory and can update those officials' status straight away. Officials see which operators manage their status on **My Profile** and can remove any of them.
- **Delete account** — every user can permanently delete their own account from **My Profile** after an *“Are you sure?”* confirmation. Their personal data is removed, a linked directory profile is released for claiming again, and the deletion is audit-logged without personal details.
- **Faculty directory** of 455 real profiles imported from official public sources, typo-tolerant search, department/status filters, bookmarks, "notify when available", recently viewed, freshness labels.
- **Placement programs for every official** — any official can open **Placement Programs** and **Reports** from their own dashboard, no administrator grant needed. Each official sees only the programs they own or were added to, so rosters and student contact details stay private. Create programs, import rosters from Excel/CSV (header detection, manual column mapping, validation, duplicate detection, preview), Morning/Evening sessions with roster snapshots, individual & bulk attendance, absent-student details with tap-to-call for authorised staff, analytics (distribution, trend, department-wise, morning vs evening), CSV/Excel exports with formula-injection protection.
- **Ask Campus AI** — deterministic lookups for common questions plus a tool-calling model for everything else, role-aware and read-only.
- **Admin console** — users & roles, verified employee registry, operator assignments, placement permissions, faculty data edits, audit log.
- **Liquid-glass interface & motion** — frosted glass with a specular rim and a light that follows the cursor on the header, buttons, menus, dialogs and the Ask Campus panel; the top bar turns into a floating glass pill as you scroll. Smooth animations: drifting campus photos, staggered hero text, a sliding sidebar highlight, count-up statistics, spring dialogs and hover lifts. Everything respects the system *reduce motion* setting.
- PWA, responsive, keyboard accessible, reduced-motion aware, print-friendly attendance sheets.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React 19 + Vite SPA (Vercel)"]
    UI[Pages & components] --> RQ[React Query cache]
    RT[Single realtime channel] --> RQ
  end
  subgraph Vercel["Vercel Functions"]
    CHAT["/api/chat<br/>Ask Campus"]
  end
  subgraph Supabase
    AUTH[Auth]
    DB[(Postgres + RLS)]
    RPC[Security-definer RPCs]
    CRON[pg_cron<br/>5 PM IST reset]
    REAL[Realtime]
  end
  UI -- publishable key + user JWT --> RPC
  UI --> AUTH
  RPC --> DB
  CRON --> DB
  DB --> REAL --> RT
  UI -- Bearer JWT --> CHAT
  CHAT -- user JWT, RLS applies --> DB
  CHAT --> GW[Vercel AI Gateway]
```

### Status update flow

```mermaid
sequenceDiagram
  participant O as Official (or assigned operator)
  participant DB as publish_faculty_status()
  participant R as Supabase Realtime
  participant S as Every signed-in user
  O->>DB: set "In a meeting"
  DB->>DB: authorise (self / operator / admin), bump version, set expiry, write history
  DB-->>O: confirmed row (toast only after confirmation)
  DB->>R: row change
  R->>S: new status (older versions ignored)
  Note over DB: pg_cron 17:00 IST Mon–Sat → all statuses Unconfirmed
```

### Data model (core)

```mermaid
erDiagram
  faculty_profiles ||--|| faculty_current_status : has
  faculty_profiles ||--o{ faculty_status_history : logs
  profiles ||--o| employee_profile_links : "linked to"
  employee_profile_links }o--|| faculty_profiles : ""
  profiles ||--o{ operator_assignments : operates
  placement_programs ||--o{ program_roster_entries : roster
  placement_programs ||--o{ placement_sessions : sessions
  placement_sessions ||--o{ session_roster : snapshot
  session_roster }o--|| program_roster_entries : student
```

## Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Radix UI · Motion · Lenis · Geist & Instrument Serif (self-hosted) · TanStack Query · React Hook Form + Zod · Recharts · ExcelJS · PapaParse · Supabase (Postgres, Auth, Realtime, pg_cron) · Vercel Functions · AI SDK 7 + Vercel AI Gateway · Vitest · Playwright.

## Running locally

```bash
npm install
cp .env.example .env.local   # fill VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

Database: apply `supabase/migrations/*` in order, then `supabase/seed/demo_seed.sql`. Import faculty with `npm run import:faculty` (needs an admin account). Demo accounts and data: `node scripts/provision-demo/provision.mjs accounts` then `... data` — generated passwords are written only to the gitignored `.demo-credentials.local.json`.

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | browser | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | Supabase publishable (public) key |
| `AI_GATEWAY_API_KEY` | server only | AI Gateway key (optional on Vercel — OIDC is used automatically) |
| `AI_MODEL` (or `AI_GATEWAY_MODEL`) | server only | Model id, default `openai/gpt-5-mini` |

## Testing

| Command | What it checks |
|---|---|
| `npm test` | Unit tests: roster header detection & validation, formula-injection protection, status expiry, 5 PM reset, search ranking, password strength, Ask Campus intent detection & sanitising |
| `npm run test:db` | Live database: RLS & authorisation (students, officials, operators, placement staff), mandatory officials present exactly once, **cross-account realtime sync**, attendance summaries |
| `npm run test:e2e` | Playwright smoke tests (set `PLAYWRIGHT_BASE_URL`) |
| `npm run lint && npm run typecheck && npm run build` | Static checks and production build (also in GitHub Actions) |

Results from the latest run are recorded in [docs/TESTING.md](docs/TESTING.md).

## Documentation

- [Faculty data sources & discrepancies](docs/FACULTY_DATA.md)
- [Security model](docs/SECURITY.md)
- [Test results](docs/TESTING.md)

## Team

Final-year B.Tech Information Technology, Aditya University.

Made by Mudassir Faaiz & Team
