import assert from "node:assert/strict";
import { test } from "node:test";

import { resolveDemoRedirectPath } from "../../src/lib/demoRedirect";

test("resolveDemoRedirectPath accepts safe demo paths and rejects external or non-demo targets", () => {
  assert.equal(
    resolveDemoRedirectPath("/hosanna-demo/songs/demo-song-1"),
    "/hosanna-demo/songs/demo-song-1",
  );
  assert.equal(
    resolveDemoRedirectPath("/hosanna-demo/songs/demo-song-1?tab=chords#top"),
    "/hosanna-demo/songs/demo-song-1?tab=chords#top",
  );
  assert.equal(resolveDemoRedirectPath(null), null);
  assert.equal(resolveDemoRedirectPath(""), null);
  assert.equal(resolveDemoRedirectPath("https://evil.example/hosanna-demo/songs/1"), null);
  assert.equal(resolveDemoRedirectPath("//evil.example/hosanna-demo/songs/1"), null);
  assert.equal(resolveDemoRedirectPath("/\\evil.example"), null);
  assert.equal(resolveDemoRedirectPath("/other-org/songs/1"), null);
});
