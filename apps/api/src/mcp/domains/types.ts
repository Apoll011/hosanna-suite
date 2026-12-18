/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * A Domain Pack is how MCP (and Logos) learn about a product surface.
 * Register tools/resources/permissions once — discovery and server wiring follow.
 */

import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import type { DomainId, PermissionString, SuiteAppId } from "@hosanna/auth";
import type { LogosToolFactory } from "@hosanna/logos-ai/tools";

export type McpToolGate = {
  name: string;
  /** Omit for tools that work without org auth (e.g. chordpro_*). */
  permission?: PermissionString;
  /** Writes that need an active subscription. */
  requiresEntitlement?: boolean;
};

export type DomainPack = {
  /** Same id as `@hosanna/auth` DomainId when applicable. */
  id: DomainId | (string & {});
  title: string;
  description: string;
  app?: SuiteAppId;
  /** Logos resource kind when proposals apply (`song`, `service`). */
  logosKind?: "song" | "service";
  /** Permissions this domain cares about (for hosanna_permissions). */
  permissions: readonly PermissionString[];
  /** Tools + optional permission gates (for discovery filtering). */
  tools: readonly McpToolGate[];
  /** hosanna:// resource URIs owned by this domain. */
  resources?: readonly string[];
  prompts?: readonly string[];
  skills?: readonly string[];
  /** Shared Logos/MCP tool definitions. The factory is mounted once for both surfaces. */
  toolFactory?: LogosToolFactory;
  /** Register MCP tools/resources for this pack. */
  register?: (server: McpServer, authInfo?: AuthInfo) => void;
};
