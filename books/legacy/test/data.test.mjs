// Is the data whole? Run with `npm test` in books/legacy. Nothing here needs research/ except the last test, which rebuilds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const book = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = join(book, "data");
const json = (path) => JSON.parse(readFileSync(join(data, path), "utf8"));
const walk = (dir) => readdirSync(join(data, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const cells = (rows) => rows.map((r) => Buffer.from(r, "hex"));

const index = json("maps/index.json").maps;
const maps = new Map(index.map((m) => [m.id, json(m.path)]));
const meanings = json("maps/meanings.json").kinds;
const tileSets = json("pictures/tiles.json").sets;
const pictures = json("pictures/index.json");
const sounds = json("sounds.json");
const start = json("start.json");
const table = (name) => json(`tables/${name}.json`);
const listings = new Map(readdirSync(join(data, "listings")).map((f) => [f.slice(0, 3), new Map(readFileSync(join(data, "listings", f), "utf8").trimEnd().split("\n").map((l) => [Number(l.match(/^\d+/)[0]), l.replace(/^\d+ /, "")]))]));
const of = (kind) => [...maps.values()].filter((m) => m.kind === kind);
const grids = (m) => (m.rows ? [m.rows] : m.levels.map((l) => l.rows)).concat((m.buildings ?? []).flatMap((b) => b.parts.map((p) => p.rows)));
const inRanges = (ranges, code) => ranges.some(([a, b]) => code >= a && code <= b);
const allJson = walk(".").filter((f) => f.endsWith(".json"));

test("every map is there, with the size it says", () => {
  const count = (kind) => of(kind).length;
  assert.deepEqual([count("overworld"), count("town"), count("castle"), count("fortress"), count("dungeon"), count("museum")], [3, 12, 2, 2, 3, 1]);
  const size = { overworld: [128, 128], town: [80, 40], castle: [90, 91], fortress: [112, 73], dungeon: [16, 16], museum: [24, 32] };
  for (const [id, m] of maps) {
    assert.deepEqual([m.width, m.height], size[m.kind], id);
    for (const rows of m.rows ? [m.rows] : m.levels.map((l) => l.rows)) {
      assert.equal(rows.length, m.height, id);
      for (const row of rows) assert.match(row, new RegExp(`^[0-9a-f]{${2 * m.width}}$`), id);
    }
    if (m.kind === "dungeon") assert.deepEqual(m.levels.map((l) => l.level), [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

test("every map file is in the index", () => {
  assert.deepEqual(index.map((m) => join("maps", m.id + ".json")).sort(), walk("maps").filter((f) => !/(index|meanings|expansion)\.json$/.test(f)).sort());
});

test("overworld cells and classes follow from the original's squares", () => {
  const macros = json("maps/expansion.json").macros;
  for (const m of of("overworld")) {
    const rows = cells(m.rows);
    const big = m.macro.map((r) => Buffer.from(r, "hex"));
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) assert.equal(rows[y][x], macros[big[y >> 1][x >> 1]][2 * (y & 1) + (x & 1)], `${m.id} ${x},${y}`);
    const at = (x, y) => (x < 128 && y < 128 ? rows[y][x] : 37);
    m.terrain.forEach((line, y) => [...line].forEach((digit, x) => {
      const four = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)];
      const n = (a, b) => four.filter((c) => c >= a && c <= b).length;
      let k = 0;
      if (n(95, 95) > 1) k = 1;
      if (n(93, 94) > 1) k = 2;
      if (n(147, 158) > 1) k = 3;
      if (n(120, 137) > 1) k = 4;
      if (n(104, 119) > 0) k = 5;
      if (n(102, 103) > 0) k = 6;
      if (n(37, 52) > 0 || n(37, 60) > 1) k = 7;
      const place = [159, 163, 167, 171, 175, 179].indexOf(four[0]);
      if (place >= 0) k = 8 + place;
      assert.equal(parseInt(digit, 16), k, `${m.id} ${x + 64},${y + 64}`);
    }));
  }
});

test("every place on an overworld leads to a map that exists, and every town is on one", () => {
  const towns = new Set();
  for (const m of of("overworld")) {
    for (const p of m.places) {
      assert.ok(maps.has(p.map), `${m.id}: ${p.map}`);
      assert.equal(parseInt(m.terrain[p.y - 64][p.x - 64], 16), p.class, `${m.id} ${p.x},${p.y}`);
      if (p.class === 8) towns.add(p.town), assert.equal(maps.get(p.map).number, p.town);
    }
  }
  assert.equal(towns.size, 12);
});

test("every code in a map has a meaning or is listed as having none", () => {
  for (const m of maps.values()) {
    const sheet = meanings[m.meaning];
    assert.ok(sheet, m.id);
    const none = new Set(sheet.withoutMeaning);
    const floor = sheet.stopsYou?.[0][0] ?? 0;
    for (const rows of grids(m)) for (const row of cells(rows)) for (const code of row) {
      if (m.kind === "overworld") { assert.ok(code >= 37 && code <= 182, `${m.id} ${code}`); continue; }
      const known = inRanges(sheet.codes.flatMap((c) => c.codes), code) || none.has(code) || (m.kind === "town" && code < floor);
      assert.ok(known, `${m.id}: code ${code}`);
    }
  }
});

test("every tile a map draws has a picture and a name, or says that it has none", () => {
  let unsure = 0;
  for (const m of maps.values()) {
    if (m.kind === "dungeon" || m.kind === "museum") continue;
    const tiles = new Map(tileSets[m.tileSet].tiles.map((t) => [t.tile, t]));
    const { draw } = meanings[m.meaning];
    for (const rows of grids(m)) for (const row of cells(rows)) for (const code of row) {
      const tile = Array.isArray(draw) ? draw[code] : code;
      const t = tiles.get(tile);
      assert.ok(t, `${m.id}: code ${code} is drawn as tile ${tile}`);
      assert.ok(t.maps.includes(m.id), `${m.id}: tile ${tile}`);
    }
  }
  for (const set of Object.values(tileSets)) for (const t of set.tiles) {
    assert.ok(existsSync(join(data, "pictures", t.large)), t.large);
    if (t.unsure) unsure++;
    else assert.ok(t.partOf || t.ground || t.madeBy, `${set.file} tile ${t.tile}`);
  }
  assert.ok(unsure <= 1, `${unsure} tiles without a name`);
});

test("you can stand where a place puts you, and its people, chests and doors are where they should be", () => {
  for (const m of maps.values()) {
    if (!["town", "castle", "fortress"].includes(m.kind)) continue;
    const rows = cells(m.rows);
    const { stopsYou, draw } = meanings[m.meaning];
    for (const p of m.entry ? [m.entry] : m.arrive) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) assert.ok(!inRanges(stopsYou, rows[p.y + dy][p.x + dx]), `${m.id} ${p.x},${p.y}`);
    m.people.forEach((p) => p && assert.ok(p[0] < m.width && p[1] < m.height, m.id));
    for (const c of m.chests ?? []) assert.equal(rows[c.y][c.x], 153, `${m.id} chest ${c.number}`);
    for (const d of m.doors ?? []) assert.ok(m.buildings[d.building], `${m.id} door ${d.x},${d.y}`);
    for (const p of (m.buildings ?? []).flatMap((b) => b.parts)) {
      assert.ok(p.x + p.width <= m.width && p.y + p.rows.length <= m.height, m.id);
      p.rows.forEach((r) => assert.equal(r.length, 2 * p.width, m.id));
    }
    assert.ok(Array.isArray(draw) && draw.length === 256);
  }
  const holds = table("chests").holds;
  const placed = [...of("castle")].flatMap((m) => m.chests);
  assert.deepEqual(placed.map((c) => c.number).sort((a, b) => a - b), holds.map((h) => h.number));
  for (const c of placed) assert.equal(c.holds, holds[c.number].holds);
});

test("every service of the towns table stands in the town's houses, and no other", () => {
  const codes = Object.fromEntries(table("services").services.map((s) => [s.code, s.name]));
  assert.equal(Object.keys(codes).length, 15);
  for (const t of table("towns").towns) {
    const m = maps.get(t.map);
    assert.equal(m.name, t.name);
    const inside = new Set(m.buildings.flatMap((b) => b.parts.flatMap((p) => cells(p.rows).flatMap((r) => [...r]))));
    assert.equal(t.houses.length, Object.keys(codes).filter((c) => inside.has(Number(c))).length, t.name);
  }
});

test("the museum's exhibits stand where the map has them", () => {
  const m = maps.get("museum");
  const rows = cells(m.rows);
  assert.equal(m.exhibits.length, 16);
  for (const e of m.exhibits) assert.equal(rows[e.at[1]][e.at[0]], 224 + e.number, `exhibit ${e.number}`);
  for (const [x, y] of m.doorsOutside.at) assert.equal(rows[y][x], 115);
});

test("the dungeons' treasures lie in chests", () => {
  for (const m of of("dungeon")) for (const t of m.treasure ?? []) if (Number.isInteger(t.x)) assert.equal(cells(m.levels[t.level - 1].rows)[t.y][t.x], 14, `${m.id} ${t.gives}`);
});

test("every text has a key of its own and is said by a line that exists", () => {
  const keys = new Set();
  const once = (k) => { assert.ok(!keys.has(k), `twice: ${k}`); keys.add(k); };
  const programs = json("text/programs.json").texts;
  assert.ok(programs.length > 1100);
  for (const t of programs) {
    once(t.key);
    const [, file, line] = t.key.match(/^([0-9A-F]{3}):(\d+)/);
    assert.ok(listings.get(file)?.get(Number(line))?.includes(t.source.split(":PRINT")[0]), t.key);
    assert.ok(t.text.trim(), t.key);
  }
  for (const t of programs) if (t.passage) assert.ok(keys.has(t.passage), t.key);
  for (const t of json("text/machine.json").texts) once(t.key), assert.ok(t.text.trim(), t.key);
  for (const t of json("text/names.json").texts) once(t.key), assert.ok(t.text.trim(), t.key);
  const long = json("text/messages.json").messages;
  assert.equal(long.length, 77);
  long.forEach((t, i) => { once(t.key); assert.equal(t.record, i); assert.ok(t.text ?? t.pages.length, t.key); });
});

test("no word in quotes in the listings is missing from the texts", () => {
  const said = new Map();
  for (const t of json("text/programs.json").texts) { const at = t.key.split(".")[0]; said.set(at, (said.get(at) ?? "") + "\n" + t.source); }
  const drawing = new Set(["177:24040"]); // the letters there are pieces of a picture
  const compared = /[=<>]"[^"]*"\)/g; // A$="DE" inside a sum is a question, not a text
  for (const [file, lines] of listings) for (const [n, source] of lines) {
    if (/^ *REM/.test(source) || drawing.has(`${file}:${n}`)) continue;
    for (const [, words] of source.replace(compared, ")").matchAll(/"([^"]*)"?/g)) {
      if (/[A-Z]{2}/.test(words.replace(/\\x[0-9A-F]{2}/g, " "))) assert.ok(said.get(`${file}:${n}`)?.includes(words), `${file}:${n} ${words}`);
    }
  }
});

test("Paul's five decisions are in the data, each with the original beside it", () => {
  const text = allJson.map((f) => readFileSync(join(data, f), "utf8")).join("\n");
  for (const id of ["bank_interest_cap", "town_exit_theft_condition", "exhibit_unused_message", "fortune_text", "pegasus_outbound_landing_message"]) assert.ok(text.includes(`"decision": "${id}"`), id);
  const fortune = json("text/messages.json").messages.filter((m) => m.decision === "fortune_text");
  assert.equal(fortune.length, 1);
  assert.match(fortune[0].text, /^YOU MUST USE EACH MUSEUM\nDISPLAY TO ITS FULLEST\.$/);
  assert.match(fortune[0].cartridgeText, /WINGED HORSE/);
});

test("the tables are whole", () => {
  const creatures = table("creatures").creatures;
  const art = new Set(pictures.art.map((a) => a.id));
  assert.equal(creatures.length, 32);
  assert.equal(table("dungeon-creatures").creatures.length, 12);
  for (const c of [...creatures, ...table("dungeon-creatures").creatures]) assert.ok(art.has(c.picture), c.picture);
  for (const t of table("terrain").classes) for (const c of t.creatures) assert.equal(creatures[c.number].name, c.name);
  const homes = new Set(table("terrain").classes.flatMap((t) => t.creatures.map((c) => c.number)));
  assert.deepEqual(creatures.filter((c) => !homes.has(c.number)).map((c) => c.number), [0, 1, 2]);
  assert.equal(table("equipment").kinds.length, 14);
  for (const k of table("equipment").kinds.slice(1)) assert.ok(k.price.every((p, i) => i === 0 || p > k.price[i - 1]), k.name);
  assert.equal(table("items").items.length, 30);
  assert.deepEqual(table("levels").levels.map((l) => l.hitPoints), [200, 300, 500, 800, 1200, 1600, 2200, 2900, 3700, 4600]);
  assert.equal(table("commands").commands.length, 19);
  assert.equal(new Set(table("commands").commands.map((c) => c.key)).size, 19);
  assert.equal(table("gaming").training.engine.levels.length, 8);
});

test("the new character is complete and as the original starts one", () => {
  const v = Object.fromEntries(start.variables.map((x) => [x.name, x.value]));
  assert.deepEqual([v.HP, v.FO, v.GD, v.LV, v.AG, v.ZT, v.KA, v.EN, v.SM, v.WN, v.WT, v.AN, v.AT], [200, 40, 20, 1, 15, 15, 15, 15, 15, 99, 0, 5, 9]);
  for (const x of start.variables) assert.ok(x.means, x.name);
  assert.equal(start["ST%"].length, 38);
  assert.equal(start["EX%"].length, 17);
  for (const a of start.arrays) if (a.values) assert.equal(a.values.length, a.size.reduce((p, n) => p * n, 1), a.name);
  const have = start.arrays.find((a) => a.name === "PI%").values;
  table("items").items.forEach((i) => i.number && assert.equal(i.start, have[i.number], i.name));
  const letters = new Set([...listings.values()].flatMap((l) => [...l.values()]).join("\n").replace(/"[^"\n]*"?/g, "").match(/ST%\(\d+\)/g));
  for (const s of letters) assert.ok(start["ST%"][Number(s.match(/\d+/)[0])]?.means, s);
});

test("every picture is there, as large as it says, in the machine's sixteen colours", () => {
  const png = (path) => {
    const b = readFileSync(join(data, "pictures", path));
    assert.equal(b.toString("latin1", 1, 4), "PNG", path);
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), palette: b.indexOf("PLTE") > 0 };
  };
  const ids = new Set();
  assert.ok(pictures.art.length >= 320);
  for (const a of pictures.art) {
    assert.ok(!ids.has(a.id), a.id);
    ids.add(a.id);
    assert.ok(a.name && a.group && a.where && a.colours.length && pictures.namedBy[a.namedBy], a.id);
    if (a.namedBy === "nobody") assert.ok(a.unsure, a.id);
    const p = png(a.large.file);
    assert.ok(p.palette, a.id);
    assert.equal(p.height % a.large.scale, 0, a.id);
    assert.equal(p.width % a.large.scale, 0, a.id);
    assert.ok(p.height >= a.height * a.large.scale && p.width >= a.width * a.large.scale, `${a.id} ${p.width}x${p.height}`);
    for (const c of a.colours) assert.equal(pictures.palette[c.number].name, c.name, a.id);
  }
  for (const s of pictures.sheets) png(s.file);
  for (const s of pictures.places) assert.deepEqual([png(s.file).width, png(s.file).height], [s.width, s.height], s.file);
});

test("every line that asks for a sound is an event, and every sound can be played or says why not", () => {
  const named = new Map([...sounds.sounds, ...sounds.music].map((s) => [s.name, s]));
  assert.equal(named.size, sounds.sounds.length + sounds.music.length);
  const songs = new Map(readdirSync(join(data, "sounds")).map((f) => [f, readFileSync(join(data, "sounds", f))]));
  for (const [file, b] of songs) assert.equal(b.toString("latin1", 0, 4), "PSID", file);
  for (const s of named.values()) {
    if (s.sid === null) { assert.equal(s.name, "nothing"); continue; }
    for (const t of s.sid) assert.ok(t.subtune >= 1 && t.subtune <= songs.get(t.file).readUInt16BE(14), `${s.name} ${t.file} ${t.subtune}`);
  }
  const events = new Set(sounds.events.map((e) => e.at));
  for (const e of sounds.events) for (const n of [e.sound].flat()) assert.ok(named.has(n), n);
  for (const [file, lines] of listings) for (const [n, source] of lines) assert.equal(events.has(`${file}:${n}`), /SYS(Q[123]|50950),/.test(source), `${file}:${n}`);
});

test("every line of a program that the data points to exists", () => {
  let seen = 0;
  for (const f of allJson) for (const [, file, first, last] of readFileSync(join(data, f), "utf8").matchAll(/\b(1[0-9A-F]{2}):(\d{2,5})(?:-(\d{2,5}))?/g)) {
    const lines = listings.get(file === "17E" ? "153" : file);
    if (!lines) continue; // machine code: file:address
    const a = Number(first), b = Number(last ?? first);
    assert.ok([...lines.keys()].some((n) => n >= a && n <= b), `${f}: ${file}:${first}${last ? "-" + last : ""}`);
    seen++;
  }
  assert.ok(seen > 2000, `${seen} references`);
});

test("the notes for the next builder are there", () => {
  for (const f of ["README.md", "OPEN.md"]) assert.ok(statSync(join(data, f)).size > 1000, f);
  const readme = readFileSync(join(data, "README.md"), "utf8");
  for (const f of allJson.filter((f) => !/maps\/(towns|castle|fortress|dungeon|tarmalon|three|flight|museum)/.test(f))) assert.ok(readme.includes(f.split("/").pop()), `README.md does not name ${f}`);
});

test("built again from the original, every file is the same", { timeout: 240_000 }, (t) => {
  if (!existsSync(join(book, "../../research/extraction/inventory.json"))) return t.skip("research/ is not here");
  const run = spawnSync("python3", [join(book, "tools/build.py"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
