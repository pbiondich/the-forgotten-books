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
  assert.equal(packets.length, 20);
  const layouts = JSON.parse(read("packets", "layouts.json"));
  const asked = [];
  for (const name of packets) {
    const files = readdirSync(join(art, "packets", name));
    assert.ok(files.includes("sheet.png") && files.some((f) => /^upload/.test(f)) && files.includes("prompts.md"), name);
    const words = read("packets", name, "prompts.md");
    for (const single of files.filter((f) => /^(upload|style)/.test(f))) assert.ok(words.includes(`\`${single}\``), `${name}: ${single}`);
    const returns = [...words.matchAll(/Save as `returns\/([^`]+)`/g)].map((m) => m[1]);
    assert.ok(returns.length > 0 && returns.every((r) => r.startsWith(name.slice(0, 2)) && r.endsWith(".png")), name);
    assert.equal((words.match(/^```/gm) ?? []).length, 2 * returns.length, name);
    asked.push(...returns.map((r) => r.slice(0, -4)));
  }
  assert.deepEqual(asked.sort(), Object.keys(layouts).sort(), "every return has a layout for the intake tool, and no layout is left over");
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

test("the packets say the same thing the same way", () => {
  const blocks = packets.flatMap((p) => [...read("packets", p, "prompts.md").matchAll(/```text\n([\s\S]*?)```/g)].map((m) => [p, m[1]]));
  const heads = "large-headed, as in the first image, the head about a third of the height";
  assert.equal(blocks.filter(([, words]) => words.includes(heads)).length, 3, "the hero, the keeper and the people of the story");
  for (const [p, words] of blocks) {
    assert.doesNotMatch(words, /left wrist|leather scroll|pairs of columns/, p);
    if (/Wizards’ Compendium,|open Compendium/.test(words)) assert.match(words, /third image|bound into it/, p);
  }
  // one list of questions for Paul, and only one
  assert.match(read("packets", "README.md"), /## What is yours to decide\n[\s\S]*\n10\. /);
  assert.doesNotMatch(readFileSync(join(book, "docs", "distinctives.md"), "utf8").split("## For Paul")[1], /^\d+\. /m);
});

const pillow = spawnSync("python3", ["-c", "import PIL"]).status === 0;
test("every packet can be cut: stand-ins in this book's colours, on the grounds that models really return", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "art_intake.py"), "--prove", "--small"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("the sheets are what the script makes, and its paint is not duller than the machine's", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "make_art_packets.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("every sheet named in a packet's words is there", () => {
  for (const name of packets) for (const [, file] of read("packets", name, "prompts.md").matchAll(/`((?:\.\.\/)?[\w/-]+\.png)`/g)) {
    // start-keepers.png is laid out by art_intake.py once a keeper is approved
    if (!file.startsWith("returns/") && file !== "start-keepers.png") assert.ok(existsSync(join(art, "packets", name, file)), `${name}: ${file}`);
  }
});
