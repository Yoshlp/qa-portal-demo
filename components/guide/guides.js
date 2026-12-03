// Short "how to use this page" guides shown at the top of every page.
// Keep each step concrete so a first-time visitor can try it in seconds.

export const GUIDES = {
  dashboard: {
    title: 'Accuracy Dashboard',
    what: 'Every reviewed deal and whether the analyst entered it correctly (data, structure, numbers). The cards at the top summarize the current filters.',
    steps: [
      'Use the filters (team leader, analyst, client, dates) to narrow the list. The metrics and charts update instantly.',
      'Click a Deal ID or the description icon to open the full review notes.',
      'Set Status = "Issue Found" to see only the errors and which issue types repeat most.',
      'Select several rows (admins) to run bulk actions such as moving deals to a different date.',
    ],
  },
  quality: {
    title: 'Quality Dashboard',
    what: 'Same deals, but judged on the quality of the decision: was the offer amount, term and approval/decline right for the risk?',
    steps: [
      'Compare an analyst here and on the Accuracy dashboard: someone can enter data perfectly and still make weak offers.',
      'Filter by Impact = High to find the reviews that matter most.',
      'Open a deal to read the reviewer’s explanation.',
    ],
  },
  overview: {
    title: 'Overview',
    what: 'Accuracy and quality together: trend over time, status distribution, top issue types and the analysts and clients with the highest issue rate.',
    steps: [
      'Look at "Issues over time" to see whether the team is improving week over week.',
      'Check "Issue rate by analyst" to spot who needs coaching.',
      'Scroll down to "All submissions" for the combined table.',
    ],
  },
  submit: {
    title: 'Submit Deal',
    what: 'The form reviewers use to log a review. It enforces the rules of each department and prevents duplicates.',
    steps: [
      'Pick a client: the team leader fills in automatically.',
      'Choose the analyst and type a new Deal ID (e.g. #99001). Typing an existing ID shows a duplicate warning.',
      'Mark Accuracy and Quality as "No Issues" or "Issue Found". When there is an issue, pick the type: the portal suggests the right impact level.',
      'Save, then find your new review at the top of the Accuracy dashboard.',
    ],
  },
  reports: {
    title: 'Reports',
    what: 'Ready-to-share exports: dashboard data, team summaries, activity by reviewer, reviewer and analyst KPIs, and progress reports.',
    steps: [
      'Choose a report tab and a date range.',
      'Download it as CSV for Excel, or as a formatted PDF where available.',
    ],
  },
  team: {
    title: 'Team',
    what: 'The reference data behind every dropdown: clients, team leaders and analysts.',
    steps: [
      'Rename an analyst or client: all their past reviews are updated too, so history stays consistent.',
      'Mark an analyst as part of the Login team to move them to the Login QA workflow.',
    ],
  },
  progress: {
    title: 'Progress',
    what: 'Measures improvement: compares each analyst’s issue rate between two periods (for example, before and after a coaching session).',
    steps: [
      'Open the example preset "Coaching group": it compares the last 4 weeks with the 4 weeks before.',
      'Change the dates of Period A and B, or click "+ Add analyst" to build your own comparison.',
      'Save a group of analysts as a preset with "+ New preset" to reuse it later.',
    ],
  },
  scorecard: {
    title: 'Scorecard',
    what: 'One card per analyst with their review count, issue rate, high-impact issues and ranking.',
    steps: [
      'Switch between Accuracy and Quality.',
      'Use the date filters to build a weekly or monthly scorecard for one-on-ones.',
    ],
  },
  activity: {
    title: 'Activity & Approvals',
    what: 'Who did what and when, plus the approval queues: KPI exception requests and challenges raised by team leaders.',
    steps: [
      'Open the challenge or exception tabs to see pending requests.',
      'Approve or reject a request. In the demo, the master password is demo123.',
    ],
  },
  kpis: {
    title: 'KPIs',
    what: 'Reviewer KPI: review 3 deals per assigned analyst per day (from the previous business day). Analyst KPI: keep the issue rate under 20% with few high-impact errors.',
    steps: [
      'Look at the weekly grid: red days are missed targets.',
      'Use the week arrows to go back in time.',
      'If a day was missed for a valid reason (PTO, outage), request an exception. Admins can approve it right away.',
    ],
  },
  todo: {
    title: 'To Do',
    what: 'A personal task list for the reviewer, saved in this browser.',
    steps: ['Add a task with a due date and priority.', 'Tick it off when it is done.'],
  },
  settings: {
    title: 'Settings',
    what: 'Administration: users, roles and departments, and the accuracy and quality issue types (with their suggested impact).',
    steps: [
      'Create a user, then log out and sign in with it to see what that role can access.',
      'Add an issue type and set its suggested impact: it appears immediately in the Submit Deal form.',
    ],
  },
  loginqa: {
    title: 'Logins QA Dashboard',
    what: 'A separate audit of the Login team: each login is checked for accuracy and for risk flags that should have been escalated.',
    steps: [
      'Filter by status to separate accuracy issues from quality issues.',
      'Open a login review to read what was missed.',
    ],
  },
};

// Suggested path shown in the welcome tour, per role
export function tourFor(user) {
  if (!user) return [];
  if (user.role === 'admin') return [
    ['dashboard', 'See all reviews and filter by analyst or client'],
    ['overview',  'Spot trends and who needs coaching'],
    ['kpis',      'Check whether reviewers hit their daily targets'],
    ['submit',    'Log a review yourself'],
    ['activity',  'Approve a pending exception or challenge'],
    ['reports',   'Export a PDF or CSV report'],
  ];
  if (user.role === 'viewer') return [
    ['dashboard', 'Review your team’s results'],
    ['overview',  'See trends and the top issue types'],
    ['activity',  'Track the challenges you raised'],
  ];
  return [
    ['submit',    'Log a review'],
    ['dashboard', 'Find it in the Accuracy dashboard'],
    ['kpis',      'Check your daily targets'],
    ['scorecard', 'Compare analysts'],
  ];
}
