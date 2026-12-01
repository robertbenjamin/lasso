// What lasso does to someone's own Herdr setup: it never touches their mods, and their
// shortcuts win over lasso's. Runs the real scripts on a throwaway config folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BIN = new URL("../bin/", import.meta.url).pathname;
const run = (script, app) =>
  execFileSync(join(BIN, script), {
    env: { ...process.env, HERDR_APP_HOME: app },
    encoding: "utf8",
  });

function write(path, text) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

test("share copies lib/ into lasso's mods and leaves your own mods alone", () => {
  const app = mkdtempSync(join(tmpdir(), "lasso-"));
  write(
    join(app, ".gitignore"),
    "/*\n!.gitignore\n!lib/\n!mods/\nmods/*\n!mods/ours/\nmods/*/lib/\n",
  );
  write(join(app, "lib/shared.js"), "export const x = 1;\n");
  write(join(app, "mods/ours/main.js"), 'import { x } from "./lib/shared.js";\n');
  write(join(app, "mods/yours/main.js"), 'import { y } from "./lib/own.js";\n');
  write(join(app, "mods/yours/lib/own.js"), "export const y = 2;\n");
  execFileSync("git", ["init", "-q", app]);

  execFileSync(join(BIN, "herdr-mods-sync"), ["share"], {
    env: { ...process.env, HERDR_APP_HOME: app },
  });

  assert.ok(existsSync(join(app, "mods/ours/lib/shared.js")));
  assert.equal(readFileSync(join(app, "mods/yours/lib/own.js"), "utf8"), "export const y = 2;\n");
  assert.ok(!existsSync(join(app, "mods/yours/lib/shared.js")));
});

test("lasso-keys adds lasso's free keys and keeps yours", () => {
  const app = mkdtempSync(join(tmpdir(), "lasso-"));
  copyFileSync(new URL("../lasso-keys.json", import.meta.url), join(app, "lasso-keys.json"));
  write(
    join(app, "keys.json"),
    JSON.stringify({ global: { "cmd-k": "my.palette" }, terminal: { a: "b" } }),
  );

  const said = run("lasso-keys", app);
  const keys = JSON.parse(readFileSync(join(app, "keys.json"), "utf8"));

  assert.equal(keys.global["cmd-k"], "my.palette");
  assert.equal(
    keys["layout:lasso"]["cmd-k"],
    undefined,
    "a global key of yours wins in lasso's layout too",
  );
  assert.equal(keys.global["cmd-shift-n"], "mod.open:new-work");
  assert.deepEqual(keys.terminal, { a: "b" });
  assert.match(said, /kept your cmd-k/);
  assert.equal(run("lasso-keys", app).includes("added"), false, "a second run adds nothing");
});
