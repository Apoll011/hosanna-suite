/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

const TRANSIENT_NETWORK_MESSAGES = [
  "Failed to fetch",
  "NetworkError",
  "Load failed",
  "Network request failed",
  "The network connection was lost",
  "ERR_NETWORK",
];

export function isTransientNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return TRANSIENT_NETWORK_MESSAGES.some((message) => error.message.includes(message));
}

export interface ReplicationErrorContext {
  collection?: string;
  operation?: "push" | "pull" | "sync";
  endpoint?: string;
  method?: string;
  status?: number;
  code?: string;
}

export interface ReplicationErrorDetails {
  name: string;
  message: string;
  collection: string | null;
  operation: string | null;
  endpoint: string | null;
  method: string | null;
  status: number | null;
  code: string | null;
}

export function attachReplicationErrorContext<T>(error: T, context: ReplicationErrorContext): T {
  if (!error || typeof error !== "object") return error;
  const record = error as Record<string, unknown>;
  const assignMissing = (key: string, value: unknown) => {
    if (value === undefined || value === null) return;
    if (record[key] !== undefined && record[key] !== null) return;
    try {
      record[key] = value;
    } catch {}
  };
  assignMissing("collection", context.collection);
  assignMissing("operation", context.operation);
  assignMissing("endpoint", context.endpoint);
  assignMissing("method", context.method);
  assignMissing("status", context.status);
  assignMissing("code", context.code);
  return error;
}

export function describeReplicationError(error: unknown): ReplicationErrorDetails {
  const record = error && typeof error === "object" ? (error as Record<string, unknown>) : {};
  const status = typeof record.status === "number" ? record.status : null;
  const code = typeof record.code === "string" ? record.code : null;
  return {
    name: error instanceof Error ? error.name : "Error",
    message: error instanceof Error ? error.message : String(error),
    collection: typeof record.collection === "string" ? record.collection : null,
    operation: typeof record.operation === "string" ? record.operation : null,
    endpoint: typeof record.endpoint === "string" ? record.endpoint : null,
    method: typeof record.method === "string" ? record.method : null,
    status,
    code,
  };
}

export function isDatabaseResetSyncError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; message?: unknown };
  if (record.name === "DatabaseResetError") return true;
  return typeof record.message === "string" && /\[hosana-db\].*reset/.test(record.message);
}

export function isPermissionDeniedSyncError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { status?: unknown; code?: unknown };
  if (record.status !== 403) return false;
  const code = typeof record.code === "string" ? record.code.toLowerCase() : "";
  return code !== "workspace_required";
}
