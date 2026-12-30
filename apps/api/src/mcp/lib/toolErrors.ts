// SPDX-License-Identifier: AGPL-3.0-only
import { AppError } from "../../utils/errors.js";
import { IdempotencyConflictError } from "./idempotency.js";
import { ProviderError } from "./providerError.js";
import {
  ResourceAccessError,
  resourceAccessHint,
  type CanonicalErrorCode,
} from "./resourceAccess.js";

/**
 * Stable MCP tool error codes (snake_case, retained for compatibility).
 * Prefer `canonicalCode` (UPPER_SNAKE) for new clients.
 */
export type ToolErrorCode =
  | "validation_error"
  | "not_found"
  | "trashed"
  | "permission_denied"
  | "subscription_required"
  | "conflict"
  | "stale"
  | "invalid"
  | "invalid_identifier"
  | "invalid_input"
  | "invalid_folder_hierarchy"
  | "member_not_in_organisation"
  | "availability_conflict"
  | "incompatible_assignment"
  | "duplicate_assignment"
  | "concurrent_modification"
  | "notification_failed"
  | "rate_limited"
  | "provider_unavailable"
  | "internal_error";

export type ToolErrorPayload = {
  error: true;
  code: ToolErrorCode;
  /** Audit / agent-facing stable code (NOT_FOUND | TRASHED | …). */
  canonicalCode: CanonicalErrorCode;
  message: string;
  field?: string;
  hint?: string;
  details?: unknown;
  retryable: boolean;
  provider?: string;
  /** Entity kind the error refers to (agendaEvent, member, service, …). */
  entity?: string;
  /** Identifier supplied by the caller that failed resolution/validation. */
  identifier?: string;
  suggestedAction?: string;
  /** On conflict/stale writes, the refreshed entity so the caller can re-merge. */
  current?: unknown;
};

/** Structured tool error that preserves entity, identifier, retry and hints. */
export class McpToolError extends Error {
  constructor(
    readonly canonicalCode: CanonicalErrorCode,
    message: string,
    opts?: {
      entity?: string;
      identifier?: string;
      field?: string;
      hint?: string;
      details?: unknown;
      retryable?: boolean;
      suggestedAction?: string;
      current?: unknown;
    },
  ) {
    super(message);
    this.name = "McpToolError";
    this.entity = opts?.entity;
    this.identifier = opts?.identifier;
    this.field = opts?.field;
    this.hint = opts?.hint;
    this.details = opts?.details;
    this.retryable = opts?.retryable ?? false;
    this.suggestedAction = opts?.suggestedAction;
    this.current = opts?.current;
  }

  readonly entity?: string;
  readonly identifier?: string;
  readonly field?: string;
  readonly hint?: string;
  readonly details?: unknown;
  readonly retryable: boolean;
  readonly suggestedAction?: string;
  readonly current?: unknown;
}

const CANONICAL: Record<ToolErrorCode, CanonicalErrorCode> = {
  validation_error: "VALIDATION_ERROR",
  not_found: "NOT_FOUND",
  trashed: "TRASHED",
  permission_denied: "FORBIDDEN",
  subscription_required: "SUBSCRIPTION_REQUIRED",
  conflict: "CONFLICT",
  stale: "STALE",
  invalid: "INVALID",
  invalid_identifier: "INVALID_IDENTIFIER",
  invalid_input: "INVALID_INPUT",
  invalid_folder_hierarchy: "INVALID_FOLDER_HIERARCHY",
  member_not_in_organisation: "MEMBER_NOT_IN_ORGANISATION",
  availability_conflict: "AVAILABILITY_CONFLICT",
  incompatible_assignment: "INCOMPATIBLE_ASSIGNMENT",
  duplicate_assignment: "DUPLICATE_ASSIGNMENT",
  concurrent_modification: "CONCURRENT_MODIFICATION",
  notification_failed: "NOTIFICATION_FAILED",
  rate_limited: "RATE_LIMITED",
  provider_unavailable: "PROVIDER_UNAVAILABLE",
  internal_error: "INTERNAL_ERROR",
};

const CODE_FOR_CANONICAL: Partial<Record<CanonicalErrorCode, ToolErrorCode>> = {
  INVALID_IDENTIFIER: "invalid_identifier",
  INVALID_INPUT: "invalid_input",
  INVALID_FOLDER_HIERARCHY: "invalid_folder_hierarchy",
  MEMBER_NOT_IN_ORGANISATION: "member_not_in_organisation",
  AVAILABILITY_CONFLICT: "availability_conflict",
  INCOMPATIBLE_ASSIGNMENT: "incompatible_assignment",
  DUPLICATE_ASSIGNMENT: "duplicate_assignment",
  CONCURRENT_MODIFICATION: "concurrent_modification",
  NOTIFICATION_FAILED: "notification_failed",
};

export function toolError(opts: {
  code: ToolErrorCode;
  message: string;
  field?: string;
  hint?: string;
  details?: unknown;
  retryable?: boolean;
  current?: unknown;
  provider?: string;
  canonicalCode?: CanonicalErrorCode;
  entity?: string;
  identifier?: string;
  suggestedAction?: string;
}): ToolErrorPayload {
  return {
    error: true,
    code: opts.code,
    canonicalCode: opts.canonicalCode ?? CANONICAL[opts.code],
    message: opts.message,
    field: opts.field,
    hint: opts.hint,
    details: opts.details,
    retryable: opts.retryable ?? false,
    provider: opts.provider,
    ...(opts.entity !== undefined ? { entity: opts.entity } : {}),
    ...(opts.identifier !== undefined ? { identifier: opts.identifier } : {}),
    ...(opts.suggestedAction !== undefined ? { suggestedAction: opts.suggestedAction } : {}),
    current: opts.current,
  };
}

export function mapToolError(
  error: unknown,
  opts?: { current?: unknown; field?: string },
): ToolErrorPayload {
  if (error instanceof McpToolError) {
    return toolError({
      code: CODE_FOR_CANONICAL[error.canonicalCode] ?? "internal_error",
      canonicalCode: error.canonicalCode,
      message: error.message,
      field: error.field ?? opts?.field,
      hint: error.hint,
      details: error.details,
      retryable: error.retryable,
      current: error.current ?? opts?.current,
      entity: error.entity,
      identifier: error.identifier,
      suggestedAction: error.suggestedAction,
    });
  }

  if (error instanceof ResourceAccessError) {
    return toolError({
      code: error.canonicalCode === "TRASHED" ? "trashed" : "not_found",
      canonicalCode: error.canonicalCode,
      message: error.message,
      hint: resourceAccessHint(error),
      details: error.details,
      retryable: false,
    });
  }

  if (error instanceof IdempotencyConflictError) {
    return toolError({
      code: "conflict",
      message: error.message,
      field: "clientRequestId",
      hint: "Reuse the same payload with this clientRequestId, or pick a new id.",
      retryable: false,
    });
  }

  if (error instanceof ProviderError) {
    if (error.kind === "rate_limited") {
      return toolError({
        code: "rate_limited",
        message: error.message,
        provider: error.provider,
        hint: "Wait and retry, or switch metadata provider.",
        retryable: true,
      });
    }
    return toolError({
      code: "provider_unavailable",
      message: error.message,
      provider: error.provider,
      hint: error.hint,
      retryable: error.kind !== "auth",
    });
  }

  if (error instanceof AppError) {
    if (error.code === "CONFLICT") {
      return toolError({
        code: "conflict",
        canonicalCode: "STALE",
        message: error.message,
        field: opts?.field ?? "updatedAt",
        hint: "Resource changed; re-merge using current.updatedAt and retry.",
        retryable: true,
        current: opts?.current,
      });
    }
    if (error.code === "FORBIDDEN" || error.code === "UNAUTHORIZED") {
      return toolError({
        code: "permission_denied",
        message: error.message,
        retryable: false,
      });
    }
    if (error.code === "SUBSCRIPTION_REQUIRED") {
      return toolError({
        code: "subscription_required",
        message: error.message,
        retryable: false,
        hint: "Organization needs an active subscription for writes.",
      });
    }
    if (error.code.endsWith("_NOT_FOUND") || error.status === 404) {
      return toolError({
        code: "not_found",
        message: error.message,
        retryable: false,
        details: error.details,
      });
    }
    if (error.code === "INVALID_FOLDER_HIERARCHY") {
      return toolError({
        code: "invalid_folder_hierarchy",
        canonicalCode: "INVALID_FOLDER_HIERARCHY",
        message: error.message,
        field: opts?.field ?? "parentId",
        hint: "Choose a parent folder that is not this folder or one of its descendants.",
        retryable: false,
        details: error.details,
      });
    }
    if (error.code === "VALIDATION_ERROR") {
      return toolError({
        code: "validation_error",
        message: error.message,
        field: opts?.field,
        retryable: false,
        details: error.details,
        current: error.details,
      });
    }
  }

  const message = error instanceof Error ? error.message : String(error ?? "Unknown error");
  const lower = message.toLowerCase();
  if (lower.includes("permission") || lower.includes("forbidden")) {
    return toolError({
      code: "permission_denied",
      message,
      retryable: false,
    });
  }
  if (lower.includes("subscription")) {
    return toolError({
      code: "subscription_required",
      message,
      retryable: false,
    });
  }
  if (lower.includes("lixeira") || lower.includes("trash")) {
    return toolError({
      code: "trashed",
      message,
      retryable: false,
      hint: "Item is soft-deleted; restore or use includeTrashed=true.",
    });
  }
  if (lower.includes("not found") || lower.includes("não existe")) {
    return toolError({ code: "not_found", message, retryable: false });
  }
  if (lower.includes("rate") || lower.includes("429") || lower.includes("too many")) {
    return toolError({
      code: "rate_limited",
      message,
      retryable: true,
      hint: "Back off and retry.",
    });
  }
  if (
    lower.includes("provider") ||
    lower.includes("duckduckgo") ||
    lower.includes("musicbrainz") ||
    lower.includes("youtube") ||
    lower.includes("native web") ||
    lower.includes("unavailable")
  ) {
    return toolError({
      code: "provider_unavailable",
      message,
      retryable: true,
      hint: "Try another metadata provider (MusicBrainz / YouTube) or retry later.",
    });
  }
  if (
    lower.includes("unknown argument") ||
    lower.includes("unknown field") ||
    lower.includes("invalid value") ||
    lower.includes("argument `")
  ) {
    return toolError({
      code: "validation_error",
      canonicalCode: "INVALID",
      message,
      field: opts?.field,
      hint: "Fix the invalid field/argument and retry.",
      retryable: false,
    });
  }
  if (
    lower.includes("was modified") ||
    lower.includes("modified elsewhere") ||
    (lower.includes("conflict") && lower.includes("updatedat")) ||
    lower.includes("optimistic") ||
    lower.includes("idempotency")
  ) {
    return toolError({
      code: "conflict",
      canonicalCode: "STALE",
      message,
      field: opts?.field ?? "updatedAt",
      hint: "Resource changed or idempotency key conflict; reload and retry.",
      retryable: true,
      current: opts?.current,
    });
  }
  return toolError({
    code: "internal_error",
    message,
    retryable: false,
  });
}

export function isToolError(value: unknown): value is ToolErrorPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as ToolErrorPayload).error === true &&
    typeof (value as ToolErrorPayload).code === "string"
  );
}
