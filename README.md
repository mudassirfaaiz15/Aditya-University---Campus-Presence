# Campus Presence

**[▶ Open the live application on Vercel](https://aditya-campus-presence.vercel.app/)**

**Real-Time Campus Presence Intelligence System**

Final-year B.Tech project for Aditya University · Made by **Mudassir Faaiz &amp; Team**

> Check whether a faculty member is available before you walk to their cabin. Run placement attendance from one roster, with a separate record for each session.

<img src="public/campus.webp" alt="The entrance and main building of Aditya University" width="740" />

[Features](#features) · [User roles](#user-roles) · [Architecture](#architecture) · [Setup](#setup) · [Demo walkthrough](#demo-walkthrough) · [Deployment](#deployment)

## Project overview

Campus Presence brings two everyday university tasks into one portal. The **Cabin Directory** lets students search for faculty and see availability confirmed by an official or their assigned operator. **Placement Programs** lets authorized staff import eligible students, take attendance, and review session totals.

The interface uses Aditya-inspired blue and gold, a responsive layout, keyboard-accessible controls, and motion that respects the browser’s reduced-motion preference.

## Features

### Live faculty availability

- Search by faculty name, designation, or department. Filter by department and cabin status, then open a faculty profile for published details.
- Selecting a faculty name opens the status picker. Linked officials and assigned operators update the live directory. An unlinked official can use a private browser preview immediately. Campus administrators manage live faculty links under Staff assignments.
- Status labels include **Available in cabin**, **Unavailable**, **In a meeting**, **On leave**, and **Unconfirmed**.
- Availability is locked until cleared manually or reset at 5 pm IST, Monday to Saturday. Open directory pages and account badges receive the same live status. After a reset the status is **Unconfirmed**.

### Placement programs and attendance

- Create a program for a company or training activity, then import its eligible roster from Excel or CSV.
- Select the worksheet, review detected headers, adjust the column mapping, and resolve validation issues before importing.
- Reimport to update matching roll numbers and add new students. Each session keeps the roster it had when it was created.
- Mark students **Present**, **Absent**, or **Unmarked**, individually or in bulk. Morning and Evening sessions on the same date keep independent records.
- Review expected, present, absent, and unmarked totals on the attendance dashboard. Totals across sessions count one attendance slot per eligible student per session.
- Authorized staff can open an absent student’s contact and proctor details and export session attendance to CSV.

### Ask Campus

Ask questions such as “Where is the IT HOD’s cabin?” or “What sessions are scheduled for IBM Placement Preparation?” The endpoint uses current directory records and placement summaries available to the signed-in user. It uses Vercel AI Gateway when configured and falls back to a structured lookup when model access is unavailable. The live deployment has been verified in lookup mode.

## User roles

| Role | Sign-in identifier | Access |
| --- | --- | --- |
| Student | University roll number | Search the faculty directory, check availability, and use Ask Campus. |
| Operator | Employee ID | Use the directory and update availability for assigned faculty profiles. |
| Official | Employee ID | Use the directory and update availability for a linked faculty profile. Authorized officials can also manage placement programs and attendance. |
| Administrator | Existing email account | Link faculty and operator accounts, manage role and program assignments, and maintain departments and profiles. |

Students, operators, and officials select their account type during registration and choose a password. New accounts sign in automatically, with no activation code or portal approval screen. The session persists across refreshes and browser restarts until sign-out, session revocation, or removal of browser storage. Staff access to real profiles and placement programs follows administrator-managed assignments.

## Architecture

```mermaid
flowchart LR
    User["Student, staff, or administrator"] --> UI["Campus Presence<br/>React and TypeScript on Vercel"]
    UI --> Auth["Supabase Auth<br/>Sessions and sign-in"]
    UI --> Register["Supabase Edge Function<br/>Campus ID registration"]
    Register --> Auth
    UI --> DB["Supabase PostgreSQL<br/>RLS and database functions"]
    Auth --> DB
    DB --> Live["Supabase Realtime<br/>Cabin status updates"]
    Live --> UI
    UI --> Chat["Vercel Function<br/>Ask Campus"]
    Chat --> DB
    Chat -. optional model .-> Gateway["Vercel AI Gateway"]
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Motion for React, Lucide | Portal navigation, forms, directory, and placement dashboards |
| Identity | Supabase Auth and Edge Functions | Campus ID registration, sign-in, session refresh, and role provisioning |
| Data | PostgreSQL, row-level security, and database functions | Faculty profiles, assignments, rosters, attendance, and access rules |
| Live updates | Supabase Realtime | Directory refresh when cabin availability changes |
| Imports | ExcelJS and Papa Parse | Read XLSX worksheets and CSV rosters in the browser |
| Hosting | Vercel and Supabase | Frontend, chat endpoint, managed database, authentication, and Realtime |

**Data model.** A placement program has its own roster and dated sessions. Each session snapshots its eligible roster and stores one attendance mark per student. Directory profiles are separate from authentication accounts. Faculty self-service links and operator assignments determine who can publish an availability update.

**Access controls.** Supabase Row Level Security enforces access on database requests. Placement student records and contact details are restricted to authorized staff. The registration Edge Function uses a server-side credential to create Auth users. Ask Campus receives directory data and authorized session summaries, with student rosters and contacts excluded from model input.

## Setup

### Requirements

- Git and Node.js **22 or newer**, including npm
- A Supabase project for development
- A Supabase CLI session with access to that project

### 1. Clone and configure

```powershell
git clone https://github.com/mudassirfaaiz15/Aditya-University---Campus-Presence.git campus-presence
cd campus-presence
npm ci
Copy-Item .env.example .env.local
```

Add the following values in `.env.local`. The Supabase URL and publishable key come from your project’s Connect or API Keys panel.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser and chat endpoint | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser and chat endpoint | Public API key for requests governed by RLS |
| `AI_GATEWAY_API_KEY` | Server only, optional | AI Gateway credential for local model-backed chat or a deployment that uses a key |
| `AI_GATEWAY_MODEL` | Server only, optional | Model slug. The default is `openai/gpt-4.1-mini` |
| `SUPABASE_SECRET_KEY` | Demo provisioning process only | Creates demo users and assigns roles |
| `DEMO_PASSWORD` | Demo provisioning process only | Password chosen for the demo accounts. Use at least 16 characters |

### 2. Apply migrations and deploy registration

Replace `YOUR_PROJECT_REF` with your development project reference. The migrations install the schema and policies and seed the published faculty directory.

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase functions deploy campus-register
```

The function configuration lives in `supabase/config.toml`. It supports registration before sign-in and creates the account through the server-side Supabase Admin API. [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-db-push) · [Edge Function deployment guide](https://supabase.com/docs/guides/functions/deploy)

### 3. Run the app

```powershell
npm run dev
```

Open [the local development site](http://127.0.0.1:5173/). The Vite dev server also serves the local chat endpoint. Run `npm run typecheck` for TypeScript validation and `npm run build` to produce the deployment bundle.

If PowerShell cannot find npm, install Node.js with npm, reopen VS Code, then check `node --version` and `npm --version`. [Node.js downloads](https://nodejs.org/en/download)

## Demo walkthrough

To reproduce the demo on your own Supabase project, supply `SUPABASE_SECRET_KEY` and `DEMO_PASSWORD` in your provisioning environment, then run:

```powershell
node --env-file=.env.local scripts/demo.mjs
```

Run [supabase/demo-data.sql](supabase/demo-data.sql) in that project’s SQL Editor. The script provisions the accounts below. Re-running it sets their passwords to the configured demo password. The SQL seeds fictional officials, sample programs, rosters, and attendance. Choose **Existing email account** on the sign-in screen.

| Demo account | Email |
| --- | --- |
| Student | `student@campus-demo.example.com` |
| Placement faculty | `faculty@campus-demo.example.com` |
| Second faculty account | `faculty-two@campus-demo.example.com` |
| Assigned operator | `assistant@campus-demo.example.com` |
| Second operator | `assistant-two@campus-demo.example.com` |
| Administrator | `admin@campus-demo.example.com` |

1. **Show a live cabin update.** Open two browser profiles. Sign in as the student in one and the assigned operator in the other. Update the fictional HOD’s status, then observe the directory refresh in the student session.
2. **Import a roster.** Sign in as placement faculty and open **IBM Placement Preparation → Roster → Import Student List**. Download the sample template or upload your own spreadsheet, review the preview, and confirm the import.
3. **Compare sessions.** Open Morning and Evening. Mark the same student Present in one and Absent in the other. Return to **Placement Programs** to review the dashboard and open a session to export attendance.
4. **Try Ask Campus.** Ask for an official’s reported availability or a placement program’s session details. Compare the response using student and faculty accounts.

### Roster format

The importer accepts `.xlsx` and `.csv`. **Roll No** and **Student Name** are required. Optional fields include Department, Section, Mobile, Email, Proctor Name, and Proctor Contact. Store roll numbers and phone numbers as Excel **Text** to preserve leading zeros.

| Roll No | Student Name | Department | Section |
| --- | --- | --- | --- |
| 001DEMO | Anika Rao | Computing | A |
| 002DEMO | Ravi Menon | Computing | A |

## Deployment

1. Apply the database migrations and deploy `campus-register` to the intended Supabase project.
2. Import this GitHub repository into Vercel using the **Vite** framework preset. The build command is `npm run build` and the output directory is `dist`.
3. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the appropriate environment. Enable Vercel OIDC for AI Gateway or set the server-only `AI_GATEWAY_API_KEY`, if using model-backed chat.
4. Deploy and verify registration, session persistence, direct links, and the live cabin directory. The SPA rewrite in [vercel.json](vercel.json) handles direct navigation while `/api/chat` routes to the Vercel Function. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Repository guide

| Path | What it contains |
| --- | --- |
| [src/](src/) | React screens, navigation, styles, and Supabase integration |
| [api/chat.js](api/chat.js) | Authenticated Ask Campus endpoint and lookup fallback |
| [supabase/functions/campus-register/](supabase/functions/campus-register/) | Server-side campus ID registration |
| [supabase/migrations/](supabase/migrations/) | Versioned schema, access policies, and faculty seed data |
| [supabase/demo-data.sql](supabase/demo-data.sql) | Fictional profiles, programs, and attendance for demonstrations |
| [scripts/demo.mjs](scripts/demo.mjs) | Repeatable demo account provisioning |

## Faculty data and credits

The December 2026 snapshot includes **434 published teaching profiles across 14 departments**. Where available, profiles include qualifications, experience, a photo, and a link to the source profile. Campus Presence stores cabin confirmations separately from the published faculty listings. [IT](https://aec.edu.in/departments/it) · [CSE](https://aec.edu.in/departments/cse) · [Data Science](https://aec.edu.in/departments/data-science) · [AI &amp; ML](https://aec.edu.in/departments/aiml)

Campus photograph from the [Aditya University website](https://www.adityauniversity.in/).

**Made by Mudassir Faaiz &amp; Team**
