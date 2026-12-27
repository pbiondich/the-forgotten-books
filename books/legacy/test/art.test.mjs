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
  assert.equal(packets.length, 21);
  const layouts = JSON.parse(read("packets", "layouts.json"));
  const asked = [];
  for (const name of packets) {
    const files = readdirSync(join(art, "packets", name));
    assert.ok(files.includes("sheet.png") && files.includes("prompts.md"), name);
    const words = read("packets", name, "prompts.md");
    for (const single of files.filter((f) => /^(upload|style|start|originals)/.test(f) && f !== "style-figures.png")) assert.ok(words.includes(`\`${single}\``), `${name}: ${single}`);
    const returns = [...words.matchAll(/Save as `returns\/([^`]+)`/g)].map((m) => m[1]);
    assert.ok(returns.length > 0 && returns.every((r) => r.startsWith(name.slice(0, 2)) && r.endsWith(".png")), name);
    assert.equal((words.match(/^```/gm) ?? []).length, 2 * returns.length, name);
    asked.push(...returns.map((r) => r.slice(0, -4)));
  }
  asked.push("01-1-standing");                                          // approved already, so nobody is asked for it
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
  for (const [p, words] of blocks) {
    // every figure is an edit of a finished one, apart from these, which have no relative in Landor
    const drawn = /^You are drawing/.test(words);
    if (drawn) assert.ok(/^(10|11|14|15|16|18)-/.test(p), `${p} should start from a finished figure`);
    if (/^Edit this picture/.test(words)) assert.match(words, /Keep exactly: the size and place of every figure; the size of the square pixels;[\s\S]*do not smooth the pixels\./, p);
    if (/hero|armour|stadium/.test(p) && !drawn) assert.match(words, /the mouth: one short flat line, not a smile/, p);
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

test("the figures in the game are the returns, dot for dot", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "art_intake.py"), "--adopt", "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const index = JSON.parse(readFileSync(join(book, "web", "art", "figures.json"), "utf8"));
  for (const view of ["side", "front", "back"]) assert.ok(index.figures[`hero-${view}-standing`], view);
});

test("every sheet named in a packet's words is there", () => {
  for (const name of packets) for (const [, file] of read("packets", name, "prompts.md").matchAll(/`((?:\.\.\/)?[\w/-]+\.png)`/g)) {
    if (!file.startsWith("returns/")) assert.ok(existsSync(join(art, "packets", name, file)), `${name}: ${file}`);
  }
});
