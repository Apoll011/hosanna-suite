// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createPlanningReplicationCollections,
  WORKSPACE_REPLICATION_COLLECTIONS,
} from "../../src/db/replicationConfig.js";

describe("replication resource profiles", () => {
  it("keeps the workspace profile complete and orders dependent resources", () => {
    assert.deepEqual(
      WORKSPACE_REPLICATION_COLLECTIONS.map(({ name, wave }) => [name, wave]),
      [
        ["services", 0],
        ["responsibilityDefinitions", 0],
        ["availabilityBlockouts", 0],
        ["songs", 1],
        ["folders", 1],
        ["collections", 1],
        ["agendaEvents", 2],
      ],
    );
  });

  it("syncs all songs into Planning without library hierarchy resources", () => {
    const profile = createPlanningReplicationCollections();
    const songConfig = profile.find(({ name }) => name === "songs");

    assert.ok(songConfig);
    assert.deepEqual(
      profile.map(({ name }) => name),
      ["services", "responsibilityDefinitions", "availabilityBlockouts", "songs", "agendaEvents"],
    );
    assert.equal(songConfig.push, false);
  });
});
