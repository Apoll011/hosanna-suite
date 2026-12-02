/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const en: typeof pt = {
  addressBar: {
    create: "Create",
    createNew: "Create new",
  },
  planningApp: {
    calendar: "Calendar",
    events: "Events",
    switchWorkspaceError: "Could not switch workspace. Please try again.",
  },
  sidebar: {
    countCalendar: {
      one: "{count} event this month",
      other: "{count} events this month",
    },
    countEvents: {
      one: "{count} upcoming event",
      other: "{count} upcoming events",
    },
    countServices: {
      one: "{count} service",
      other: "{count} services",
    },
    countTrash: {
      one: "{count} deleted item",
      other: "{count} deleted items",
    },
  },
  commandPalette: {
    printService: 'Print Service: "{name}"',
    printEvent: 'Print Event: "{title}"',
  },
  palette: {
    searchPlaceholder: "Type a command or search Hosanna Planning...",
  },
  layout: {
    newVersionDesc: "A new version of Hosanna Planning is available.",
  },
  routes: {
    notFound: {
      title: "Page Not Found",
    },
  },
  servicesList: {
    title: "Services",
    description: "See what is coming up and prepare each service.",
    newService: "New service",
    createFirst: "Create first service",
    periodLabel: "Period",
    tabUpcoming: "Upcoming",
    tabPast: "Past",
    tabAll: "All",
    tabWithCount: "{label} ({count})",
    rangeLabel: "Date range",
    rangeAny: "Any date",
    rangeNext: "Next {days} days",
    rangeLast: "Last {days} days",
    typeLabel: "Service type",
    typeAll: "All types",
    typeNone: "No linked event",
    statusLabel: "Status",
    statusAll: "All statuses",
    statusDraft: "Draft",
    statusAttention: "Needs attention",
    statusReady: "Ready",
    statusArchived: "Archived",
    activeFilters: "Active filters",
    removeFilter: "Remove filter {filter}",
    clearFilters: "Clear filters",
    nextService: "Next service",
    noUpcomingTitle: "Nothing scheduled",
    noUpcomingDesc: "Create a service to start planning.",
    statsNext30: "Next 30 days",
    statsNeedsPrep: "Needs preparation",
    statsAssignments: "Assignments pending",
    monthCount: {
      one: "{count} service",
      other: "{count} services",
    },
    planItems: {
      one: "{count} item",
      other: "{count} items",
    },
    songs: {
      one: "{count} song",
      other: "{count} songs",
    },
    assignments: "{filled} of {total} assigned",
    assignmentsComplete: "Assignments complete",
    noPlanItems: "No plan items",
    noEvent: "No linked event",
    updated: "Updated {date}",
    loading: "Loading services...",
    noServicesTitle: "No services yet",
    noServicesDesc: "Create the first service to plan the order of service.",
    noMatchTitle: "No services match",
    noMatchDesc: "Adjust or clear the filters to see more services.",
    noPastTitle: "No past services yet",
    noPastDesc: "Past services appear here once their date has passed.",
    noArchivedTitle: "No archived services",
    noArchivedDesc: "Archived services appear here.",
    errorTitle: "Could not load services",
    errorDesc: "Try again. If the problem continues, check your connection.",
    retry: "Try again",
    selectService: "Select {name}",
    openServiceNamed: "Open {name}",
    moreActions: "More actions for {name}",
    actionsFor: "Actions for {name}",
    open: "Open",
    reschedule: "Reschedule",
    rescheduleTitle: "Reschedule service",
    rescheduleHint: 'Choose a new date for "{name}".',
    rescheduleDate: "New date",
    selectedCount: "{count} selected",
  },
};
