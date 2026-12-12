# OpsTrail

**Your DevOps journey, tracked.** A progress tracker for a DevOps engineering roadmap: what there is to learn, what is done, what is blocking you, how much time you put in (with a live session timer), and email reminders.

It is made for a study group. Everyone creates their own account and keeps their own roadmap, progress, blockers and study time — one person's changes never touch another's.

| Layer    | Tech                                                                                |
| -------- | ----------------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Tailwind CSS 4, Vite, TanStack Query, React Router, Socket.IO |
| Backend  | Node.js, Express 5, Mongoose, Socket.IO, Nodemailer, node-cron, Zod                 |
| Sign-in  | Passwords hashed with `scrypt`; tokens signed with Node's own `crypto` (no extra library) |
| Database | MongoDB — locally, or Atlas when deployed                                           |

## Project structure

```
.
├── frontend/                 React + TypeScript + Tailwind
│   ├── vercel.json           lets client-side routes survive a refresh on Vercel
│   └── src/
│       ├── components/       layout, session timer, charts, dialogs, UI building blocks
│       ├── pages/            Dashboard, Roadmap, Blockers, Activity, Settings, Profile, Login
│       ├── hooks/            data queries and actions (mutations)
│       └── lib/              API client, sign-in state, formatters, real-time socket
└── backend/                  Express + Mongoose API
    ├── vercel.json           the reminder checks (four an hour)
    ├── src/
    │   ├── index.js          entry point on Vercel (the whole API as one function)
    │   ├── standalone.js     entry point on your own machine (socket, reminder timer)
    │   ├── models/           User, Module, Topic, Blocker, Session, Settings
    │   ├── routes/           auth, cron and the REST endpoints
    │   ├── seed/             the default roadmap, copied into each new account
    │   ├── services/         stats, plan, email, scheduler
    │   └── lib/              validation, dates, passwords, tokens, errors
    └── scripts/              smoke test, email preview
```

## Getting started

You need **Node.js 20.19 or newer** and a **local MongoDB** that is running.

```bash
npm run setup     # installs root, backend and frontend dependencies
npm run dev       # starts the API and the app together
```

Open **http://localhost:5173** and choose **Create account**. The API runs on http://localhost:5000.

To run it the way it would be deployed (the API serves the built frontend):

```bash
npm run build
npm start         # → http://localhost:5000
```

### First run

Nothing is written to the database until the first account is created. Every new account then gets its own copy of the default roadmap: **9 modules, 29 topics**, in an **18-week plan** whose day 1 is the day the account is created.

Both are easy to change later: **Roadmap → Edit plan**. Set `SEED_ROADMAP=false` in `backend/.env` before starting if new accounts should begin with an empty roadmap instead.

## Accounts

| Task               | How                                                                     |
| ------------------ | ----------------------------------------------------------------------- |
| Create an account  | **Create account** on the sign-in page — name, email and a password of at least 8 characters |
| Sign in / out      | The sign-in page; the sidebar has **Sign out**                          |
| Update the profile | **Profile** — name, email, time zone, password                          |
| Delete the account | **Profile → Delete this account**                                       |

A few rules:

- **Private by default.** Nothing opens without signing in, and every request only ever sees the signed-in account's own data.
- **Passwords** are hashed before they are stored. They are never returned by the API.
- **Changing the email or the password** asks for the current password.
- **A sign-in lasts 30 days** (`JWT_EXPIRES_SECONDS`), then the app asks again.
- **Time zone.** Each account has one (taken from the device at sign-up; change it on **Profile**). "Today", streaks and reminders follow it, so the server's own time zone never matters.
- **Deleting an account** removes its roadmap, topics, blockers, sessions and settings for good. It asks for the password and for the word `DELETE`.
- **Every delete in the app asks for confirmation first** — a topic, a module, a blocker, a logged session, the account.

## Daily use

| Task                      | How                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Track study time          | **Start session** in the top bar, pick a topic, stop it when done and write what you learned                             |
| Update a topic            | Click its status dot: to do → in progress → done. The pencil edits it, the note icon holds your notes                     |
| Record a blocker          | **Blockers → New blocker**, optionally linked to a topic (that topic then shows a lock until it is solved)               |
| Solve a blocker           | **Resolve** and write down the fix — solved blockers become a reference you can search later                             |
| Add time after the fact   | **Activity → Log time**                                                                                                  |
| Change the schedule       | **Roadmap → Edit plan** (start date and weeks per module) or **Settings** (daily goal)                                   |
| Shape the roadmap         | Add, rename, reorder or remove modules and topics — every account edits its own copy                                     |

A few rules the numbers follow:

- **Streak** — consecutive days on which you logged time **or** completed a topic.
- **Weeks** start on Monday.
- **Pace** — your actual progress compared with a straight line from day 1 to the end of the plan (within 5 % counts as "on track").
- **Real time** — on your own machine every change is pushed to all open tabs of the signed-in account. Where that connection is not available (Vercel), the page refreshes every 30 seconds.
- The session timer lives on the **server**: it keeps running through a refresh or a closed tab.

## Email reminders

Reminders are off until a mail server is configured.

1. Copy `backend/.env.example` to `backend/.env` and fill in: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`.
2. For **Gmail**: turn on 2-Step Verification, then create an **App Password** (Google Account → Security → 2-Step Verification → App passwords) and use that as `SMTP_PASS`. Your normal password will not work.
3. Restart the backend. Press **Send daily reminder now** in **Settings** to confirm that email arrives.
4. Choose where reminders go and when. Each person sets this for their own account in **Settings → Email reminders**; the address defaults to the account's email.

What gets sent:

- **Daily reminder** — only if the day's goal is not met, and at most once a day.
- **Weekly summary** — progress, pace, streak, topics completed, open blockers and next week's focus.

When they are sent:

- **On your own machine** the backend checks every minute, so each one goes out at the exact time that was chosen.
- **On Vercel** two things run: the app itself checks every time an open tab refreshes its numbers (about every 30 seconds), and `backend/vercel.json` schedules a check four times an hour. See below for what that means for the timing.

To see what the emails look like **without sending anything** (needs at least one account):

```bash
cd backend
npm run email:preview                              # the first account in the database
PREVIEW_USER=you@mail.com npm run email:preview    # …or a specific one
# → tmp/email-preview/daily.html and tmp/email-preview/weekly.html
```

## Configuration

### `backend/.env`

| Variable               | Default                                    | Purpose                                                                             |
| ---------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `PORT`                 | `5000`                                     | API port                                                                            |
| `MONGODB_URI`          | `mongodb://127.0.0.1:27017/opstrail`       | MongoDB connection string                                                           |
| `CLIENT_ORIGIN`        | `http://localhost:5173`                    | Frontend origin(s) allowed to call the API, comma-separated                         |
| `APP_URL`              | `http://localhost:5173`                    | Link used inside reminder emails                                                    |
| `JWT_SECRET`           | _unset_                                    | Signs sign-in tokens. A long random string; **required in production**              |
| `JWT_EXPIRES_SECONDS`  | `2592000`                                  | How long a sign-in lasts (30 days)                                                  |
| `CRON_SECRET`          | _unset_                                    | Protects `/api/cron/reminders`. Set it where scheduled jobs run (Vercel)            |
| `SEED_ROADMAP`         | `true`                                     | `false` → new accounts start with an empty roadmap                                  |
| `SMTP_HOST`            | _unset_                                    | Mail server; reminders stay off until set                                           |
| `SMTP_PORT`            | `587`                                      | `465` with `SMTP_SECURE=true`, else `587`                                           |
| `SMTP_SECURE`          | `false`                                    | Use TLS from the start                                                              |
| `SMTP_USER`            | _unset_                                    | Mail account                                                                        |
| `SMTP_PASS`            | _unset_                                    | App password                                                                        |
| `EMAIL_FROM`           | _unset_                                    | Sender, e.g. `"OpsTrail" <you@mail.com>`                                            |

Make a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### `frontend/.env`

| Variable        | Purpose                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `VITE_API_URL`  | Where the API is. Leave unset locally and when the backend serves the frontend. Set it when the two are hosted separately (Vercel). It is read at **build** time. |

Never commit `.env` — both are already in `.gitignore`.

## Scripts

| Where    | Command                  | Does                                                     |
| -------- | ------------------------ | -------------------------------------------------------- |
| root     | `npm run setup`          | Install all dependencies                                  |
| root     | `npm run dev`            | Backend + frontend together                              |
| root     | `npm run build`          | Production build of the frontend                         |
| root     | `npm start`              | Start the API (serves `frontend/dist` if it exists)      |
| backend  | `npm run dev`            | API only, restarts on file changes                       |
| backend  | `npm run smoke`          | End-to-end API test against a throwaway database         |
| backend  | `npm run email:preview`  | Render the reminder emails to files, without sending     |
| frontend | `npm run dev` / `build`  | Frontend only                                            |

`npm run smoke` starts the real server on port 5057 with a temporary database (`opstrail-smoke`), exercises every endpoint — accounts, the isolation between two accounts, deleting an account, reminders — and drops that database afterwards (86 checks). It never touches your own data and sends no real email.

## API

All endpoints are under `/api`. `GET /api/health` answers `200` when the database is reachable and `503` when it is not — use it as a readiness probe.

| Method & path                       | Purpose                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `GET /health`                       | Status of the database, real-time connection and email                  |
| `POST /auth/register`               | Create an account → token; starts with the default roadmap               |
| `POST /auth/login`                  | Sign in → token                                                          |
| `GET /auth/me`                      | The signed-in account                                                    |
| `PATCH /auth/profile`               | Name and time zone; email or password (needs `currentPassword`)          |
| `DELETE /auth/account`              | Delete the account and all of its data (needs `password`)                |
| `GET /cron/reminders`               | For scheduled jobs only: `Authorization: Bearer <CRON_SECRET>`           |
| `GET /stats?days=14`                | Everything the dashboard shows                                           |
| `GET /modules`                      | Modules with progress                                                    |
| `POST /modules`                     | Add a module                                                             |
| `PUT /modules/plan`                 | Re-lay the schedule (start date, weeks per module)                       |
| `PATCH /modules/:id`                | Edit a module                                                            |
| `DELETE /modules/:id`               | Delete a module and its topics                                           |
| `GET /topics?moduleId=`             | Topics (optionally for one module)                                       |
| `POST /topics`                      | Add a topic                                                              |
| `PATCH /topics/:id`                 | Status, notes, material, sub-points                                      |
| `DELETE /topics/:id`                | Delete a topic                                                           |
| `GET /blockers?status=`             | `open`, `resolved` or `all`                                              |
| `POST /blockers`                    | Add a blocker                                                            |
| `PATCH /blockers/:id`               | Edit, resolve or reopen                                                  |
| `DELETE /blockers/:id`              | Delete a blocker                                                         |
| `GET /sessions`                     | The running session and recent sessions                                  |
| `POST /sessions/start`              | Start the timer                                                          |
| `POST /sessions/:id/stop`           | Stop the timer and record the time                                       |
| `POST /sessions`                    | Log time by hand                                                        |
| `PATCH /sessions/:id`               | Correct a logged session                                                 |
| `DELETE /sessions/:id`              | Delete a logged session                                                  |
| `GET /settings`                     | Journey, goal and reminder settings                                      |
| `PUT /settings`                     | Save them                                                                |
| `GET /email/status`                 | Whether email is configured, and where reminders go                      |
| `POST /email/test`                  | Send a test email                                                        |
| `POST /email/daily` / `weekly`      | Send that email now                                                      |

`/health`, `/auth/*` and `/cron/*` are the only public endpoints. Everything else needs `Authorization: Bearer <token>` and only ever sees the signed-in account's own data.

## Deploying on Vercel

The frontend and the backend are deployed as **two projects** from the same repository.

### 1. A hosted database

Vercel has no local MongoDB. Create a free cluster on **MongoDB Atlas** (or any other host), add a database user, and allow access from any IP address (`0.0.0.0/0`) — Vercel's servers have no fixed address. Copy the connection string.

### 2. Push the code

Put the project in a Git repository on GitHub, GitLab or Bitbucket. Do **not** push `.env` files — the settings below go into Vercel instead.

### 3. Backend project

**Add New… → Project** → import the repository → set **Root Directory** to `backend`. Vercel recognises it as an **Express** app by itself — keep the framework it suggests. Add these environment variables:

| Variable         | Value                                                                   |
| ---------------- | ----------------------------------------------------------------------- |
| `MONGODB_URI`    | The Atlas connection string                                             |
| `JWT_SECRET`     | A long random string (see Configuration)                                 |
| `CRON_SECRET`    | Another long random string — without it the reminders job does nothing  |
| `CLIENT_ORIGIN`  | The frontend's Vercel URL, e.g. `https://opstrail.vercel.app`           |
| `APP_URL`        | The same URL (used in emails)                                           |
| `SMTP_*`, `EMAIL_FROM` | Optional — only for email reminders                                |

Deploy. Open `https://<your-backend>.vercel.app/api/health`: `"database": "up"` means it can reach the database.

### 4. Frontend project

Import the same repository again (recognised as a **Vite** app) → **Root Directory** `frontend` → add the environment variable `VITE_API_URL=https://<your-backend>.vercel.app/api` → deploy. It is read at build time, so it has to be there before the first deploy (or redeploy after adding it).

### 5. Connect them

Put the frontend's URL into `CLIENT_ORIGIN` and `APP_URL` of the backend project and redeploy the backend. Open the frontend and create the first account.

### What is different on Vercel

- **Reminders can be a few minutes late while nobody has the app open.** Vercel's free (Hobby) plan lets each scheduled job run once a day, started at any minute of its hour. `backend/vercel.json` therefore registers 96 jobs (four per hour), and every run sends whatever has come due. With the app open the reminder is on the minute; with it closed it usually arrives within about 15 minutes, and in rare cases up to an hour late.

  To make it exact in every case, let any free online scheduler (for example cron-job.org) request `https://<your-backend>.vercel.app/api/cron/reminders` once a minute with the header `Authorization: Bearer <CRON_SECRET>`. The endpoint is ready for that.

- **No live connection.** Pages refresh themselves every 30 seconds instead of being pushed to.
- **Cold starts.** The first request after a quiet moment takes a little longer.

If something does not work: `database: "down"` on `/api/health` → check `MONGODB_URI`. A blocked request in the browser → `CLIENT_ORIGIN` does not match the frontend's address. Requests to a wrong address → `VITE_API_URL` was missing when the frontend was built. A 404 when refreshing a page → the rewrite in `frontend/vercel.json` is missing.

## Things to know

- The backend is plain JavaScript (ES modules); the frontend is TypeScript.
- The roadmap in `backend/src/seed/roadmap.js` is only copied into **new** accounts. Editing that file later does not change anyone's existing roadmap — edit topics in the app instead.
