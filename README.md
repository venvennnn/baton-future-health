# Baton

Synthetic screening follow-up demo. The public site runs on the local case file and a seeded simulator. It does not connect to Malaffi, a hospital system, or a Department of Health registry.

```bash
npm install
cp .env.example .env.local
```

Demo sign-in works without environment variables. The server signs the session cookie with a built-in demo key. Set `BATON_SESSION_SECRET` in `.env.local` to a random string of at least 16 characters when you want to override that key. The variable stays on the server.

```bash
npm run dev
```

`npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` cover the checks used before deployment.

The overview at `/` is public. Workspace pages use a signed HttpOnly session cookie.

Demo credentials, for synthetic data only:

| Role | Username | Password | Opens |
| --- | --- | --- | --- |
| Clinician | `user` | `password` | `/cases` |
| Admin | `admin` | `password` | `/facilities` |

"Continue as Clinician" on the overview starts the Clinician session without the form. Admin access always uses the login form. The Login (Demo) menu opens that form as Clinician or as Admin. A Clinician session can open the overview, the case board, and case records. An Admin session can open the overview, facilities, capacity planning, governance, and illness settings. The header names the illness being shown. Only colorectal screening (FIT) has cases in the synthetic file. Other illness requirements stay in the browser.

## Accounts and workspaces

Account features are off unless `NEXT_PUBLIC_ENABLE_ACCOUNTS=true`. With the flag off, the site does not call Supabase and the demo is unchanged. With the flag on, the overview adds "Create a workspace" and "Log in". The Clinician and Admin demo logins still use the synthetic file and do not read or write Supabase.

Use one Supabase project for dev and another for production. In each project:

1. Create a project and copy the URL, anon key, and service-role key into `.env.local`. The service-role key and `GEMINI_API_KEY` stay on the server.
2. In the SQL editor, run `supabase/migrations/0001_organisations.sql` through `0006_storage.sql` in order, then `supabase/seed.sql`. Migration `0006` creates the private `imports` bucket. If the storage schema is not available in that editor, create a private bucket named `imports` in Storage.
3. In Authentication, enable email and password and email OTP. Require email confirmation.
4. Set `GEMINI_API_KEY` for drafts. Account drafts call `gemini-3.8-flash` only.
5. Set `CRON_SECRET`. Vercel calls `/api/cron/risk` nightly. The Edge Function in `supabase/functions/nightly-risk` can call the same route if you set `APP_URL` and `CRON_SECRET` on the function and schedule it.
6. Optional: `SENTRY_DSN`. Patient-shaped fields are scrubbed before an event is sent.

`node scripts/seed-dev.mjs` lists workspaces. It does not insert cases. An admin loads the synthetic cohort from Settings → Load sample data. `node scripts/reset-dev.mjs --yes` clears workspace tables in a non-production project and does not delete Auth users.

Workspaces show a persistent banner: synthetic or de-identified data only. The import screen requires that confirmation and rejects columns named name, Emirates ID, phone, email, or passport. A real pilot needs onshore hosting that meets ADHICS. That is marked `TODO(team)` in the migrations and the privacy page.
