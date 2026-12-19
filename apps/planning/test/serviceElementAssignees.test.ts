/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Assignee, ServiceElementAssignee } from "@hosanna/workspace-data/types";
import {
  MAX_SERVICE_ELEMENT_ASSIGNEES,
  mergeServiceElementAssignees,
  serviceElementAssigneesMatch,
  toAssigneeValues,
} from "../src/utils/serviceElementAssignees";

function idFactory() {
  let next = 0;
  return () => `generated-${++next}`;
}

test("maps flat service element assignees to assignee values without duplicates", () => {
  const values = toAssigneeValues([
    { id: "a1", memberId: "member-1", name: "Ana", role: "Vocal", status: "accepted" },
    { id: "a2", memberId: " member-1 ", name: "Ana duplicate" },
    { id: "a3", name: "  Visitante   Externo  " },
    { id: "a4", name: "visitante externo" },
    { id: "a5" },
  ]);

  assert.deepEqual(values, [
    { type: "member", memberId: "member-1" },
    { type: "external", name: "Visitante Externo" },
  ]);
});

test("merge preserves existing assignee metadata and creates pending entries for new people", () => {
  const existing: ServiceElementAssignee[] = [
    {
      id: "a1",
      memberId: "member-1",
      name: "Ana",
      role: "Vocal",
      notified: true,
      status: "accepted",
    },
    { id: "a2", name: "Visitante", role: "Convidado", status: "declined" },
  ];
  const values: Assignee[] = [
    { type: "member", memberId: "member-1" },
    { type: "member", memberId: "member-2" },
    { type: "external", name: "Visitante" },
    { type: "external", name: "Novo Contacto" },
  ];

  const next = mergeServiceElementAssignees(existing, values, {
    memberNameById: new Map([
      ["member-1", "Ana"],
      ["member-2", "Bruno"],
    ]),
    createId: idFactory(),
  });

  assert.deepEqual(next, [
    existing[0],
    {
      id: "generated-1",
      memberId: "member-2",
      name: "Bruno",
      status: "pending",
      notified: false,
    },
    existing[1],
    {
      id: "generated-2",
      name: "Novo Contacto",
      status: "pending",
      notified: false,
    },
  ]);
  assert.equal(next[0], existing[0]);
  assert.equal(next[2], existing[1]);
});

test("merge removes omitted assignees and skips duplicates and blank values", () => {
  const existing: ServiceElementAssignee[] = [
    { id: "a1", memberId: "member-1", name: "Ana" },
    { id: "a2", memberId: "member-2", name: "Bruno" },
  ];
  const next = mergeServiceElementAssignees(
    existing,
    [
      { type: "member", memberId: "member-2" },
      { type: "member", memberId: "member-2" },
      { type: "external", name: "   " },
      { type: "member", memberId: "member-3" },
    ],
    {
      memberNameById: new Map([
        ["member-2", "Bruno"],
        ["member-3", "Carla"],
      ]),
      createId: idFactory(),
    },
  );

  assert.equal(next.length, 2);
  assert.equal(next[0], existing[1]);
  assert.equal(next[1]?.memberId, "member-3");
  assert.equal(next[1]?.name, "Carla");
  assert.equal(next[1]?.status, "pending");
});

test("merge enforces the service element assignee limit", () => {
  const values: Assignee[] = Array.from(
    { length: MAX_SERVICE_ELEMENT_ASSIGNEES + 4 },
    (_, index) => ({ type: "member", memberId: `member-${index + 1}` }),
  );
  const next = mergeServiceElementAssignees([], values, {
    memberNameById: new Map(),
    createId: idFactory(),
  });

  assert.equal(next.length, MAX_SERVICE_ELEMENT_ASSIGNEES);
  assert.equal(next[0]?.memberId, "member-1");
  assert.equal(next[MAX_SERVICE_ELEMENT_ASSIGNEES - 1]?.memberId, "member-20");
});

test("assignee matching treats missing lists as empty and detects changes", () => {
  assert.equal(serviceElementAssigneesMatch(undefined, []), true);

  const base: ServiceElementAssignee[] = [
    { id: "a1", memberId: "member-1", name: "Ana", status: "pending" },
  ];
  assert.equal(serviceElementAssigneesMatch(base, [{ ...base[0] }]), true);
  assert.equal(serviceElementAssigneesMatch(base, [{ ...base[0], status: "accepted" }]), false);
  assert.equal(serviceElementAssigneesMatch(base, []), false);
  assert.equal(serviceElementAssigneesMatch(base, [{ id: "a1", name: "Visitante" }]), false);
});
