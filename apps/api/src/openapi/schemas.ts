// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { cleanJsonSchema } from "./builder.js";

export const ErrorSchema = z
  .object({
    error: z
      .object({
        code: z.string().describe("Machine-readable error code"),
        message: z.string().describe("Human-readable error message"),
        details: z.any().optional().describe("Additional structured error context"),
      })
      .describe("Error payload details"),
  })
  .describe("Standard Hosanna API error envelope");

export const CheckpointSchema = z
  .object({
    updatedAt: z.number().int().describe("Unix epoch timestamp in milliseconds"),
    id: z.string().describe("Document unique identifier"),
  })
  .nullable()
  .describe("Replication checkpoint cursor");

export const SongSchema = z
  .object({
    id: z.string().uuid().describe("Unique song UUID"),
    orgId: z.string().describe("Organization ID owning the song"),
    title: z.string().describe("Song title"),
    artist: z.string().optional().describe("Artist or songwriter"),
    content: z.string().optional().describe("ChordPro song lyrics and chords"),
    folderId: z.string().uuid().nullable().optional().describe("Parent folder ID, null for root"),
    path: z.string().optional().describe("Full path in folder tree"),
    tags: z.array(z.string()).default([]).describe("Song tags / categories"),
    song_number: z
      .number()
      .int()
      .positive()
      .nullable()
      .optional()
      .describe("Catalog or hymnal number (not the CCLI number)"),
    ccliSongNumber: z
      .string()
      .nullable()
      .optional()
      .describe("Canonical CCLI song number, when known"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
    deleted: z.boolean().default(false).describe("Soft-deleted flag"),
    purgeAt: z.string().datetime().nullable().optional().describe("Trash retention purge deadline"),
    collectionIds: z.array(z.string().uuid()).default([]).describe("Associated collection UUIDs"),
    isDeleted: z.boolean().default(false).describe("Replication sync tombstone alias"),
  })
  .describe("Song document with ChordPro lyrics and metadata");

export const FolderSchema = z
  .object({
    id: z.string().uuid().describe("Unique folder UUID"),
    orgId: z.string().describe("Organization ID owning the folder"),
    name: z.string().describe("Folder display name"),
    color: z.string().optional().describe("Hex color code or theme color identifier"),
    icon: z.string().optional().describe("Icon identifier"),
    parentId: z.string().uuid().nullable().optional().describe("Parent folder UUID, null for root"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
    deleted: z.boolean().default(false).describe("Soft-deleted flag"),
    purgeAt: z.string().datetime().nullable().optional().describe("Trash retention purge deadline"),
    songCount: z.number().int().default(0).describe("Count of direct child songs"),
    folderCount: z.number().int().default(0).describe("Count of direct child folders"),
    isDeleted: z.boolean().default(false).describe("Replication sync tombstone alias"),
  })
  .describe("Folder document for hierarchical song organization");

export const ServiceElementSchema = z
  .object({
    id: z.string().optional().describe("Element unique identifier"),
    type: z
      .enum(["welcome", "scripture", "message", "announcement", "custom", "song"])
      .optional()
      .describe("Service element type"),
    title: z.string().optional().describe("Element title"),
    content: z.string().nullable().optional().describe("Element body or scripture text"),
    position: z.number().int().optional().describe("Order position in the service"),
    songId: z.string().nullable().optional().describe("Associated song UUID when type is song"),
    variantId: z
      .string()
      .nullable()
      .optional()
      .describe("Named song version id when type is song; omit for default version"),
    notes: z.string().nullable().optional().describe("Worship leader / musician notes"),
    passage: z.string().nullable().optional().describe("Scripture reference passage"),
    duration: z.number().int().nullable().optional().describe("Estimated duration in seconds"),
  })
  .passthrough()
  .describe("Individual item within a worship service order");

export const ServiceSchema = z
  .object({
    id: z.string().uuid().describe("Unique service UUID"),
    name: z.string().describe("Service name or theme"),
    date: z.string().describe("Service date (YYYY-MM-DD)"),
    notes: z.string().nullable().optional().describe("General notes for musicians and tech team"),
    elements: z
      .array(ServiceElementSchema)
      .default([])
      .describe("Ordered list of service elements"),
    archived: z.boolean().default(false).describe("Archived service flag"),
    draft: z.boolean().default(true).describe("Draft flag; published when false and not archived"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
    isDeleted: z.boolean().default(false).describe("Replication sync tombstone alias"),
    purgeAt: z.string().datetime().nullable().optional().describe("Trash retention purge deadline"),
  })
  .describe("Worship service order of service document");

export const ServiceNoteSchema = z
  .object({
    id: z.string().uuid().describe("Unique note UUID"),
    orgId: z.string().describe("Owning organization ID"),
    serviceId: z.string().uuid().describe("Parent service UUID"),
    title: z.string().describe("Note title"),
    content: z.string().describe("Note content"),
    type: z.string().optional().describe("Note category or role target"),
    position: z.number().int().optional().describe("Ordering position"),
    isDeleted: z.boolean().default(false).describe("Replication tombstone flag"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
  })
  .describe("Collaborative note attached to a service");

export const CollectionSchema = z
  .object({
    id: z.string().uuid().describe("Collection unique UUID"),
    orgId: z.string().describe("Owning organization ID"),
    name: z.string().describe("Collection name"),
    description: z.string().nullable().optional().describe("Collection description"),
    color: z.string().optional().describe("Collection color code"),
    icon: z.string().optional().describe("Collection icon"),
    image: z.string().nullable().optional().describe("Collection cover image URL"),
    songCount: z.number().int().default(0).describe("Number of songs in this collection"),
    isDeleted: z.boolean().default(false).describe("Replication tombstone flag"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
  })
  .describe("Custom song collection / tag grouping");

export const ResponsibilityAssigneeSchema = z
  .union([
    z.object({
      type: z.literal("member"),
      memberId: z.string().describe("Better Auth member id"),
      notified: z.boolean().optional().describe("Notification delivered for this entry"),
    }),
    z.object({
      type: z.literal("external"),
      name: z.string().describe("Free-text external name, no linked member"),
      notified: z.boolean().optional().describe("Notification delivered for this entry"),
    }),
  ])
  .describe("Responsibility assignee, either a linked member or an external name");

export const ResponsibilityAssignmentSchema = z
  .object({
    id: z.string().describe("Assignment row id, stable per event responsibility"),
    definitionId: z.string().uuid().describe("Responsibility definition UUID"),
    ruleId: z.string().optional().describe("Matched assignment rule id, when applicable"),
    assignees: z.array(ResponsibilityAssigneeSchema).default([]),
    source: z.string().describe('"manual" or "auto:<strategy>"'),
    status: z.enum(["pending", "accepted", "declined"]),
  })
  .describe("Per-event responsibility assignment");

export const AgendaEventSchema = z
  .object({
    id: z.string().uuid().describe("Event unique UUID"),
    orgId: z.string().describe("Owning organization ID"),
    title: z.string().describe("Event title"),
    date: z.string().describe("Event date (YYYY-MM-DD)"),
    time: z.string().describe("Event start time (HH:MM)"),
    type: z.string().describe("Event type"),
    durationMinutes: z.number().int().optional().describe("Duration in minutes"),
    location: z.string().nullable().optional().describe("Event location"),
    notes: z.string().nullable().optional().describe("Event notes"),
    color: z.string().nullable().optional().describe("Event color theme"),
    linkedServiceId: z
      .string()
      .uuid()
      .nullable()
      .optional()
      .describe("Linked worship service UUID"),
    responsibilities: z
      .array(ResponsibilityAssignmentSchema)
      .default([])
      .describe("Team responsibilities and assignees"),
    isDeleted: z.boolean().default(false).describe("Replication tombstone flag"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
  })
  .describe("Agenda calendar event for ministry teams");

export const ResponsibilityDefinitionSchema = z
  .object({
    id: z.string().uuid().describe("Definition UUID"),
    label: z.string().describe("Display label"),
    icon: z.string().describe("Icon key"),
    color: z.string().describe("Palette key"),
    description: z.string().nullable().optional().describe("Internal description"),
    instructions: z.string().nullable().optional().describe("Guidance for assignees"),
    sortOrder: z.number().int().describe("Order in settings and event tabs"),
    teamIds: z.array(z.string()).default([]).describe("Teams in the assignment pool"),
    memberIds: z.array(z.string()).default([]).describe("Individual members in the pool"),
    strategy: z
      .enum(["manual", "all", "rotate", "fixed", "periodRotate"])
      .describe("Fallback auto-fill strategy"),
    strategyConfig: z.record(z.string(), z.any()).default({}).describe("Strategy options"),
    assignmentRules: z
      .object({
        version: z.literal(1),
        rules: z.array(z.record(z.string(), z.any())),
      })
      .default({ version: 1, rules: [] })
      .describe("Ordered event-matching assignment rules"),
    incompatibleDefinitionIds: z
      .array(z.string().uuid())
      .default([])
      .describe("Responsibilities that must not share a person with this one"),
    archivedAt: z.string().datetime().nullable().describe("Archive timestamp, null when active"),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .describe("Organization-defined service responsibility");

export const ReplicationCollectionSchema = z
  .enum([
    "songs",
    "folders",
    "collections",
    "services",
    "agendaEvents",
    "responsibilityDefinitions",
    "availabilityBlockouts",
  ])
  .describe("Supported replication collection name");

export const PullRequestSchema = z
  .object({
    checkpoint: z
      .record(z.string(), z.any())
      .nullable()
      .optional()
      .describe("Current client checkpoint per collection"),
    limit: z.number().int().default(100).describe("Maximum changes to pull"),
  })
  .describe("Multi-collection pull request payload");

export const PullResponseSchema = z
  .object({
    checkpoint: z
      .record(z.string(), z.any())
      .nullable()
      .optional()
      .describe("New checkpoint state per collection"),
    documents: z.array(z.record(z.string(), z.any())).describe("List of changed documents"),
    hasMore: z.boolean().describe("Whether more changes remain to be pulled"),
  })
  .describe("Replication pull response payload");

export const ChangeRowSchema = z
  .object({
    newDocumentState: z
      .record(z.string(), z.any())
      .describe("New document state submitted by client"),
    assumedMasterState: z
      .record(z.string(), z.any())
      .nullable()
      .optional()
      .describe("Client baseline state for three-way merge"),
  })
  .describe("Single document mutation row for replication push");

export const AnnotationGetResponseSchema = z
  .object({
    canvasDataBase64: z.string().describe("Base64-encoded canvas stroke drawing data"),
    updatedAt: z.string().datetime().describe("Last modified timestamp"),
    updatedById: z.string().nullable().optional().describe("User ID who last updated annotations"),
    revision: z.number().int().describe("Monotonically increasing annotation revision"),
  })
  .describe("Sheet music stroke annotations for a song in a service");

const SongImportStepSchema = z.object({
  id: z.string().describe("Step identifier"),
  label: z.string().describe("Human-readable step label"),
  done: z.boolean().describe("Whether step completed successfully"),
  active: z.boolean().describe("Whether step is currently executing"),
});

const SongImportDiagnosticSchema = z.object({
  severity: z.string().describe("Diagnostic severity (error/warning)"),
  message: z.string().describe("Diagnostic message"),
  line: z.number().int().optional().describe("One-based source line when applicable"),
});

const SongImportDuplicateSchema = z.object({
  id: z.string().describe("Existing song UUID"),
  title: z.string().describe("Existing song title"),
  artist: z.string().describe("Existing song artist"),
  score: z.number().describe("Similarity score 0-1"),
});

const SongImportDraftSchema = z.object({
  title: z.string().describe("Extracted song title"),
  artist: z.string().describe("Extracted artist or songwriter"),
  content: z.string().describe("Extracted ChordPro content"),
  key: z.string().optional().describe("Detected musical key"),
  tempo: z.string().optional().describe("Detected tempo marking or BPM"),
  timeSignature: z.string().optional().describe("Detected time signature"),
  confidence: z.number().min(0).max(1).optional().describe("Extraction confidence 0-1"),
  warnings: z.array(z.string()).describe("Human-readable warnings"),
  diagnostics: z.array(SongImportDiagnosticSchema).optional().describe("ChordPro diagnostics"),
  possibleDuplicates: z.array(SongImportDuplicateSchema).optional().describe("Possible duplicates"),
  youtube: z.string().optional().describe("YouTube watch URL"),
  ccli: z.string().optional().describe("CCLI song number"),
  composer: z.string().optional().describe("Composer / writers"),
  copyright: z.string().optional().describe("Copyright / publisher line"),
  subtitle: z.string().optional().describe("Subtitle or alternate title"),
  duration: z.string().optional().describe("Song duration"),
});

export const SongImportJobSchema = z
  .object({
    id: z.string().uuid().describe("Import job UUID"),
    status: z
      .enum(["queued", "running", "completed", "failed", "cancelled"])
      .describe("Job execution status"),
    steps: z.array(SongImportStepSchema).describe("Progress breakdown of the import pipeline"),
    result: SongImportDraftSchema.optional().describe("Extracted result when status is completed"),
    errorMessage: z.string().optional().describe("Failure message when status is failed"),
    cancelCode: z
      .enum(["not_a_song", "unreadable", "blank", "wrong_content", "multiple_unclear"])
      .optional()
      .describe("AI pipeline rejection reason"),
    cancelReason: z.string().optional().describe("Reason if cancelled"),
    cancelledBy: z.enum(["ai", "user"]).optional().describe("Who cancelled the job"),
  })
  .describe("Asynchronous AI-powered song sheet/PDF import job");

export const AvailabilityRecurrenceConfigSchema = z
  .object({
    weekdays: z.array(z.number().int().min(0).max(6)).optional(),
    nth: z.number().int().min(-1).max(5).optional(),
    weekday: z.number().int().min(0).max(6).optional(),
    until: z.string().optional(),
  })
  .describe("Recurrence options for an availability blockout");

export const AvailabilityBlockoutSchema = z
  .object({
    id: z.string().uuid().describe("Blockout UUID"),
    memberId: z.string().describe("Member whose availability is blocked"),
    recurrence: z
      .enum(["none", "weekly", "monthlyNthWeekday"])
      .describe("Recurrence rule; none means a one-off range"),
    recurrenceConfig: AvailabilityRecurrenceConfigSchema.default({}),
    startDate: z.string().describe("First blocked day (YYYY-MM-DD)"),
    endDate: z.string().describe("Last blocked day (YYYY-MM-DD) for one-off ranges"),
    reason: z.string().nullable().optional().describe("Short note shown to planners"),
    createdById: z.string().nullable().optional().describe("User who created the blockout"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last updated timestamp (ISO 8601)"),
  })
  .describe("A member-defined unavailability window");

export const AvailabilitySettingsSchema = z
  .object({
    memberId: z.string().describe("Member the settings belong to"),
    conflictBehavior: z.enum(["warn", "block"]).describe("How scheduling conflicts are handled"),
    conflictNotifications: z.boolean().describe("Notify the member about scheduling conflicts"),
    updatedAt: z.string().datetime().nullable().optional().describe("Last update timestamp"),
  })
  .describe("Per-member availability preferences");

export const CalendarSubscriptionSchema = z
  .object({
    id: z.string().uuid().describe("Subscription UUID"),
    url: z.string().url().describe("Private iCalendar subscription URL"),
    createdAt: z.string().datetime().describe("Creation timestamp (ISO 8601)"),
    updatedAt: z.string().datetime().describe("Last rotation timestamp (ISO 8601)"),
  })
  .describe("Private personal calendar subscription");

export const ReportingSettingsSchema = z
  .object({
    territory: z.string().describe("ISO 3166-1 alpha-2 territory"),
    timezone: z.string().describe("IANA timezone"),
    enabledCategories: z.array(z.string()).describe("CCLI usage categories to review"),
    ccliAccountReference: z.string().nullable().describe("Optional CCLI profile reference"),
    persisted: z.boolean().describe("Whether the settings have been saved"),
    serviceConfirmableCategories: z
      .array(z.string())
      .describe("Categories that can be confirmed from a published setlist"),
  })
  .describe("Organization CCLI reporting settings");

export const SongUsageRecordSchema = z
  .object({
    id: z.string().uuid(),
    orgId: z.string(),
    serviceId: z.string().nullable(),
    serviceElementId: z.string().nullable(),
    songId: z.string().nullable(),
    usageCategory: z.string(),
    occurredOn: z.string().describe("Calendar date (yyyy-mm-dd)"),
    quantity: z.number().int(),
    songTitle: z.string(),
    songAuthors: z.string().nullable(),
    ccliSongNumber: z.string().nullable(),
    source: z.enum(["confirmed_service", "manual"]),
    reference: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .describe("One reportable use of one song");

export const CcliReportRowSchema = z
  .object({
    usageCategory: z.string(),
    ccliSongNumber: z.string().nullable(),
    ccliNumberStatus: z.enum(["present", "missing", "partial", "conflict"]),
    songTitle: z.string(),
    songAuthors: z.string().nullable(),
    quantity: z.number().int(),
    occurrences: z.array(
      z.object({
        recordId: z.string().uuid(),
        date: z.string(),
        serviceId: z.string().nullable(),
        serviceName: z.string().nullable(),
        source: z.string(),
        quantity: z.number().int(),
        reference: z.string().nullable(),
      }),
    ),
    notes: z.array(z.string()),
  })
  .describe("Grouped report row with traceable occurrences");

export const CcliReportSchema = z
  .object({
    period: z.object({ from: z.string(), to: z.string() }),
    timezone: z.string(),
    territory: z.string(),
    categories: z.array(z.string()),
    rows: z.array(CcliReportRowSchema),
    plannedServices: z.array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        date: z.string(),
        songs: z.array(
          z.object({
            elementId: z.string().nullable(),
            songId: z.string().nullable(),
            title: z.string(),
            ccliSongNumber: z.string().nullable(),
            songFound: z.boolean(),
          }),
        ),
        confirmedCategories: z.array(z.string()),
        confirmable: z.boolean(),
      }),
    ),
    issues: z.array(
      z.object({
        code: z.string(),
        severity: z.enum(["warning", "info"]),
        message: z.string(),
        serviceId: z.string().optional(),
        songId: z.string().optional(),
        title: z.string().optional(),
      }),
    ),
    totals: z.object({
      rowCount: z.number().int(),
      totalQuantity: z.number().int(),
      songCount: z.number().int(),
      byCategory: z.array(
        z.object({
          usageCategory: z.string(),
          quantity: z.number().int(),
          rows: z.number().int(),
        }),
      ),
    }),
  })
  .describe("Traceable CCLI reporting review for one period");

export const CcliReportExportSchema = z
  .object({
    id: z.string().uuid(),
    periodStart: z.string(),
    periodEnd: z.string(),
    timezone: z.string(),
    territory: z.string(),
    categories: z.array(z.string()),
    format: z.string(),
    rowCount: z.number().int(),
    totalQuantity: z.number().int(),
    contentHash: z.string(),
    status: z.string().describe("Always exported; Hosanna does not submit to CCLI"),
    generatedAt: z.string().datetime(),
  })
  .describe("Exported report metadata");

export function getApiComponentSchemas(): Record<string, Record<string, unknown>> {
  return {
    Error: cleanJsonSchema(z.toJSONSchema(ErrorSchema)),
    Checkpoint: cleanJsonSchema(z.toJSONSchema(CheckpointSchema)),
    Song: cleanJsonSchema(z.toJSONSchema(SongSchema)),
    Folder: cleanJsonSchema(z.toJSONSchema(FolderSchema)),
    ServiceElement: cleanJsonSchema(z.toJSONSchema(ServiceElementSchema)),
    Service: cleanJsonSchema(z.toJSONSchema(ServiceSchema)),
    ServiceNote: cleanJsonSchema(z.toJSONSchema(ServiceNoteSchema)),
    Collection: cleanJsonSchema(z.toJSONSchema(CollectionSchema)),
    ResponsibilityDefinition: cleanJsonSchema(z.toJSONSchema(ResponsibilityDefinitionSchema)),
    ResponsibilityAssignment: cleanJsonSchema(z.toJSONSchema(ResponsibilityAssignmentSchema)),
    ResponsibilityAssignee: cleanJsonSchema(z.toJSONSchema(ResponsibilityAssigneeSchema)),
    AgendaEvent: cleanJsonSchema(z.toJSONSchema(AgendaEventSchema)),
    AvailabilityBlockout: cleanJsonSchema(z.toJSONSchema(AvailabilityBlockoutSchema)),
    AvailabilitySettings: cleanJsonSchema(z.toJSONSchema(AvailabilitySettingsSchema)),
    CalendarSubscription: cleanJsonSchema(z.toJSONSchema(CalendarSubscriptionSchema)),
    ReplicationCollection: cleanJsonSchema(z.toJSONSchema(ReplicationCollectionSchema)),
    PullRequest: cleanJsonSchema(z.toJSONSchema(PullRequestSchema)),
    PullResponse: cleanJsonSchema(z.toJSONSchema(PullResponseSchema)),
    ChangeRow: cleanJsonSchema(z.toJSONSchema(ChangeRowSchema)),
    AnnotationGetResponse: cleanJsonSchema(z.toJSONSchema(AnnotationGetResponseSchema)),
    SongImportJob: cleanJsonSchema(z.toJSONSchema(SongImportJobSchema)),
    ReportingSettings: cleanJsonSchema(z.toJSONSchema(ReportingSettingsSchema)),
    SongUsageRecord: cleanJsonSchema(z.toJSONSchema(SongUsageRecordSchema)),
    CcliReportRow: cleanJsonSchema(z.toJSONSchema(CcliReportRowSchema)),
    CcliReport: cleanJsonSchema(z.toJSONSchema(CcliReportSchema)),
    CcliReportExport: cleanJsonSchema(z.toJSONSchema(CcliReportExportSchema)),
  };
}
