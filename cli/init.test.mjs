import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
    "apps/api/src/modules.ts",
    ".aiquis/kit.tgz",
    ".aiquis/managed.json",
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
  assert.equal(existsSync(join(cwd, "my-app/packages/kit")), false);
  assert.equal(
    lock.packages["node_modules/@aiquis/kit"].resolved,
    "file:.aiquis/kit.tgz",
  );
  assert.match(
    read("my-app/apps/api/src/modules.ts"),
    /@aiquis\/kit\/user-management/,
  );
  assert.match(
    read("my-app/apps/api/src/modules.ts"),
    /@aiquis\/kit\/sales-erp/,
  );
});

test("kit upgrades preserve ejected source and refresh only unmodified managed files", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "aiquis-upgrade-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const project = join(cwd, "sample");
  const next = join(cwd, "next-cli");
  const file = (path) => join(project, path);
  const read = (path) => readFileSync(file(path), "utf8");
  const run = (...args) =>
    spawnSync(process.execPath, [join(next, "cli/aiquis.mjs"), ...args], {
      cwd: project,
      encoding: "utf8",
    });
  const start = spawnSync(
    process.execPath,
    [join(import.meta.dirname, "aiquis.mjs"), "init", "sample"],
    { cwd, encoding: "utf8" },
  );
  assert.equal(start.status, 0, start.stderr);
  for (const part of [
    "cli",
    "packages/kit",
    ".agents/skills",
    ".github/workflows",
  ]) {
    cpSync(join(import.meta.dirname, "..", part), join(next, part), {
      recursive: true,
    });
  }
  assert.equal(run("eject", "inventory").status, 1);
  assert.equal(run("add", "inventory").status, 0);
  assert.equal(run("add", "inventory").status, 0);
  assert.equal(run("eject", "sales").status, 0);
  const domain = "modules/sales-erp/domain.ts";
  writeFileSync(file(domain), read(domain) + "\n// custom rule\n");
  const custom = read(domain);
  const entry = read("apps/api/src/modules.ts");
  assert.equal(entry.match(/extensions.route/g).length, 1);
  assert.match(entry, /modules\/sales-erp\/index.ts/);
  assert.equal(run("eject", "sales-erp").status, 0);
  assert.equal(run("eject", "../apps").status, 1);

  const manifest = join(next, "packages/kit/package.json");
  const version = JSON.parse(readFileSync(manifest, "utf8"));
  version.version = "999.0.0";
  writeFileSync(manifest, JSON.stringify(version));
  const workflow = ".github/workflows/app-ci.yml";
  const skill = ".agents/skills/aiquis-api/SKILL.md";
  const before = read(skill);
  writeFileSync(join(next, skill), before + "\nNew skill\n");
  writeFileSync(join(next, workflow), "# new CI\n");
  const oldCI = read(workflow);
  writeFileSync(file(workflow), "# project CI\n");
  assert.equal(run("update").status, 1);
  assert.equal(read(workflow), "# project CI\n");
  assert.equal(read(skill), before);
  writeFileSync(file(workflow), oldCI);
  assert.equal(run("update").status, 0);
  assert.match(read(skill), /New skill/);
  assert.equal(read(workflow), "# new CI\n");
  const old = JSON.parse(read("package-lock.json")).packages[
    "node_modules/@aiquis/kit"
  ];
  assert.notEqual(old.version, version.version);
  const upgrade = run("update", "kit");
  assert.equal(upgrade.status, 0, upgrade.stderr);
  const current = JSON.parse(read("package-lock.json")).packages[
    "node_modules/@aiquis/kit"
  ];
  assert.equal(current.version, version.version);
  assert.notEqual(current.integrity, old.integrity);
  assert.equal(read(domain), custom);
  assert.equal(read("apps/api/src/modules.ts"), entry);
  assert.equal(run("module", "eject", "user-management").status, 0);
  assert.ok(existsSync(file("modules/user-management/store.ts")));
});
