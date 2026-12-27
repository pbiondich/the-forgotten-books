// Is every piece of the original's art described, and is every packet whole? Run with `npm test` in books/legacy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const book = join(dirname(fileURLToPath(import.meta.url)), "..");
const art = join(book, "sources", "art");
const pieces = JSON.parse(readFileSync(join(book, "data", "pictures", "index.json"), "utf8")).art;
const read = (...path) => readFileSync(join(art, ...path), "utf8");
const packets = readdirSync(join(art, "packets")).filter((name) => /^\d\d-/.test(name)).sort();

test("every picture of the original has one description, with all its parts", () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "make_art_index.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("the list of descriptions names every picture, and its anchors exist", () => {
  const list = JSON.parse(read("descriptions", "index.json"));
  assert.deepEqual(list.art.map((a) => a.id), pieces.map((a) => a.id));
  for (const a of list.art) {
    assert.ok(list.kinds[a.kind], a.id);
    assert.ok(read("descriptions", a.file).includes(`### ${a.id}\n`), a.id);
  }
});

test("every packet has its sheets and its words, and the words name every sheet", () => {
  assert.equal(packets.length, 18);
  for (const name of packets) {
    const files = readdirSync(join(art, "packets", name));
    assert.ok(files.includes("sheet.png") && files.includes("upload.png") && files.includes("prompts.md"), name);
    const words = read("packets", name, "prompts.md");
    for (const single of files.filter((f) => /^upload-/.test(f))) assert.ok(words.includes(`\`${single}\``), `${name}: ${single}`);
    const returns = [...words.matchAll(/Save as `returns\/([^`]+)`/g)].map((m) => m[1]);
    assert.ok(returns.length > 0 && returns.every((r) => r.startsWith(name.slice(0, 2)) && r.endsWith(".png")), name);
    assert.equal((words.match(/^```/gm) ?? []).length, 2 * returns.length, name);
  }
});

test("what Paul reads keeps the style: curly quotes, one-character dots, no em-dashes", () => {
  const texts = ["NOTES.md", "packets/README.md", ...packets.map((p) => `packets/${p}/prompts.md`),
    ...readdirSync(join(art, "descriptions")).filter((f) => f.endsWith(".md")).map((f) => `descriptions/${f}`)]
    .map((f) => [f, read(f)]).concat([["distinctives.md", readFileSync(join(book, "docs", "distinctives.md"), "utf8")]]);
  for (const [file, text] of texts) {
    const prose = text.replace(/```(?!text)[^\n]*\n[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    assert.doesNotMatch(prose, /["']|\.\.\.|—/, file);
  }
});

test("the sheets are what the script makes", { skip: spawnSync("python3", ["-c", "import PIL"]).status !== 0 && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "make_art_packets.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("every sheet named in a packet's words is there", () => {
  for (const name of packets) for (const [, file] of read("packets", name, "prompts.md").matchAll(/`((?:\.\.\/)?[\w/-]+\.png)`/g)) {
    if (!file.startsWith("returns/")) assert.ok(existsSync(join(art, "packets", name, file)), `${name}: ${file}`);
  }
});
