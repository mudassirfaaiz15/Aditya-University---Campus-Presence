# Campus Presence

Real-Time Campus Presence Intelligence System · Final-year B.Tech project for Aditya University.

## Run on Windows

Install Node.js 22 or newer with npm, then open the repository folder in VS Code.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
npm run typecheck
npm run build
```

In `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the development project's Connect or API Keys panel. These two values are browser-visible. The local dev server serves both the UI and the authenticated chat endpoint.

## Supabase and demo setup

1. Apply the SQL files in `supabase/migrations` in order on a fresh project. On a linked project with the Supabase CLI initialized, use `supabase db push`. For SQL Editor setup, run each migration once.
2. To provision demo accounts, temporarily set `SUPABASE_SECRET_KEY` and a strong `DEMO_PASSWORD` in your PowerShell session. Then run `node --env-file=.env.local scripts/demo.mjs`. Clear the privileged environment variable when finished. The setup creates six role-specific accounts using addresses such as `student@campus-demo.example.com` and `admin@campus-demo.example.com`. The aliases are student, faculty, faculty-two, assistant, assistant-two, and admin. Rerunning the script rotates their passwords to the configured demo password.
3. Run `supabase/demo-data.sql` in the development project's SQL Editor to create fictional officials, assignments, rosters, and attendance. For regular accounts, provision the account in Supabase Auth and assign its role from the Admin screen. Bootstrap the first administrator through trusted provisioning.
4. Keep demo accounts and fictional data in development. Configure invite-only sign-in in the hosted Supabase dashboard before onboarding campus users.

## Demo walkthrough

- Faculty opens **IBM Placement Preparation** and **Cloud Support Workshop** and sees that their rosters are separate. Download the sample CSV from the Roster tab. In Excel, format the roll and phone columns as Text before entering values. Upload an XLSX or CSV, choose the worksheet and column mapping, review the preview, and import. Repeat the import and check the added and updated totals.
- Open Morning and Evening on IBM. The sample student is Present in Morning and Absent in Evening. The second student starts Unmarked. Select an absent name to see its contact panel, and use **Export CSV** to download attendance.
- In another browser profile sign in as Student. Sign in as Assistant and update the assigned HOD with a one-minute expiry. Watch the student directory update, then switch to Unconfirmed when the expiry arrives. The second assistant is assigned to the Dean.
- Ask Campus can look up current cabin availability and authorized placement session summaries. It uses a live directory lookup when a model is unavailable. The AI request only receives relevant directory fields and accessible program/session summaries. It does not receive attendance rosters or contacts.

## Vercel and AI

Import the GitHub project into Vercel with the Vite preset, add the two public Supabase environment variables, and deploy. The SPA rewrite includes direct route refresh and leaves `/api/chat` available to the chat function.

The chat function supports Vercel AI Gateway authentication through the Vercel OIDC token or a server-only `AI_GATEWAY_API_KEY`. For AI in local development, supply a gateway key in `.env.local`. Optionally set `AI_GATEWAY_MODEL` to a supported model slug. The default is `openai/gpt-4.1-mini`. The AI route verifies Supabase Auth, uses the user's token for RLS-scoped reads, and limits model calls per account. Availability comes from the campus application database. Campus data changes should be entered through the app.

## Faculty directory and availability

The directory imports public teaching listings from the Aditya Engineering College department pages. The December 2026 snapshot covers 14 departments, including IT, CSE, Data Science, and AI & ML. Profile details link back to the source department and to official profiles or professional pages when supplied. The hero photograph is from the Aditya University website. Cabin locations and confirmations are maintained in Campus Presence.

For real faculty access, create an individual university account in Supabase Auth. In **Admin**, grant the **Official** role for cabin self-service or the **Faculty** role if the account also manages placement programs. Link the account to its profile in **Faculty self-service access**. Assistant assignments are configured separately. Run the demo SQL after the migrations to try both options with the fictional HOD.

Faculty see present, absent, unmarked, and expected counts on **Placement Programs**, with links to recent sessions. Counts across sessions represent attendance records, so a student in two sessions is counted twice.

## Campus ID registration

On the sign-in page choose Student, Operator, or Official. Students use their university roll number. Operators and officials use their employee ID. Select Register to enter your one-time activation code and create a password. IDs are case-insensitive and preserve leading zeros. Existing demo and administrator accounts remain available through Existing email account.

In Admin, verify the ID and use Issue an activation code. An operator must be assigned to a faculty profile, and an official’s account must be linked to their own profile. Enable placement management only for officials authorized to run training programs. Give the code privately to the approved person. A code works once and expires after seven days. Campus ID accounts use an internal sign-in alias and do not have a recovery mailbox. Campus administrators handle password recovery.

Deploy the Supabase `campus-register` Edge Function with the configuration in `supabase/config.toml`. It verifies a one-time approval before using the function’s server-side Supabase credential to create the Auth user. The database applies the approved role and assignment when the Auth user is created.
