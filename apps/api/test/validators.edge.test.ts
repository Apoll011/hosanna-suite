// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AI_CHAT_MAX_BODY_CHARS,
  AI_CHAT_MAX_MESSAGES,
  addAiMemorySchema,
  aiChatBodySchema,
  aiChatContextSchema,
  aiConfirmActionSchema,
  updateAiSettingsSchema,
} from "../src/validators/ai.validators.js";
import {
  concurrencySchema,
  idParamSchema,
  paginationQuerySchema,
  twoIdParamSchema,
} from "../src/validators/common.validators.js";
import {
  createFolderSchema,
  deleteFolderQuerySchema,
  updateFolderSchema,
} from "../src/validators/folder.validators.js";
import { listAgendaEventsQuerySchema } from "../src/validators/agendaEvent.validators.js";
import {
  createServiceNoteSchema,
  listServiceNotesQuerySchema,
  serviceNoteParamsSchema,
  updateServiceNoteSchema,
} from "../src/validators/serviceNote.validators.js";
import {
  createServiceSchema,
  serviceListSchema,
  updateServiceElementsSchema,
  updateServiceSchema,
} from "../src/validators/service.validators.js";
import {
  serviceElementSchema,
  serviceElementsSchema,
  validateServiceElements,
} from "../src/validators/serviceElement.validators.js";
import {
  batchCreateSongsSchema,
  batchTagsSchema,
  createSongSchema,
  listSongsQuerySchema,
  moveSongSchema,
  updateSongSchema,
} from "../src/validators/song.validators.js";
import {
  createSongImportJobSchema,
  songImportJobIdParamSchema,
} from "../src/validators/songImport.validators.js";
import {
  collectionParamSchema,
  pullAllBodySchema,
  pullBodySchema,
  pushBodySchema,
} from "../src/validators/replication.validators.js";
import {
  createResponsibilitySchema,
  updateResponsibilitySchema,
} from "../src/validators/responsibility.validators.js";
import {
  createAvailabilityBlockoutSchema,
  updateAvailabilityBlockoutSchema,
} from "../src/validators/availability.validators.js";

const uuidA = "00000000-0000-4000-8000-000000000001";
const uuidB = "00000000-0000-4000-8000-000000000002";

describe("responsibility assignment rules", () => {
  const base = {
    label: "Greeters",
    assignmentRules: {
      version: 1,
      rules: [
        {
          id: "sunday",
          name: "Sunday team",
          conditionType: "weekday",
          conditions: { weekdays: [0] },
          strategy: "rotate",
          strategyConfig: { count: 1 },
        },
      ],
    },
  };

  it("accepts a configured rule and rejects missing or invalid conditions", () => {
    assert.equal(createResponsibilitySchema.safeParse(base).success, true);
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...base.assignmentRules.rules[0],
              conditions: {},
            },
          ],
        },
      }).success,
      false,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...base.assignmentRules.rules[0],
              conditionType: "dateRange",
              conditions: { startsOn: "2026-12-20", endsOn: "2026-12-01" },
            },
          ],
        },
      }).success,
      false,
    );
  });

  it("requires a selected person for fixed assignment rules", () => {
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...base.assignmentRules.rules[0],
              strategy: "fixed",
              strategyConfig: {},
            },
          ],
        },
      }).success,
      false,
    );
  });

  it("accepts a boolean skipUnavailable for period rotation and rejects other values", () => {
    const rotateRule = base.assignmentRules.rules[0];
    const periodRule = {
      ...rotateRule,
      strategy: "periodRotate",
      strategyConfig: {
        period: "week",
        anchorDate: "2026-01-04",
        interval: 2,
        sequence: ["member-a", "member-b"],
        skipUnavailable: true,
      },
    };
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: { version: 1, rules: [periodRule] },
      }).success,
      true,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...periodRule,
              strategyConfig: { ...periodRule.strategyConfig, skipUnavailable: "yes" },
            },
          ],
        },
      }).success,
      false,
    );
  });

  it("accepts avoid-together pairs for multi-person rules and rejects self-pairs", () => {
    const rotateRule = base.assignmentRules.rules[0];
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...rotateRule,
              strategyConfig: {
                count: 3,
                avoidTogether: [
                  ["member-b", "member-c"],
                  ["member-d", "member-e"],
                ],
              },
            },
          ],
        },
      }).success,
      true,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...rotateRule,
              strategy: "all",
              strategyConfig: { avoidTogether: [["member-b", "member-c"]] },
            },
          ],
        },
      }).success,
      true,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        ...base,
        assignmentRules: {
          version: 1,
          rules: [
            {
              ...rotateRule,
              strategyConfig: {
                count: 3,
                avoidTogether: [["member-b", "member-b"]],
              },
            },
          ],
        },
      }).success,
      false,
    );
  });
});

describe("responsibility incompatibility pairs", () => {
  it("defaults to no exclusions and accepts definition ids", () => {
    const created = createResponsibilitySchema.parse({ label: "Worship" });
    assert.deepEqual(created.incompatibleDefinitionIds, []);

    const parsed = createResponsibilitySchema.parse({
      label: "Worship",
      incompatibleDefinitionIds: [uuidA, uuidB],
    });
    assert.deepEqual(parsed.incompatibleDefinitionIds, [uuidA, uuidB]);
  });

  it("rejects duplicate, empty, and oversized exclusion lists", () => {
    assert.equal(
      createResponsibilitySchema.safeParse({
        label: "Worship",
        incompatibleDefinitionIds: [uuidA, uuidA],
      }).success,
      false,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        label: "Worship",
        incompatibleDefinitionIds: ["  "],
      }).success,
      false,
    );
    assert.equal(
      createResponsibilitySchema.safeParse({
        label: "Worship",
        incompatibleDefinitionIds: Array.from({ length: 201 }, (_, index) => `def-${index}`),
      }).success,
      false,
    );
  });

  it("only validates exclusions on update when they are sent", () => {
    const omitted = updateResponsibilitySchema.parse({
      updatedAt: "2026-01-01T00:00:00.000Z",
      label: "Worship",
    });
    assert.equal("incompatibleDefinitionIds" in omitted, false);

    const parsed = updateResponsibilitySchema.parse({
      updatedAt: "2026-01-01T00:00:00.000Z",
      incompatibleDefinitionIds: [uuidA],
    });
    assert.deepEqual(parsed.incompatibleDefinitionIds, [uuidA]);
  });
});

describe("responsibility and availability update validators", () => {
  it("does not reapply create defaults on partial responsibility updates", () => {
    const parsed = updateResponsibilitySchema.parse({
      updatedAt: "2026-01-01T00:00:00.000Z",
      label: "New label",
    });
    assert.deepEqual(Object.keys(parsed).sort(), ["label", "updatedAt"]);
  });

  it("keeps omitted recurrence config out of blockout updates", () => {
    const parsed = updateAvailabilityBlockoutSchema.parse({
      updatedAt: "2026-01-01T00:00:00.000Z",
      reason: "Vacation",
    });
    assert.deepEqual(Object.keys(parsed).sort(), ["reason", "updatedAt"]);
  });

  it("still applies create defaults", () => {
    const responsibility = createResponsibilitySchema.parse({ label: "Greeters" });
    assert.equal(responsibility.icon, "mic");
    assert.equal(responsibility.strategy, "manual");
    assert.deepEqual(responsibility.teamIds, []);

    const blockout = createAvailabilityBlockoutSchema.parse({
      startDate: "2026-08-01",
      endDate: "2026-08-01",
    });
    assert.equal(blockout.recurrence, "none");
    assert.deepEqual(blockout.recurrenceConfig, {});
  });
});

describe("common and song validators", () => {
  it("validates UUID params, coerces pagination, and applies defaults", () => {
    assert.deepEqual(idParamSchema.parse({ id: uuidA }), { id: uuidA });
    assert.equal(twoIdParamSchema.safeParse({ id: uuidA, songId: "bad" }).success, false);
    assert.deepEqual(paginationQuerySchema.parse({ page: "2", limit: "25" }), {
      page: 2,
      limit: 25,
    });
    assert.deepEqual(paginationQuerySchema.parse({}), { page: 1, limit: 50 });
    assert.equal(paginationQuerySchema.safeParse({ page: "0" }).success, false);
    assert.equal(concurrencySchema.safeParse({ updatedAt: "not-a-date" }).success, false);
    assert.equal(concurrencySchema.safeParse({ updatedAt: undefined }).success, false);
  });

  it("trims song fields, allows nullable references, and rejects invalid batch tags", () => {
    assert.deepEqual(
      createSongSchema.parse({
        title: " Song ",
        artist: " Artist ",
        folderId: null,
        song_number: 1,
      }),
      { title: "Song", artist: "Artist", folderId: null, song_number: 1 },
    );
    assert.equal(createSongSchema.safeParse({ title: "  " }).success, false);
    assert.equal(createSongSchema.safeParse({ title: "Song", folderId: "bad" }).success, false);
    assert.equal(createSongSchema.safeParse({ title: "Song", song_number: 0 }).success, false);
    assert.equal(batchCreateSongsSchema.safeParse({ songs: [] }).success, false);
    assert.deepEqual(batchTagsSchema.parse({ songIds: [uuidA], tags: ["Hymn"] }), {
      songIds: [uuidA],
      tags: ["Hymn"],
      mode: "append",
    });
    assert.equal(batchTagsSchema.safeParse({ songIds: [], tags: ["tag"] }).success, false);
    assert.equal(
      batchTagsSchema.safeParse({ songIds: [uuidA], tags: [], mode: "merge" }).success,
      false,
    );
  });

  it("applies list defaults and concurrency requirements to update and move requests", () => {
    assert.deepEqual(listSongsQuerySchema.parse({ page: "3", search: "Grace" }), {
      page: 3,
      limit: 50,
      search: "Grace",
      sortBy: "title",
      sortOrder: "asc",
    });
    assert.equal(listSongsQuerySchema.safeParse({ sortBy: "random" }).success, false);
    assert.equal(updateSongSchema.safeParse({ title: "New" }).success, false);
    assert.equal(
      updateSongSchema.safeParse({ updatedAt: "2026-12-01T00:00:00.000Z" }).success,
      true,
    );
    assert.equal(
      moveSongSchema.safeParse({ updatedAt: "2026-12-01T00:00:00.000Z", folderId: null }).success,
      true,
    );
    assert.equal(
      moveSongSchema.safeParse({ updatedAt: "2026-12-01T00:00:00.000Z" }).success,
      false,
    );
  });
});

describe("folder, service, agenda, and note validators", () => {
  it("trims folder fields and defaults delete behavior", () => {
    assert.deepEqual(
      createFolderSchema.parse({ name: " Choir ", parentId: null, color: " blue " }),
      { name: "Choir", parentId: null, color: "blue" },
    );
    assert.equal(createFolderSchema.safeParse({ name: "  " }).success, false);
    assert.deepEqual(deleteFolderQuerySchema.parse({}), { action: "move_to_root" });
    assert.deepEqual(deleteFolderQuerySchema.parse({ action: "delete_songs" }), {
      action: "delete_songs",
    });
    assert.equal(updateFolderSchema.safeParse({ name: "New" }).success, false);
  });

  it("validates services, archive defaults, and string boolean list filters", () => {
    assert.deepEqual(createServiceSchema.parse({ name: " Sunday ", date: "2026-12-01" }), {
      name: "Sunday",
      date: "2026-12-01",
      draft: true,
    });
    assert.equal(createServiceSchema.safeParse({ name: " ", date: "today" }).success, false);
    assert.equal(updateServiceSchema.safeParse({ archived: true }).success, false);
    assert.deepEqual(
      updateServiceElementsSchema.parse({
        updatedAt: "2026-12-01T00:00:00.000Z",
        elements: [],
      }).elements,
      [],
    );
    assert.deepEqual(serviceListSchema.parse({ archived: "true", metadataOnly: "false" }), {
      archived: true,
      metadataOnly: false,
    });
    assert.deepEqual(serviceListSchema.parse({}), { archived: false, metadataOnly: false });
  });

  it("rejects impossible query combinations and normalizes service note input", () => {
    assert.deepEqual(listAgendaEventsQuerySchema.parse({ from: "2026-01-01", limit: "200" }), {
      from: "2026-01-01",
      limit: 200,
    });
    assert.equal(listAgendaEventsQuerySchema.safeParse({ from: "01-01-2026" }).success, false);
    assert.equal(listAgendaEventsQuerySchema.safeParse({ limit: "501" }).success, false);

    assert.equal(serviceNoteParamsSchema.safeParse({ id: uuidA, noteId: uuidB }).success, true);
    assert.equal(
      listServiceNotesQuerySchema.safeParse({ elementId: uuidA, scope: "service" }).success,
      false,
    );
    assert.deepEqual(createServiceNoteSchema.parse({ body: "  Note  " }), {
      body: "Note",
      private: false,
    });
    assert.equal(createServiceNoteSchema.safeParse({ body: " " }).success, false);
    assert.equal(updateServiceNoteSchema.safeParse({}).success, false);
    assert.deepEqual(updateServiceNoteSchema.parse({ private: true }), { private: true });
  });

  it("validates service element cross-field requirements", () => {
    assert.equal(
      serviceElementSchema.safeParse({ id: "e1", type: "song", title: "Song" }).success,
      false,
    );
    assert.deepEqual(
      serviceElementSchema.parse({
        id: "e1",
        type: "song",
        title: " Song ",
        songId: uuidA,
        duration: 210,
      }),
      { id: "e1", type: "song", title: "Song", songId: uuidA, duration: 210 },
    );
    assert.equal(
      serviceElementSchema.safeParse({ id: "e1", type: "alien", title: "?" }).success,
      false,
    );
    assert.deepEqual(validateServiceElements(undefined), { ok: true, elements: [], errors: [] });
    const invalid = validateServiceElements([{ id: "", type: "song", title: "x" }]);
    assert.equal(invalid.ok, false);
    assert.ok(invalid.errors.length > 0);
    assert.equal(serviceElementsSchema.safeParse([]).success, true);
  });
});

describe("AI and replication validators", () => {
  it("keeps AI settings bounds and context passthrough behavior", () => {
    assert.equal(
      updateAiSettingsSchema.safeParse({ provider: "deepseek", temperature: 0 }).success,
      true,
    );
    assert.equal(updateAiSettingsSchema.safeParse({ provider: "unknown" }).success, false);
    assert.equal(updateAiSettingsSchema.safeParse({ model: " " }).success, false);
    assert.equal(addAiMemorySchema.safeParse({ content: " memory " }).success, true);
    assert.equal(addAiMemorySchema.safeParse({ content: " " }).success, false);
    assert.deepEqual(aiChatContextSchema.parse({ kind: "song_editor", custom: { value: true } }), {
      kind: "song_editor",
      custom: { value: true },
    });
    assert.deepEqual(aiConfirmActionSchema.parse({ action: "delete_song", id: "s1" }), {
      action: "delete_song",
      id: "s1",
    });
  });

  it("limits chat message counts and serialized body size", () => {
    assert.equal(AI_CHAT_MAX_MESSAGES, 200);
    assert.equal(AI_CHAT_MAX_BODY_CHARS, 1_500_000);
    assert.equal(aiChatBodySchema.safeParse({ messages: [{}] }).success, true);
    assert.equal(
      aiChatBodySchema.safeParse({
        messages: Array.from({ length: AI_CHAT_MAX_MESSAGES + 1 }, () => ({})),
      }).success,
      false,
    );
    assert.equal(
      aiChatBodySchema.safeParse({
        messages: ["x".repeat(AI_CHAT_MAX_BODY_CHARS + 1)],
      }).success,
      false,
    );
  });

  it("validates replication collection names, checkpoints, and push row bounds", () => {
    assert.deepEqual(collectionParamSchema.parse({ collection: "agendaEvents" }), {
      collection: "agendaEvents",
    });
    assert.equal(collectionParamSchema.safeParse({ collection: "users" }).success, false);
    assert.deepEqual(pullBodySchema.parse({}), { checkpoint: null, limit: 100 });
    assert.equal(
      pullBodySchema.safeParse({ checkpoint: { updatedAt: "bad", id: "x" } }).success,
      false,
    );
    assert.deepEqual(pullAllBodySchema.parse({ checkpoints: { songs: null } }), {
      checkpoints: { songs: null },
      limit: 100,
    });
    assert.equal(pushBodySchema.safeParse({ changeRows: [] }).success, false);
    assert.equal(
      pushBodySchema.safeParse({
        changeRows: [{ newDocumentState: { id: "s1" }, assumedMasterState: null }],
      }).success,
      true,
    );
  });

  it("validates import job media and page limits", () => {
    assert.deepEqual(createSongImportJobSchema.parse({ sourceType: "photo", imageBase64: "abc" }), {
      sourceType: "photo",
      imageBase64: "abc",
      imageMimeType: "image/jpeg",
    });
    assert.equal(
      createSongImportJobSchema.safeParse({
        sourceType: "pdf",
        imageBase64: "cover",
        imagesBase64: Array.from({ length: 5 }, () => "page"),
      }).success,
      false,
    );
    assert.equal(songImportJobIdParamSchema.safeParse({ id: uuidA }).success, true);
    assert.equal(songImportJobIdParamSchema.safeParse({ id: "job" }).success, false);
  });
});
