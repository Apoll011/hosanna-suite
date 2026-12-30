// SPDX-License-Identifier: AGPL-3.0-only
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "WORKSPACE_REQUIRED"
  | "SUBSCRIPTION_REQUIRED"
  | "SONG_NOT_FOUND"
  | "FOLDER_NOT_FOUND"
  | "COLLECTION_NOT_FOUND"
  | "SERVICE_NOT_FOUND"
  | "AGENDA_EVENT_NOT_FOUND"
  | "RESPONSIBILITY_NOT_FOUND"
  | "AVAILABILITY_BLOCKOUT_NOT_FOUND"
  | "AVAILABILITY_MEMBER_NOT_FOUND"
  | "CALENDAR_SUBSCRIPTION_NOT_FOUND"
  | "NOTE_NOT_FOUND"
  | "ELEMENT_NOT_FOUND"
  | "MUSICIAN_TOKEN_NOT_FOUND"
  | "ADMIN_NOT_FOUND"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_NOT_APPROVED"
  | "INVALID_MUSICIAN_TOKEN"
  | "SONG_IN_SERVICE_NOT_FOUND"
  | "USAGE_NOT_FOUND"
  | "ORG_NOT_FOUND"
  | "CONFLICT"
  | "DUPLICATE_EMAIL"
  | "INVALID_BACKUP_FILE"
  | "INVALID_FOLDER_HIERARCHY"
  | "BIBLE_NOT_FOUND"
  | "BIBLE_NOT_CONFIGURED"
  | "BIBLE_TIMEOUT"
  | "BIBLE_UNAVAILABLE"
  | "BIBLE_INVALID_RESPONSE"
  | "INTERNAL_ERROR";

/**
 * Standard application error. Thrown from services/repositories and turned
 * into the consistent `{ error: { code, message, details? } }` response
 * shape by the global error handler.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static notFound(code: ErrorCode, message: string) {
    return new AppError(404, code, message);
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }

  static invalidFolderHierarchy(message: string, details?: unknown) {
    return new AppError(400, "INVALID_FOLDER_HIERARCHY", message, details);
  }

  static unauthorized(message = "Authentication required.") {
    return new AppError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "You do not have permission to perform this action.") {
    return new AppError(403, "FORBIDDEN", message);
  }

  static workspaceRequired(message = "An active workspace/organization context is required.") {
    return new AppError(403, "WORKSPACE_REQUIRED", message);
  }

  /**
   * The organization has no active subscription and is not on a trial, so
   * mutating requests are refused (read-only mode).
   */
  static subscriptionRequired(
    message = "An active subscription or trial is required to perform this action.",
  ) {
    return new AppError(403, "SUBSCRIPTION_REQUIRED", message);
  }

  static conflict(message = "The resource was modified by someone else. Reload and try again.") {
    return new AppError(409, "CONFLICT", message);
  }
}
