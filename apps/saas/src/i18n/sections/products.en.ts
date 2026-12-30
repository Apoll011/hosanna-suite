// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const products: Dict["products"] = {
  account: {
    name: "Account",
    tagline: "The foundation of the suite",
    summary:
      "Sign-in, your church organisation, members, roles and the launcher for every Hosanna app.",
    heroTitle: "One account for the whole suite.",
    heroBody:
      "Account holds who you are, which church you belong to and what you can do, so every Hosanna app works together from the first sign-in.",
    purposeTitle: "Quietly connecting everything",
    purpose:
      "Account is not another church management system. It is the shared layer that lets Music, Planning and the apps to come recognise the same people, teams and permissions.",
    capabilities: [
      { t: "Secure sign-in", b: "One identity and account security settings for every app." },
      { t: "Church organisations", b: "Create your church and manage its members." },
      { t: "Invitations", b: "Invite leaders, musicians and volunteers to join." },
      { t: "Roles and permissions", b: "Decide who can view, edit and administer." },
      { t: "Billing", b: "Subscriptions managed in one place." },
      { t: "Suite Home", b: "A home for all your apps, notifications and settings." },
      {
        t: "Personal calendar",
        b: "Each volunteer sees only their own assignments and can subscribe from Google, Apple or Outlook Calendar.",
      },
      {
        t: "Backup and restore",
        b: "Export your songs, services and calendar, and restore them when you need to.",
      },
    ],
    workflowTitle: "Welcome a new volunteer",
    workflow: [
      "Invite them by email from Account.",
      "They create one Hosanna sign-in.",
      "Their role gives them the right access in Music and Planning.",
      "They open every app from the app switcher.",
    ],
    relation: "Every Hosanna app relies on Account for identity, organisations and permissions.",
  },
  music: {
    name: "Music",
    tagline: "The worship team's song workspace",
    summary:
      "Your church's shared song library with ChordPro charts, collections, setlists and team collaboration.",
    heroTitle: "Your church's songs, ready for every service.",
    heroBody:
      "Keep one shared library of songs and charts, edit them in ChordPro, organise collections and prepare setlists with your team, then take everything to the stage on mobile.",
    purposeTitle: "One library the whole team trusts",
    purpose:
      "No more outdated PDFs or charts in personal folders. Music keeps the current version of every song in one place for the entire worship team.",
    capabilities: [
      { t: "Shared song library", b: "One searchable library for your church." },
      { t: "ChordPro editor", b: "Edit chords and lyrics with a clear, focused editor." },
      { t: "Folders and collections", b: "Organise songs by season, theme or team." },
      { t: "Song metadata", b: "Key, tempo, time signature and reference links." },
      { t: "Service setlists", b: "Prepare what the team will play." },
      {
        t: "Assisted import",
        b: "Bring in existing charts with AI-assisted import where available.",
      },
      {
        t: "CCLI reporting",
        b: "Confirm which songs were used and prepare a monthly CSV to review before you submit it through CCLI. Hosanna does not submit it for you.",
      },
      {
        t: "Logos AI assistant",
        b: "Ask Logos for help with songs and services, right inside the app.",
      },
    ],
    workflowTitle: "From new song to Sunday",
    workflow: [
      "Import or write the song in ChordPro.",
      "Add key, tempo and a reference link.",
      "Place it in a collection or setlist.",
      "Musicians open it on mobile in their own key.",
    ],
    relation: "Planning references songs from Music, so services never duplicate song records.",
  },
  planning: {
    name: "Planning",
    tagline: "What happens, when and who's involved",
    summary:
      "Church calendar, events, services, availability and responsibilities in one planning workspace.",
    heroTitle: "Plan every service and event with confidence.",
    heroBody:
      "See the whole church calendar, build services item by item, and know who is available and responsible for each part.",
    purposeTitle: "Coordination without the chasing",
    purpose:
      "Planning gives leaders and teams one place to answer the questions behind every week: what is happening, when it happens and who is involved.",
    capabilities: [
      { t: "Church calendar", b: "Every event and service in one view." },
      { t: "Events", b: "Plan gatherings, meetings and special dates." },
      { t: "Service planning", b: "Build the order of each service item by item." },
      { t: "Availability", b: "Know who can serve before you schedule." },
      { t: "Responsibilities", b: "Make clear who leads each part." },
      { t: "Analytics", b: "Understand patterns across your services." },
      {
        t: "Fair rotations",
        b: "Assign by hand, everyone at once, a fixed person, or rotate through a team automatically.",
      },
      {
        t: "Accept or decline",
        b: "Volunteers answer each assignment, so coordinators know who has confirmed.",
      },
    ],
    workflowTitle: "Building next Sunday",
    workflow: [
      "Open the service from the calendar.",
      "Lay out the order of service.",
      "Add songs from the Music library.",
      "Assign responsibilities to available people.",
    ],
    relation: "Planning uses songs from Music and will hand prepared services to Presenter.",
  },
  presenter: {
    name: "Presenter",
    tagline: "Live presentation for the service",
    summary: "Planned software to run lyrics, scripture, slides and media during the service.",
    heroTitle: "From the plan to the screen.",
    heroBody:
      "Presenter is being designed to take a service prepared in Planning and Music and run it live (lyrics, scripture, slides and media) from the booth.",
    purposeTitle: "Live production, already prepared",
    purpose:
      "Instead of rebuilding the service in a separate presentation tool, Presenter is intended to start from the work your team has already done.",
    capabilities: [
      { t: "Live service control", b: "Planned: run the service from a dedicated booth app." },
      { t: "Lyrics and scripture", b: "Planned: present songs and readings for the room." },
      { t: "Slides and media", b: "Planned: images, videos and slides." },
      {
        t: "Audience and confidence displays",
        b: "Planned: separate outputs for the room and the stage.",
      },
      { t: "Cues and annotations", b: "Planned: live cues for the team." },
      { t: "Offline after sync", b: "Planned: run the service without internet once synced." },
    ],
    workflowTitle: "Planned workflow",
    workflow: [
      "The service is prepared in Planning.",
      "Songs come from Music.",
      "Presenter syncs the service to the booth.",
      "The operator runs it live, even offline.",
    ],
    relation: "Presenter is planned to read services from Planning and songs from Music.",
  },
  community: {
    name: "Community",
    tagline: "People, groups and church life",
    summary: "Planned app for people, households, groups, communication and engagement.",
    heroTitle: "Care for people beyond Sunday.",
    heroBody:
      "Community is being designed to help churches know their people, organise groups and communicate well throughout the week.",
    purposeTitle: "Relationships, organised",
    purpose:
      "Community is intended to bring member information, groups and church communication into the same platform as your services and teams.",
    capabilities: [
      { t: "People and households", b: "Planned: member profiles and family links." },
      { t: "Groups and classes", b: "Planned: small groups, classes and ministries." },
      { t: "Announcements and posts", b: "Planned: share news with the church." },
      { t: "Sermons and series", b: "Planned: keep a record of teaching." },
      { t: "Forms and prayer requests", b: "Planned: collect information and requests." },
      { t: "Check-in and attendance", b: "Planned: understand who is present." },
    ],
    workflowTitle: "Planned workflow",
    workflow: [
      "A visitor fills in a form.",
      "They become a person in Community.",
      "They join a group.",
      "Leaders follow up and keep in touch.",
    ],
    relation:
      "Community is planned to share people and permissions through Account and connect with Planning.",
  },
  finance: {
    name: "Finance",
    tagline: "Giving and stewardship, made clear",
    summary: "Planned app for giving, funds, budgets, expenses and financial reporting.",
    heroTitle: "Stewardship with clarity.",
    heroBody:
      "Finance is being designed for treasurers and leaders who want church finances that are organised, transparent and easy to understand.",
    purposeTitle: "Accountable by design",
    purpose:
      "Finance is intended to bring giving, budgets and reporting into the same trusted platform as the rest of church life.",
    capabilities: [
      { t: "Online and manual giving", b: "Planned: record donations however they arrive." },
      { t: "Funds", b: "Planned: allocate giving to the right purpose." },
      { t: "Budgets", b: "Planned: plan the year ahead." },
      { t: "Expenses", b: "Planned: track spending against budget." },
      { t: "Reports and statements", b: "Planned: clear reports and donor statements." },
      { t: "Financial history", b: "Planned: a reliable record over time." },
    ],
    workflowTitle: "Planned workflow",
    workflow: [
      "Gifts are recorded online or by hand.",
      "Each gift goes to a fund.",
      "Spending is tracked against the budget.",
      "Leaders review clear reports.",
    ],
    relation:
      "Finance is planned to use Account for permissions and connect with Community for donors.",
  },
};
