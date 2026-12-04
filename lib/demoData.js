// ─────────────────────────────────────────────────────────────
// DEMO SEED DATA
// Every name, client and case in this file is fictional. Data is generated
// relative to "today" so dashboards, KPIs and weekly views always look
// current, no matter when the demo is opened.
//
// Each case carries two timing fields that, in production, were imported
// from the case management system the analysts worked in:
//   handleMins — active time the analyst spent working the case
//   cycleHrs   — hours from the case being received to being completed
// ─────────────────────────────────────────────────────────────

export const DEMO_PASSWORD = 'demo123';

export const SUBMISSION_TYPES = [
  { name: 'Standard Review', short: 'Standard',   desc: 'Routine review of a case from the previous business day. Counts toward the daily target.' },
  { name: 'Spot Check',      short: 'Spot check', desc: 'Random extra audit, usually of a new analyst or a new client.' },
  { name: 'Escalation',      short: 'Escalation', desc: 'A case flagged by a team leader or client for a closer look.' },
];

export const DEPARTMENTS = ['QA', 'Management'];

// Accounts shown on the sign-in screen (one click to sign in)
export const DEMO_USERS = [
  { id: 1, name: 'Alex Morgan',   username: 'admin',  role: 'admin',  department: 'Management', canApproveExceptions: true,  canChallenge: false,
    tagline: 'Full access, including reports, team setup and approvals' },
  { id: 2, name: 'Sofia Ramirez', username: 'sofia',  role: 'user',   department: 'QA',         canApproveExceptions: false, canChallenge: false,
    tagline: 'QA reviewer who logs reviews and manages her own to-do list' },
  { id: 3, name: 'Daniel Ortiz',  username: 'daniel', role: 'user',   department: 'QA',         canApproveExceptions: false, canChallenge: false,
    tagline: 'QA reviewer' },
  { id: 4, name: 'Grace Kim',     username: 'grace',  role: 'user',   department: 'QA',         canApproveExceptions: false, canChallenge: false,
    tagline: 'QA reviewer' },
  { id: 5, name: 'Henry Walsh',   username: 'viewer', role: 'viewer', department: 'Management', canApproveExceptions: false, canChallenge: true,
    tagline: 'Team leader who logs reviews, follows results and can dispute a review' },
];

export const FEATURED_LOGINS = ['admin', 'sofia', 'viewer'];

const TEAM_LEADERS = ['Olivia Bennett', 'Marcus Hale', 'Priya Nair'];

const CLIENTS = [
  ['Northwind Capital', 0], ['Blue Harbor Funding', 0], ['Summit Ridge Partners', 0], ['Crescent Lending', 0],
  ['Atlas Merchant Group', 1], ['Pinecrest Finance', 1], ['Redwood Business Credit', 1], ['Lakeside Capital', 1],
  ['Ironclad Funding', 2], ['Meridian Commercial', 2], ['Silverline Advance', 2], ['Horizon Growth Capital', 2],
];

// [name, base issue rate, improvement per week, avg handling minutes, minutes saved per week]
const ANALYSTS = [
  ['Carlos Mendez',    0.08, 0.000, 34, 0.0],
  ['Ana Lucia Torres', 0.26, 0.014, 52, 1.2],
  ['Kevin Park',       0.14, 0.004, 41, 0.4],
  ['Valeria Soto',     0.31, 0.022, 58, 1.6],
  ['Javier Molina',    0.07, 0.000, 30, 0.0],
  ['Natalie Cruz',     0.18, 0.008, 46, 0.8],
  ['Ricardo Flores',   0.15, 0.006, 39, 0.3],
  ['Camila Herrera',   0.11, 0.002, 36, 0.2],
];

const ISSUE_TYPES = [
  { name: 'Calculation Error',     description: 'Revenue, balances, ratios or amounts calculated incorrectly.', suggestedImpact: 'High' },
  { name: 'Incorrect Decision',    description: 'The approval, decline or terms are not supported by the case file.', suggestedImpact: 'High' },
  { name: 'Guideline Deviation',   description: 'The case was handled outside the client’s guidelines.', suggestedImpact: 'Medium' },
  { name: 'Missing Documentation', description: 'Required documents or fields are missing from the case.', suggestedImpact: 'Medium' },
  { name: 'Data Entry Error',      description: 'A value was typed or copied incorrectly.', suggestedImpact: 'Low' },
  { name: 'Notes & Formatting',    description: 'Case notes are incomplete or not in the standard format.', suggestedImpact: 'Low' },
  { name: 'Other',                 description: 'Any issue that does not fit the categories above.', suggestedImpact: '' },
];

const NOTES = {
  'Calculation Error':     ['Average monthly revenue overstated by about 12%.', 'Existing obligations not subtracted from the calculation.', 'Ending balance taken from the wrong statement month.'],
  'Incorrect Decision':    ['Approved amount is above the 15% of revenue guideline.', 'Declined, but the case met every approval criterion.', 'Term is too long for the risk shown in the file.'],
  'Guideline Deviation':   ['Client requires two months of statements, only one was used.', 'Industry is on the client’s restricted list.'],
  'Missing Documentation': ['Most recent bank statement is not attached.', 'Owner ID missing from the case.', 'Signed application not uploaded.'],
  'Data Entry Error':      ['Business start date entered as 2021 instead of 2012.', 'Requested amount typed with an extra zero.'],
  'Notes & Formatting':    ['Summary notes skip the risk section.', 'Old note template used.'],
  'Other':                 ['Duplicate case created by mistake.', 'Wrong client assigned to the case.'],
};

// ── Deterministic pseudo-random generator (same data on every reset) ──
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function prevBusinessDay(d) {
  const p = new Date(d);
  p.setDate(p.getDate() - (p.getDay() === 1 ? 3 : 1));
  return p;
}
function mondayOf(d) {
  const m = new Date(d);
  const dow = m.getDay();
  m.setDate(m.getDate() + (dow === 0 ? -6 : 1 - dow));
  m.setHours(0, 0, 0, 0);
  return m;
}

export function buildSeed(now = new Date()) {
  const rnd  = mulberry32(20260601);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  let id = 1000;

  const teamLeaders = TEAM_LEADERS.map((name, i) => ({ id: i + 1, name }));
  const clients     = CLIENTS.map(([name, tl], i) => ({ id: i + 1, name, tl: TEAM_LEADERS[tl] }));
  const analysts    = ANALYSTS.map(([name], i) => ({ id: i + 1, name }));
  const issueTypes  = ISSUE_TYPES.map((t, i) => ({ id: i + 1, ...t }));
  const users = DEMO_USERS.map(({ tagline, ...u }) => ({ ...u, password: DEMO_PASSWORD })); // eslint-disable-line no-unused-vars

  // Which reviewer covers which analysts
  const coverage = {
    'Sofia Ramirez': ['Carlos Mendez', 'Ana Lucia Torres', 'Kevin Park'],
    'Daniel Ortiz':  ['Valeria Soto', 'Javier Molina', 'Natalie Cruz'],
    'Grace Kim':     ['Ricardo Flores', 'Camila Herrera'],
  };
  const reliability = { 'Sofia Ramirez': 0.96, 'Daniel Ortiz': 0.86, 'Grace Kim': 0.92 };
  const cfg = Object.fromEntries(ANALYSTS.map(a => [a[0], { base: a[1], imp: a[2], mins: a[3], speedUp: a[4] }]));

  const WEEKS = 8;
  const thisMonday = mondayOf(now);
  const start = new Date(thisMonday);
  start.setDate(start.getDate() - (WEEKS - 1) * 7);

  const deals = [];

  function makeCase({ reviewer, analyst, prodDay, reviewDay, type, weekIdx }) {
    const c    = cfg[analyst];
    const rate = Math.max(0.03, c.base - c.imp * weekIdx) * (type === 'Escalation' ? 1.8 : 1);
    const cl   = pick(clients);
    const created = new Date(reviewDay);
    created.setHours(8 + Math.floor(rnd() * 9), Math.floor(rnd() * 60), Math.floor(rnd() * 60), 0);
    if (created > now) return null;

    // Timing imported from the case management system
    const avgMins    = Math.max(18, c.mins - c.speedUp * weekIdx);
    const handleMins = Math.round(avgMins * (0.65 + rnd() * 0.75));
    const cycleHrs   = Math.round((3 + rnd() * 20 + (handleMins > 55 ? 10 : 0)) * 10) / 10;

    const d = {
      id: ++id,
      date: ymd(prodDay),
      client: cl.name,
      dealId: '',
      tl: cl.tl,
      analyst,
      accStatus: 'No Issues', accImpact: '', accIssueType: '', accDesc: '',
      submittedBy: reviewer,
      createdAt: created.toISOString(),
      editedBy: '', editedAt: null,
      submissionType: type,
      handleMins, cycleHrs,
    };

    if (rnd() < Math.min(rate, 0.9)) {
      const t = rnd() < 0.08 ? issueTypes.find(x => x.name === 'Other') : pick(issueTypes.filter(x => x.name !== 'Other'));
      d.accStatus = 'Issue Found';
      d.accIssueType = t.name;
      d.accImpact = t.suggestedImpact && rnd() < 0.75 ? t.suggestedImpact : pick(['Low', 'Medium', 'High']);
      d.accDesc = pick(NOTES[t.name] || NOTES.Other);
    }
    return d;
  }

  for (let w = 0; w < WEEKS; w++) {
    for (let day = 0; day < 5; day++) {
      const reviewDay = new Date(start);
      reviewDay.setDate(start.getDate() + w * 7 + day);
      if (reviewDay > now) continue;
      const prodDay = prevBusinessDay(reviewDay);
      if (prodDay < start) continue; // keep every chart week complete

      // Standard reviews: 3 per covered analyst per day (with occasional misses)
      Object.entries(coverage).forEach(([reviewer, list]) => {
        list.forEach(analyst => {
          const missed = rnd() > reliability[reviewer];
          const n = missed ? Math.floor(rnd() * 3) : 3;
          for (let k = 0; k < n; k++) {
            const d = makeCase({ reviewer, analyst, prodDay, reviewDay, type: 'Standard Review', weekIdx: w });
            if (d) deals.push(d);
          }
        });
      });

      // Spot checks and escalations
      if (rnd() < 0.7) {
        const reviewer = pick(['Sofia Ramirez', 'Daniel Ortiz', 'Grace Kim', 'Alex Morgan']);
        const d = makeCase({ reviewer, analyst: pick(ANALYSTS)[0], prodDay, reviewDay, type: 'Spot Check', weekIdx: w });
        if (d) deals.push(d);
      }
      if (rnd() < 0.3) {
        const d = makeCase({ reviewer: 'Alex Morgan', analyst: pick(ANALYSTS)[0], prodDay, reviewDay, type: 'Escalation', weekIdx: w });
        if (d) deals.push(d);
      }
    }
  }

  // Case references: oldest first so the newest reviews have the highest numbers
  deals.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  deals.forEach((d, i) => { d.dealId = 'CR-' + (24180 + i); });
  deals.reverse();

  // ── KPI exceptions (one pending, one approved) ──
  const lastMonday = new Date(thisMonday); lastMonday.setDate(lastMonday.getDate() - 7);
  const twoAgo     = new Date(thisMonday); twoAgo.setDate(twoAgo.getDate() - 14);
  const exceptions = [
    { id: 1, weekStart: ymd(lastMonday), reviewerName: 'Daniel Ortiz', analystName: 'Valeria Soto', day: null,
      reason: 'Analyst was on PTO Thursday and Friday, not enough cases to review.', status: 'pending',
      proposedBy: 'Daniel Ortiz', proposedAt: new Date(lastMonday.getTime() + 4 * 864e5).toISOString(), resolvedBy: null, resolvedAt: null },
    { id: 2, weekStart: ymd(twoAgo), reviewerName: 'Sofia Ramirez', analystName: 'Kevin Park', day: null,
      reason: 'System outage on Tuesday, no cases were produced.', status: 'approved',
      proposedBy: 'Sofia Ramirez', proposedAt: new Date(twoAgo.getTime() + 2 * 864e5).toISOString(), resolvedBy: 'Alex Morgan', resolvedAt: new Date(twoAgo.getTime() + 3 * 864e5).toISOString() },
  ];

  // ── Challenges (a team leader disputes a review) ──
  const issueCases = deals.filter(d => d.accStatus === 'Issue Found' && d.submissionType === 'Standard Review');
  const challenges = [issueCases[3], issueCases[12]].filter(Boolean).map((d, i) => ({
    id: i + 1,
    dealId: d.dealId, dealDbId: d.id, analyst: d.analyst, client: d.client, dealDate: d.date,
    submittedBy: 'Henry Walsh',
    reason: i === 0
      ? 'The analyst followed the updated guideline the client sent this week. Please review again.'
      : 'The document was uploaded after the review. The case is complete now.',
    status: i === 0 ? 'pending' : 'approved',
    proposedAt: new Date(new Date(d.createdAt).getTime() + 36e5 * 5).toISOString(),
    resolvedBy: i === 0 ? null : 'Alex Morgan',
    resolvedAt: i === 0 ? null : new Date(new Date(d.createdAt).getTime() + 36e5 * 26).toISOString(),
    resolutionNote: i === 0 ? null : 'Confirmed, the document was in the case. Review adjusted.',
  }));

  return { deals, clients, analysts, teamLeaders, issueTypes, qualityIssueTypes: [], users, exceptions, challenges, seededAt: now.toISOString() };
}
