import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";

const source = resolve(import.meta.dirname, "..");
const archive = ".aiquis/kit.tgz";
const registry = "apps/api/src/modules.ts";
const lockKey = "node_modules/@aiquis/kit";
const read = (path) => readFileSync(path, "utf8");
const json = (data) => JSON.stringify(data, null, 2) + "\n";
const digest = (bytes) => createHash("sha512").update(bytes).digest("base64");
const managed = [
  ".agents/skills/aiquis-api/SKILL.md",
  ".agents/skills/aiquis-web/SKILL.md",
  ".agents/skills/aiquis-terraform/SKILL.md",
  ".github/workflows/app-ci.yml",
  ".github/workflows/docs-pages.yml",
];
const checksums = ".aiquis/managed.json";

function hashes(dir) {
  return Object.fromEntries(
    managed.map((file) => [file, digest(readFileSync(join(dir, file)))]),
  );
}

export function initializeKit(project) {
  mkdirSync(join(project, ".aiquis"));
  writeFileSync(join(project, checksums), json(hashes(project)));
  installKit(project, true);
}

// Stage on the same filesystem. Restore the original files if a later rename fails.
function commit(project, files) {
  const temp = mkdtempSync(join(project, ".aiquis-write-"));
  const applied = [];
  try {
    for (const [file, contents] of files) {
      const path = join(project, file);
      const existing = lstatSync(path, { throwIfNoEntry: false });
      if (
        realpathSync(dirname(path)) !== dirname(path) ||
        (existing && !existing.isFile())
      )
        throw new Error(file + " の更新先を確認してください。");
      const stage = join(temp, "new", file);
      mkdirSync(dirname(stage), { recursive: true });
      writeFileSync(stage, contents);
    }
    for (const [file] of files) {
      const path = join(project, file);
      const backup = join(temp, "old", file);
      if (existsSync(path)) {
        mkdirSync(dirname(backup), { recursive: true });
        renameSync(path, backup);
      }
      applied.push({ path, backup });
      renameSync(join(temp, "new", file), path);
    }
  } catch (error) {
    for (const { path, backup } of applied.reverse()) {
      if (existsSync(backup)) renameSync(backup, path);
      else rmSync(path, { force: true });
    }
    throw error;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function installKit(project, initial = false) {
  const kit = join(source, "packages/kit");
  const manifest = JSON.parse(read(join(kit, "package.json")));
  const lock = JSON.parse(read(join(project, "package-lock.json")));
  const api = JSON.parse(read(join(project, "apps/api/package.json")));
  const dependency = "file:../../" + archive;
  if (!initial) {
    const current = verifyKit(project, lock);
    if (api.dependencies["@aiquis/kit"] !== dependency)
      throw new Error(
        "apps/api/package.json で @aiquis/kit の参照先が変更されています。",
      );
    if (current.version === manifest.version) {
      console.log("@aiquis/kit " + current.version + " は導入済みです。");
      return;
    }
    if (
      current.version.localeCompare(manifest.version, "en", { numeric: true }) >
      0
    )
      throw new Error("プロジェクトより新しいCLIをインストールしてください。");
  }
  const temp = mkdtempSync(join(project, ".aiquis-pack-"));
  try {
    const [packed] = JSON.parse(
      execFileSync(
        "npm",
        [
          "pack",
          "--workspaces=false",
          "--offline",
          "--ignore-scripts",
          "--json",
          "--pack-destination",
          temp,
          "--cache",
          join(temp, "cache"),
        ],
        { cwd: kit, encoding: "utf8" },
      ),
    );
    if (initial) {
      api.dependencies["@aiquis/kit"] = dependency;
      lock.packages["apps/api"].dependencies["@aiquis/kit"] = dependency;
      delete lock.packages["packages/kit"];
    }
    lock.packages[lockKey] = {
      version: packed.version,
      resolved: "file:" + archive,
      integrity: packed.integrity,
      peerDependencies: manifest.peerDependencies,
    };
    commit(project, [
      [archive, readFileSync(join(temp, packed.filename))],
      ...(initial ? [["apps/api/package.json", json(api)]] : []),
      ["package-lock.json", json(lock)],
    ]);
    if (!initial)
      console.log(
        "@aiquis/kit " +
          packed.version +
          " に更新しました。npm ci と npm run db:generate を実行してください。",
      );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function verifyKit(project, lock) {
  const current = lock.packages[lockKey];
  if (
    current?.resolved !== "file:" + archive ||
    current.integrity !==
      "sha512-" + digest(readFileSync(join(project, archive)))
  ) {
    throw new Error("パッケージが package-lock.json と一致しません。");
  }
  return current;
}

function updateFiles(project) {
  const previous = JSON.parse(read(join(project, checksums)));
  const next = hashes(source);
  const changes = [];
  for (const file of managed) {
    const path = join(project, file);
    const local = existsSync(path) ? digest(readFileSync(path)) : null;
    if (local === next[file] || previous[file] === next[file]) continue;
    if (local !== (previous[file] ?? null))
      throw new Error(
        file + " にローカルの変更があります。変更内容を確認してください。",
      );
    changes.push([file, readFileSync(join(source, file))]);
  }
  commit(project, [...changes, [checksums, json(next)]]);
  console.log("Skills・CI の更新: " + changes.length + " 件");
}

export function manage(project, command, input) {
  if (!existsSync(join(project, checksums)))
    throw new Error(
      "aiquis init で生成したパッケージ対応プロジェクトのルートで実行してください。",
    );
  const guard = join(project, ".aiquis/operation");
  if (!lstatSync(dirname(guard)).isDirectory())
    throw new Error(".aiquis の場所を確認してください。");
  mkdirSync(guard);
  try {
    if (command === "update") {
      if (input === "kit") return installKit(project);
      if (input) throw new Error("使い方: aiquis update [kit]");
      return updateFiles(project);
    }
    configureModule(project, command, input);
  } finally {
    rmSync(guard, { recursive: true });
  }
}

function configureModule(project, command, input) {
  const name = input === "sales" ? "sales-erp" : input;
  if (!["sales-erp", "user-management", "inventory"].includes(name))
    throw new Error("対象は user-management、sales-erp、inventory です。");
  const file = join(project, registry);
  const content = read(file);
  const specifier = "@aiquis/kit/" + name;
  const local = "../../../modules/" + name + "/index.ts";
  const imports = [
    ...content.matchAll(
      /^(?:export|import)\s+[^;]+?\s+from\s+["']([^"']+)["']/gm,
    ),
  ];
  const active = imports.find((match) => match[1] === specifier);
  const ejected = imports.some((match) => match[1] === local);
  verifyKit(project, JSON.parse(read(join(project, "package-lock.json"))));
  if (command === "add") {
    if (active || ejected) return console.log(name + " は導入済みです。");
    if (name !== "inventory" || !content.includes("export const extensions"))
      throw new Error("apps/api/src/modules.ts の構成を確認してください。");
    const wired =
      'import { inventory } from "@aiquis/kit/inventory";\n' +
      content +
      '\nextensions.route("/", inventory);\n';
    commit(project, [[registry, wired]]);
    return console.log("inventory の在庫照合APIを追加しました。");
  }
  if (ejected) return console.log(name + " は取り出し済みです。");
  if (!active)
    throw new Error("先に aiquis add " + name + " を実行してください。");
  const wired = content.replace(active[0], active[0].replace(specifier, local));
  eject(project, name, wired);
}

function eject(project, name, wired) {
  const dir = join(project, "modules");
  mkdirSync(dir, { recursive: true });
  if (!lstatSync(dir).isDirectory())
    throw new Error("modules の場所を確認してください。");
  const target = join(dir, name);
  if (lstatSync(target, { throwIfNoEntry: false }))
    throw new Error(target + " が既に存在します。");
  const temp = mkdtempSync(join(dir, ".aiquis-"));
  try {
    execFileSync("tar", [
      "-xzf",
      join(project, archive),
      "-C",
      temp,
      "package/" + name,
    ]);
    const extracted = join(temp, "package", name);
    if (!existsSync(join(extracted, "index.ts")))
      throw new Error("モジュールを取得できません。");
    renameSync(extracted, target);
    try {
      commit(project, [[registry, wired]]);
    } catch (error) {
      renameSync(target, extracted);
      throw error;
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  console.log("modules/" + name + "/ に取り出し、APIの参照を切り替えました。");
}
