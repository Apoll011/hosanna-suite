// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMentionCandidates,
  buildNotificationPayload,
  chipDisplayText,
  filterMentionCandidates,
  serializeComposerMessage,
  type MentionTarget,
} from "../components/dashboard/sendNotificationModel.js";

const all: MentionTarget = { kind: "all", id: "all", label: "Everyone" };
const team: MentionTarget = {
  kind: "team",
  id: "team-1",
  label: "Worship Team",
  memberCount: 8,
};
const user: MentionTarget = {
  kind: "user",
  id: "user-1",
  label: "Maria Silva",
  email: "maria@example.com",
  image: null,
};

describe("notification mention candidate construction", () => {
  it("filters invalid teams, deduplicates members, and falls back from name to email to id", () => {
    assert.deepEqual(
      buildMentionCandidates({
        allLabel: "Everyone",
        teams: [
          { id: "", name: "No id" },
          { id: "team-1", name: "" },
          { id: "team-1", name: "Worship", memberCount: 4 },
        ],
        members: [
          { userId: "" },
          { userId: "user-1", user: { name: "  Maria  ", email: "maria@example.com" } },
          { userId: "user-1", user: { name: "Duplicate" } },
          { userId: "user-2", user: { name: " ", email: " next@example.com " } },
          { userId: "user-3", user: null },
        ],
      }),
      [
        { kind: "all", id: "all", label: "Everyone" },
        { kind: "team", id: "team-1", label: "Worship", memberCount: 4 },
        {
          kind: "user",
          id: "user-1",
          label: "Maria",
          email: "maria@example.com",
          image: null,
        },
        {
          kind: "user",
          id: "user-2",
          label: "next@example.com",
          email: " next@example.com ",
          image: null,
        },
        {
          kind: "user",
          id: "user-3",
          label: "user-3",
          email: undefined,
          image: null,
        },
      ],
    );
  });

  it("filters all aliases, team words, user names, and email prefixes case-insensitively", () => {
    const candidates = [all, team, user];
    assert.deepEqual(filterMentionCandidates(candidates, "  "), candidates);
    assert.notEqual(filterMentionCandidates(candidates, ""), candidates);
    assert.deepEqual(filterMentionCandidates(candidates, "eve"), [all]);
    assert.deepEqual(filterMentionCandidates(candidates, "todos"), [all]);
    assert.deepEqual(filterMentionCandidates(candidates, "worship"), [team]);
    assert.deepEqual(filterMentionCandidates(candidates, "team"), [team]);
    assert.deepEqual(filterMentionCandidates(candidates, "maria"), [user]);
    assert.deepEqual(filterMentionCandidates(candidates, "MARIA@"), [user]);
    assert.deepEqual(filterMentionCandidates(candidates, "missing"), []);
  });

  it("formats display chips using target type", () => {
    assert.equal(chipDisplayText(all), "@Everyone");
    assert.equal(chipDisplayText(team), "@Worship Team");
    assert.equal(chipDisplayText(user), "@Maria");
  });
});

describe("notification composer serialization", () => {
  it("collapses whitespace, serializes target labels, and removes duplicate targets", () => {
    assert.deepEqual(
      serializeComposerMessage([
        { t: "text", s: "  Hello\n   " },
        { t: "chip", id: team.id, target: team },
        { t: "text", s: "\n  please help  " },
        { t: "chip", id: team.id, target: team },
        { t: "chip", id: user.id, target: user },
      ]),
      {
        text: "Hello Worship Team please help Maria Silva",
        targets: [team, user],
      },
    );
  });

  it("makes an all-users target exclusive while retaining its text label", () => {
    assert.deepEqual(
      serializeComposerMessage([
        { t: "chip", id: team.id, target: team },
        { t: "text", s: " and " },
        { t: "chip", id: all.id, target: all },
        { t: "chip", id: user.id, target: user },
      ]),
      { text: "Worship Team and EveryoneMaria Silva", targets: [all] },
    );
  });
});

describe("notification payload creation", () => {
  it("rejects blank text or missing recipients and channels", () => {
    for (const overrides of [
      { text: "   " },
      { targets: [] },
      { channels: [] },
    ]) {
      assert.equal(
        buildNotificationPayload({
          organizationId: "org-1",
          text: "message",
          targets: [user],
          channels: ["inbox"],
          ...overrides,
        }),
        null,
      );
    }
  });

  it("creates an organization-wide message with a trimmed body and default type", () => {
    assert.deepEqual(
      buildNotificationPayload({
        organizationId: "org-1",
        text: "  Service update  \n\nNew time: 10:00  ",
        targets: [user, all, team],
        channels: ["inbox", "push"],
      }),
      {
        type: "info",
        title: "Service update",
        body: "New time: 10:00",
        channels: ["inbox", "push"],
        organizationId: "org-1",
      },
    );
  });

  it("limits long titles and emits unique team and user ids", () => {
    const longTitle = "x".repeat(300);
    const result = buildNotificationPayload({
      organizationId: "org-1",
      text: `${longTitle}\nBody`,
      targets: [team, team, user, { ...user, id: "user-2" }],
      channels: ["email"],
      type: "agenda.reminder",
    });
    assert.equal(result?.type, "agenda.reminder");
    assert.equal(result?.title, `${"x".repeat(252)}…`);
    assert.equal(result?.title.length, 253);
    assert.deepEqual(result?.teamIds, ["team-1"]);
    assert.deepEqual(result?.userIds, ["user-1", "user-2"]);
    assert.equal(result?.body, "Body");
  });

  it("does not emit an empty body for a single-line message", () => {
    assert.deepEqual(
      buildNotificationPayload({
        organizationId: "org-1",
        text: "hello",
        targets: [user],
        channels: ["email"],
      }),
      {
        type: "info",
        title: "hello",
        channels: ["email"],
        userIds: ["user-1"],
      },
    );
  });
});
