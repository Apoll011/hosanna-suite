/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const en: typeof pt = {
  "planningApp": {
    "calendar": "Calendar",
    "events": "Events",
    "switchWorkspaceError": "Could not switch workspace. Please try again."
  },
  "sidebar": {
    "countCalendar": {
      "one": "{count} event this month",
      "other": "{count} events this month"
    },
    "countEvents": {
      "one": "{count} upcoming event",
      "other": "{count} upcoming events"
    },
    "countServices": {
      "one": "{count} service",
      "other": "{count} services"
    },
    "countTrash": {
      "one": "{count} deleted item",
      "other": "{count} deleted items"
    }
  },
  "commandPalette": {
    "printService": "Print Service: \"{name}\"",
    "printEvent": "Print Event: \"{title}\""
  },
  "palette": {
    "searchPlaceholder": "Type a command or search Hosanna Planning..."
  },
  "layout": {
    "newVersionDesc": "A new version of Hosanna Planning is available."
  },
  "routes": {
    "notFound": {
      "title": "Page Not Found"
    }
  }
};
