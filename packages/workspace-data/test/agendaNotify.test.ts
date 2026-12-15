// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import test from "node:test";

import type {
  AgendaEvent,
  ResponsibilityAssignee,
  ResponsibilityAssignment,
  ResponsibilityDefinition,
} from "../src/types";
import {
  assigneeKey,
  assignmentNotificationData,
  bulletList,
  collectEventMembers,
  collectUnnotifiedAssignments,
  groupAssignees,
  markMembersNotified,
  mergeAssigneeNotificationState,
  responsibilityLabel,
} from "../src/agendaNotify";

const definition = (
  id: string,
  label: string,
  overrides: Partial<ResponsibilityDefinition> = {},
): ResponsibilityDefinition => ({
  id,
  label,
  icon: "mic",
  color: "amber",
  sortOrder: 0,
  teamIds: [],
  memberIds: [],
  strategy: "manual",
  strategyConfig: {},
  ...overrides,
});

const definitions: Record<string, ResponsibilityDefinition> = {
  guitar: definition("guitar", "Guitarra"),
  vocals: definition("vocals", "Vocais"),
  slides: definition("slides", "Apresentação"),
};

const member = (memberId: string, notified?: boolean): ResponsibilityAssignee => ({
  type: "member",
  memberId,
  ...(notified === undefined ? {} : { notified }),
});

const responsibility = (
  id: string,
  definitionId: string,
  assignees: ResponsibilityAssignee[],
): ResponsibilityAssignment => ({
  id,
  definitionId,
  assignees,
  source: "manual",
  status: "accepted",
});

const buildEvent = (): AgendaEvent => ({
  id: "evt-1",
  date: "2026-10-04",
  title: "Culto Dominical",
  type: "Culto Dominical",
  time: "10:00",
  durationMinutes: 90,
  reminder: { enabled: false, label: "" },
  responsibilities: [
    responsibility("r1", "guitar", [member("m1", false)]),
    responsibility("r2", "vocals", [member("m1", false), member("m2", true)]),
    responsibility("r3", "slides", [{ type: "external", name: "Convidado" }]),
  ],
});

test("one user with several responsibilities yields ONE aggregated group", () => {
  const groups = collectUnnotifiedAssignments(buildEvent(), definitions, "Resp");

  assert.equal(groups.length, 1);
  assert.equal(groups[0].memberId, "m1");
  assert.deepEqual(groups[0].labels, ["Guitarra", "Vocais"]);
  assert.deepEqual(groups[0].responsibilityIds, ["r1", "r2"]);
});

test("assignment notification identity targets a single request when unambiguous", () => {
  const [group] = collectUnnotifiedAssignments(buildEvent(), definitions, "Resp");
  assert.deepEqual(
    assignmentNotificationData(
      { id: "event-1", date: "2026-12-20", title: "Sunday" },
      { ...group, responsibilityIds: ["r1"] },
    ),
    {
      eventId: "event-1",
      date: "2026-12-20",
      title: "Sunday",
      responsibilityId: "r1",
    },
  );
});

test("assignments already notified are never re-sent", () => {
  const groups = collectUnnotifiedAssignments(buildEvent(), definitions, "Resp");
  assert.ok(!groups.some((g) => g.memberId === "m2"));
});

test("accepted and declined assignments are not included in the notify count", () => {
  const event = buildEvent();
  event.responsibilities = [
    responsibility("r1", "guitar", [
      { type: "member", memberId: "accepted", responseStatus: "accepted" },
      { type: "member", memberId: "declined", responseStatus: "declined" },
      { type: "member", memberId: "pending", responseStatus: "pending" },
      member("legacy-pending"),
    ]),
  ];

  const groups = collectUnnotifiedAssignments(event, definitions, "Resp");

  assert.deepEqual(
    groups.map((group) => group.memberId),
    ["pending", "legacy-pending"],
  );
});

test("unreachable (manual) assignees are skipped entirely", () => {
  const event = buildEvent();
  event.responsibilities = [
    responsibility("r3", "slides", [{ type: "external", name: "Convidado" }]),
  ];

  assert.deepEqual(collectUnnotifiedAssignments(event, definitions, "Resp"), []);
});

test("isReachable filter excludes members the caller cannot push to", () => {
  const groups = collectUnnotifiedAssignments(
    buildEvent(),
    definitions,
    "Resp",
    (memberId) => memberId !== "m1",
  );

  assert.deepEqual(groups, []);
});

test("only members accepted by the API are marked as notified", () => {
  const pending: ResponsibilityAssignment[] = [
    responsibility("r1", "guitar", [member("m1", false), member("m2", false)]),
  ];

  const next = markMembersNotified(pending, ["m1"]);

  assert.deepEqual(next[0].assignees[0], { type: "member", memberId: "m1", notified: true });
  assert.deepEqual(next[0].assignees[1], { type: "member", memberId: "m2", notified: false });
});

test("marking is a no-op when nothing succeeded", () => {
  const event = buildEvent();
  assert.equal(markMembersNotified(event.responsibilities, []), event.responsibilities);
});

test("a newly assigned person starts pending, even if notified elsewhere", () => {
  const merged = mergeAssigneeNotificationState([], [member("m1")]);
  assert.equal(merged[0].notified, false);
});

test("people who stay keep their notification state", () => {
  const merged = mergeAssigneeNotificationState([member("m1", true)], [member("m1"), member("m2")]);

  assert.equal(merged[0].notified, true);
  assert.equal(merged[1].notified, false);
});

test("removing and re-adding a member creates a fresh notification state", () => {
  const removed = mergeAssigneeNotificationState([member("m1", true)], []);
  const readded = mergeAssigneeNotificationState(removed, [
    {
      type: "member",
      memberId: "m1",
      notified: true,
      responseStatus: "accepted",
      responseAt: "2026-01-01T00:00:00.000Z",
      assignedByUserId: "u-1",
    },
  ]);

  assert.equal(readded[0].notified, false);
  assert.equal(readded[0].type === "member" ? readded[0].responseStatus : "external", undefined);
  assert.deepEqual(
    collectUnnotifiedAssignments(
      { ...buildEvent(), responsibilities: [responsibility("r1", "guitar", readded)] },
      {},
      "guitar",
    ),
    [{ memberId: "m1", labels: ["guitar"], responsibilityIds: ["r1"] }],
  );
});

test("people who stay keep their assignment response", () => {
  const merged = mergeAssigneeNotificationState(
    [
      {
        type: "member",
        memberId: "m1",
        notified: true,
        responseStatus: "accepted",
        responseAt: "2026-01-01T00:00:00.000Z",
        assignedByUserId: "u-1",
      },
    ],
    [member("m1"), member("m2")],
  );

  assert.deepEqual(merged[0], {
    type: "member",
    memberId: "m1",
    notified: true,
    responseStatus: "accepted",
    responseAt: "2026-01-01T00:00:00.000Z",
    assignedByUserId: "u-1",
  });
  const added = merged[1];
  assert.equal(added.type === "member" ? added.responseStatus : "external", undefined);
});

test("removals aggregate every affected member under one label", () => {
  const groups = groupAssignees(
    [member("m1"), member("m2"), { type: "external", name: "Convidado" }],
    "Guitarra",
  );

  assert.deepEqual(groups.map((g) => g.memberId).sort(), ["m1", "m2"]);
  assert.ok(groups.every((g) => g.labels.length === 1));
});

test("assigneeKey prefers memberId over display name", () => {
  assert.equal(assigneeKey(member("m1")), "member:m1");
  assert.equal(assigneeKey({ type: "external", name: " Convidado " }), "name:convidado");
});

test("responsibilityLabel falls back when the definition is missing", () => {
  assert.equal(
    responsibilityLabel(responsibility("r1", "unknown", []), definitions, "Fallback"),
    "Fallback",
  );
  assert.equal(
    responsibilityLabel(responsibility("r1", "guitar", []), definitions, "Fallback"),
    "Guitarra",
  );
});

test("bulletList formats labels for push body content", () => {
  assert.equal(bulletList(["Guitarra", "Vocais"]), "• Guitarra\n• Vocais");
});

test("collectEventMembers returns distinct reachable assignees", () => {
  assert.deepEqual(collectEventMembers(buildEvent()).sort(), ["m1", "m2"]);
});
