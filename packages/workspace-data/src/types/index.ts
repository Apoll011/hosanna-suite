/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { SongScore } from "@hosanna/chordpro";

export interface Song {
  id: string;
  orgId?: string;
  title: string;
  artist: string;
  song_number?: number | null;
  ccliSongNumber?: string | null;
  content: string; // ChordPro text format
  folderId?: string | null;
  collectionIds?: string[];
  path: string; // e.g., "Hymns/Amazing Grace.pro" or "Amazing Grace.pro"
  tags: string[];
  score?: SongScore;
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
  purgeAt?: string | null;
}

export interface Collection {
  id: string;
  orgId?: string;
  name: string;
  description?: string | null;
  color?: string;
  icon?: string;
  image?: string | null;
  songCount?: number | null;
  songIds?: string[];
  createdAt?: string;
  updatedAt?: string;
  deleted?: boolean;
  purgeAt?: string | null;
}

export interface ParsedSong extends Song {
  folder: string; // e.g. "Worship" or "" (root)
  fileName: string; // e.g. "Digno_es_Tu.chopro"
  metadata: {
    title?: string;
    subtitle?: string;
    artist?: string;
    composer?: string;
    lyricist?: string;
    translator?: string;
    year?: string;
    copyright?: string;
    album?: string;
    key?: string;
    originalKey?: string;
    tempo?: string;
    time?: string;
    capo?: string;
    songNumber?: string;
    youtube?: string;
    ccli?: string;
    duration?: string;
    tags?: string[];
    [key: string]: string | string[] | undefined;
  };
}

export interface SearchableSong {
  id: string;
  title: string;
  subtitle?: string;
  artist: string;
  content: string;
  composer?: string;
  year?: number;
  lyricist?: string;
  number?: number;
  path: string; // e.g., "Hymns/Amazing Grace.pro" or "Amazing Grace.pro"
  tags: string[];
  folder: string; // e.g. "Worship" or "" (root)
  album?: string;
  key?: string;
  originalKey?: string;
  tempo?: number;
  time?: string;
  capo?: string;
  ccli?: string;
  duration?: number;
  youtube?: string;
}

export interface SongsResponse {
  songs: Song[];
  total: number;
  page: number;
  totalPages: number;
}

export interface Folder {
  id: string;
  orgId?: string;
  name: string;
  color?: string;
  icon?: string;
  parentId?: string | null;
  songCount?: number | null;
  folderCount?: number | null;
  createdAt?: string;
  updatedAt?: string;
  deleted?: boolean;
  purgeAt?: string | null;
}

export interface FoldersResponse {
  folders: Folder[];
  rootSongsCount: number;
}

export interface ServiceElementAssignee {
  id?: string;
  memberId?: string;
  name?: string;
  role?: string;
  notified?: boolean;
  status?: ResponsibilityStatus;
}

export interface ServiceElement {
  id: string;
  type: "welcome" | "scripture" | "message" | "announcement" | "custom" | "song";
  title: string;
  content?: string;
  position?: number;
  songId?: string;
  variantId?: string;
  notes?: string;
  passage?: string;
  duration?: number;
  assignees?: ServiceElementAssignee[];
}

export interface Service {
  id: string;
  orgId?: string;
  name: string;
  /** Local calendar date "yyyy-mm-dd" — never timezone-shifted. */
  date: string;
  archived: boolean;
  /** New services start as drafts; publishing sets this to false. */
  draft?: boolean;
  notes?: string | null; // Service-wide planning notes
  elements?: ServiceElement[];
  createdAt?: string;
  updatedAt?: string;
  deleted?: boolean;
  purgeAt?: string | null;
}

/**
 * A responsibility definition ("Worship Leader", "Sound", "Projection"...)
 * that can be assigned to agenda events. Definitions are organization-scoped
 * database rows and replicate to clients read-only.
 */
export type ResponsibilityColor =
  "amber" | "violet" | "sky" | "rose" | "emerald" | "cyan" | "slate" | "indigo";

/** Icon key — mapped to an actual lucide-react component in `agenda/iconMap.ts`. */
export type ResponsibilityIconKey =
  | "mic"
  | "music"
  | "volume"
  | "light"
  | "monitor"
  | "book"
  | "heart"
  | "users"
  | "camera"
  | "custom";

export type DelegationStrategyId = "manual" | "all" | "rotate" | "fixed" | "periodRotate";

export type ResponsibilitySource = "manual" | `auto:${DelegationStrategyId}`;

export type ResponsibilityStatus = "pending" | "accepted" | "declined";

export interface ResponsibilityStrategyConfig {
  count?: number;
  memberId?: string;
  anchorDate?: string;
  period?: "week" | "month" | "days";
  interval?: number;
  sequence?: string[];
  skipUnavailable?: boolean;
  avoidTogether?: [string, string][];
  [key: string]: unknown;
}

export interface ResponsibilityRuleConditions {
  weekdays?: number[];
  eventTypes?: string[];
  startsOn?: string;
  endsOn?: string;
}

export interface ResponsibilityRulePool {
  teamIds: string[];
  memberIds: string[];
}

export type ResponsibilityRuleConditionType = "weekday" | "eventType" | "dateRange";

export interface ResponsibilityAssignmentRule {
  id: string;
  name: string;
  conditionType: ResponsibilityRuleConditionType;
  conditions: ResponsibilityRuleConditions;
  pool?: ResponsibilityRulePool;
  strategy: DelegationStrategyId;
  strategyConfig: ResponsibilityStrategyConfig;
}

export interface ResponsibilityRuleSet {
  version: 1;
  rules: ResponsibilityAssignmentRule[];
}

export interface ResponsibilityDefinition {
  id: string;
  label: string;
  icon: ResponsibilityIconKey;
  color: ResponsibilityColor;
  description?: string | null;
  instructions?: string | null;
  sortOrder: number;
  teamIds: string[];
  memberIds: string[];
  strategy: DelegationStrategyId;
  strategyConfig: ResponsibilityStrategyConfig;
  assignmentRules?: ResponsibilityRuleSet;
  /** Excluded partners are kept symmetric by the API. */
  incompatibleDefinitionIds?: string[];
  archivedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type ResponsibilityAssignee =
  | {
      type: "member";
      memberId: string;
      notified?: boolean;
      responseStatus?: ResponsibilityStatus;
      responseAt?: string;
      assignedByUserId?: string;
    }
  | { type: "external"; name: string; notified?: boolean };

export interface ResponsibilityAssignment {
  id: string;
  definitionId: string;
  ruleId?: string;
  assignees: ResponsibilityAssignee[];
  source: ResponsibilitySource;
  status: ResponsibilityStatus;
}

export type ResponsibilityConflictReason = "exclusive" | "overlap";

export interface ResponsibilityConflict {
  memberId: string;
  eventId: string;
  eventTitle: string;
  definitionId: string;
  reason: ResponsibilityConflictReason;
}

export type Assignee = ResponsibilityAssignee;
export type Responsibility = ResponsibilityAssignment;
export type ResponsibilityCategory = ResponsibilityDefinition;

export interface ReminderSettings {
  enabled: boolean;
  label: string;
}

export type TEventColor = "blue" | "green" | "red" | "yellow" | "purple" | "orange" | "gray";

export interface AgendaEvent {
  id: string;
  date: string;
  title: string;
  type: string;
  time: string;
  durationMinutes: number;
  location?: string | null;
  notes?: string | null;
  color?: TEventColor | null;
  reminder: ReminderSettings;
  linkedServiceId?: string | null;
  responsibilities: ResponsibilityAssignment[];
  createdAt?: string;
  updatedAt?: string;
  isDeleted?: boolean;
  purgeAt?: string | null;
}

export type AvailabilityRecurrence = "none" | "weekly" | "monthlyNthWeekday";

export interface AvailabilityRecurrenceConfig {
  /** 0 = Sunday … 6 = Saturday. Used by weekly recurrence. */
  weekdays?: number[];
  /** 1–5, or -1 for the last occurrence. Used by monthlyNthWeekday. */
  nth?: number;
  /** 0 = Sunday … 6 = Saturday. Used by monthlyNthWeekday. */
  weekday?: number;
  /** Last date the recurrence may occur, inclusive. */
  until?: string;
}

export interface AvailabilityBlockout {
  id: string;
  memberId: string;
  recurrence: AvailabilityRecurrence;
  recurrenceConfig: AvailabilityRecurrenceConfig;
  startDate: string;
  endDate: string;
  reason?: string | null;
  createdById?: string | null;
  createdAt?: string;
  updatedAt?: string;
  purgeAt?: string | null;
  isDeleted?: boolean;
  _deleted?: boolean;
}

export type AvailabilityConflictBehavior = "warn" | "block";

export interface AvailabilitySettings {
  memberId: string;
  conflictBehavior: AvailabilityConflictBehavior;
  conflictNotifications: boolean;
  updatedAt?: string | null;
}

export interface SyncStatusResponse {
  versionHash: string;
  timestamp: string;
  timestamps: {
    songs: string;
    folders: string;
    services: string;
  };
}

export interface GetSongsParams {
  search?: string;
  folder?: string;
  collection?: string;
  sortBy?: "title" | "artist" | "updatedAt";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
  key?: string;
  tag?: string;
  searchFields?: {
    title: boolean;
    artist: boolean;
    content: boolean;
    tags: boolean;
  };
}

export type SyncStatus = "synced" | "syncing" | "error" | "offline" | "local_only" | "org_required";

export interface CifraResult {
  url: string;
  name?: string;
  artist?: string;
  youtube_url?: string;
  cifra?: string;
  error?: string;
}
