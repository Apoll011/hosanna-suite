// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import test from "node:test";

import {
  DEMO_APP_CONFIGS,
  getDemoAppConfig,
  resolveDemoResources,
  type DemoResource,
} from "../src/resources";

test("planning seeds only the resources it reads", () => {
  assert.deepEqual(resolveDemoResources("planning"), [
    "folders",
    "songs",
    "services",
    "agendaEvents",
    "responsibilityDefinitions",
    "availabilityBlockouts",
  ]);
  assert.ok(resolveDemoResources("planning").includes("folders"));
  assert.ok(resolveDemoResources("planning").includes("availabilityBlockouts"));
  assert.ok(!resolveDemoResources("planning").includes("collections"));
});

test("studio seeds only the library resources it reads", () => {
  assert.deepEqual(resolveDemoResources("studio"), ["folders", "songs", "collections"]);
  assert.ok(!resolveDemoResources("studio").includes("services"));
  assert.ok(!resolveDemoResources("studio").includes("agendaEvents"));
});

test("resource resolution deduplicates extras and exposes landing paths", () => {
  const extra: DemoResource[] = ["songs", "folders"];
  assert.deepEqual(resolveDemoResources("planning", extra), [
    "folders",
    "songs",
    "services",
    "agendaEvents",
    "responsibilityDefinitions",
    "availabilityBlockouts",
  ]);
  assert.equal(getDemoAppConfig("planning").landingPath, "calendar");
  assert.equal(getDemoAppConfig("studio").landingPath, "folders");
  assert.ok(DEMO_APP_CONFIGS.studio.resources.includes("collections"));
  assert.ok(DEMO_APP_CONFIGS.planning.resources.includes("services"));
});
