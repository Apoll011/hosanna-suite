/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const es: typeof pt = {
  "planningApp": {
    "calendar": "Calendario",
    "events": "Eventos",
    "switchWorkspaceError": "No se pudo cambiar de espacio de trabajo. Inténtalo de nuevo."
  },
  "sidebar": {
    "countCalendar": {
      "one": "{count} evento este mes",
      "other": "{count} eventos este mes"
    },
    "countEvents": {
      "one": "{count} próximo evento",
      "other": "{count} próximos eventos"
    },
    "countServices": {
      "one": "{count} culto",
      "other": "{count} cultos"
    },
    "countTrash": {
      "one": "{count} elemento eliminado",
      "other": "{count} elementos eliminados"
    }
  },
  "commandPalette": {
    "printService": "Imprimir Culto: \"{name}\"",
    "printEvent": "Imprimir Evento: \"{title}\""
  },
  "palette": {
    "searchPlaceholder": "Escriba un comando o busque en Hosanna Planning..."
  },
  "layout": {
    "newVersionDesc": "Una nueva versión de Hosanna Planning está disponible."
  },
  "routes": {
    "notFound": {
      "title": "Página No Encontrada"
    }
  }
};
