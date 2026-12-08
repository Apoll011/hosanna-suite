// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import test from "node:test";

import { generateDemoData } from "../src/demoData";
import { DEMO_PEOPLE } from "../src/people";
import {
  clearDemoCollections,
  DemoSeedError,
  seedDemoDatabase,
  type DemoSeedTarget,
} from "../src/seedDemoDatabase";
import { DEMO_RESOURCES, type DemoResource } from "../src/resources";

function createSeedTarget(): {
  target: DemoSeedTarget;
  stores: Record<DemoResource, Map<string, { id: string } & Record<string, unknown>>>;
} {
  const stores = {} as Record<DemoResource, Map<string, { id: string } & Record<string, unknown>>>;
  for (const resource of DEMO_RESOURCES) stores[resource] = new Map();

  const target = {} as DemoSeedTarget;
  for (const resource of DEMO_RESOURCES) {
    const store = stores[resource];
    target[resource] = {
      async upsert(doc) {
        store.set(doc.id, doc);
        return doc;
      },
      getAllRaw() {
        return Array.from(store.values());
      },
      async remove() {
        store.clear();
      },
    };
  }
  return { target, stores };
}

const fixedNow = new Date("2026-06-10T12:00:00.000Z");

test("demo data covers the full workspace model with a substantial dataset", () => {
  const data = generateDemoData("en", fixedNow);

  assert.ok(data.folders.length >= 10);
  assert.ok(data.songs.length >= 30);
  assert.ok(data.collections.length >= 8);
  assert.ok(data.services.length >= 16);
  assert.ok(data.agendaEvents.length >= 18);
  assert.ok(data.responsibilityDefinitions.length >= 10);
  assert.ok(data.availabilityBlockouts.length >= 4);

  assert.ok(data.songs.every((song) => song.title && song.content && song.path));
  assert.ok(data.folders.every((folder) => folder.name && folder.id));
  assert.ok(data.collections.every((collection) => collection.name && collection.id));
  assert.ok(data.services.every((service) => service.name && service.date));
  assert.ok(data.agendaEvents.every((event) => event.title && event.date && event.time));
  assert.ok(
    data.availabilityBlockouts.every((blockout) => blockout.memberId && blockout.startDate),
  );
});

test("demo data exercises drafts, variants, nesting and trash", () => {
  const data = generateDemoData("en", fixedNow);

  assert.ok(data.services.some((service) => service.draft));
  assert.ok(data.services.some((service) => service.isDeleted));
  assert.ok(
    data.services.some((service) =>
      (service.elements ?? []).some((element) => element.type === "song" && element.variantId),
    ),
  );

  assert.ok(data.songs.some((song) => /start_of_version:/.test(song.content)));
  assert.ok(data.songs.some((song) => song.isDeleted));
  assert.ok(data.collections.some((collection) => collection.isDeleted));
  assert.ok(data.folders.some((folder) => folder.parentId));
  assert.ok(data.folders.some((folder) => folder.isDeleted));
  assert.ok(data.agendaEvents.some((event) => event.isDeleted));

  const recurrences = new Set(data.availabilityBlockouts.map((blockout) => blockout.recurrence));
  for (const recurrence of ["none", "weekly", "monthlyNthWeekday"] as const) {
    assert.ok(recurrences.has(recurrence), `missing recurrence ${recurrence}`);
  }
});

test("responsibilities expose pending and declined responses", () => {
  const data = generateDemoData("en", fixedNow);
  const assignees = data.agendaEvents.flatMap((event) =>
    event.responsibilities.flatMap((responsibility) => responsibility.assignees),
  );

  const statuses = new Set(
    assignees.flatMap((assignee) => (assignee.type === "member" ? [assignee.responseStatus] : [])),
  );
  assert.ok(statuses.has("accepted"));
  assert.ok(statuses.has("pending"));
  assert.ok(statuses.has("declined"));

  for (const event of data.agendaEvents) {
    for (const responsibility of event.responsibilities) {
      const responseStatuses = responsibility.assignees.map((assignee) =>
        assignee.type === "member" ? (assignee.responseStatus ?? "accepted") : "accepted",
      );
      const expected = responseStatuses.includes("declined")
        ? "declined"
        : responseStatuses.includes("pending")
          ? "pending"
          : "accepted";
      assert.equal(responsibility.status, expected);
    }
  }
});

test("demo services span upcoming, past and archived states with varied items", () => {
  const data = generateDemoData("en", fixedNow);
  const today = "2026-06-10";
  const elementTypes = new Set(
    data.services.flatMap((service) => (service.elements ?? []).map((element) => element.type)),
  );

  assert.ok(data.services.some((service) => service.archived));
  assert.ok(data.services.some((service) => !service.archived && service.date < today));
  assert.ok(data.services.some((service) => service.date > today));
  for (const type of ["welcome", "song", "scripture", "message", "announcement", "custom"]) {
    assert.ok(elementTypes.has(type as never), `missing element type ${type}`);
  }
  assert.ok(
    data.services.some(
      (service) => (service.elements ?? []).filter((e) => e.type === "song").length >= 3,
    ),
  );
});

test("demo records keep valid cross-entity relationships", () => {
  const data = generateDemoData("pt", fixedNow);
  const songIds = new Set(data.songs.map((song) => song.id));
  const folderIds = new Set(data.folders.map((folder) => folder.id));
  const serviceIds = new Set(data.services.map((service) => service.id));
  const memberIds = new Set(DEMO_PEOPLE.map((person) => person.memberId));

  for (const song of data.songs) {
    assert.ok(
      song.folderId === null || folderIds.has(song.folderId),
      `bad folder ${song.folderId}`,
    );
    for (const collectionId of song.collectionIds ?? []) {
      assert.ok(
        data.collections.some((collection) => collection.id === collectionId),
        `bad collection ${collectionId}`,
      );
    }
  }

  for (const collection of data.collections) {
    for (const songId of collection.songIds ?? []) {
      assert.ok(songIds.has(songId), `bad collection song ${songId}`);
    }
    assert.equal(collection.songCount, collection.songIds?.length);
  }

  const knownVariantIds = new Set(["acoustic", "choir"]);
  for (const service of data.services) {
    for (const element of service.elements ?? []) {
      if (element.type === "song") {
        assert.ok(element.songId && songIds.has(element.songId), `bad song ref ${element.songId}`);
        if (element.variantId) {
          assert.ok(knownVariantIds.has(element.variantId), `bad variant ${element.variantId}`);
        }
      }
    }
  }

  for (const blockout of data.availabilityBlockouts) {
    assert.ok(memberIds.has(blockout.memberId), `bad blockout member ${blockout.memberId}`);
  }

  for (const event of data.agendaEvents) {
    assert.ok(
      event.linkedServiceId === null || serviceIds.has(event.linkedServiceId),
      `bad service link ${event.linkedServiceId}`,
    );
    for (const responsibility of event.responsibilities) {
      for (const assignee of responsibility.assignees) {
        assert.equal(assignee.type, "member");
        if (assignee.type !== "member") continue;
        assert.ok(memberIds.has(assignee.memberId), `bad member ${assignee.memberId}`);
      }
    }
  }
});

test("demo ids stay stable across locales and repeated generation", () => {
  const en = generateDemoData("en", fixedNow);
  const pt = generateDemoData("pt", fixedNow);
  const enAgain = generateDemoData("en", fixedNow);

  assert.deepEqual(
    en.songs.map((song) => song.id),
    pt.songs.map((song) => song.id),
  );
  assert.deepEqual(
    en.services.map((service) => service.id),
    enAgain.services.map((service) => service.id),
  );
  assert.deepEqual(
    en.agendaEvents.map((event) => event.id),
    enAgain.agendaEvents.map((event) => event.id),
  );
  assert.notEqual(en.songs[0]!.title, pt.songs[0]!.title);
});

test("demo locale switches folder and collection names", () => {
  const en = generateDemoData("en", fixedNow);
  const pt = generateDemoData("pt", fixedNow);
  const es = generateDemoData("es", fixedNow);

  assert.equal(en.folders[0]!.name, "Classic Hymns");
  assert.equal(pt.folders[0]!.name, "Hinos Clássicos");
  assert.equal(es.folders[0]!.name, "Himnos Clásicos");
  assert.equal(en.collections.length, pt.collections.length);
  assert.equal(en.songs.length, es.songs.length);
});

test("seeding only writes the requested app resources", async () => {
  const { target, stores } = createSeedTarget();
  const result = await seedDemoDatabase(target, "en", ["songs", "services", "agendaEvents"], {
    data: generateDemoData("en", fixedNow),
  });

  assert.deepEqual(result.resources, ["songs", "services", "agendaEvents"]);
  assert.equal(stores.songs.size, result.counts.songs);
  assert.equal(stores.services.size, result.counts.services);
  assert.equal(stores.agendaEvents.size, result.counts.agendaEvents);
  assert.equal(stores.folders.size, 0);
  assert.equal(stores.collections.size, 0);
});

test("seeding is idempotent and does not duplicate records", async () => {
  const { target, stores } = createSeedTarget();
  const data = generateDemoData("en", fixedNow);

  await seedDemoDatabase(target, "en", DEMO_RESOURCES, { data });
  const firstCounts = Object.fromEntries(
    DEMO_RESOURCES.map((resource) => [resource, stores[resource].size]),
  );

  await seedDemoDatabase(target, "en", DEMO_RESOURCES, { data });
  const secondCounts = Object.fromEntries(
    DEMO_RESOURCES.map((resource) => [resource, stores[resource].size]),
  );

  assert.deepEqual(secondCounts, firstCounts);
});

test("clearing demo collections leaves an empty workspace", async () => {
  const { target, stores } = createSeedTarget();
  await seedDemoDatabase(target, "en", DEMO_RESOURCES, {
    data: generateDemoData("en", fixedNow),
  });

  await clearDemoCollections(target);

  assert.ok(DEMO_RESOURCES.every((resource) => stores[resource].size === 0));
});

test("a partial seed fails loudly instead of reporting success", async () => {
  const { target } = createSeedTarget();
  target.services.upsert = async () => {
    throw new Error("quota exceeded");
  };

  await assert.rejects(
    () =>
      seedDemoDatabase(target, "en", ["services"], {
        data: generateDemoData("en", fixedNow),
      }),
    (error: unknown) => {
      assert.ok(error instanceof DemoSeedError);
      assert.match(error.message, /Demo seed incomplete/);
      assert.ok(error.issues.some((issue) => issue.includes("quota exceeded")));
      return true;
    },
  );
});
