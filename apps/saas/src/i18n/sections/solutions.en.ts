// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const solutions: Dict["solutions"] = {
  worshipDeep: [
    {
      t: "Keep one reference chart",
      b: "Edit songs in ChordPro and organise them in folders or collections. Key, tempo and arrangement notes stay with the same chart.",
    },
    {
      t: "Link the library to the service plan",
      b: "Add songs from Music directly to a service in Planning. The team can open the order and find its linked charts.",
    },
    {
      t: "Prepare for each instrument without changing the shared chart",
      b: "On mobile, each musician can adjust key, capo and reading preferences. Synced charts remain available offline.",
    },
  ],
  eyebrow: "Solutions",
  title: "The right tools for the people who serve your church.",
  body: "Every person in a church carries different responsibilities. Hosanna brings the tools for those responsibilities into one connected place, so teams can do their part without losing sight of the whole.",
  relevant: "Apps involved",
  exploreTitle: "Explore by team",
  seeHow: "See how it works",
  workflowLabel: "How it works",
  capsLabel: "What helps, and why",
  flowEyebrow: "Available apps",
  flowTitle: "One foundation, three available apps.",
  flowBody:
    "Account manages the organisation and access. Music keeps the library; Planning organises services, events and teams.",
  flow: [
    {
      t: "Account",
      b: "Organisation, members, invitations and permissions.",
    },
    { t: "Music", b: "Shared song library, ChordPro charts and collections." },
    { t: "Planning", b: "Calendar, services, events and responsibilities." },
  ],
  futureTitle: "In development",
  futureBody:
    "Presenter, Community and Finance are planned extensions. They are not available yet.",
  startTitle: "Choose where to start",
  startBody:
    "Music and Planning are available today. Try them with sample data, or start a 14-day free trial for your church.",
  roles: {
    worship: {
      title: "Worship teams",
      short: "Songs, setlists and charts on stage.",
      headline: "From the song library to the stage, without the paper chase.",
      body: "Your songs, your service plan and each musician's preparation live in one workflow. When a chart changes, everyone sees the current version.",
      points: [
        "Shared song library",
        "ChordPro charts and editing",
        "Service setlists",
        "Musician mobile app",
        "Personal transposition and capo",
        "Offline charts",
      ],
      steps: [
        {
          t: "One shared song library",
          b: "Keep every song, key, tempo and chart in one place, organised in folders and collections. Import existing ChordPro files instead of retyping them.",
        },
        {
          t: "Prepare the service together",
          b: "The service order in Planning points to songs in Music, so the setlist and the charts never drift apart.",
        },
        {
          t: "Make every chart personal",
          b: "Each musician sets their own key, capo and display without changing the master chart for anyone else.",
        },
        {
          t: "On stage, even offline",
          b: "The mobile app keeps charts on the device, so a weak connection on Sunday doesn't matter.",
        },
      ],
      caps: [
        {
          t: "ChordPro editor",
          b: "An open format means your charts are portable and easy to correct.",
        },
        {
          t: "Live annotations",
          b: "Notes added during rehearsal stay with the song for the next time.",
        },
        {
          t: "CCLI report preparation",
          b: "Hosanna drafts the report from confirmed song usage for you to review; you submit it to CCLI yourself.",
        },
      ],
      ctaTitle: "Open your song library",
    },
    leadership: {
      title: "Church leadership",
      short: "See how the church fits together.",
      headline: "See the weeks ahead and who is carrying them.",
      body: "Planning brings services, events and responsibilities together. Leaders can review what is scheduled and who has accepted an assignment without cross-checking messages and spreadsheets.",
      points: [
        "Upcoming services and events",
        "Teams and responsibilities",
        "Visibility across activities",
      ],
      steps: [
        {
          t: "See upcoming dates",
          b: "Services and events appear together in the Planning calendar.",
        },
        {
          t: "Check who is involved",
          b: "Each service shows assigned people and the status of their responses.",
        },
        {
          t: "Use one organisation",
          b: "Account manages the members and permissions used by the available apps.",
        },
      ],
      caps: [
        {
          t: "Fair rotations",
          b: "Responsibilities can rotate across a team, so the same few people aren't always asked.",
        },
        {
          t: "Roles and permissions",
          b: "People see what they need for their role, and nothing they shouldn't.",
        },
        {
          t: "Availability before assignment",
          b: "Planning lets volunteers record when they are unavailable, so coordinators can take that into account.",
        },
      ],
      ctaTitle: "Look at a planning calendar",
    },
    administrators: {
      title: "Church administrators",
      short: "Calendars, people and access.",
      headline: "Accounts, access and schedules, kept in order.",
      body: "Administrators keep the church's tools working for everyone else. Hosanna gives them one place for the organisation, the people in it and what each person can do.",
      points: [
        "Organisation and account management",
        "Invitations and access",
        "Roles and permissions",
        "Events, schedules and coordination",
      ],
      steps: [
        {
          t: "Set up the organisation",
          b: "Create your church once in Account. Every app uses it.",
        },
        {
          t: "Invite people",
          b: "Send invitations and choose what each person can see and change.",
        },
        {
          t: "Coordinate the calendar",
          b: "Plan events and services in Planning and assign the people who serve.",
        },
        {
          t: "Keep data safe",
          b: "Export and restore the church's songs, services and agenda when you need a backup.",
        },
      ],
      caps: [
        {
          t: "App switcher",
          b: "One sign-in moves between Music, Planning and the apps to come.",
        },
        {
          t: "Availability",
          b: "Volunteers mark dates they can't serve, so schedules start from reality.",
        },
        {
          t: "Backup and restore",
          b: "Export and restore the organisation's data from Account when an administrator needs a copy.",
        },
      ],
      ctaTitle: "Start with your organisation",
    },
    presentation: {
      title: "Presentation teams",
      short: "From the plan to the screen.",
      headline: "Screen content that follows the service plan.",
      body: "Presenter is in development. It is planned to take the service prepared in Planning, with lyrics from Music, and run it on screen. Until then, the plan and the songs are already in one place.",
      points: [
        "Service order already prepared",
        "Lyrics kept with each song",
        "Presenter planned for live control",
      ],
      steps: [
        {
          t: "The order is set in Planning",
          b: "Available today: the presentation team sees the same service order as everyone else.",
        },
        {
          t: "Lyrics live in Music",
          b: "Available today: words are maintained with each song, not copied into slides.",
        },
        {
          t: "Presenter takes it on screen",
          b: "Planned: live control of the prepared service, with offline operation after syncing.",
        },
      ],
      caps: [
        {
          t: "No re-typing",
          b: "Because songs and order already exist, there is nothing to rebuild for the screen.",
        },
        {
          t: "Last-minute changes",
          b: "Changes are made in Planning, where the team can check the current service order.",
        },
        {
          t: "Honest status",
          b: "Presenter is not released yet, and its features may change before release.",
        },
      ],
      ctaTitle: "Prepare services today in Planning",
    },
    finance: {
      title: "Finance teams",
      short: "Giving and stewardship.",
      headline: "Stewardship, planned on the same foundation.",
      body: "Finance is in development for treasurers and leaders. It is planned to cover giving, funds, budgets and reports, using the people and permissions your church already manages in Account.",
      points: [
        "Giving and contributions (planned)",
        "Funds and organisation (planned)",
        "Budgets and expenses (planned)",
        "Reporting (planned)",
      ],
      steps: [
        {
          t: "Account today",
          b: "Available now: your church organisation, people and permissions are already in place.",
        },
        { t: "Giving and funds", b: "Planned: record contributions and organise them by fund." },
        {
          t: "Budgets and reports",
          b: "Planned: follow spending against budgets and share clear reports with leadership.",
        },
      ],
      caps: [
        {
          t: "Shared permissions",
          b: "Sensitive financial information is planned to follow the same access rules as every other app.",
        },
        {
          t: "Connected with Community",
          b: "Planned: donors are the same people your church already knows.",
        },
        { t: "No promises on dates", b: "We'll say when Finance is ready, not before." },
      ],
      ctaTitle: "Start today with Account",
    },
  },
};
