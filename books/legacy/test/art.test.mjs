// Is every piece of the original's art described, and is every packet whole? Run with `npm test` in books/legacy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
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
  assert.deepEqual(packets.map((p) => p.slice(0, 2)), ["00", "02", "12", "13", "17", "19"], "only paintings and style; figures are in sprites/manifests");
  const layouts = JSON.parse(read("packets", "layouts.json"));
  const asked = [];
  for (const name of packets) {
    const files = readdirSync(join(art, "packets", name));
    assert.ok(files.includes("sheet.png") && files.includes("prompts.md"), name);
    const words = read("packets", name, "prompts.md");
    for (const single of files.filter((f) => /^(upload|style|start|originals)/.test(f))) assert.ok(words.includes(`\`${single}\``), `${name}: ${single}`);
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
  for (const [p, words] of blocks) {
    assert.doesNotMatch(words, /left wrist|leather scroll|pairs of columns/, p);
    if (/Wizards’ Compendium,|open Compendium/.test(words)) assert.match(words, /third image|bound into it/, p);
  }
  // one list of questions for Paul, and only one
  assert.match(read("packets", "README.md"), /## What is yours to decide\n[\s\S]*\n1\. /);
  assert.doesNotMatch(readFileSync(join(book, "docs", "distinctives.md"), "utf8").split("## For Paul")[1], /^\d+\. /m);
});

const pillow = spawnSync("python3", ["-c", "import PIL"]).status === 0;
test("the sheets are what the script makes, and its paint is not duller than the machine's", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "make_art_packets.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("the cast in the sprite pipeline is complete, and each can be traced to the original's picture", () => {
  const cast = manifest("characters");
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
  for (const look of ["studded_hide", "ring_mail", "double_mail", "plated_mail", "mythan_plate"]) {
    const entry = cast.find((c) => c.id === `hero_${look}`);
    assert.ok(entry?.asymmetry.some((a) => /gold band/.test(a.item) && a.anatomical_side === "right" && a.location === "wrist"), `${look}: the gold band`);
  }
  // the hero is the master itself, before and after the pipeline
  const run = spawnSync("python3", ["-c", "import sys; from PIL import Image; a, b, c = (Image.open(p).convert('RGB') for p in sys.argv[1:]); assert a.tobytes() == b.tobytes() == c.tobytes()",
    join(sprites, "master", "master_reference.png"), join(sprites, "out_6x", "hero.png"), join(art, "returns", "01-1-standing.png")], { encoding: "utf8" });
  if (pillow) assert.equal(run.status, 0, run.stderr);
});

const sprites = join(book, "..", "..", "sprites");
const manifest = (kind) => JSON.parse(readFileSync(join(sprites, "manifests", `${kind}.json`), "utf8"));

test("creatures, things and steps: every field is there, and every start exists", () => {
  const known = new Set(pieces.map((a) => a.id)), ids = new Set(manifest("characters").map((c) => c.id));
  for (const kind of ["creatures", "things"]) {
    const list = manifest(kind), here = new Set(list.map((e) => e.id));
    for (const e of list) {
      assert.ok(!ids.has(e.id), `${e.id} is there twice`);
      ids.add(e.id);
      for (const field of ["name", "what", "silhouette", "main_colour"]) assert.ok(e[field]?.length > 2, `${e.id}: ${field}`);
      assert.ok(e.exclusions.length && ["magenta", "green"].includes(e.chroma_key), e.id);
      assert.ok(kind === "things" ? ["centre", "floor"].includes(e.anchor) : ["upright", "large", "wide"].includes(e.size_class) && e.stance, e.id);
      for (const id of [e.original, ...(e.original_also ?? [])].filter(Boolean)) assert.ok(known.has(id), `${e.id}: ${id}`);
      if (kind === "creatures") assert.ok(e.original, e.id);
      // one start and only one; "manner" is for what has nothing near, and says how it becomes its own master
      assert.equal([e.master, e.manner, e.edit_of].filter(Boolean).length, 1, e.id);
      if (e.edit_of) assert.ok(here.has(e.edit_of) && e.chroma_key === "magenta", e.id);
      else assert.ok(existsSync(join(sprites, "master", `${e.master ?? e.manner}.png`)), e.id);
      if (e.manner) assert.match(e.note, /master|a pair/, e.id);
    }
  }
  assert.equal(manifest("creatures").filter((e) => /^(dungeon-)?creature-/.test(e.original)).length, pieces.filter((a) => /^(dungeon-)?creature-/.test(a.id)).length);
  const steps = manifest("steps");
  assert.deepEqual(steps.map((s) => s.id), ["step_near", "step_pass", "step_far"]);
  for (const s of steps) {
    for (const who of s.applies_to) assert.ok(who === "hero" || ids.has(who), who);
    assert.ok(s.what && s.keep && s.change.side && s.change.front && s.change.back, s.id);
  }
});

test("every figure of the original is in one manifest, or a painting, or made by the game", () => {
  const kinds = Object.fromEntries(JSON.parse(read("descriptions", "index.json")).art.map((a) => [a.id, a.kind]));
  // one picture of the original may show several things: the board has two buckets, the ship three sails
  const where = {};
  for (const kind of ["characters", "creatures", "things"]) for (const e of manifest(kind)) {
    for (const id of [e.original, ...(e.original_also ?? [])].filter(Boolean)) (where[id] ??= new Set()).add(kind);
  }
  const byTheGame = {
    "hero-invisible": "the hero in one flat grey", "letters": "the game’s own lettering",
    "title-flag": "part of the title", "stones-of-wisdom-title": "lettering",
  };
  for (const { id } of pieces) {
    const manifests = where[id]?.size ?? 0;
    assert.ok(manifests <= 1, `${id} is in ${[...(where[id] ?? [])]}`);
    if (["figure", "interface"].includes(kinds[id])) assert.equal(manifests + (id in byTheGame ? 1 : 0), 1, `${id} is in no manifest, or in one and on the list`);
  }
  for (const a of pieces.filter((p) => /^(dungeon-)?creature-|^stuffed-head|^card-|^raft-|^pegasus-flying|^strange-plant|^compendium$/.test(p.id))) assert.ok(where[a.id], a.id);
});

test("what the pipeline starts from is what the tool makes", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "make_sprite_inputs.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("the generator makes every kind through either provider, without a network and without a key", () => {
  const run = spawnSync("python3", ["-B", join(book, "test", "generator_check.py")], { cwd: sprites, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test("a sheet that is already right comes back from the normaliser unchanged, in every mode", { skip: !pillow && "Pillow is not installed" }, () => {
  const work = mkdtempSync(join(tmpdir(), "sprites-"));
  try {
    const raw = join(work, "raw"), done = join(work, "out_6x");
    mkdirSync(raw), mkdirSync(done);
    const same = (a, b, key) => spawnSync("python3", ["-c", `
import sys
from PIL import Image
a, b = (Image.open(p).convert("RGB") for p in sys.argv[1:3])
if sys.argv[3] == "green":
    a.putdata([(255, 0, 255) if p == (0, 255, 0) else p for p in a.getdata()])
assert a.tobytes() == b.tobytes()`, a, b, key], { encoding: "utf8" });
    const master = (name) => join(sprites, "master", `${name}.png`);
    copyFileSync(join(sprites, "out_6x", "hero.png"), join(done, "hero.png"));
    // kind, id, the sheet that is sent in: one view on the floor, in the middle of the sheet, on green, and a step
    const cases = [
      ["characters", "guard", master("master_reference")],
      ["steps", "hero__step_near", master("master_reference")],
      ["creatures", "eaton_warrior", master("creature_knight")],
      ["creatures", "giant_slug", master("creature_mound_green"), "green"],
      ["things", "key_iron", master("thing_key")],
      ["things", "coin_amethyst", master("thing_medallion_green"), "green"],
      ["things", "raft_sail_full", master("thing_ship")],
    ];
    for (const [, id, from] of cases) copyFileSync(from, join(raw, `${id}_c1.png`));
    for (const kind of ["characters", "steps", "creatures", "things"]) {
      const run = spawnSync("python3", ["-B", join("scripts", "normalize_batch.py"), "--kind", kind, "--raw-dir", raw, "--done-dir", done, "--small-dir", join(work, "out_1x"), "--qa-dir", join(work, "qa")],
        { cwd: sprites, encoding: "utf8" });
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, new RegExp(`^${cases.filter((c) => c[0] === kind).length} candidates, 0 to look at again$`, "m"), run.stdout);
    }
    for (const [, id, from, key] of cases) {
      const run = same(from, join(done, `${id}.png`), key ?? "magenta");
      assert.equal(run.status, 0, `${id}: ${run.stderr}`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test("the figures in the game are sprites/out_1x, dot for dot", { skip: !pillow && "Pillow is not installed" }, () => {
  const run = spawnSync("python3", ["-B", join(book, "tools", "art_intake.py"), "--adopt", "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const index = JSON.parse(readFileSync(join(book, "web", "art", "figures.json"), "utf8"));
  for (const look of ["hero", "hero-studded-hide", "hero-ring-mail", "hero-double-mail", "hero-plated-mail", "hero-mythan-plate"]) {
    for (const view of ["side", "front", "back"]) assert.ok(index.figures[`${look}-${view}-standing`], `${look}, ${view}`);
  }
});

test("every sheet named in a packet's words is there", () => {
  for (const name of packets) for (const [, file] of read("packets", name, "prompts.md").matchAll(/`((?:\.\.\/)?[\w/-]+\.png)`/g)) {
    const at = file.startsWith("sprites/") ? join(book, "..", "..", file) : join(art, "packets", name, file);
    if (!file.startsWith("returns/")) assert.ok(existsSync(at), `${name}: ${file}`);
  }
});
