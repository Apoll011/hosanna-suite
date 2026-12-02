/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const es: typeof pt = {
  addressBar: {
    create: "Crear",
    createNew: "Crear nuevo",
  },
  planningApp: {
    calendar: "Calendario",
    events: "Eventos",
    switchWorkspaceError: "No se pudo cambiar de espacio de trabajo. Inténtalo de nuevo.",
  },
  sidebar: {
    countCalendar: {
      one: "{count} evento este mes",
      other: "{count} eventos este mes",
    },
    countEvents: {
      one: "{count} próximo evento",
      other: "{count} próximos eventos",
    },
    countServices: {
      one: "{count} culto",
      other: "{count} cultos",
    },
    countTrash: {
      one: "{count} elemento eliminado",
      other: "{count} elementos eliminados",
    },
  },
  commandPalette: {
    printService: 'Imprimir Culto: "{name}"',
    printEvent: 'Imprimir Evento: "{title}"',
  },
  palette: {
    searchPlaceholder: "Escriba un comando o busque en Hosanna Planning...",
  },
  layout: {
    newVersionDesc: "Una nueva versión de Hosanna Planning está disponible.",
  },
  routes: {
    notFound: {
      title: "Página No Encontrada",
    },
  },
  servicesList: {
    title: "Cultos",
    description: "Vea lo que viene y prepare cada culto.",
    newService: "Nuevo culto",
    createFirst: "Crear primer culto",
    periodLabel: "Período",
    tabUpcoming: "Próximos",
    tabPast: "Anteriores",
    tabAll: "Todos",
    tabWithCount: "{label} ({count})",
    rangeLabel: "Rango de fechas",
    rangeAny: "Cualquier fecha",
    rangeNext: "Próximos {days} días",
    rangeLast: "Últimos {days} días",
    typeLabel: "Tipo de culto",
    typeAll: "Todos los tipos",
    typeNone: "Sin evento vinculado",
    statusLabel: "Estado",
    statusAll: "Todos los estados",
    statusDraft: "Borrador",
    statusAttention: "Requiere atención",
    statusReady: "Listo",
    statusArchived: "Archivado",
    activeFilters: "Filtros activos",
    removeFilter: "Quitar filtro {filter}",
    clearFilters: "Limpiar filtros",
    nextService: "Próximo culto",
    noUpcomingTitle: "Nada programado",
    noUpcomingDesc: "Cree un culto para empezar la planificación.",
    statsNext30: "Próximos 30 días",
    statsNeedsPrep: "Por preparar",
    statsAssignments: "Asignaciones pendientes",
    monthCount: {
      one: "{count} culto",
      other: "{count} cultos",
    },
    planItems: {
      one: "{count} elemento",
      other: "{count} elementos",
    },
    songs: {
      one: "{count} canción",
      other: "{count} canciones",
    },
    assignments: "{filled} de {total} asignados",
    assignmentsComplete: "Asignaciones completas",
    noPlanItems: "Sin elementos en el plan",
    noEvent: "Sin evento vinculado",
    updated: "Actualizado el {date}",
    loading: "Cargando cultos...",
    noServicesTitle: "Aún no hay cultos",
    noServicesDesc: "Cree el primer culto para planificar el orden del culto.",
    noMatchTitle: "Ningún culto coincide",
    noMatchDesc: "Ajuste o limpie los filtros para ver más cultos.",
    noPastTitle: "Aún no hay cultos anteriores",
    noPastDesc: "Los cultos pasados aparecen aquí cuando pasa su fecha.",
    noArchivedTitle: "Sin cultos archivados",
    noArchivedDesc: "Los cultos archivados aparecen aquí.",
    errorTitle: "No se pudieron cargar los cultos",
    errorDesc: "Inténtelo de nuevo. Si el problema continúa, revise la conexión.",
    retry: "Intentar de nuevo",
    selectService: "Seleccionar {name}",
    openServiceNamed: "Abrir {name}",
    moreActions: "Más acciones para {name}",
    actionsFor: "Acciones para {name}",
    open: "Abrir",
    reschedule: "Reprogramar",
    rescheduleTitle: "Reprogramar culto",
    rescheduleHint: "Elija una nueva fecha para «{name}».",
    rescheduleDate: "Nueva fecha",
    selectedCount: "{count} seleccionados",
  },
};
