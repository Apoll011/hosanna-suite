// SPDX-License-Identifier: AGPL-3.0-only
// oxlint-disable max-lines
import { products } from "./sections/products.en";
import { solutions } from "./sections/solutions.en";
import { aboutExtras, homeExtras, migration, mobileExtras } from "./sections/marketing.en";

type Item = { t: string; b: string };
type ProductCopy = {
  name: string;
  tagline: string;
  summary: string;
  heroTitle: string;
  heroBody: string;
  purposeTitle: string;
  purpose: string;
  capabilities: Item[];
  workflowTitle: string;
  workflow: string[];
  relation: string;
};
type RoleCopy = {
  title: string;
  short: string;
  headline: string;
  body: string;
  points: string[];
  steps: Item[];
  caps: Item[];
  ctaTitle: string;
};

export type Dict = {
  meta: Record<
    | "siteTitle"
    | "siteDesc"
    | "homeTitle"
    | "homeDesc"
    | "solutionsTitle"
    | "solutionsDesc"
    | "pricingTitle"
    | "pricingDesc"
    | "aboutTitle"
    | "aboutDesc"
    | "contactTitle"
    | "contactDesc"
    | "docsTitle"
    | "docsDesc"
    | "termsTitle"
    | "termsDesc"
    | "privacyTitle"
    | "privacyDesc"
    | "dpaTitle"
    | "dpaDesc",
    string
  >;
  nav: Record<
    | "products"
    | "solutions"
    | "pricing"
    | "about"
    | "contact"
    | "signIn"
    | "getStarted"
    | "menu"
    | "close"
    | "language"
    | "allProducts"
    | "home",
    string
  >;
  groups: Record<"platform" | "worship" | "operations" | "people" | "stewardship", string>;
  status: Record<"live" | "soon" | "planned", string>;
  common: Record<
    | "learnMore"
    | "openApp"
    | "tryDemo"
    | "concept"
    | "exploreApps"
    | "worksWith"
    | "availability"
    | "liveNote"
    | "soonNote"
    | "soonCta"
    | "mobileApp"
    | "notFoundTitle"
    | "notFoundBody"
    | "goHome",
    string
  >;
  home: {
    heroEyebrow: string;
    heroTitle: string;
    heroBody: string;
    heroPrimary: string;
    heroSecondary: string;
    problemEyebrow: string;
    problemTitle: string;
    problemBody: string;
    problems: Item[];
    ecoEyebrow: string;
    ecoTitle: string;
    ecoBody: string;
    ecoFoundation: string;
    ecoPick: string;
    exploreEyebrow: string;
    exploreTitle: string;
    exploreBody: string;
    flowEyebrow: string;
    flowTitle: string;
    flowBody: string;
    flowSteps: Item[];
    actionEyebrow: string;
    actionTitle: string;
    actionBody: string;
    actionTabs: Record<"library" | "editor" | "calendar" | "planner" | "mobile" | "suite", string>;
    foundationEyebrow: string;
    foundationTitle: string;
    foundationBody: string;
    foundationItems: Item[];
    openEyebrow: string;
    openTitle: string;
    openBody: string;
    openItems: Item[];
    teamEyebrow: string;
    teamTitle: string;
    teamBody: string;
    teamItems: Item[];
    pricingEyebrow: string;
    pricingTitle: string;
    pricingBody: string;
    pricingCta: string;
    ctaTitle: string;
    ctaBody: string;
    ctaMusicDemo: string;
    ctaPlanningDemo: string;
    faqTitle: string;
    faqBody: string;
    supportTitle: string;
    supportBody: string;
    supportCta: string;
  };
  products: Record<
    "account" | "music" | "planning" | "presenter" | "community" | "finance",
    ProductCopy
  >;
  mobile: {
    title: string;
    body: string;
    features: string[];
    downloadTitle: string;
    downloadBody: string;
    androidLabel: string;
    downloadCta: string;
    installNote: string;
  };
  migration: {
    title: string;
    body: string;
    whereFrom: string;
    chordsAndSetlists: string;
    availableLabel: string;
    plannedLabel: string;
    importNote: string;
    cta: string;
    sources: { name: string; status: "live" | "planned"; detail: string }[];
  };
  solutions: Record<
    | "eyebrow"
    | "title"
    | "body"
    | "relevant"
    | "exploreTitle"
    | "seeHow"
    | "workflowLabel"
    | "capsLabel"
    | "flowEyebrow"
    | "flowTitle"
    | "flowBody"
    | "futureTitle"
    | "futureBody"
    | "startTitle"
    | "startBody",
    string
  > & {
    worshipDeep: Item[];
    flow: Item[];
    roles: Record<
      "worship" | "leadership" | "administrators" | "presentation" | "finance",
      RoleCopy
    >;
  };
  pricing: Record<
    | "eyebrow"
    | "title"
    | "body"
    | "planName"
    | "planDesc"
    | "monthly"
    | "annual"
    | "perMonth"
    | "perYear"
    | "monthlyBilledNote"
    | "annualBilledNote"
    | "save"
    | "trial"
    | "trialNote"
    | "perChurch"
    | "cta"
    | "taxNote"
    | "faqTitle",
    string
  > & { features: string[]; faq: { q: string; a: string }[] };
  about: Record<
    | "eyebrow"
    | "title"
    | "body"
    | "problemTitle"
    | "approachTitle"
    | "suiteTitle"
    | "suiteBody"
    | "designTitle"
    | "futureTitle"
    | "future"
    | "ctaTitle"
    | "ctaBody",
    string
  > & {
    problem: string[];
    approach: Item[];
    design: string[];
    visionTitle: string;
    visionBody: string;
    visionQuote: string;
    openSourceTitle: string;
    openSourceBody: string;
    openSourceLicense: string;
    openSourceAppCta: string;
    openSourceSuiteCta: string;
  };
  contact: {
    eyebrow: string;
    title: string;
    body: string;
    formTitle: string;
    formBody: string;
    nameLabel: string;
    namePlaceholder: string;
    churchLabel: string;
    churchPlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    subjectLabel: string;
    subjectTechnical: string;
    subjectFeature: string;
    subjectPricing: string;
    subjectPartnership: string;
    subjectOther: string;
    messageLabel: string;
    messagePlaceholder: string;
    send: string;
    sending: string;
    successMessage: string;
    errorMessage: string;
    formNote: string;
    privacyConsent: string;
    emailTitle: string;
    emailBody: string;
    responseTitle: string;
    responseBody: string;
    communityTitle: string;
    communityBody: string;
    blogCta: string;
    githubCta: string;
  };
  legal: Record<
    | "eyebrow"
    | "onThisPage"
    | "updated"
    | "version"
    | "readingTime"
    | "related"
    | "contactTitle"
    | "contactBody"
    | "contactCta"
    | "backToTop",
    string
  >;
  cookieConsent: Record<
    | "title"
    | "compactSummary"
    | "viewDetails"
    | "hideDetails"
    | "essentialTitle"
    | "essentialShort"
    | "analyticsTitle"
    | "analyticsShort"
    | "acceptAnalytics"
    | "essentialOnly"
    | "acceptedConfirm"
    | "essentialConfirm"
    | "cookieSettings",
    string
  >;
  footer: {
    tagline: string;
    productsTitle: string;
    solutionsTitle: string;
    companyTitle: string;
    mainSite: string;
    rights: string;
    legalTitle: string;
    docs: string;
    terms: string;
    privacy: string;
    dpa: string;
    contact: string;
    blog: string;
  };
  previews: Record<
    | "library"
    | "search"
    | "songs"
    | "folders"
    | "collections"
    | "key"
    | "tempo"
    | "calendar"
    | "today"
    | "service"
    | "order"
    | "team"
    | "welcome"
    | "sermon"
    | "offering"
    | "sendOff"
    | "yourApps"
    | "organization"
    | "transpose"
    | "capo"
    | "metronome"
    | "live"
    | "next"
    | "people"
    | "groups"
    | "giving"
    | "funds"
    | "budget"
    | "sunday",
    string
  >;
};

export const en: Dict = {
  meta: {
    siteTitle: "Hosanna",
    siteDesc:
      "Connected apps for the whole church: music, planning, people, presentation and giving on one platform.",
    homeTitle: "Hosanna | Every part of church life, connected",
    homeDesc:
      "Hosanna brings music, service planning, presentation, community and finance together on one shared church platform.",
    solutionsTitle: "Solutions by role | Hosanna",
    solutionsDesc:
      "Find the Hosanna apps that fit your role: worship teams, leadership, administrators, presentation and finance.",
    pricingTitle: "Pricing | Hosanna",
    pricingDesc:
      "How Hosanna is offered: a modular platform where your church uses the apps it needs.",
    aboutTitle: "About | Hosanna",
    aboutDesc: "Why Hosanna exists and the principles behind the platform.",
    contactTitle: "Contact | Hosanna",
    contactDesc:
      "Talk to the Hosanna team about the music app, Studio, pricing, partnerships, or support for your church.",
    docsTitle: "Documentation | Hosanna",
    docsDesc:
      "Practical Hosanna guides for ChordPro charts, service planning, keys, capo, shortcuts, library, import and export.",
    termsTitle: "Terms of Service | Hosanna",
    termsDesc: "Terms of Service for the Hosanna platform and applications.",
    privacyTitle: "Privacy Policy | Hosanna",
    privacyDesc: "Hosanna privacy policy: how we protect your data and Google account data.",
    dpaTitle: "Data Processing Agreement | Hosanna",
    dpaDesc: "How Hosanna processes personal data on behalf of churches under GDPR Article 28.",
  },
  nav: {
    products: "Products",
    solutions: "Solutions",
    pricing: "Pricing",
    about: "About",
    contact: "Contact",
    signIn: "Sign in",
    getStarted: "Get started",
    menu: "Menu",
    close: "Close",
    language: "Language",
    allProducts: "All products",
    home: "Home",
  },
  groups: {
    platform: "Platform",
    worship: "Worship",
    operations: "Operations",
    people: "People",
    stewardship: "Stewardship",
  },
  status: { live: "Available", soon: "Coming soon", planned: "Planned" },
  common: {
    learnMore: "Learn more",
    openApp: "Open app",
    tryDemo: "Try the demo",
    concept: "Concept preview · not yet released",
    exploreApps: "Explore the apps",
    worksWith: "Works with",
    availability: "Availability",
    liveNote: "Available today. Sign in with your Hosanna account.",
    soonNote: "In development. Features described here are planned and may change before release.",
    soonCta: "Start with the available apps",
    mobileApp: "Musician mobile app",
    notFoundTitle: "Page not found",
    notFoundBody: "The page you are looking for does not exist or has moved.",
    goHome: "Back to home",
  },
  home: {
    heroEyebrow: "The Hosanna Suite",
    heroTitle: "Every part of church life, connected.",
    heroBody:
      "Account, Music and Planning are available now for songs, services and teams. Presenter, Community and Finance are in development.",
    heroPrimary: "Get started",
    heroSecondary: "Explore the apps",
    problemEyebrow: "Why it matters",
    problemTitle: "One service can involve several tools.",
    problemBody:
      "The song library, service order and rota may live in different places. When something changes, someone has to update each one.",
    problems: [
      {
        t: "Information everywhere",
        b: "Details of a single Sunday live in five places, and nobody is sure which is current.",
      },
      {
        t: "Songs apart from services",
        b: "The song library and the service plan never meet, so setlists are typed again every week.",
      },
      {
        t: "Volunteers in the dark",
        b: "Teams find out late who is serving and what they need to prepare.",
      },
      {
        t: "The same data, again",
        b: "People, events and songs are entered separately in every tool.",
      },
    ],
    ecoEyebrow: "One ecosystem",
    ecoTitle: "Six apps, one church.",
    ecoBody:
      "Each app looks after one area of church life. Account sits underneath them all, so your people, teams and permissions follow you from one to the next.",
    ecoFoundation: "Shared foundation: one account, your organisation, roles and permissions",
    ecoPick: "Select an app to see what it covers",
    exploreEyebrow: "The apps",
    exploreTitle: "Built for the work your teams actually do.",
    exploreBody:
      "Account, Music and Planning are available today. Presenter, Community and Finance are in development.",
    flowEyebrow: "Connected workflows",
    flowTitle: "Prepare a service in one workflow.",
    flowBody:
      "Planning links the service to songs in Music and shows the team what they need to prepare.",
    flowSteps: [
      {
        t: "Set the order",
        b: "Create the service in Planning and add each part of the gathering.",
      },
      { t: "Link the songs", b: "Choose from Music. The service points to the shared chart." },
      {
        t: "Prepare each person",
        b: "The team can check assignments, and musicians can open charts on their phones.",
      },
    ],
    actionEyebrow: "In action",
    actionTitle: "A closer look at the apps.",
    actionBody:
      "See the song library, ChordPro editor, calendar and a prepared service in the live demos.",
    actionTabs: {
      library: "Song library",
      editor: "ChordPro editor",
      calendar: "Calendar",
      planner: "Service planner",
      mobile: "Musician app",
      suite: "Suite Home",
    },
    foundationEyebrow: "Shared foundation",
    foundationTitle: "Account keeps your organisation and access in order.",
    foundationBody:
      "Set up the organisation, members and permissions once. Music and Planning use that same foundation.",
    foundationItems: [
      { t: "One account", b: "One sign-in for every Hosanna app." },
      { t: "Your organisation", b: "Your church, its members and teams, set up once." },
      { t: "Roles and permissions", b: "People see and change only what their role allows." },
      { t: "Invitations", b: "Invite members and volunteers to the organisation." },
    ],
    openEyebrow: "Open and practical",
    openTitle: "Technology that respects how churches work.",
    openBody:
      "We make practical choices: open formats, offline access where it matters and nothing your team doesn't need.",
    openItems: [
      {
        t: "Open ChordPro",
        b: "Import and export songs in the open ChordPro format. Your library stays yours.",
      },
      {
        t: "Offline on stage",
        b: "The musician app keeps your charts on the device and syncs when you're back online.",
      },
      {
        t: "Personal transposition and capo",
        b: "Set the key and capo that suit your instrument.",
      },
      {
        t: "Simple by default",
        b: "Focused apps instead of one enormous system. Use only what you need.",
      },
      {
        t: "Your data, exportable",
        b: "Back up songs, services and the calendar at any time, and restore them later.",
      },
      {
        t: "Honest reporting",
        b: "CCLI usage counts only songs an administrator confirms were used, a plan is not proof of use.",
      },
    ],
    teamEyebrow: "For every volunteer",
    teamTitle: "Everyone knows when they serve.",
    teamBody:
      "Hosanna looks after the people behind each service, not just the plan, from the first invitation to Sunday morning.",
    teamItems: [
      {
        t: "Mark when you're away",
        b: "Members block out dates they can't serve, once or on a repeating pattern, and planners see the conflict before they assign.",
      },
      {
        t: "Answer each request",
        b: "A new assignment arrives in your inbox. Accept or decline it, and the coordinator is told straight away.",
      },
      {
        t: "Your schedule, your calendar",
        b: "See only your own assignments, and subscribe to them in Google Calendar, Apple Calendar or Outlook.",
      },
      {
        t: "Rotations without spreadsheets",
        b: "Share responsibilities fairly by rotating through a team or keeping a fixed person, automatically.",
      },
    ],
    pricingEyebrow: "Pricing",
    pricingTitle: "Modular, like the platform.",
    pricingBody:
      "One plan per church from €12 a month, with a 14-day free trial and unlimited musicians.",
    pricingCta: "See pricing",
    ctaTitle: "Start with the apps available today.",
    ctaBody:
      "Set up your church in Account, then use Music and Planning. You can also explore the demos first.",
    ctaMusicDemo: "Try the Music demo",
    ctaPlanningDemo: "Try the Planning demo",
    ...homeExtras,
  },
  products,
  mobile: {
    title: "On stage, in your pocket.",
    body: "The companion musician app puts every chart in your hand, in your key, at your size, even without internet.",
    features: [
      "Digital song charts",
      "Personal transposition",
      "Capo",
      "Chord diagrams",
      "Metronome",
      "Auto-scroll",
      "Adjustable text",
      "PDF export",
      "Offline sync",
      "Circle of fifths",
      "Live annotations",
    ],
    ...mobileExtras,
  },
  migration,
  solutions,
  pricing: {
    eyebrow: "Pricing",
    title: "One plan for your whole church.",
    body: "One subscription per church covers your team, with unlimited musicians. Try it free for 14 days, no card needed to start.",
    planName: "Hosanna Cloud",
    planDesc:
      "Music, Planning and Account for your church organisation, with the musician mobile app.",
    monthly: "Monthly",
    annual: "Yearly",
    perMonth: "/ month",
    perYear: "/ year",
    monthlyBilledNote: "Billed monthly",
    annualBilledNote: "Billed annually",
    save: "Save {percent}% annually",
    trial: "14-day free trial",
    trialNote: "No payment method needed to start. Add one during the trial to keep going.",
    perChurch: "Billed per church organisation · unlimited musicians",
    features: [
      "Automatic sync across devices",
      "Unlimited songs and services",
      "Export and print chord sheets",
      "Automatic backups",
      "Priority support",
    ],
    cta: "Start your free trial",
    taxNote: "Prices in euros, read live from Hosanna Account.",
    faqTitle: "Questions",
    faq: [
      {
        q: "Can I try Hosanna first?",
        a: "Yes. Every new church gets a 14-day free trial without a card. Music and Planning also have demo workspaces you can open right now.",
      },
      {
        q: "What happens when the trial ends?",
        a: "If you've added a payment method, your subscription continues. If not, it simply ends, nothing is charged.",
      },
      {
        q: "Do musicians need to pay?",
        a: "No. The subscription belongs to the church, and you can invite as many musicians as you need.",
      },
      {
        q: "When will the coming-soon apps be available?",
        a: "Presenter, Community and Finance are in development. We don't announce dates until they are ready.",
      },
    ],
  },
  about: {
    eyebrow: "About Hosanna",
    title: "Technology that supports the people behind every church.",
    body: "Hosanna is building a set of connected apps that help church teams organise their work, collaborate and serve their communities.",
    problemTitle: "The problem we care about",
    problem: [
      "Many church teams rely on a mix of tools: one for songs, another for rotas, a group chat for changes, a spreadsheet for everything else. Each works on its own. Together they leave information scattered.",
      "The result is time spent coordinating systems instead of coordinating people. Not every church has the same problem, but most recognise some part of it.",
    ],
    approachTitle: "Our approach",
    approach: [
      {
        t: "Connected, not isolated",
        b: "A service in Planning can use songs from Music, so the team works from one linked plan and library.",
      },
      {
        t: "Built around responsibilities",
        b: "Music serves song leaders and musicians; Planning serves coordinators and the people they schedule.",
      },
      {
        t: "Keep the source clear",
        b: "A song is maintained in Music and linked to the service, rather than copied into each plan.",
      },
      {
        t: "Available now, honest about next",
        b: "Account, Music and Planning are available. Presenter, Community and Finance are still in development.",
      },
    ],
    suiteTitle: "One connected suite",
    suiteBody:
      "Account, Music and Planning are available today. The other app concepts are labelled as in development.",
    designTitle: "How we design",
    design: [
      "We start from the task. For example, a worship leader can add a song from Music to a Planning service, then musicians can open its chart in the mobile app.",
      "We favour portable formats such as ChordPro and offline access for charts, while keeping the song library and service plan as the shared source of truth.",
    ],
    futureTitle: "Where we are going",
    future:
      "Account, Music and Planning are available today. Presenter, Community and Finance are in development and will be released when they are ready. We don't publish dates we can't keep.",
    ...aboutExtras,
    ctaTitle: "Start with the apps that are ready",
    ctaBody: "Explore Music and Planning, or start a 14-day free trial for your church.",
  },
  contact: {
    eyebrow: "Contact",
    title: "Let's talk about your church",
    body: "Questions about Hosanna Studio, the mobile app, pricing, or a partnership? Send a message and we will get back to you.",
    formTitle: "Send a message",
    formBody: "Fill in the form and we will send your message straight to our inbox.",
    nameLabel: "Name",
    namePlaceholder: "Your name",
    churchLabel: "Church",
    churchPlaceholder: "Your church (optional)",
    emailLabel: "Email",
    emailPlaceholder: "you@church.com",
    subjectLabel: "Subject",
    subjectTechnical: "Technical support",
    subjectFeature: "Feature suggestion",
    subjectPricing: "Pricing question",
    subjectPartnership: "Partnership",
    subjectOther: "Other",
    messageLabel: "Message",
    messagePlaceholder: "How can we help?",
    send: "Send message",
    sending: "Sending...",
    successMessage: "Thanks for reaching out. Your message was sent and we will reply soon.",
    errorMessage: "Sorry, we could not send your message. Please try again or email us directly.",
    formNote: "This form sends your message through Web3Forms. We only use your details to reply.",
    privacyConsent: "We only use your details to reply. See our",
    emailTitle: "Email us",
    emailBody: "Prefer to write directly? Send a message to",
    responseTitle: "Response time",
    responseBody: "We usually reply within two business days.",
    communityTitle: "Follow along",
    communityBody: "Read updates on the blog or follow the open-source work on GitHub.",
    blogCta: "Read the blog",
    githubCta: "View on GitHub",
  },
  legal: {
    eyebrow: "Legal",
    onThisPage: "On this page",
    updated: "Last updated",
    version: "Version",
    readingTime: "{count} min read",
    related: "Legal documents",
    contactTitle: "Questions about this document?",
    contactBody: "Write to us and we will reply as soon as we can.",
    contactCta: "Contact Hosanna",
    backToTop: "Back to top",
  },
  cookieConsent: {
    title: "Privacy and Cookies",
    compactSummary:
      "We use essential cookies for security and an optional PostHog analytics cookie. We never sell your data.",
    viewDetails: "Details",
    hideDetails: "Hide details",
    essentialTitle: "Essential",
    essentialShort: "authentication and security (always on)",
    analyticsTitle: "Analytics (PostHog)",
    analyticsShort: "anonymous usage metrics (optional)",
    acceptAnalytics: "Accept analytics",
    essentialOnly: "Essential only",
    acceptedConfirm: "Analytics enabled",
    essentialConfirm: "Essential cookies only",
    cookieSettings: "Cookie settings",
  },
  footer: {
    tagline: "Connected apps for the whole church.",
    productsTitle: "Products",
    solutionsTitle: "Solutions",
    companyTitle: "Hosanna",
    mainSite: "hosanna.live",
    rights: "All rights reserved.",
    legalTitle: "Resources",
    docs: "Documentation",
    terms: "Terms of Service",
    privacy: "Privacy Policy",
    dpa: "Data Processing Agreement",
    contact: "Contact",
    blog: "Blog",
  },
  previews: {
    library: "Library",
    search: "Search songs",
    songs: "Songs",
    folders: "Folders",
    collections: "Collections",
    key: "Key",
    tempo: "Tempo",
    calendar: "Calendar",
    today: "Today",
    service: "Sunday service",
    order: "Order of service",
    team: "Team",
    welcome: "Welcome",
    sermon: "Sermon",
    offering: "Offering",
    sendOff: "Blessing",
    yourApps: "Your apps",
    organization: "Organisation",
    transpose: "Transpose",
    capo: "Capo",
    metronome: "Metronome",
    live: "Live",
    next: "Next",
    people: "People",
    groups: "Groups",
    giving: "Giving",
    funds: "Funds",
    budget: "Budget",
    sunday: "Sunday",
  },
};
