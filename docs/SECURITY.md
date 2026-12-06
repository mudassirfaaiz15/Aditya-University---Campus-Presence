# Security model

- **Browser holds only public config**: `VITE_SUPABASE_URL` and the Supabase *publishable* key. No service-role key, database password or AI key is ever bundled (`VITE_` is used only for these two).
- **Row-level security on every table.** Students cannot read placement programs, rosters or contacts; officials and placement staff see only programs they own or are staff on.
- **Canonical status writes go through `publish_faculty_status` / `clear_faculty_status`** (security definer). They authorise *self* (linked official), *operator* (explicit assignment) or *admin*; direct table writes are denied.
- **Registration** runs in `register_account` (rate-limited per IP, validates identifiers, bcrypt-hashes the password inside Postgres). Passwords are never stored in browser storage, profile tables or logs. Officials link their faculty profile themselves (`claim_faculty_profile`: official accounts only, one profile per account, first claim wins, rate-limited, audited) or through the admin-maintained `employee_registry`; operators choose the officials they assist (`operator_add_official`, max 25, audited) and officials can remove them. There are no activation codes or approval screens.
- **Ask Campus** (`/api/chat`) runs server-side with the *user's* JWT, so every lookup is subject to the same RLS. It is read-only, rate-limited (20 req/min), strips untrusted text before sending it to the model, and the model key (`AI_GATEWAY_API_KEY` or Vercel OIDC) lives only in server env.
- **Exports** neutralise spreadsheet formula injection and exclude contact details unless explicitly requested by authorised staff.
- **Audit log** records role changes, links, assignments, password resets and admin edits.
- **Daily reset**: `pg_cron` clears statuses at 5:00 PM IST Mon–Sat, and a one-minute `presence_tick` expires statuses and applies/restores calendar-driven statuses, server-side.
- **Account deletion**: `delete_my_account` removes only the caller's own account (rate-limited, the last administrator is protected) and writes an audit entry without personal details.

### Known limitations
- No email-based password recovery (accounts use roll numbers / employee IDs); admins reset passwords.
- Self-service claiming trusts the person who registers with an employee ID; a wrong claim must be undone by an admin. Institutional SSO would be the production path.
