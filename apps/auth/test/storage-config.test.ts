// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

const keys = [
  "NODE_ENV",
  "NEXT_PHASE",
  "STORAGE_PROVIDER",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ENDPOINT",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_FORCE_PATH_STYLE",
] as const;
const previous = new Map<string, string | undefined>();

for (const key of keys) previous.set(key, process.env[key]);

afterEach(() => {
  for (const key of keys) {
    const value = previous.get(key);
    if (value === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: value });
  }
});

async function importStorage(caseId: string) {
  return import(`../lib/storage/index.js?case=${caseId}`);
}

describe("auth storage provider", () => {
  it("uses in-memory storage outside production", async () => {
    Object.assign(process.env, { NODE_ENV: "test" });
    delete process.env.STORAGE_PROVIDER;
    const { storage } = await importStorage("memory");
    assert.equal(typeof storage.forTenant, "function");
  });

  it("accepts a fully configured S3 provider", async () => {
    Object.assign(process.env, { NODE_ENV: "test" });
    process.env.STORAGE_PROVIDER = "s3";
    process.env.S3_BUCKET = "hosanna-test";
    process.env.S3_ENDPOINT = "https://s3.example.test";
    process.env.S3_ACCESS_KEY_ID = "key";
    process.env.S3_SECRET_ACCESS_KEY = "secret";
    process.env.S3_FORCE_PATH_STYLE = "false";
    const { storage } = await importStorage("s3");
    assert.equal(typeof storage.forTenant, "function");
  });

  it("rejects production without S3", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    delete process.env.NEXT_PHASE;
    delete process.env.STORAGE_PROVIDER;
    await assert.rejects(() => importStorage("prod-memory"), /Set STORAGE_PROVIDER=s3/);
  });

  it("rejects incomplete S3 credentials in production", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    delete process.env.NEXT_PHASE;
    process.env.STORAGE_PROVIDER = "s3";
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    await assert.rejects(
      () => importStorage("prod-s3"),
      /S3 endpoint and access keys are required/,
    );
  });

  it("allows a build-time import without runtime credentials", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    process.env.NEXT_PHASE = "phase-production-build";
    delete process.env.STORAGE_PROVIDER;
    const { storage } = await importStorage("build");
    assert.equal(typeof storage.forTenant, "function");
  });
});
