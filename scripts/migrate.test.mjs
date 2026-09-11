import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));

function runMigration(overrides = {}) {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.VERCEL;
  delete env.VERCEL_ENV;
  delete env.NODE_OPTIONS;

  const result = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/migrate.ts"], {
    cwd: root,
    env: { ...env, ...overrides },
    encoding: "utf8",
    timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

for (const environment of ["production", "preview"]) {
  for (const [label, value] of [["absent", undefined], ["empty", ""], ["whitespace", " \t "]]) {
    test(`rejects a ${environment} deployment when the database URL is ${label}`, () => {
      const result = runMigration({
        VERCEL: "1",
        VERCEL_ENV: environment,
        ...(value === undefined ? {} : { DATABASE_URL: value }),
      });
      assert.equal(result.status, 1, "a deployment without a database must not succeed");
      assert.match(result.stderr, /DATABASE_URL/);
      assert.match(result.stderr, /Vercel/);
    });
  }
}

test("allows a local UI build without a database", () => {
  const result = runMigration();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /skipping/);
});
