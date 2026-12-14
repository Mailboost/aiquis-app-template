#!/usr/bin/env node
import { initializeKit, manage } from "./kit.mjs";
import { randomBytes } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";

const starter = resolve(import.meta.dirname, "..");
const usage = [
  "aiquis init [プロジェクト名]  (既定: my-app)",
  "aiquis add inventory",
  "aiquis eject <user-management|sales-erp|inventory>",
  "aiquis update [kit]",
].join("\n");

function generate(dir, name) {
  // Copy only the starter, never the CLI, local configuration or build outputs.
  const excluded = new Set(["node_modules", "dist", "cache", ".git", ".npmrc"]);
  for (const entry of [
    "apps",
    "docs",
    ".agents/skills",
    ".github/workflows",
    ".env.example",
    ".node-version",
    ".oxlintrc.json",
    "compose.yaml",
  ]) {
    cpSync(join(starter, entry), join(dir, entry), {
      recursive: true,
      filter(path) {
        const file = basename(path);
        return (
          !excluded.has(file) &&
          !file.startsWith(".aiquis-") &&
          !file.endsWith(".tsbuildinfo") &&
          (!file.startsWith(".env") || file === ".env.example") &&
          !lstatSync(path).isSymbolicLink()
        );
      },
    });
  }

  // npm converts .gitignore to .npmignore when extracting a repository tarball.
  for (const folder of ["", "docs"]) {
    const source = join(starter, folder);
    const ignore = existsSync(join(source, ".gitignore"))
      ? ".gitignore"
      : ".npmignore";
    cpSync(join(source, ignore), join(dir, folder, ".gitignore"));
    rmSync(join(dir, folder, ".npmignore"), { force: true });
  }

  const read = (file) => readFileSync(join(starter, file), "utf8");
  const writeJson = (file, data) =>
    writeFileSync(join(dir, file), JSON.stringify(data, null, 2) + "\n");
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  for (const metadata of [pkg, lock.packages[""]]) {
    metadata.name = name;
    metadata.workspaces = ["apps/*"];
    delete metadata.bin;
  }
  pkg.scripts.lint = "oxlint apps modules";
  lock.name = name;
  writeJson("package.json", pkg);
  writeJson("package-lock.json", lock);
  initializeKit(dir);
  const readme = read("README.md")
    .replace(/## プロジェクトを作成する[\s\S]*?(?=## AIQUIS IdPで起動する)/, "")
    .replace(/^aiquis-app-template\/$/m, name + "/")
    .replace("# aiquis-app-template\n", "# " + name + "\n");
  writeFileSync(join(dir, "README.md"), readme);

  const env = read(".env.example").replace(
    /^SESSION_SECRET=$/m,
    "SESSION_SECRET=" + randomBytes(32).toString("hex"),
  );
  writeFileSync(join(dir, ".env"), env, { mode: 0o600 });
}

function init(name = "my-app") {
  if (!/^[a-z0-9][a-z0-9_-]{0,213}$/.test(name) || name === "node_modules") {
    throw new Error(
      "プロジェクト名は英小文字か数字で始め、英小文字・数字・ハイフン・下線を使ってください。",
    );
  }
  const target = resolve(name);
  if (lstatSync(target, { throwIfNoEntry: false }))
    throw new Error(name + " は既に存在します。別の名前を指定してください。");
  const temp = mkdtempSync(resolve(".aiquis-"));
  try {
    generate(temp, name);
    renameSync(temp, target);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  console.log(
    [
      name + "/ に user-management と sales-erp を作成しました。",
      "AIQUIS IdP に http://127.0.0.1:5173/api/auth/callback を登録し、",
      ".env の OIDC_ISSUER、OIDC_CLIENT_ID、OIDC_CLIENT_SECRET を設定してください。",
      "",
      "  cd " + name,
      "  npm ci",
      "  docker compose up -d --wait db",
      "  npm run db:generate",
      "  npm run db:deploy",
      "  npm run dev",
    ].join("\n"),
  );
}

const args = process.argv.slice(2);
if (args[0] === "module" && args[1] === "eject") args.shift();
const [command, name, ...extra] = args;
try {
  if (command === "--help" || name === "--help") {
    console.log(usage);
  } else if (extra.length === 0 && command === "init") {
    init(name);
  } else if (
    extra.length === 0 &&
    ["add", "eject", "update"].includes(command)
  ) {
    manage(process.cwd(), command, name);
  } else {
    throw new Error(usage);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
