# LEGION QA Management

React + TypeScript + Vite frontend, Vercel serverless API, and Supabase Postgres database.

## Access model

- Visitors can view the dashboard without an account. The public API response is limited to dashboard metrics; ticket IDs, titles, descriptions, links, comments, and bug-register details are not exposed to public visitors.
- Detailed registers and management screens require a team member to unlock editing with the shared password.
- The editor session is an eight-hour, signed, HttpOnly, SameSite=Strict cookie.
- All writes are checked server-side. Browser code never receives the Supabase secret key.
- Supabase Row Level Security must remain enabled with no public table policies.

## Required Vercel environment variables

Set these under **Vercel → Project → Settings → Environment Variables** for Production, Preview and Development as appropriate:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | `https://rpkmohxeuxbxndcmlyxd.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase Dashboard → Project Settings → API Keys → Secret key (`sb_secret_...`). A legacy `service_role` JWT can instead be stored as `SUPABASE_SERVICE_ROLE_KEY`. The API sends new `sb_secret_` keys only in the `apikey` header, as required by Supabase. |
| `EDITOR_PASSWORD` | A long, unique password shared only with authorized editors. |
| `EDITOR_SESSION_SECRET` | A separate random secret of at least 32 bytes, used to sign editor sessions. |

Do not prefix secrets with `VITE_`, place them in source files, or commit a real `.env` file. Do not use the publishable key as the server secret.

Generate a session secret with:

```bash
openssl rand -base64 48
```

## Local development

Install dependencies and pull environment variables from Vercel:

```bash
npm install
npx vercel login
npx vercel link
npx vercel env pull .env.local
npm run dev
```

`npm run dev` runs `vercel dev` so the frontend and `/api/*` functions work together. `npm run dev:vite` starts Vite alone; API routes will not work in that mode.

## Deploy

1. Push this project to a Git repository or import the project folder into Vercel.
2. Set the four environment variables above in Vercel.
3. Deploy. Vercel runs `npm run build` and serves `dist` plus the `/api` functions.
4. Open the public URL and confirm the dashboard loads.
5. Select **Unlock editing**, enter the shared password, create a test record, then lock editing and verify the public view is read-only.

## Data behavior

- The browser loads records through `GET /api/data`.
- Authenticated editor changes are sent as small table-level upserts/deletes through `POST /api/data`.
- Capacity rows use the unique `(employee_id, work_date)` key.
- Database-generated calculation columns are read from Supabase and are not written by the browser.
- Employees are seeded by the SQL setup script and are not editable in the app.
