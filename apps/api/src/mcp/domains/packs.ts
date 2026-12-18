/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Canonical MCP domain pack metadata. Tool mounting lives in `wire.ts`
 * (static imports) so discovery can read packs without a module cycle.
 */

import { permissionsForDomain } from "@hosanna/auth";
import type { LogosToolFactory } from "@hosanna/logos-ai/tools";
import { registerAgendaResponsibilityTools } from "../tools/agendaResponsibilities.js";
import { registerAvailabilityTools } from "../tools/availability.js";
import { registerChordProTools } from "../tools/chordpro.js";
import { registerDiscoveryTools } from "../tools/discovery.js";
import { registerLibraryTools } from "../tools/library.js";
import { registerNotificationTools } from "../tools/notifications.js";
import { registerOrgTools } from "../tools/org.js";
import { registerResponsibilityTools } from "../tools/responsibilities.js";
import { registerServiceTools } from "../tools/services.js";
import { registerSongTools } from "../tools/songs.js";
import { captureMcpTools } from "./captureTools.js";
import { embeddedUiToolFactory } from "./embeddedUiTools.js";
import { embeddedMemoryToolFactory } from "./embeddedMemoryTools.js";
import { libraryBatchToolFactory } from "./libraryBatchTools.js";
import { songBatchToolFactory } from "./songBatchTools.js";
import { registerDomainPack } from "./registry.js";
import type { DomainPack, McpToolGate } from "./types.js";

function createLogosToolFactory(factories: readonly LogosToolFactory[]): LogosToolFactory {
  return (context) => factories.flatMap((factory) => [...factory(context)]);
}

const discoveryFactory = captureMcpTools(registerDiscoveryTools, "suite");
const orgFactory = captureMcpTools(registerOrgTools, "suite");
const chordProFactory = captureMcpTools(registerChordProTools, "suite");
const songFactory = createLogosToolFactory([
  captureMcpTools(registerSongTools, "suite"),
  songBatchToolFactory,
]);
const serviceFactory = captureMcpTools(registerServiceTools, "suite");
const libraryFactory = createLogosToolFactory([
  captureMcpTools(registerLibraryTools, "suite"),
  captureMcpTools(registerAgendaResponsibilityTools, "suite"),
  libraryBatchToolFactory,
]);
const responsibilityFactory = captureMcpTools(registerResponsibilityTools, "suite");
const availabilityFactory = captureMcpTools(registerAvailabilityTools, "suite");
const notificationFactory = captureMcpTools(registerNotificationTools, "suite");
const platformFactory = createLogosToolFactory([
  discoveryFactory,
  embeddedUiToolFactory,
  embeddedMemoryToolFactory,
]);

function toolNames(
  factory: (context: { surface: "mcp" }) => readonly { name: string }[],
): string[] {
  return factory({ surface: "mcp" }).map((definition) => definition.name);
}

function gates(
  names: readonly string[],
  permission?: McpToolGate["permission"],
  requiresEntitlement?: boolean,
): McpToolGate[] {
  return names.map((name) => ({
    name,
    ...(permission ? { permission } : {}),
    ...(requiresEntitlement ? { requiresEntitlement } : {}),
  }));
}

function songToolGates(): McpToolGate[] {
  const read = new Set([
    "songs_search",
    "songs_list_in_folder",
    "songs_search_lyrics",
    "songs_get",
    "songs_get_many",
    "songs_find_duplicates",
    "songs_validate_many",
  ]);
  const create = new Set(["songs_create_draft"]);
  const update = new Set([
    "songs_propose_edit",
    "songs_propose_fix",
    "songs_propose_transpose",
    "songs_draft_propagate_chords",
    "songs_move_many",
    "songs_save",
    "songs_move",
    "songs_restore",
  ]);
  const del = new Set(["songs_delete"]);
  return toolNames(songFactory).map((name) => {
    if (read.has(name)) return { name, permission: "song.access" as const };
    if (create.has(name))
      return { name, permission: "song.create" as const, requiresEntitlement: true };
    if (update.has(name))
      return { name, permission: "song.update" as const, requiresEntitlement: true };
    if (del.has(name))
      return { name, permission: "song.delete" as const, requiresEntitlement: true };
    return { name, permission: "song.access" as const };
  });
}

function serviceToolGates(): McpToolGate[] {
  const read = new Set([
    "services_search",
    "services_get",
    "services_get_many",
    "services_validate",
    "services_plan_suggest",
  ]);
  const create = new Set(["services_create_draft", "services_publish"]);
  const update = new Set([
    "services_propose_edit",
    "services_save",
    "services_restore",
    "services_element_assign",
    "services_element_unassign",
    "services_reorder_elements",
  ]);
  const del = new Set(["services_delete"]);
  return toolNames(serviceFactory).map((name) => {
    if (read.has(name)) return { name, permission: "service.access" as const };
    if (create.has(name))
      return { name, permission: "service.create" as const, requiresEntitlement: true };
    if (update.has(name))
      return { name, permission: "service.update" as const, requiresEntitlement: true };
    if (del.has(name))
      return { name, permission: "service.delete" as const, requiresEntitlement: true };
    return { name, permission: "service.access" as const };
  });
}

function responsibilityToolGates(): McpToolGate[] {
  return toolNames(responsibilityFactory).map((name) => {
    if (name === "responsibilities_list" || name === "responsibilities_get") {
      return { name, permission: "responsibility.access" };
    }
    if (name === "responsibilities_create") {
      return { name, permission: "responsibility.create", requiresEntitlement: true };
    }
    if (name === "responsibilities_archive") {
      return { name, permission: "responsibility.delete", requiresEntitlement: true };
    }
    return { name, permission: "responsibility.update", requiresEntitlement: true };
  });
}

function availabilityToolGates(): McpToolGate[] {
  return toolNames(availabilityFactory).map((name) => ({
    name,
    permission: "availability.self" as const,
  }));
}

function libraryToolGates(): McpToolGate[] {
  return toolNames(libraryFactory).map((name): McpToolGate => {
    if (name.startsWith("folders_")) {
      if (name === "folders_list") return { name, permission: "folder.access" };
      if (name === "folders_create")
        return { name, permission: "folder.create", requiresEntitlement: true };
      if (name === "folders_create_many")
        return { name, permission: "folder.create", requiresEntitlement: true };
      if (name === "folders_delete")
        return { name, permission: "folder.delete", requiresEntitlement: true };
      return { name, permission: "folder.update", requiresEntitlement: true };
    }
    if (name.startsWith("collections_")) {
      if (name === "collections_list" || name === "collections_get")
        return { name, permission: "collection.access" };
      if (name === "collections_create")
        return { name, permission: "collection.create", requiresEntitlement: true };
      if (name === "collections_delete")
        return { name, permission: "collection.delete", requiresEntitlement: true };
      return { name, permission: "collection.update", requiresEntitlement: true };
    }
    if (name.startsWith("agenda_")) {
      if (
        name === "agenda_list" ||
        name === "agenda_get" ||
        name === "agenda_assignment_suggest" ||
        name === "agenda_conflicts" ||
        name === "agenda_history"
      )
        return { name, permission: "agenda.access" };
      if (name === "agenda_create")
        return { name, permission: "agenda.create", requiresEntitlement: true };
      if (name === "agenda_delete")
        return { name, permission: "agenda.delete", requiresEntitlement: true };
      return { name, permission: "agenda.update", requiresEntitlement: true };
    }
    if (name.startsWith("trash_") || name === "library_overview") {
      return { name, permission: "song.access" };
    }
    return { name, permission: "song.access" };
  });
}

/** Pack definitions (metadata). Mounting is in wire.ts. */
export const DOMAIN_PACKS: readonly DomainPack[] = [
  {
    id: "platform.discovery",
    title: "Discovery",
    description: "Discover tools, permissions, workflow guidance, and supported capabilities.",
    description: "Discover tools, permissions, workflow guidance, and supported capabilities."
    permissions: [],
    tools: gates(toolNames(discoveryFactory)),
    resources: ["hosanna://ops/catalog"],
    prompts: ["hosanna_system"],
    skills: ["hosanna://skills/hosanna-safe-data"],
    app: "platform",
    toolFactory: platformFactory,
  },
  {
    id: "platform.org",
    title: "Organization",
    description: "Read organization context, members, teams, and account identity.",
    description: "Read organization context, members, teams, and account identity."
    permissions: [],
    tools: gates(toolNames(orgFactory)),
    app: "platform",
    toolFactory: orgFactory,
  },
  {
    id: "platform.chordpro",
    title: "ChordPro",
    description: "Validate, inspect, format, transpose, convert, and understand ChordPro documents.",
    description: "Validate, inspect, format, transpose, convert, and understand ChordPro documents."
    permissions: [],
    tools: gates(toolNames(chordProFactory)),
    app: "platform",
    toolFactory: chordProFactory,
    resources: [
      "hosanna://chordpro/guide",
      "hosanna://chordpro/directives",
      "hosanna://chordpro/features",
    ],
  },
  {
    id: "music.song",
    title: "Songs",
    description: "Search, review, draft, edit, transpose, validate, and manage the song library.",
    description: "Search, review, draft, edit, transpose, validate, and manage the song library."
    logosKind: "song",
    permissions: permissionsForDomain("music.song"),
    tools: songToolGates(),
    app: "music",
    toolFactory: songFactory,
    resources: ["hosanna://domain/songs", "hosanna://schemas/song"],
    prompts: [
      "songs_create",
      "songs_edit",
      "songs_fix",
      "songs_complete",
      "songs_review",
      "songs_transpose",
      "songs_arrange",
      "songs_explain_chordpro",
    ],
    skills: [
      "hosanna://skills/chordpro-create",
      "hosanna://skills/songs-edit-fix",
      "hosanna://skills/chordpro-directives-variants",
      "hosanna://skills/songs-transpose-arrange",
      "hosanna://skills/songs-validate-review",
    ],
  },
  {
    id: "music.service",
    title: "Services",
    description: "Plan, validate, publish, and manage worship services and their elements.",
    description: "Plan, validate, publish, and manage worship services and their elements."
    logosKind: "service",
    permissions: permissionsForDomain("music.service"),
    tools: serviceToolGates(),
    app: "planning",
    toolFactory: serviceFactory,
    resources: [
      "hosanna://domain/services",
      "hosanna://schemas/service",
      "hosanna://schemas/service-element-types",
    ],
    prompts: [
      "services_create",
      "services_edit",
      "services_complete",
      "services_fix",
      "services_review",
      "services_plan",
    ],
    skills: ["hosanna://skills/services-create-edit", "hosanna://skills/services-plan-complete"],
  },
  {
    id: "library",
    title: "Library",
    description: "Organize folders, collections, agendas, and reusable worship resources.",
    description: "Organize folders, collections, agendas, and reusable worship resources."
    permissions: [
      ...permissionsForDomain("library.folder"),
      ...permissionsForDomain("library.collection"),
      ...permissionsForDomain("library.agenda"),
    ],
    tools: libraryToolGates(),
    app: "music",
    toolFactory: libraryFactory,
    resources: ["hosanna://domain/library"],
  },
  {
    id: "planning.responsibility",
    title: "Responsibilities",
    description: "Configure ministry roles, eligibility pools, assignment strategies, and event assignments.",
    description: "Configure ministry roles, eligibility pools, assignment strategies, and event assignments."
    permissions: permissionsForDomain("planning.responsibility"),
    tools: responsibilityToolGates(),
    app: "planning",
    toolFactory: responsibilityFactory,
    resources: ["hosanna://domain/responsibilities"],
    skills: ["hosanna://skills/responsibilities-availability"],
  },
  {
    id: "planning.availability",
    title: "Availability",
    description: "Manage availability, recurring schedules, and member blockouts.",
    description: "Manage availability, recurring schedules, and member blockouts."
    permissions: permissionsForDomain("planning.availability"),
    tools: availabilityToolGates(),
    app: "planning",
    toolFactory: availabilityFactory,
    resources: ["hosanna://domain/availability"],
    skills: ["hosanna://skills/responsibilities-availability"],
  },
  {
    id: "planning.notifications",
    title: "Notifications",
    permissions: ["notification.sent"],
    tools: toolNames(notificationFactory).map((name) => ({
      name,
      permission: "notification.sent" as const,
      requiresEntitlement: name === "notifications_send" || name === "notifications_retry",
    })),
    app: "planning",
    toolFactory: notificationFactory,
    resources: ["hosanna://domain/notifications"],
    skills: ["hosanna://skills/responsibilities-availability"],
  },
];

let registered = false;

/** Idempotent — publish pack metadata into the registry. */
export function ensureDomainPacksRegistered(): void {
  if (registered) return;
  registered = true;
  for (const pack of DOMAIN_PACKS) registerDomainPack(pack);
}
