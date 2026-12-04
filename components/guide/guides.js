// Page titles, one-line descriptions and "Try it" steps for every page.
// Keep each step concrete so a first-time visitor can try it in seconds.

export const GUIDES = {
  overview: {
    title: 'Dashboard',
    what: 'Every reviewed case in one place: how many had issues, which issues repeat, and which analysts and clients need attention.',
    steps: [
      'Change the period or pick an analyst. Every number and chart updates together.',
      'In “Issues by type”, see which mistakes repeat most.',
      'Scroll to the case list and open a case to read the reviewer’s notes.',
      'Team leaders can dispute a review from the case details.',
    ],
  },
  submit: {
    title: 'Log a review',
    what: 'The form a reviewer or team leader fills in after checking a case. It suggests the right impact level and blocks duplicate reviews.',
    steps: [
      'Pick a client. The team leader fills in on its own.',
      'Choose the analyst and type a new case reference, for example CR-99001.',
      'Mark the result. If you found an issue, pick its type and the portal suggests the impact.',
      'Select Save review, then find it at the top of the Dashboard.',
    ],
  },
  todo: {
    title: 'To do',
    what: 'A personal task list for each reviewer, saved in this browser.',
    steps: ['Add a task with a due date and priority.', 'Tick it off when it is done.'],
  },
  kpis: {
    title: 'KPIs',
    what: 'Weekly targets for reviewers and analysts. Handling and turnaround times come from the case management system the team worked in.',
    steps: [
      'Reviewers tab: each analyst needs 3 reviews per day. Red cells are missed days.',
      'If a day was missed for a valid reason, request an exception. Admins approve it right away.',
      'Analysts tab: compare quality (issue rate) with speed (handling time and turnaround).',
      'Use Previous week to look back in time.',
    ],
  },
  scorecard: {
    title: 'Scorecard',
    what: 'One card per analyst and team leader with reviews, issue rate, impact breakdown and ranking.',
    steps: ['Change the dates to build a weekly or monthly scorecard for one-on-ones.'],
  },
  progress: {
    title: 'Progress',
    what: 'Shows whether coaching worked, and how analysts, groups or team leaders compare, using their issue rate across two or more periods.',
    steps: [
      'Step 1: pick who to compare: analysts, saved groups or team leaders. Start from the saved example group, or add people one by one.',
      'Step 2: choose the periods: a quick option, or Custom periods to add as many as you need.',
      'Read the result below: Improved, No change or Got worse for each one, and a Side by side ranking to compare them with each other.',
      'Save the analysts as a group to come back to them later.',
    ],
  },
  reports: {
    title: 'Reports',
    what: 'Ready-made reports to share with managers and clients. Pick one, choose a period, preview it and download it.',
    steps: [
      'Step 1: choose a report.',
      'Step 2: pick a period such as Last week or This month, and filter by team leader.',
      'Step 3: check the summary and preview, then download it as Excel (CSV) or PDF.',
    ],
  },
  activity: {
    title: 'Activity & approvals',
    what: 'Who did what and when, plus the requests that need an admin decision: KPI exceptions and disputed reviews.',
    viewer: {
      what: 'The reviews you disputed and what the approvers decided.',
      steps: [
        'The tiles show how many of your disputes are waiting, approved or rejected.',
        'Open a case with an issue on the Dashboard and choose “Dispute this review” to send a new one.',
        'When a dispute is decided, you see the approver’s note here.',
      ],
    },
    steps: [
      'The tiles at the top show what needs your decision. Click the first one to jump to it.',
      'Activity log: filter by Reviews, Requests or Sign-ins, or search by case or person.',
      'Open Exception requests or Disputed reviews to see what is waiting.',
      'Approve or reject a request. In the demo, the master password is demo123.',
    ],
  },
  team: {
    title: 'Team',
    what: 'The lists behind every dropdown: clients, team leaders and analysts.',
    steps: [
      'Rename an analyst or client. Their past reviews update too, so history stays consistent.',
      'Add a client and assign its team leader. Press Enter to save.',
      'Tick the box on a card to select several and delete them together.',
    ],
  },
  settings: {
    title: 'Settings',
    what: 'Users and permissions, and the issue types reviewers can choose from.',
    steps: [
      'Users: the three cards explain each role. Filter by role or search, then create a user and sign in as them to see what the role can access.',
      'Issue types: add one with a suggested impact. It appears in the review form right away, and each one shows how many reviews use it.',
    ],
  },
};

// Suggested path shown in the welcome tour, per role
export function tourFor(user) {
  if (!user) return [];
  if (user.role === 'admin') return [
    ['overview', 'See how the team is doing this month'],
    ['kpis',     'Check targets, quality and handling time'],
    ['submit',   'Log a review yourself'],
    ['activity', 'Approve a pending request'],
    ['reports',  'Download a report'],
  ];
  if (user.role === 'viewer') return [
    ['overview', 'Review your team’s results and open a case'],
    ['submit',   'Log a review'],
    ['activity', 'Follow the reviews you disputed'],
  ];
  return [
    ['submit',    'Log a review'],
    ['overview',  'Find it on the Dashboard'],
    ['todo',      'Plan your tasks'],
  ];
}

// Page copy for the signed-in user (some pages read differently for non-admins)
export function guideFor(id, user) {
  const g = GUIDES[id];
  if (g?.viewer && user && user.role !== 'admin') return { ...g, ...g.viewer };
  return g;
}
