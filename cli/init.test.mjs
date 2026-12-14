import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("init creates both modules with their own project settings and refuses overwrites", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "aiquis-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = join(import.meta.dirname, "aiquis.mjs");
  const init = (...args) =>
    spawnSync(process.execPath, [cli, "init", ...args], {
      cwd,
      encoding: "utf8",
    });
  const read = (path) => readFileSync(join(cwd, path), "utf8");
  const first = init();
  assert.equal(first.status, 0, first.stderr);
  for (const file of [
    "apps/web/src/administration.tsx",
    "apps/web/src/sales.tsx",
    "apps/api/src/application/administration.ts",
    "apps/api/src/application/sales.ts",
    "apps/api/src/infrastructure/auth.ts",
    "apps/api/prisma/schema.prisma",
    ".agents/skills/aiquis-api/SKILL.md",
    ".github/workflows/app-ci.yml",
    "docs/.vitepress/config.mts",
  ])
    assert.ok(existsSync(join(cwd, "my-app", file)), file);
  assert.match(read("my-app/.gitignore"), /^\.env$/m);
  const env = read("my-app/.env");
  assert.match(env, /^SESSION_SECRET=[a-f0-9]{64}$/m);
  assert.match(env, /^OIDC_CLIENT_SECRET=$/m);
  assert.doesNotMatch(env, /^AIQUIS_LOCAL_DEMO=1$/m);
  assert.equal(init().status, 1);
  assert.equal(read("my-app/.env"), env);
  assert.equal(init("../bad-name").status, 1);
  const second = init("acme");
  assert.equal(second.status, 0, second.stderr);
  assert.notEqual(read("acme/.env"), env);
  const pkg = JSON.parse(read("acme/package.json"));
  const lock = JSON.parse(read("acme/package-lock.json"));
  assert.equal(pkg.name, "acme");
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.packages[""].name, pkg.name);
  assert.equal(pkg.bin, undefined);
});
