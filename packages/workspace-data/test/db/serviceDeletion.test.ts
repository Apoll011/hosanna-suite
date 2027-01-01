import assert from "node:assert/strict";
import { test } from "node:test";
import { softDeleteServiceAndLinkedEvents } from "../../src/db/trash";

type FakeDoc = Record<string, unknown> & {
  id: string;
  patch: (fields: Record<string, unknown>) => Promise<void>;
};

function makeDoc(data: Record<string, unknown> & { id: string }): FakeDoc {
  return {
    ...data,
    async patch(fields) {
      Object.assign(this, fields);
    },
  };
}

function makeDb(services: FakeDoc[], events: FakeDoc[]) {
  return {
    services: {
      findOne: (id: string) => ({
        exec: async () => services.find((doc) => doc.id === id) ?? null,
      }),
    },
    agendaEvents: {
      find: (options: { selector: Record<string, unknown> }) => ({
        exec: async () =>
          events.filter((doc) =>
            Object.entries(options.selector).every(([key, value]) => doc[key] === value),
          ),
      }),
    },
  } as never;
}

test("soft deletes a service and its linked events with one purge deadline", async () => {
  const service = makeDoc({
    id: "service-1",
    isDeleted: false,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const linked = makeDoc({
    id: "event-1",
    linkedServiceId: "service-1",
    isDeleted: false,
    _deleted: false,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const secondLinked = makeDoc({
    id: "event-2",
    linkedServiceId: "service-1",
    isDeleted: false,
    _deleted: false,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const unlinked = makeDoc({
    id: "event-3",
    linkedServiceId: null,
    isDeleted: false,
    _deleted: false,
  });
  const trashed = makeDoc({
    id: "event-4",
    linkedServiceId: "service-1",
    isDeleted: true,
    purgeAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const deletedTombstone = makeDoc({
    id: "event-5",
    linkedServiceId: "service-1",
    isDeleted: false,
    _deleted: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });

  await softDeleteServiceAndLinkedEvents(
    makeDb([service], [linked, secondLinked, unlinked, trashed, deletedTombstone]),
    "service-1",
  );

  assert.equal(service.isDeleted, true);
  assert.equal(typeof service.purgeAt, "string");
  assert.equal(typeof service.updatedAt, "string");
  assert.notEqual(service.updatedAt, "2026-01-01T00:00:00.000Z");
  assert.equal(linked.isDeleted, true);
  assert.equal(linked.purgeAt, service.purgeAt);
  assert.equal(linked.updatedAt, service.updatedAt);
  assert.equal(secondLinked.isDeleted, true);
  assert.equal(secondLinked.purgeAt, service.purgeAt);
  assert.equal(secondLinked.updatedAt, service.updatedAt);
  assert.equal(unlinked.isDeleted, false);
  assert.equal(unlinked.purgeAt, undefined);
  assert.equal(trashed.purgeAt, "2026-01-01T00:00:00.000Z");
  assert.equal(trashed.updatedAt, "2026-01-01T00:00:00.000Z");
  assert.equal(deletedTombstone.updatedAt, "2026-01-01T00:00:00.000Z");
});

test("deleting a service without linked events completes normally", async () => {
  const service = makeDoc({ id: "service-1", isDeleted: false });
  const unlinked = makeDoc({
    id: "event-1",
    linkedServiceId: null,
    isDeleted: false,
    _deleted: false,
  });

  await softDeleteServiceAndLinkedEvents(makeDb([service], [unlinked]), "service-1");

  assert.equal(service.isDeleted, true);
  assert.equal(unlinked.isDeleted, false);
});

test("deleting a missing service does not error when there are no linked events", async () => {
  await softDeleteServiceAndLinkedEvents(makeDb([], []), "missing-service");
});
