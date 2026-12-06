# Test results (2026-12-07)

| Check | Result |
|---|---|
| `npm run lint` | 0 errors, 0 warnings |
| `npm run typecheck` | pass |
| `npm test` (Vitest) | 15 / 15 passed |
| `npm run build` | pass |
| `npm run test:db` (live Supabase) | 61 / 61 passed |

`npm test` caught a real bug during development: the 5 PM IST reset helper computed 4:30 PM because `Date.UTC` truncates fractional hours. Fixed in `src/lib/time.ts`.

`npm run test:db` covers: directory readable by students; six mandatory officials present exactly once; students/other officials/unassigned operators cannot change a status; direct table writes blocked; an official's change reaches a student over Realtime and is read identically by a second account; an assigned operator's change is visible to students; students and non-placement officials cannot read programs, rosters or contacts; placement staff see their 3 programs; session counts are consistent (expected = present + absent + unmarked); students cannot mark attendance or call admin functions; calendar events apply and restore an official's status via the real `pg_cron` tick; officials can claim an unlinked faculty profile themselves (a profile already linked to someone else is refused, students and operators cannot claim), release it, and remove operators; operators can add/remove officials themselves and then update their status; any official can create a placement program, sees only their own programs, students cannot see it and the owner can delete it; a throwaway account can delete itself, can no longer sign in, and its claimed directory profile is released while the directory entry stays; an official can set a status with a custom duration (past durations rejected) and a status message that students see (students cannot set one); only officials create calendar events, ownership is forced server-side, private events stay private while public ones appear on the profile, other officials cannot edit them and bookkeeping columns cannot be written by clients; and, end to end through the real pg_cron tick, an event with an automatic status switches the official to "In a meeting" when it starts and restores the previous status and message when it ends.

## Live deployment checks (recorded on the sister v2 deployment, which runs the same code; this deployment was checked for the home page, sign-in, images and the /api/chat 401)

| Check | Result |
|---|---|
| Landing page served publicly (HTTP 200) | pass |
| `/api/chat` without a token | 401 (rejected) |
| `/api/chat` "Who is the registrar?" as a student | deterministic lookup → Dr. G Suresh, Unconfirmed |
| `/api/chat` "Is Dr. Ananya Rao available?" | deterministic lookup → Available, with confirmation time |
| Faculty photos via `/_vercel/image` | load (optimised from aec.edu.in) |

Screenshots exposed one layout bug, now fixed: dashboard cards overflowed horizontally on 390 px phones (grid items lacked `min-width: 0`).
| `/api/chat` open-ended question | **generative mode reaches the AI Gateway, which currently refuses with `customer_verification_required`** (the Vercel account must add a card to use free AI credit). The endpoint now returns a helpful fallback message instead of an empty reply. |
