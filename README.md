# QA Portal — Interactive Demo

A quality-assurance portal for underwriting teams. Reviewers audit deals prepared by analysts, log any errors, and the portal turns those reviews into dashboards, KPIs, scorecards and exportable reports.

**▶ Live demo: [qa-portal-demo.vercel.app](https://qa-portal-demo.vercel.app)** — click any demo account to sign in.

> **This is a demo with sample data only.** All names, clients and deals are fictional. The production version of this system was built for a real underwriting operation and was later migrated into the company's internal CRM, where it continued to grow with new features.

![Accuracy dashboard](docs/screenshots/04-accuracy-dashboard.png)

## Try it in 30 seconds

1. Open the [live demo](https://qa-portal-demo.vercel.app), or run it locally (see below).
2. On the sign-in screen, click one of the demo accounts. No password needed.
3. Follow the **welcome tour**. Every page also has a **"How this page works"** panel with things to try.

| Account | Role | What to look at |
|---|---|---|
| `admin` | Administrator | Everything: dashboards, KPIs, reports, team setup, approvals, settings |
| `sofia` | QA reviewer | Submit a review, see your own daily KPI targets |
| `lucia` | Logins QA | The separate Login QA audit dashboard |
| `viewer` | Team leader (read-only) | View results and **challenge** a review you disagree with |

All accounts use the password `demo123`. More users: `daniel`, `grace`, `mateo`.

Changes are saved in your own browser (localStorage), so you can create, edit and delete freely. Use **Reset data** in the blue demo bar to start over.

## What it does

| Area | Description |
|---|---|
| **Accuracy & Quality dashboards** | Every reviewed deal with filters by team leader, analyst, client, reviewer, status, impact and dates. Metrics and trend charts update with the filters. |
| **Overview** | Accuracy vs. quality over time, status distribution, top issue types, and issue rate by analyst and by client. |
| **Submit Deal** | Review form with department rules, duplicate Deal ID detection, auto-filled team leader and suggested impact per issue type. |
| **KPIs** | Reviewer KPI (3 reviews per assigned analyst per day, based on the previous business day) and analyst KPI (issue rate under 20%, limited high-impact errors). Includes an exception workflow for PTO or outages. |
| **Scorecard** | One card per analyst with reviews, issue rate, impact breakdown and ranking, plus team leader performance. |
| **Progress** | Compares an analyst's issue rate across periods, for example before and after coaching, with saved presets. |
| **Reports** | CSV and PDF exports: dashboard data, team summary, reviewer activity, reviewer and analyst KPIs, and progress. |
| **Activity & approvals** | Activity log, KPI exception requests, and challenges raised by team leaders, approved with a master password. |
| **Team & Settings** | Clients, team leaders, analysts, users, roles, departments and issue types. Renames cascade to historical reviews. |
| **Roles** | Admin, reviewer and read-only viewer, across QA, Hybrid, Logins, Logins QA and Management departments. |
| **Dark mode** | Full light and dark themes. |

## Screenshots

| | |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) | ![Welcome tour](docs/screenshots/02-welcome-tour.png) |
| ![Overview](docs/screenshots/05-overview.png) | ![KPIs](docs/screenshots/06-kpis.png) |
| ![Scorecard](docs/screenshots/07-scorecard.png) | ![Submit a review](docs/screenshots/08-submit-review.png) |
| ![Guide panel](docs/screenshots/03-accuracy-dashboard-with-guide.png) | ![Dark mode](docs/screenshots/09-dark-mode.png) |

## Tech stack

- **Next.js 16** (App Router) and **React 19**
- **Chart.js** for charts, **jsPDF** and **html2canvas** for PDF reports
- Production version: **Supabase** (Postgres + REST), server-side auth with bcrypt-hashed passwords and signed JWT sessions
- Demo version: an in-browser data store (`lib/demoStore.js`) that implements the same API actions, seeded with 8 weeks of realistic, date-relative sample data (`lib/demoData.js`)

The UI talks to a single action-based API (`lib/api.js`), so the demo swaps the backend without changing any page components.

## How it was built

The portal was designed and developed with AI-assisted programming, then refined through daily use by the QA team: metrics, workflows and permissions evolved from real feedback.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Deploy for free on [Vercel](https://vercel.com/new) by importing this repository. No environment variables are needed.

## Project structure

```
app/            Sign-in page and portal shell
components/     One folder per page (dashboards, kpis, reports, …) plus shared UI
components/guide/  Welcome tour, per-page guides and the demo bar
hooks/          Auth and data context
lib/            API router, demo store, sample data and shared helpers
```

---

Built by [Yoshua Castellanos](https://linkedin.com/in/yoshuacastellanos).
