// ─────────────────────────────────────────────────────────────
// DEMO SEED DATA
// Every name, client and deal in this file is fictional. The data is
// generated relative to "today" so dashboards, KPIs and weekly views
// always look current, no matter when the demo is opened.
// ─────────────────────────────────────────────────────────────

export const DEMO_PASSWORD = 'demo123';

// Accounts shown on the login screen (one click to sign in).
export const DEMO_USERS = [
  { id: 1, name: 'Alex Morgan',     username: 'admin',  role: 'admin',  department: 'Management', canApproveExceptions: true,  canChallenge: false, coReviewer: false,
    tagline: 'Full access: every dashboard, reports, team setup and approvals.' },
  { id: 2, name: 'Sofia Ramirez',   username: 'sofia',  role: 'user',   department: 'QA',         canApproveExceptions: false, canChallenge: false, coReviewer: false,
    tagline: 'QA reviewer: submits reviews and tracks her own KPIs.' },
  { id: 3, name: 'Daniel Ortiz',    username: 'daniel', role: 'user',   department: 'QA',         canApproveExceptions: false, canChallenge: false, coReviewer: false,
    tagline: 'QA reviewer.' },
  { id: 4, name: 'Grace Kim',       username: 'grace',  role: 'user',   department: 'Hybrid',     canApproveExceptions: false, canChallenge: false, coReviewer: false,
    tagline: 'Hybrid reviewer: can submit QA Reviews and Logins.' },
  { id: 5, name: 'Mateo Silva',     username: 'mateo',  role: 'user',   department: 'Logins',     canApproveExceptions: false, canChallenge: false, coReviewer: false,
    tagline: 'Logins team: records login reviews.' },
  { id: 6, name: 'Lucia Fernandez', username: 'lucia',  role: 'user',   department: 'Logins QA',  canApproveExceptions: false, canChallenge: false, coReviewer: false,
    tagline: 'Logins QA: audits the login team (Login QA dashboard).' },
  { id: 7, name: 'Henry Walsh',     username: 'viewer', role: 'viewer', department: 'Management', canApproveExceptions: false, canChallenge: true,  coReviewer: false,
    tagline: 'Team leader (read-only): views results and can challenge a review.' },
];

// Accounts highlighted on the login screen
export const FEATURED_LOGINS = ['admin', 'sofia', 'lucia', 'viewer'];

const TEAM_LEADERS = ['Olivia Bennett', 'Marcus Hale', 'Priya Nair'];

const CLIENTS = [
  ['Northwind Capital', 0], ['Blue Harbor Funding', 0], ['Summit Ridge Partners', 0], ['Crescent Lending', 0],
  ['Atlas Merchant Group', 1], ['Pinecrest Finance', 1], ['Redwood Business Credit', 1], ['Lakeside Capital', 1],
  ['Ironclad Funding', 2], ['Meridian Commercial', 2], ['Silverline Advance', 2], ['Horizon Growth Capital', 2],
];

// [name, isLoginTeam, base issue rate, improvement per week]
const ANALYSTS = [
  ['Carlos Mendez',    false, 0.10, 0.000],
  ['Ana Lucia Torres', false, 0.24, 0.012],
  ['Kevin Park',       false, 0.14, 0.004],
  ['Valeria Soto',     false, 0.30, 0.020],
  ['Javier Molina',    false, 0.08, 0.000],
  ['Natalie Cruz',     false, 0.18, 0.008],
  ['Ricardo Flores',   true,  0.16, 0.006],
  ['Camila Herrera',   true,  0.12, 0.002],
  ['Andres Vega',      true,  0.22, 0.010],
  ['Paula Jimenez',    true,  0.09, 0.000],
];

// Login-team analysts that still get regular QA reviews
export const QA_ELIGIBLE_LOGIN_ANALYST_NAMES = ['Ricardo Flores'];

const ACC_ISSUES = [
  { name: 'Deal Structure & Terms', description: 'Wrong structure, payment frequency or terms set up on the deal.', suggestedImpact: 'High' },
  { name: 'Financial Accuracy',     description: 'Revenue, balances or ratios calculated or entered incorrectly.', suggestedImpact: 'High' },
  { name: 'Data Completeness',      description: 'Required fields or documents are missing from the file.', suggestedImpact: 'Medium' },
  { name: 'Template & Formatting',  description: 'Wrong template used or notes not formatted to standard.', suggestedImpact: 'Low' },
  { name: 'Login Documentation',    description: 'Login notes or required login documents incomplete.', suggestedImpact: 'Medium', isLoginIssue: true },
  { name: 'Other',                  description: 'Any accuracy issue that does not fit the categories above.', suggestedImpact: '' },
];

const QUAL_ISSUES = [
  { name: 'Offer Amount Off',     description: 'The offer amount does not match what the file supports.', suggestedImpact: 'High' },
  { name: 'Term Issue',           description: 'Term length is not appropriate for the risk profile.', suggestedImpact: 'High' },
  { name: 'Unfundable Offer',     description: 'The offer cannot be funded as presented.', suggestedImpact: 'High' },
  { name: 'Missing Information',  description: 'Key information needed to judge the offer is missing.', suggestedImpact: 'Medium' },
  { name: 'Inaccurate decline',   description: 'The deal was declined but met the criteria to be approved.', suggestedImpact: '' },
  { name: 'Login Risk Flag Missed', description: 'A risk flag visible at login was not escalated.', suggestedImpact: 'Medium', isLoginIssue: true },
  { name: 'Other',                description: 'Any quality issue that does not fit the categories above.', suggestedImpact: '' },
];

const ACC_NOTES = {
  'Deal Structure & Terms': ['Daily payment set up as weekly on the offer.', 'Term entered as 9 months, file supports 6.', 'Holdback percentage does not match the contract.'],
  'Financial Accuracy':     ['Average monthly revenue overstated by about 12%.', 'Ending balance taken from the wrong statement month.', 'Existing positions not subtracted from the calculation.'],
  'Data Completeness':      ['Missing the most recent bank statement.', 'Owner ID not attached to the file.', 'Business start date left blank.'],
  'Template & Formatting':  ['Old underwriting template used.', 'Notes section not following the standard format.'],
  'Login Documentation':    ['Login notes missing the industry check.', 'Application uploaded without signature page.'],
  'Other':                  ['Duplicate file created by mistake.', 'Wrong client assigned to the deal.'],
};
const QUAL_NOTES = {
  'Offer Amount Off':     ['Offer is above the 15% of revenue guideline.', 'Offer too conservative for a clean file with strong balances.'],
  'Term Issue':           ['Term too long for a business with negative days.', 'Shorter term would fit the cash flow better.'],
  'Unfundable Offer':     ['Too many existing positions for this offer to fund.', 'Industry is on the restricted list.'],
  'Missing Information':  ['No explanation for the large deposit in month 2.', 'Credit summary not reviewed in the notes.'],
  'Inaccurate decline':   ['Decline reason does not match the file, deal met the criteria.'],
  'Login Risk Flag Missed': ['NSF activity at login was not flagged.'],
  'Other':                ['Offer sent to the wrong contact.'],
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
  const analysts    = ANALYSTS.map(([name, isLoginTeam], i) => ({ id: i + 1, name, isLoginTeam }));
  const issueTypes        = ACC_ISSUES.map((t, i)  => ({ id: i + 1, isLoginIssue: false, ...t }));
  const qualityIssueTypes = QUAL_ISSUES.map((t, i) => ({ id: i + 1, isLoginIssue: false, ...t }));
  const users = DEMO_USERS.map(({ tagline, ...u }) => ({ ...u, password: DEMO_PASSWORD })); // eslint-disable-line no-unused-vars

  // Which reviewer covers which analysts
  const coverage = {
    'Sofia Ramirez': ['Carlos Mendez', 'Ana Lucia Torres', 'Kevin Park'],
    'Daniel Ortiz':  ['Valeria Soto', 'Javier Molina', 'Natalie Cruz'],
    'Grace Kim':     ['Ricardo Flores', 'Kevin Park'],
  };
  const reviewerReliability = { 'Sofia Ramirez': 0.96, 'Daniel Ortiz': 0.85, 'Grace Kim': 0.9 };
  const analystCfg = Object.fromEntries(ANALYSTS.map(a => [a[0], { base: a[2], imp: a[3], login: a[1] }]));

  const WEEKS = 8;
  const thisMonday = mondayOf(now);
  const start = new Date(thisMonday);
  start.setDate(start.getDate() - (WEEKS - 1) * 7);

  const deals = [];
  const clientFor = () => pick(clients);

  function makeDeal({ reviewer, analyst, prodDay, reviewDay, type, weekIdx }) {
    const cfg  = analystCfg[analyst];
    const rate = Math.max(0.03, cfg.base - cfg.imp * weekIdx);
    const c    = clientFor();
    const hour = 8 + Math.floor(rnd() * 9);
    const created = new Date(reviewDay);
    created.setHours(hour, Math.floor(rnd() * 60), Math.floor(rnd() * 60), 0);
    if (created > now) return null;

    const d = {
      id: ++id,
      date: ymd(prodDay),
      client: c.name,
      dealId: '#' + (48210 + id),
      dealUrl: '',
      tl: c.tl,
      analyst,
      accStatus: 'No Issues', accImpact: '', accIssueType: '', accDesc: '',
      qualStatus: '', qualImpact: '', qualIssueType: '', qualDesc: '',
      submittedBy: reviewer,
      createdAt: created.toISOString(),
      editedBy: '', editedAt: null,
      submissionType: type,
    };

    const accPool  = issueTypes.filter(t => type === 'Login QA' || !t.isLoginIssue);
    const qualPool = qualityIssueTypes.filter(t => type === 'Login QA' || !t.isLoginIssue);

    if (rnd() < rate) {
      const t = pick(accPool.filter(x => x.name !== 'Other').concat(rnd() < 0.15 ? [accPool.find(x => x.name === 'Other')] : []));
      d.accStatus = 'Issue Found';
      d.accIssueType = t.name;
      d.accImpact = t.suggestedImpact && rnd() < 0.75 ? t.suggestedImpact : pick(['Low', 'Medium', 'High']);
      d.accDesc = pick(ACC_NOTES[t.name] || ACC_NOTES.Other);
    }
    if (type !== 'Login') {
      d.qualStatus = 'No Issues';
      if (rnd() < rate * 0.7) {
        const t = pick(qualPool);
        d.qualStatus = 'Issue Found';
        d.qualIssueType = t.name;
        d.qualImpact = t.suggestedImpact && rnd() < 0.75 ? t.suggestedImpact : pick(['Low', 'Medium', 'High']);
        d.qualDesc = pick(QUAL_NOTES[t.name] || QUAL_NOTES.Other);
      }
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

      // QA reviews: 3 per covered analyst per day (with occasional misses)
      Object.entries(coverage).forEach(([reviewer, list]) => {
        list.forEach(analyst => {
          const missed = rnd() > reviewerReliability[reviewer];
          const n = missed ? Math.floor(rnd() * 3) : 3;
          for (let k = 0; k < n; k++) {
            const d = makeDeal({ reviewer, analyst, prodDay, reviewDay, type: 'QA Review', weekIdx: w });
            if (d) deals.push(d);
          }
        });
      });

      // Logins team (Mateo + Grace) — accuracy-only Login submissions
      const loginN = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < loginN; k++) {
        const reviewer = rnd() < 0.7 ? 'Mateo Silva' : 'Grace Kim';
        const analyst  = pick(['Carlos Mendez', 'Kevin Park', 'Natalie Cruz', 'Javier Molina']);
        const d = makeDeal({ reviewer, analyst, prodDay, reviewDay, type: 'Login', weekIdx: w });
        if (d) deals.push(d);
      }

      // Logins QA (Lucia) audits the login team
      ['Ricardo Flores', 'Camila Herrera', 'Andres Vega', 'Paula Jimenez'].forEach(analyst => {
        const n = rnd() < 0.85 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const d = makeDeal({ reviewer: 'Lucia Fernandez', analyst, prodDay, reviewDay, type: 'Login QA', weekIdx: w });
          if (d) deals.push(d);
        }
      });

      // The admin reviews a couple of deals now and then
      if (rnd() < 0.4) {
        const d = makeDeal({ reviewer: 'Alex Morgan', analyst: pick(ANALYSTS.filter(a => !a[1]).map(a => a[0])), prodDay, reviewDay, type: 'QA Review', weekIdx: w });
        if (d) deals.push(d);
      }
    }
  }
  deals.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Make sure the newest deal IDs are the highest
  deals.slice().reverse().forEach((d, i) => { d.dealId = '#' + (48210 + i); });

  // ── KPI exceptions (pending + resolved examples) ──
  const lastMonday = new Date(thisMonday); lastMonday.setDate(lastMonday.getDate() - 7);
  const twoAgo     = new Date(thisMonday); twoAgo.setDate(twoAgo.getDate() - 14);
  const exceptions = [
    { id: 1, weekStart: ymd(lastMonday), reviewerName: 'Daniel Ortiz', analystName: 'Valeria Soto', day: null,
      reason: 'Analyst was on PTO Thursday and Friday, not enough deals to review.', status: 'pending',
      proposedBy: 'Daniel Ortiz', proposedAt: new Date(lastMonday.getTime() + 4 * 864e5).toISOString(), resolvedBy: null, resolvedAt: null },
    { id: 2, weekStart: ymd(twoAgo), reviewerName: 'Sofia Ramirez', analystName: 'Kevin Park', day: null,
      reason: 'System outage on Tuesday, no deals were produced.', status: 'approved',
      proposedBy: 'Sofia Ramirez', proposedAt: new Date(twoAgo.getTime() + 2 * 864e5).toISOString(), resolvedBy: 'Alex Morgan', resolvedAt: new Date(twoAgo.getTime() + 3 * 864e5).toISOString() },
  ];

  // ── Deal challenges (a team leader disputes a review) ──
  const issueDeals = deals.filter(d => d.accStatus === 'Issue Found' && d.submissionType === 'QA Review');
  const ch1 = issueDeals[3], ch2 = issueDeals[12];
  const challenges = [ch1, ch2].filter(Boolean).map((d, i) => ({
    id: i + 1,
    dealId: d.dealId, dealDbId: d.id, analyst: d.analyst, client: d.client, dealDate: d.date,
    submittedBy: 'Henry Walsh',
    reason: i === 0
      ? 'The analyst followed the updated guideline sent by the client this week. Please review again.'
      : 'Document was uploaded after the review. The file is complete now.',
    status: i === 0 ? 'pending' : 'approved',
    proposedAt: new Date(new Date(d.createdAt).getTime() + 36e5 * 5).toISOString(),
    resolvedBy: i === 0 ? null : 'Alex Morgan',
    resolvedAt: i === 0 ? null : new Date(new Date(d.createdAt).getTime() + 36e5 * 26).toISOString(),
    resolutionNote: i === 0 ? null : 'Confirmed, the document was in the file. Review adjusted.',
  }));

  return { deals, clients, analysts, teamLeaders, issueTypes, qualityIssueTypes, users, exceptions, challenges, seededAt: now.toISOString() };
}
