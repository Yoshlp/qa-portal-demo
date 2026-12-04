# QA Portal — Interactive Demo

**▶ Live demo: [qa-portal-demo.vercel.app](https://qa-portal-demo.vercel.app)** — click a demo account to sign in, no setup needed.

A quality review portal for case-processing teams. Analysts work cases; reviewers check a daily sample of those cases and log what they find. The portal turns those reviews into issue rates, targets, scorecards and reports, so team leaders know where to coach.

> **Demo with sample data only.** Every name, client and case is fictional. The production version was built for a real operations team and later migrated into the company's internal CRM, where it continued to grow with new features.

![Dashboard](docs/screenshots/03-dashboard.png)

## Try it in 30 seconds

1. Open the [live demo](https://qa-portal-demo.vercel.app) or run it locally (see below).
2. Click one of the demo accounts on the sign-in screen.
3. Follow the welcome tour. Every page also has a short **How to try this page** guide, and the **Guide** button at the top opens a full user guide: what every tool does and what to use it for, searchable and adapted to your role.

| Account | Role | What to look at |
|---|---|---|
| `admin` | Administrator | Everything: dashboard, KPIs, scorecard, progress, reports, approvals, team and settings |
| `sofia` | QA reviewer | Log a review, find it on the dashboard and plan your tasks |
| `viewer` | Team leader | Log a review, follow results and dispute a review you disagree with |

All accounts use the password `demo123`. Other reviewers: `daniel`, `grace`.

Changes are saved in your own browser, so you can create, edit and delete freely. Use **Reset data** at the top of the page to start over.

## What it does

| Area | Description |
|---|---|
| **Dashboard** | Cases reviewed, issue rate against the 20% target, high-impact issues and handling time, with period-over-period change. Weekly trend, issues by type, analysts and clients ranked by issue rate, and a searchable list of every reviewed case. |
| **Log a review** | Case reference, client (team leader fills in automatically), analyst, review type, result, issue type with a suggested impact, and notes. Blocks duplicate reviews. |
| **KPIs** | Reviewers: 3 reviews per analyst per day, with an exception workflow for PTO or outages. Analysts: issue rate and high-impact issues from QA reviews, plus **handling time and turnaround imported from the case management system**, shown together in a quality-versus-speed chart. |
| **Scorecard & Progress** | Ranked analyst and team leader cards. Progress compares analysts, saved groups or team leaders over two or more periods, with before/after verdicts and a side-by-side ranking, to measure the effect of coaching. |
| **Reports** | Five ready-made reports (team performance, issue breakdown, client quality, reviewer activity, full review log) built in three steps: pick a report, a period and filters, then preview with summary tiles and download as CSV or PDF. |
| **Activity & approvals** | A searchable, filterable activity timeline, reviewer output, and cards for KPI exception requests and disputed reviews that admins approve or reject. |
| **Team & Settings** | Clients, team leaders, analysts, users, roles and issue types, as searchable cards with stats. Renames update past reviews. |
| **Review types** | Standard review (counts toward the daily target), spot check and escalation. |
| **Light and dark mode** | Full theme support, responsive down to mobile. |

## Screenshots

| | |
|---|---|
| ![Sign in](docs/screenshots/01-sign-in.png) | ![Welcome tour](docs/screenshots/02-welcome-tour.png) |
| ![Log a review](docs/screenshots/04-log-a-review.png) | ![Analyst KPIs](docs/screenshots/05-analyst-kpis.png) |
| ![Reports](docs/screenshots/06-reports.png) | ![Scorecard](docs/screenshots/07-scorecard.png) |
| ![Dark mode](docs/screenshots/08-dark-mode.png) | ![Progress](docs/screenshots/09-progress.png) |

## Tech stack

- **Next.js 16** (App Router) and **React 19**
- **Chart.js** for charts, **jsPDF** with **jspdf-autotable** for PDF reports
- **IBM Plex Sans** and a custom design system in plain CSS, with light and dark tokens
- Production version: Supabase (Postgres) backend, server-side auth with hashed passwords and signed sessions, and timing data imported from the case management system
- Demo version: an in-browser data store (`lib/demoStore.js`) that implements the same API actions, seeded with 8 weeks of realistic, date-relative sample data (`lib/demoData.js`)

The interface talks to a single action-based API (`lib/api.js`), so the demo swaps the backend without changing the pages.

## How it was built

Designed and developed with AI-assisted programming, then refined through daily use by the QA team: the metrics, workflows and permissions evolved from real feedback.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Deploy for free on [Vercel](https://vercel.com/new) by importing this repository; no environment variables are needed.

## Project structure

```
app/                 Sign-in page and portal shell
components/          One folder per page (overview, kpis, reports, …) plus shared UI
components/guide/    Welcome tour, page guides and the demo strip
components/layout/   Sidebar navigation
hooks/               Auth and data context
lib/                 API router, demo store, sample data, chart theme and helpers
```

---

Built by [Yoshua Castellanos](https://linkedin.com/in/yoshuacastellanos).
