import assert from "node:assert/strict";
import { test } from "node:test";
import { planningPreloadRoute } from "../src/routes/routePreloader";
import { planningHomePath } from "../src/routes/routePaths";

test("Planning home resolves to the organization calendar", () => {
  assert.equal(planningHomePath("sample-church"), "/sample-church/calendar");
});

test("Planning route preloader recognizes its main page destinations", () => {
  assert.equal(planningPreloadRoute("/org/calendar"), "calendar");
  assert.equal(planningPreloadRoute("/org/events"), "events");
  assert.equal(planningPreloadRoute("/org/services"), "services");
  assert.equal(planningPreloadRoute("/org/services/service-1"), "service-detail");
  assert.equal(planningPreloadRoute("/org/services/service-1?edit=true"), "service-detail");
  assert.equal(planningPreloadRoute("/org/trash?from=services"), "trash");
  assert.equal(planningPreloadRoute("/org/folders"), null);
});
