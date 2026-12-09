// SPDX-License-Identifier: AGPL-3.0-only
import type { I18nKeys } from "./pt-PT.js";

/**
 * en-US: English locale.
 */
const en = {
  // ── errors / middleware ─────────────────────────────────────────────────
  error: {
    route_not_found: "No route matches {{method}} {{path}}",
    resource_not_found: "The resource does not exist.",
    duplicate_resource: "A resource with this unique value already exists.",
    internal_error: "An unexpected error occurred.",
    validation_failed: "Request validation failed.",
    unauthenticated: "Unauthenticated",
    missing_permission: "Insufficient permissions",
    forbidden_default: "You do not have permission to perform this action.",
    unauthorized_session: "Invalid or missing authentication session.",
    workspace_required: "An active workspace/organization context is required.",
    subscription_required:
      "The organization has no active subscription or ongoing trial. Only read access is allowed.",
    rate_limit_exceeded: "Too many requests. Please try again later.",
  },

  // ── conflict / optimistic concurrency ──────────────────────────────────
  conflict: {
    default: "The resource was modified by someone else. Please reload and try again.",
    song: "This song was modified by someone else since you last loaded it.",
    folder: "This folder was modified by someone else since you last loaded it.",
    service: "This service was modified by someone else since you last loaded it.",
    responsibility: "This responsibility was modified by someone else since you last loaded it.",
    availability: "This availability entry was modified by someone else since you last loaded it.",
  },

  // ── songs ───────────────────────────────────────────────────────────────
  song: {
    not_found: "The song does not exist.",
    unknown_artist: "Unknown Artist",
    varios: "Various",
  },

  // ── folders ─────────────────────────────────────────────────────────────
  folder: {
    not_found: "The folder does not exist.",
    deleted: "Folder deleted",
  },

  // ── services ────────────────────────────────────────────────────────────
  service: {
    not_found: "The service does not exist.",
  },

  responsibility: {
    not_found: "The responsibility does not exist.",
  },

  agenda: {
    not_a_member: "You are not a member of this organization.",
  },

  availability: {
    not_found: "The availability blockout does not exist.",
    member_not_found: "That member does not belong to this organization.",
    not_a_member: "You are not a member of this organization.",
    forbidden: "You do not have permission to manage this member's availability.",
    invalid_range: "The end date must be on or after the start date.",
  },

  calendar: {
    subscription_not_found: "You do not have an active calendar subscription.",
  },

  // ── service notes ───────────────────────────────────────────────────────
  note: {
    not_found: "The note does not exist.",
    element_not_found: "That service element does not exist.",
    forbidden: "Only the author can change this note.",
  },

  // ── backup ──────────────────────────────────────────────────────────────
  backup: {
    restored_successfully: "Backup restored successfully",
    invalid_file: "Invalid or corrupted backup file.",
    missing_arrays: "The backup file does not contain the expected arrays.",
  },

  // ── notifications ───────────────────────────────────────────────────────
  notification: {
    new_member_title: "A new member has joined!",
    new_member_description: "{{name}} is now part of the organization",
    folder_deleted_title: "Folder deleted with all its contents",
    folder_deleted_description:
      "{{songs}} song(s) and {{folders}} subfolder(s) were permanently removed.",
    backup_restored_title: "Backup restored: all data replaced",
    backup_restored_description:
      "A full restore imported {{folders}} folder(s), {{songs}} song(s), and {{services}} service(s).",
    trial_started_title: "Free trial started",
    trial_started_description: "Your free trial has started. Enjoy all Hosanna features!",
    trial_ended_title: "Free trial ended",
    trial_ended_description: "Your trial has ended and your subscription is now active.",
    trial_expired_title: "Free trial expired",
    trial_expired_description:
      "Your trial expired without payment. Renew your subscription to keep access.",
    subscribed_title: "Subscription active",
    subscribed_description: "Your {{plan}} subscription is now active.",
    canceled_title: "Subscription canceled",
    canceled_description:
      "Your subscription has been canceled. Access remains available until the end of the billing period.",
    agenda_reminder_title: "Upcoming event",
    agenda_reminder_tomorrow: "Tomorrow you have",
    agenda_reminder_in_days: "In {{days}} days you have",
    assignment_requested_title: "New responsibility assignment",
    assignment_requested_description: "{{responsibility}} is awaiting your response for {{event}}.",
    assignment_accepted_title: "Assignment accepted",
    assignment_accepted_description: "{{name}} accepted {{responsibility}} for {{event}}.",
    assignment_declined_title: "Assignment declined",
    assignment_declined_description: "{{name}} declined {{responsibility}} for {{event}}.",
  },
} as const satisfies I18nKeys;

export default en;
