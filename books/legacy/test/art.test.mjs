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
    assert.ok(files.includes("sheet.png") && files.includes("prompts.md"), name);
    const words = read("packets", name, "prompts.md");
    for (const single of files.filter((f) => /^(upload|style|start|originals)/.test(f) && f !== "style-figures.png")) assert.ok(words.includes(`\`${single}\``), `${name}: ${single}`);
    const returns = [...words.matchAll(/Save as `returns\/([^`]+)`/g)].map((m) => m[1]);
    if (/pipeline: (entry )?`/.test(words) && !returns.length) continue;     // 03 and 04 only point to sprites/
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
  for (const [p, words] of blocks) {
    // every figure is an edit of a finished one, apart from these, which have no relative in Landor
    const drawn = /^You are drawing/.test(words);
    if (drawn) assert.ok(/^(10|11|14|15|16|18)-/.test(p), `${p} should start from a finished figure`);
    if (/^Edit this picture/.test(words)) assert.match(words, /Keep exactly: the size and place of every figure; the size of the square pixels;[\s\S]*do not smooth the pixels\./, p);
    if (/hero/.test(p) && !drawn) assert.match(words, /the mouth: one short flat line, not a smile/, p);
    assert.doesNotMatch(words, /left wrist|leather scroll|pairs of columns/, p);
    if (/Wizards’ Compendium,|open Compendium/.test(words)) assert.match(words, /third image|bound into it/, p);
  }
  // one list of questions for Paul, and only one
  assert.match(read("packets", "README.md"), /## What is yours to decide\n[\s\S]*\n1\. /);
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

test("the cast in the sprite pipeline is complete, and each can be traced to the original's picture", () => {
  const sprites = join(book, "..", "..", "sprites");
  const cast = JSON.parse(readFileSync(join(sprites, "manifests", "characters.json"), "utf8"));
  const known = new Set(pieces.map((a) => a.id));
  assert.equal(new Set(cast.map((c) => c.id)).size, cast.length);
  for (const c of cast) {
    for (const field of ["id", "name", "identity", "head_hair", "torso", "legs_feet"]) assert.ok(c[field]?.length > 2, `${c.id}: ${field}`);
    assert.ok(c.pose.side && c.pose.front_and_back && c.exclusions.length && c.post_process, c.id);
    for (const a of c.asymmetry) assert.ok(/^(left|right)$/.test(a.anatomical_side) && a.item && a.location && a.opposite_side_note, c.id);
    for (const id of [c.original, ...(c.original_also ?? [])]) assert.ok(known.has(id), `${c.id}: ${id}`);
    assert.ok(existsSync(join(sprites, "master", `${c.master}.png`)), `${c.id}: ${c.master}`);
    if (/^(hero|trainee)_/.test(c.id)) assert.match(c.identity, /The mouth: one short flat line, not a smile/, c.id);
  }
  for (const look of ["studded_hide", "ring_mail", "double_mail", "plated_mail", "mythan_plate"]) assert.ok(cast.some((c) => c.id === `hero_${look}`), look);
  // the hero is the master itself, before and after the pipeline
  const run = spawnSync("python3", ["-c", "import sys; from PIL import Image; a, b, c = (Image.open(p).convert('RGB') for p in sys.argv[1:]); assert a.tobytes() == b.tobytes() == c.tobytes()",
    join(sprites, "master", "master_reference.png"), join(sprites, "out_6x", "hero.png"), join(art, "returns", "01-1-standing.png")], { encoding: "utf8" });
  if (pillow) assert.equal(run.status, 0, run.stderr);
});

test("the figures in the game are sprites/out_1x and the returns, dot for dot", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "art_intake.py"), "--adopt", "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const index = JSON.parse(readFileSync(join(book, "web", "art", "figures.json"), "utf8"));
  for (const view of ["side", "front", "back"]) assert.ok(index.figures[`hero-${view}-standing`], view);
});

test("every sheet named in a packet's words is there", () => {
  for (const name of packets) for (const [, file] of read("packets", name, "prompts.md").matchAll(/`((?:\.\.\/)?[\w/-]+\.png)`/g)) {
    const at = file.startsWith("sprites/") ? join(book, "..", "..", file) : join(art, "packets", name, file);
    if (!file.startsWith("returns/")) assert.ok(existsSync(at), `${name}: ${file}`);
  }
});
