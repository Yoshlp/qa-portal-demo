// Full user guide: what every tool does and what it is for, page by page.
// Each tool is [name, what it does, what you use it for].
// Keep the language plain. A first-time user should understand it without help.

export const BASICS = {
  title: 'Start here',
  intro: 'The QA Portal turns daily case reviews into numbers a team can act on. It answers three questions: how good is the work, who needs coaching, and is the coaching working.',
  flow: [
    ['Analysts work cases', 'Each analyst processes cases for clients. A team leader looks after each client.'],
    ['Reviewers check a sample', 'Every day a reviewer picks cases, checks them and logs the result in Log a review: no issues, or an issue with its type and impact.'],
    ['The portal counts', 'Reviews become the issue rate (cases with issues divided by cases reviewed). The target is 20% or less.'],
    ['Managers act', 'Dashboard, KPIs and Scorecard show who and what needs attention. Progress shows whether coaching worked. Reports share it with clients.'],
  ],
  terms: [
    ['Issue rate', 'The share of reviewed cases where the reviewer found a problem. Lower is better. The portal flags anything above 20%.'],
    ['Impact: High, Medium, Low', 'How serious an issue is. High changes the outcome (a wrong decision or wrong terms). Medium could cause rework or a client complaint. Low is a typo or formatting with no effect.'],
    ['Review types', 'Standard review counts toward the daily target of 3 per analyst. Spot check is an extra random audit. Escalation is a case sent up for a closer look.'],
    ['Handling time and turnaround', 'Speed data that comes from the case management system, shown next to quality so you can see both.'],
    ['Exception', 'A request to excuse a missed day in KPIs, for example PTO or a system outage. An admin approves or rejects it.'],
    ['Dispute', 'When a team leader disagrees with a review that found an issue, they send a dispute with a reason. An admin decides and leaves a note.'],
    ['Period', 'The window of dates a page uses, such as the last 4 weeks. Most numbers also show the change against the previous period of the same length.'],
  ],
  roles: [
    ['Admin', 'Sees everything: Dashboard, Log a review, To do, KPIs, Scorecard, Progress, Reports, Activity and approvals, Team, Settings.'],
    ['QA reviewer (User)', 'Logs reviews, edits or deletes their own, follows the Dashboard and keeps a To do list.'],
    ['Team leader (Viewer)', 'Reads the Dashboard, logs reviews, can dispute a review, and follows their disputes in Activity.'],
  ],
  around: [
    ['Guide', 'Opens this guide. Use the search box to find a tool by name or by what you want to do.', 'Learning what a control does without leaving the page.'],
    ['How to try this page', 'The short panel under each page title with the quickest way to see the page working. Hide or show it any time.', 'A 30 second tour of one page.'],
    ['Tour', 'The welcome window with suggested first steps for your role.', 'Getting started after signing in.'],
    ['Switch user', 'Signs out so you can sign in as another demo account.', 'Seeing what each role can and cannot do.'],
    ['Reset data', 'Restores the original sample reviews, users and settings.', 'Starting over after experimenting. Your changes only live in your own browser.'],
    ['Dark mode', 'Switches the whole portal between light and dark. Found at the bottom of the left menu.', 'Comfortable reading at night.'],
    ['Dropdowns', 'Click to open, type to search long lists, use the arrow keys and Enter, Esc to close. The small x clears the choice.', 'Picking analysts, clients and types quickly.'],
    ['Date picker', 'Click a date field to open a calendar. Arrow keys move by day, PageUp and PageDown by month, Today jumps to today. Greyed days are not allowed.', 'Choosing work dates and custom periods.'],
  ],
};

export const DOCS = {
  overview: {
    purpose: 'See at a glance how quality is doing and where to look next. Everything on the page follows the same period and filters.',
    tools: [
      ['Period', 'Switch between 4 weeks, This month, 8 weeks and All time.', 'Looking at a short recent window or the long run. Every tile and chart changes together.'],
      ['Filters', 'Team leader, analyst, client and review type dropdowns. Clear filters resets them.', 'Narrowing the page to one person, account or kind of review.'],
      ['Summary tiles', 'Cases reviewed, issue rate against the 20% target, high-impact issues and average handling time. Each shows the change against the previous period.', 'Knowing in two seconds whether things got better or worse.'],
      ['Issue rate by week', 'Bars are cases reviewed, the line is the issue rate and the dashed line is the target. Hover for exact numbers.', 'Spotting a trend or a bad week.'],
      ['Issues by type', 'Ranks the kinds of mistakes from most to least frequent.', 'Deciding what to train or fix first.'],
      ['Analysts', 'Each bar is an analyst, sorted by issue rate, with a marker at the 20% target. Click an analyst to filter the whole dashboard to them. Show everyone undoes it.', 'Finding who needs coaching and then digging into their cases.'],
      ['Clients with the most issues', 'Accounts ranked by issues.', 'Finding which client work is struggling.'],
      ['Case list', 'Every reviewed case. Search by reference, analyst or client and filter by result. Page through with Previous and Next.', 'Finding one case or reading examples of a problem.'],
      ['Case details', 'Click a case to read the reviewer notes. Edit review and Delete appear for admins and for the reviewer who logged it. Dispute this review appears on cases with an issue for team leaders.', 'Correcting a review, removing a mistake, or challenging a result.'],
    ],
    tips: ['Click an analyst bar, then change the period. The analyst filter stays, so you can see one person over time.', 'A grey Disputed tag on a case means a dispute is already waiting for a decision.'],
  },
  submit: {
    purpose: 'Record the result of checking one case. The form guides you so reviews are complete and consistent.',
    tools: [
      ['Case reference', 'The case number, for example CR-99001. If that case was already reviewed, a message names who reviewed it and the review cannot be saved.', 'Making sure no case is counted twice.'],
      ['Work date', 'The day the analyst worked the case. Opens a calendar. Future dates are blocked.', 'Counting the review toward the right day.'],
      ['Client', 'Pick the client. The team leader fills in on its own.', 'Linking the review to the right account and leader.'],
      ['Analyst', 'The person whose case you checked. Type in the dropdown to search.', 'Attributing the result to the right person.'],
      ['Review type', 'Standard review, Spot check or Escalation. Only Standard reviews count toward the daily target.', 'Separating routine checks from extra audits.'],
      ['Result', 'No issues or Issue found.', 'Recording whether the case was handled correctly.'],
      ['Issue type and Impact', 'Shown when you pick Issue found. Choosing a type suggests an impact (Low, Medium or High), and you can change it. The Choosing the impact card explains each level.', 'Classifying the problem so the Dashboard can show which mistakes matter most.'],
      ['Notes', 'Describe what was wrong and what the correct value or action should have been.', 'Giving the analyst and team leader something useful to learn from.'],
      ['New review checklist', 'The ring on the right ticks each required field as you fill it. If you try to save with something missing, the page scrolls to the first empty field.', 'Seeing what is missing before you save.'],
      ['Your reviews this week', 'A small card with your count against the target of 3 per assigned analyst each day.', 'Tracking your own daily work.'],
      ['Save review', 'Saves the review. You can also press Command or Ctrl plus Enter. Afterwards choose Open Dashboard or Log another.', 'Finishing quickly and moving to the next case.'],
      ['Clear form', 'Empties every field.', 'Starting over.'],
    ],
    tips: ['To fix a saved review, open it on the Dashboard and choose Edit review. The form comes back filled in.', 'The sticky bar at the bottom always shows how many fields are left.'],
  },
  todo: {
    purpose: 'A private task list for the reviewer. It lives in your browser only, so nobody else sees it.',
    tools: [
      ['Add a task', 'Type the task and press Enter or Add task. Press N anywhere on the page to jump to the box.', 'Capturing things like "review Kevin Park cases from yesterday" before you forget.'],
      ['Due date', 'Today, Tomorrow and Next week chips, or Pick a date for any day.', 'Deciding when it must be done.'],
      ['Priority', 'High, Medium or Low.', 'Telling urgent from routine at a glance.'],
      ['Open, Completed, All', 'Filter the list.', 'Focusing on what is left, or checking what you finished.'],
      ['Groups', 'Tasks are grouped as Overdue, Today, Upcoming and so on.', 'Seeing what needs you first.'],
      ['Tick circle', 'Marks a task done. The progress bar and greeting at the top update.', 'Feeling progress through the day.'],
      ['Edit and delete', 'Click the task text to edit it. The delete button removes it, and Undo appears for a few seconds.', 'Fixing a typo or removing a task by mistake.'],
      ['Clear completed', 'Removes every finished task at once.', 'Tidying the list.'],
    ],
    tips: ['Use Tomorrow when you finish the day with work left over.'],
  },
  kpis: {
    purpose: 'Check the weekly targets: are reviewers doing enough reviews, and are analysts good and fast enough?',
    tools: [
      ['Reviewers and Analysts tabs', 'Reviewers measures effort (reviews done). Analysts measures results (quality and speed).', 'Switching between "are we reviewing enough" and "how are people performing".'],
      ['Week selector', 'The arrows move to the previous or next week. Back to this week returns. A tag shows if the week is in progress.', 'Looking back, for example before a one-on-one.'],
      ['Reviewer summary tiles', 'Standard reviews this week, active reviewers, department coverage and reviewers on track.', 'Seeing if the team is on pace.'],
      ['Department coverage', 'How many analysts were reviewed at least once this week.', 'Making sure nobody was skipped.'],
      ['Reviewer contributions', 'Each reviewer share of the analysts covered.', 'Balancing the workload.'],
      ['Reviewer rows', 'Click a reviewer to expand daily cells for each analyst. The target is 3 reviews per analyst per day. Red cells are missed days. Collapse all closes them.', 'Finding exactly which day and analyst were missed.'],
      ['All reviewers filter', 'Show one reviewer only.', 'Checking your own week.'],
      ['Request an exception', 'On a missed day, request an exception and give a reason such as PTO or a system outage. Remove undoes one you added.', 'Not being counted as behind when there was a valid reason. Admins approve at once, others wait for approval.'],
      ['Analyst cards or table', 'Switch the View between Cards and Table. Each analyst shows gauges for issue rate, handling time and turnaround against their targets, with the change from last week.', 'Comparing quality and speed together.'],
      ['Status filter', 'On track, Watch or Needs coaching.', 'Listing only the people who need attention.'],
      ['Search and sort', 'Search by analyst name and sort the list.', 'Finding one person fast.'],
      ['Quality and speed chart', 'Plots issue rate against handling time for every analyst.', 'Seeing who is fast but sloppy, or careful but slow.'],
    ],
    tips: ['A red cell is not final. Request an exception first if there was a reason.'],
  },
  scorecard: {
    purpose: 'A ready-made summary per analyst, client or team leader, made for one-on-one conversations.',
    tools: [
      ['Group by', 'By analyst or By client.', 'Choosing who the cards are about.'],
      ['Period and dates', 'Pick a preset, or Custom to set From and To with the calendar.', 'Building a weekly or monthly scorecard.'],
      ['Target', 'The issue rate above which a card is flagged red. Change it to test stricter or softer goals.', 'Matching the scorecard to the goal you agreed with the team.'],
      ['Summary tiles', 'Totals for the period.', 'Context before you read individual cards.'],
      ['Most issues and Team leaders panels', 'Ranked lists of who and what has the most issues, and how each team leader group is doing.', 'Seeing the worst spots and each leader results.'],
      ['Cards', 'Each card shows reviews, issue rate against the target, the split by impact and the ranking.', 'Sharing the numbers in a one-on-one.'],
    ],
    tips: ['Use Custom with the dates of your last one-on-one to see only what changed since then.'],
  },
  progress: {
    purpose: 'Answer "did the coaching work?" by comparing the same people over two or more periods, or comparing people against each other.',
    tools: [
      ['Step 1: Who to compare', 'Analysts, Groups or Team leaders. Pick people one by one, or Add everyone.', 'Choosing the people or teams you want to judge.'],
      ['Saved groups', 'Save a selection as a group, such as a coaching group, and bring it back later with one click.', 'Following the same people every month.'],
      ['Step 2: Periods', 'Quick options (4 weeks, 8 weeks, month, last 3 months) or Custom periods. Add period lets you compare three or more. The calendar sets the dates.', 'Comparing before and after, or tracking month by month.'],
      ['Different periods for one person', 'Use different periods for a person overrides the dates only for them.', 'When one analyst started coaching earlier than the others.'],
      ['Result header', 'Lists who improved, stayed the same or got worse, with the team issue rate.', 'Getting the verdict immediately.'],
      ['Issue rate by period chart', 'Grouped bars, one color per period.', 'Seeing the change visually.'],
      ['Side by side', 'Ranks everyone for one period. The lowest issue rate wins and each row shows how many points behind the best they are. The period switch changes the ranking.', 'Comparing analysts or teams with each other.'],
      ['Person cards', 'One column per period with an up or down arrow for the step from the previous period.', 'Reading each person in detail.'],
      ['Small sample warning', 'Appears when a period has fewer than 10 reviews.', 'Not over-reading a result based on very few cases.'],
    ],
    tips: ['Choose Team leaders in step 1 to compare whole teams, because each leader includes all their clients reviews.'],
  },
  reports: {
    purpose: 'Create ready-to-share reports for managers and clients. What you preview is exactly what you download.',
    tools: [
      ['Step 1: Report', 'Team performance, Issue breakdown, Client quality, Reviewer activity or Full review log.', 'Picking the right report for the audience: managers, training, a client, the QA lead, or an audit.'],
      ['Step 2: Period', 'This week, Last week, This month, Last month, Last 30 days or Custom dates.', 'Setting the time covered.'],
      ['Team leader and Client filters', 'Limit the report. Client appears for Client quality.', 'Making a report for one client to send them.'],
      ['Summary tiles', 'Cases reviewed, with issues, issue rate and rows in the report.', 'Checking the scale before downloading.'],
      ['Preview table', 'Shows the first 8 rows. Show all rows expands it.', 'Verifying the content.'],
      ['Excel (CSV)', 'Downloads a file that opens in Excel or Google Sheets.', 'Doing your own analysis.'],
      ['PDF', 'Downloads a formatted document with the period and totals.', 'Sending to a manager or a client.'],
    ],
    tips: ['Full review log is the best choice for audits, because it has every detail of every case.', 'Every download is recorded in the activity log.'],
  },
  activity: {
    purpose: 'See who did what and when, and decide on the requests that need an admin.',
    tools: [
      ['Summary tiles', 'Needs your decision, exceptions decided, disputes decided and actions logged. Click the first tile to jump to what is waiting.', 'Knowing if anything is waiting for you.'],
      ['Activity log', 'A timeline grouped by day. Filter by Reviews, Requests and downloads, or Sign-ins. Search by case or person. Show more loads older events. Clear activity log empties the list (reviews are not affected).', 'Auditing an action, such as who edited a case.'],
      ['Reviewer output', 'A table per reviewer with reviews by type, analysts covered, issues found and find rate. Set From and To to limit the dates.', 'Checking how much each reviewer logged.'],
      ['Exception requests', 'Requests to excuse a missed KPI day. Approve or Reject. Resolved ones stay below for reference.', 'Keeping KPIs fair when there was a valid reason.'],
      ['Disputed reviews', 'Reviews a team leader challenged. Approve means the review will be corrected and you describe the change. Reject means it stands and you explain why. Both ask for the master password (demo123). Edit decision changes it later. Remove deletes the dispute.', 'Resolving disagreements with a written record.'],
    ],
    tips: ['The number on the Activity menu item is how many requests are waiting.'],
  },
  team: {
    purpose: 'Maintain the lists behind every dropdown: clients, team leaders and analysts.',
    tools: [
      ['Clients, Team leaders, Analysts', 'Three tabs. The big number is how many you have.', 'Switching between the lists.'],
      ['Search and sort', 'Search by name (clients also by team leader). Sort A to Z or by Most reviews.', 'Finding someone or seeing who has the most work.'],
      ['Cards', 'Each card shows reviews and issue rate. Client cards show their leader, leader cards show their clients, and a warning marks anything unassigned.', 'Spotting gaps, such as a client with no team leader.'],
      ['Add', 'Opens a form. For a client, also choose its team leader. Press Enter to save.', 'Setting up a new client, leader or analyst.'],
      ['Edit', 'Rename or reassign. Past reviews update too, so history stays consistent. When a person is both a leader and an analyst, both names stay in sync.', 'Fixing a name without losing history.'],
      ['Remove', 'Asks for confirmation and tells you how many reviews would also be deleted.', 'Taking someone or an account out safely.'],
      ['Select and bulk delete', 'Tick the box on cards, or Select all. A bar appears with Delete selected.', 'Removing several at once.'],
    ],
    tips: ['Removing a client or analyst also deletes their reviews. This cannot be undone, so read the confirmation.'],
  },
  settings: {
    purpose: 'Control who can use the portal and what reviewers can choose when they find an issue.',
    tools: [
      ['Users', 'One card per person with role, department, permission chip and reviews logged. The three cards at the top explain each role.', 'Understanding who can do what.'],
      ['Search and role filter', 'Search by name or username. Filter by All, Admins, Users or Viewers.', 'Finding a user.'],
      ['Add user or Edit', 'Name, username, password (Show reveals it), role cards, department and the permission switch. For Edit, leave the password empty to keep it.', 'Creating accounts and changing roles.'],
      ['Can approve KPI exceptions', 'A switch on admin accounts. Turning it on asks for the master password.', 'Choosing who receives exception requests.'],
      ['Remove user', 'Asks for confirmation. You cannot remove your own account. Their reviews stay.', 'Closing an account.'],
      ['Issue types', 'The list reviewers pick from. Each shows its suggested impact and how many reviews use it. Search, and filter by impact.', 'Deciding which mistakes are tracked and how serious they are.'],
      ['Add or edit an issue type', 'Name, suggested impact (None, Low, Medium, High) and guidance text. Renaming also updates past reviews.', 'Adding a new kind of mistake that shows in the review form right away.'],
      ['Remove an issue type', 'Past reviews keep it, but nobody can choose it again.', 'Retiring a type no longer in use.'],
    ],
    tips: ['Create a user, then use Switch user to sign in as them and see exactly what their role sees.'],
  },
};

// Team leaders (viewers) see the Activity page as "My disputes"
export const VIEWER_DOCS = {
  activity: {
    purpose: 'Follow the reviews you disputed and see what the approvers decided.',
    tools: [
      ['Summary tiles', 'Waiting, Approved and Rejected counts for your disputes.', 'Seeing the state of everything you sent.'],
      ['Waiting for a decision', 'Disputes no approver has decided yet.', 'Knowing what is still open.'],
      ['Approved', 'The review will be corrected. The approver note says what will change.', 'Confirming your point was accepted.'],
      ['Rejected', 'The review stands. The approver note explains why.', 'Understanding the decision so you can discuss it with the analyst.'],
      ['Send a new dispute', 'Not on this page. Open the case on the Dashboard and choose Dispute this review (only on cases with an issue). Give a reason such as "the client updated its guideline this week".', 'Challenging a review you disagree with.'],
    ],
    tips: ['If a decision was updated, it appears here the next time the page loads.'],
  },
};

export function docFor(id, user) {
  if (id === 'activity' && user && user.role !== 'admin' && VIEWER_DOCS.activity) return VIEWER_DOCS.activity;
  return DOCS[id];
}
