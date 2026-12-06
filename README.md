<div align="center">

<img src="public/logo.svg" alt="Campus Presence logo" width="88" height="88" />

# Campus Presence

### Real-Time Campus Presence Intelligence System

**Know who’s in — before you walk over.**

Live faculty availability, placement attendance and a campus assistant for Aditya University.

[Live demo](https://aditya-campus-presence.vercel.app) · [Documentation](docs/) · [Security](docs/SECURITY.md) · [Test results](docs/TESTING.md)

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_·_Auth_·_Realtime-3ECF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)

</div>

<br />

![Campus Presence home page](docs/screenshots/01-landing.png)

> **Academic project.** A final-year B.Tech Information Technology project at Aditya University. It is not an official university system. Faculty details come from the university’s public websites; every student record is fictional demo data.

---

## Contents

- [Why Campus Presence](#why-campus-presence)
- [Highlights](#highlights)
- [Who can do what](#who-can-do-what)
- [Screenshots](#screenshots)
- [Design](#design)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Deploy](#deploy)
- [Testing](#testing)
- [Security](#security)
- [Roadmap](#roadmap)
- [Team](#team)

---

## Why Campus Presence

Students lose time walking to empty cabins, and placement teams still take attendance on paper. Campus Presence gives the whole campus one live answer to *“Is this person in right now?”*, and gives placement staff a fast, digital attendance workflow.

- **Students** search 455 faculty profiles and see each person’s live status, cabin and return time.
- **Officials** set their status once (or let the calendar do it) and everyone sees the same answer instantly.
- **Operators** update the status for the officials they assist.
- **Placement teams** import rosters from Excel, take attendance and see analytics.
- **Ask Campus** answers plain-language questions from live data.

## Highlights

| | |
|---|---|
| **Live status everywhere** | Available · Unavailable · In a meeting · On leave · At lunch · Unconfirmed. One versioned database row per faculty member, broadcast over Supabase Realtime to every signed-in user. |
| **Teams-style presence** | Pick a status, choose how long it lasts (30 min, 1 h, 2 h, today, this week or a custom time), add a message students can see, or reset it. |
| **Calendar that drives presence** | Day, work-week, week and month views. A meeting can switch the status to *In a meeting* and restore the previous status and message when it ends. |
| **Automatic 5 PM reset** | Every status returns to *Unconfirmed* at 5:00 PM IST, Monday to Saturday, plus a one-minute server tick (`pg_cron`). Works even when nobody has the site open. |
| **Self-service linking** | Officials search their name and confirm *“Yes, this is me”*; no admin approval. Operators choose the officials they assist, and officials can remove any operator. Every change is audit-logged. |
| **Placement programs for every official** | Excel/CSV roster import with header detection, column mapping, validation and preview. Morning/evening sessions, bulk and individual attendance, tap-to-call for absentees, analytics, CSV/Excel export. Each official sees only their own programs. |
| **Ask Campus** | Instant lookups for common questions (*“Is Dr. … available?”*, *“Who is the registrar?”*) plus an AI model for open questions. Read-only and role-aware. |
| **Admin console** | Users and roles, verified employee registry, operator assignments, placement permissions, faculty data edits and the audit log. |
| **Delete my account** | Any user can permanently delete their account from **My Profile** after an *“Are you sure?”* confirmation. |
| **Installable app** | Works as a PWA on phones and desktops. Responsive, keyboard accessible, reduced-motion aware, print-friendly attendance sheets. |

## Who can do what

| Capability | Student | Operator | Official | Admin |
|---|:-:|:-:|:-:|:-:|
| Search the cabin directory and see live status | Yes | Yes | Yes | Yes |
| Bookmarks and “notify me when available” | Yes | Yes | Yes | Yes |
| Ask Campus | Yes | Yes | Yes | Yes |
| Update their own status and calendar | No | No | Yes | Yes |
| Update status for officials they assist | No | Yes | No | Yes |
| Placement programs, attendance and reports | No | No | Own programs | Yes |
| Manage users, roles, registry and audit log | No | No | No | Yes |
| Delete their own account | Yes | Yes | Yes | Yes* |

<sub>\* The last remaining administrator cannot delete their account.</sub>

Sign-in uses a **roll number** (students) or **employee ID** (operators and officials). No email, activation code or approval queue is needed.

## Screenshots

Captured from a production build with the fictional demo accounts (`scripts/screenshots/capture.mjs`).

| | |
|---|---|
| ![Sign in](docs/screenshots/02-login.png) | ![Student dashboard](docs/screenshots/03-student-dashboard.png) |
| **Sign in — Student · Operator · Official** | **Student dashboard** |
| ![Cabin directory](docs/screenshots/04-directory.png) | ![Ask Campus](docs/screenshots/05-ask-campus.png) |
| **Cabin directory — 455 real profiles** | **Ask Campus** |
| ![Official dashboard](docs/screenshots/06-official-dashboard.png) | ![Presence menu](docs/screenshots/12-presence-menu.png) |
| **Official — set availability** | **Teams-style presence menu** |
| ![Official calendar](docs/screenshots/11-calendar.png) | ![Placement programs](docs/screenshots/07-programs.png) |
| **Official calendar** | **Placement programs** |
| ![Attendance analytics](docs/screenshots/08-analytics.png) | ![Session attendance](docs/screenshots/09-attendance.png) |
| **Attendance analytics** | **Session attendance** |

<p align="center"><img src="docs/screenshots/10-mobile-dashboard.png" alt="Mobile dashboard" width="300" /><br /><b>On a phone</b></p>

## Design

A calm, minimal interface inspired by Apple’s product pages, made from **liquid glass**.

- **Photography:** the aerial campus view leads the home page and dashboard, and the main-gate photograph sits beside sign-in. Every photo is served as AVIF with a WebP fallback at fixed sizes, so the browser never stretches it. A blurred placeholder fades into the real image as it loads.
- **Type:** [Geist](https://vercel.com/font) for all text and *Instrument Serif* italics for accents. Both are self-hosted, so the site makes no third-party font requests.
- **Colour:** Apple-style neutrals with one lagoon-teal accent and a touch of copper.
- **Logo:** a glass app icon — a white location pin with a copper “presence” dot. It is used for the favicon and the installed-app icons.
- **Liquid glass:** a frosted header that floats as you scroll; frosted buttons, menus, dialogs and cards. Each has a specular rim and a highlight that follows the pointer.
- **Motion:** inertial smooth scrolling (Lenis), a hero photo that grows into place as you scroll, fade-and-rise reveals, smooth page transitions and a reading-progress line. Everything animates on the GPU and switches off for anyone who prefers reduced motion.

## How it works

```mermaid
flowchart LR
  subgraph Browser["React 19 + Vite app (Vercel)"]
    UI[Pages & components] --> RQ[React Query cache]
    RT[Single realtime channel] --> RQ
  end
  subgraph Vercel["Vercel Functions"]
    CHAT["/api/chat<br/>Ask Campus"]
  end
  subgraph Supabase
    AUTH[Auth]
    DB[(Postgres + Row Level Security)]
    RPC[Security-definer functions]
    CRON[pg_cron<br/>5 PM reset · 1-min tick]
    REAL[Realtime]
  end
  UI -- publishable key + user token --> RPC
  UI --> AUTH
  RPC --> DB
  CRON --> DB
  DB --> REAL --> RT
  UI -- user token --> CHAT
  CHAT -- same user, RLS applies --> DB
  CHAT --> GW[Vercel AI Gateway]
```

### A status update, end to end

```mermaid
sequenceDiagram
  participant O as Official (or their operator)
  participant DB as publish_faculty_status()
  participant R as Supabase Realtime
  participant S as Every signed-in user
  O->>DB: Set "In a meeting" for 1 hour
  DB->>DB: Check permission, bump version, set expiry, write history
  DB-->>O: Confirmed (toast only after the database confirms)
  DB->>R: Row changed
  R->>S: New status (older versions ignored)
  Note over DB: pg_cron — 5 PM IST Mon–Sat → Unconfirmed
```

### Core data model

```mermaid
erDiagram
  faculty_profiles ||--|| faculty_current_status : has
  faculty_profiles ||--o{ faculty_status_history : logs
  faculty_profiles ||--o{ official_events : calendar
  profiles ||--o| employee_profile_links : "linked to"
  employee_profile_links }o--|| faculty_profiles : ""
  profiles ||--o{ operator_assignments : operates
  placement_programs ||--o{ program_roster_entries : roster
  placement_programs ||--o{ placement_sessions : sessions
  placement_sessions ||--o{ session_roster : snapshot
  session_roster }o--|| program_roster_entries : student
```

## Tech stack

| Layer | Tools |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, React Router, Tailwind CSS 4, Radix UI, Motion, Lenis, Lucide icons |
| **Data & forms** | TanStack Query, React Hook Form + Zod, Recharts, ExcelJS, PapaParse |
| **Backend** | Supabase — Postgres with Row Level Security, Auth, Realtime, `pg_cron`, security-definer functions |
| **AI** | Vercel Function `/api/chat`, AI SDK 7, Vercel AI Gateway |
| **Fonts & media** | Geist and Instrument Serif (self-hosted), AVIF/WebP responsive images |
| **Quality** | ESLint, Vitest, Playwright, GitHub Actions CI |
| **Hosting** | Vercel |

## Project structure

```
├── api/                    Vercel Function for Ask Campus (/api/chat)
├── public/                 Logo, icons, campus photos (public/images), service worker
├── src/
│   ├── pages/              Landing, sign-in, dashboard, directory, availability,
│   │                       calendar, profile, placement, admin
│   ├── components/         UI kit, layout, faculty, presence, calendar, charts, AI, media
│   ├── features/           Data hooks (faculty, calendar, identity)
│   ├── contexts/           Auth and session context
│   ├── lib/                Supabase client, status rules, time, roster parsing, motion helpers
│   └── styles/             Tailwind theme and liquid-glass styles
├── supabase/
│   ├── migrations/         Full database schema, policies, functions and schedules
│   └── seed/               Fictional demo data
├── scripts/                Faculty import, demo provisioning, screenshots, database tests
├── tests/                  Unit (Vitest) and end-to-end (Playwright) tests
└── docs/                   Security, testing, faculty data notes, screenshots
```

## Run it locally

**Requirements:** Node.js 22 or later and a Supabase project.

```bash
npm install
cp .env.example .env.local   # add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

**Set up the database**

1. Apply every file in `supabase/migrations/` in order.
2. Run `supabase/seed/demo_seed.sql`.
3. Create demo accounts: `node scripts/provision-demo/provision.mjs accounts`. Generated passwords are written only to the gitignored `.demo-credentials.local.json`.
4. Give the demo admin account the `admin` role in `user_roles`.
5. Import the faculty directory with `npm run import:faculty`.
6. Add demo placement data with `node scripts/provision-demo/provision.mjs data`, and demo calendar events with `node scripts/provision-demo/calendar.mjs`.

**Environment variables**

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | browser | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | Supabase publishable (public) key |
| `AI_GATEWAY_API_KEY` | server only | AI Gateway key (optional on Vercel, which uses OIDC automatically) |
| `AI_MODEL` or `AI_GATEWAY_MODEL` | server only | Model id, default `openai/gpt-5-mini` |

Only the two `VITE_` values ever reach the browser. Never prefix a secret with `VITE_`.

## Deploy

The repository is connected to Vercel: every push to `main` builds and deploys automatically.

- **Framework:** Vite, output folder `dist`.
- **Environment:** set the variables above in the Vercel project.
- **Caching:** `vercel.json` sets long-lived caching for hashed assets and images, security headers, and the single-page app rewrite.

## Testing

| Command | What it checks |
|---|---|
| `npm test` | Unit tests: roster parsing and validation, formula-injection protection, status expiry, the 5 PM reset, search ranking, password strength, Ask Campus intent detection |
| `npm run test:db` | 61 live database checks: permissions for every role, realtime sync between accounts, calendar → presence through the real `pg_cron` tick, self-service linking, placement privacy, account deletion |
| `npm run test:e2e` | Playwright smoke tests (set `PLAYWRIGHT_BASE_URL`) |
| `npm run lint && npm run typecheck && npm run build` | Static checks and production build (also run in GitHub Actions) |

**Latest results:** lint clean · typecheck pass · 15/15 unit tests · build pass · 61/61 live database checks. Details are in [docs/TESTING.md](docs/TESTING.md).

## Security

- **Row Level Security** on every table. Writes to live status, attendance and links go only through checked database functions.
- **No privileged keys in the browser:** the app uses only the Supabase publishable key, and the AI endpoint acts as the signed-in user, so the same rules apply.
- **Passwords** are hashed by Supabase Auth and never stored or logged by the app.
- **Rate limits** on registration, status updates, roster imports and account deletion.
- **Audit log** for identity links, role changes, operator assignments and account deletions.
- **Exports** are protected against spreadsheet formula injection.

See [docs/SECURITY.md](docs/SECURITY.md) for the full model.

## Roadmap

- Turn on generative Ask Campus answers once the Vercel AI Gateway account is verified. Instant lookups already work.
- Refresh the Help Center to cover the calendar, self-service linking and account deletion.
- Push notifications when a bookmarked official becomes available.
- Sign-in with university single sign-on if the university adopts the system.

## Documentation

- [Faculty data sources & discrepancies](docs/FACULTY_DATA.md)
- [Security model](docs/SECURITY.md)
- [Test results](docs/TESTING.md)

## Team

Final-year B.Tech Information Technology, Aditya University.

Made by Mudassir Faaiz & Team
