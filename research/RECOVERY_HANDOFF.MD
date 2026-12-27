# Legacy of the Ancients / Legend of Blacksilver — Recovery Handoff

## Objective

Create complete web recreations of **Legacy of the Ancients** and **Legend of Blacksilver** for mobile and PC.

The graphics, UX, sound, input, and presentation will be modernized, but **gameplay must remain faithful to the original versions**. Maps, NPCs, dialogue, items, monsters, quests, combat, progression, economy, encounters, RNG-sensitive behavior, and state transitions must be preserved.

Do not rebalance or redesign gameplay by default. Keep the deterministic game simulation separate from the future TypeScript presentation layer.

## Source Material

Primary source:

```text
/Users/paul/Downloads/Legacy+Legend-Saxxon.crt
```

This is Saxxon’s 2014 EasyFlash dual-game cartridge, containing both games plus a menu, trainers, documentation, EasyFlash save support, and some bug fixes/patches. **The cartridge is an extraction container, not a product to recreate.** Use its verified original Legacy/Blacksilver gameplay content; Saxxon-specific features are out of scope.

Extracted data:

```text
/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/
```

Important contents:

- `chip_*.bin`: all 128 original 8 KiB CHIP payloads, totaling 1 MiB.
- `chip_*.hex.txt`: hexadecimal representations of those banks.
- `basic_source/program_*.txt`: recovered and detokenized BASIC programs.
- `basic_manifest.json`: initial BASIC index. Some entries point to nested fragments; prefer complete/higher-line-count source files when duplicate versions exist.
- `jump_tables.json`: machine-code jump-table candidates and target addresses.
- `map_verification.json`: comparison of Xle maps against original bytes.
- `chip_003.asm.txt`: original numbered-file loader disassembly.
- `chip_036.asm.txt`, `chip_042.asm.txt`: predominantly tokenized overworld BASIC, not the sought `$6000` handler.

Extraction/helper scripts are in:

```text
/Users/paul/Downloads/crt_extract.py
/Users/paul/Downloads/detokenize_basic.py
/Users/paul/Downloads/verify_maps.py
/Users/paul/Downloads/find_jump_tables.py
```

Python 3 and cc65/`da65` are already installed through Homebrew.

## Completed Recovery

All 128 CRT banks were extracted. **49 tokenized C64 BASIC programs** were recovered, including major drivers and complete versions of:

- Overworld, town, castle, temple, museum/archive, and dungeon logic
- Combat, weapons, spells, encounters, death, resurrection, and progression
- Character creation and character-management menus
- Shops, haggling, banking, loans, gambling, and training
- NPC dialogue, quests, exhibits, rumors, puzzles, and special encounters
- Intro sequences, demos, and complete endings for both games
- Blackjack, Stones of Wisdom, Dragon Wheel, High-Low, Flip-Flop, Trist, Hard Rock Melee, Trap Shoot, and other minigames
- King Durek, Taragas, Seravol, the blacksmith, tower guardians, and final quest branches

The two games share a codebase but have **significant game-specific rule differences**. Do not force them into one approximated rule set.

The CRT also contains Saxxon’s EasyFlash menu, trainer cheats, documentation, and flash-save patches. **Do not port these.** Saxxon support is not a workstream. Only inspect cartridge modifications when they affect a gameplay rule or original save format; do not spend time classifying menu/trainer/container-only code.

## Xle Reference Project

Public repository:

```text
https://github.com/eylvisaker/Xle
```

Useful material includes:

- `LegacyOfTheAncients/Content/Game.xml`
- `LegendOfBlacksilver/Content/Game.xml`
- `LegacyOfTheAncients/Content/Maps/*.xmf`
- `LegendOfBlacksilver/Content/Maps/*.xmf`
- C# gameplay, combat, and map handlers

Xle contains structured items, monsters, equipment, spells, dialogue, map grids, events, and some formulas. However:

- Legacy is incomplete in optional areas.
- Xle is a secondary reference, not proof of original behavior. Original cartridge bytes and control flow take precedence.

## Recovery Status — December 26, 2026

**Extraction must be complete before application implementation begins.** No web application or deterministic simulation has been started.

The cartridge file directory has been recovered from banks 1 and 2: 123 Legacy files and 233 Blacksilver files. `tools/cartridge.py` verifies all 128 CHIP packets, preserves original file IDs and load addresses, and exports the 356 file payloads with SHA-256 hashes to `extraction/files/`. `extraction/inventory.json` tracks their classification and verification.

The Xle repository is mirrored locally at `.reference/Xle/` for map, asset, and behavior comparison. The earlier cartridge layout analysis is in [C64 disk file disassembly](05b43b06-b61c-4d0e-8497-7ca99cb62220).

### Extraction progress — December 26, 2026

Completed:

- All **49 BASIC programs** are recovered verbatim and exhaustively indexed: 18 Legacy programs (2,748 lines) and 31 Blacksilver programs (4,091 lines). Every formula, branch, state reference, string, DATA record, LOAD route, and BASIC SYS call is preserved in `extraction/legacy-basic-analysis.json` and `extraction/blacksilver-basic-analysis.json`. All programs are mapped to their original cartridge files.
- The Xle inventory is complete in `extraction/xle-content-analysis.json`: 322 media/auxiliary files, all XML definitions, 60 map grids, 591 events, and 976 guards. It remains secondary evidence, not original-byte verification.
- Legacy binary item/monster/town/weapon/armor name tables and 37 fortune plus 36 exhibit/caretaker paragraph records have been recovered with their binary control bytes.
- The 16-entry API tables have been located and disassembled: Legacy `10D` at `$2C00` and Blacksilver `10D`/`302` at `$2900`. **These are the overworld APIs, not dungeon APIs:** Legacy OUTDRV calls `$2C00..$2C2D` 43 times and DUNDRV never does (its engine is file `119` at `$6C80`); the Blacksilver overworld driver `303` calls `$2900..$292D` and the dungeon drivers enter `$6A00..$6A2D` instead. Blacksilver `301` is byte-identical to `109` at `$13C0`.
- **Map matrix recovery is complete:** `extraction/export-verified-maps.py` regenerates and validates **51 source instances: 49 recovered maps plus 2 graphics-resource payloads, representing 48 unique matrices**. Legacy `14F` (Tarmalon) is byte-identical to its 4096-byte cartridge source; `150` (Three Sisters) and `151` (Flight) retain their exact source prefixes followed by the zero fill BASIC applies to the `$E000..$EFFF` runtime window. Full proofs and hashes are in `extraction/map-recovery.json`; the superseded Blacksilver-driver trace is retained only as a warning against repeating it.
- **All requested minigame gameplay overlays and BASIC drivers are analyzed.** `extraction/minigame-machine-code-analysis.json` records Flip-Flop physics, Stadium Defense, Stones of Wisdom, Blackjack, Dragon Wheel, Heigh-Loagh, Trist, Hard Rock Melee, and Trap Shoot controls, scoring, timing, random sources, and state transitions. Their gameplay gaps are closed; do not repeat broad minigame analysis merely to resolve cosmetic animation.
- **Media pixels/raw data are extracted:** `extraction/media-recovery.json` records 211 exports (138 PNGs, 37 raw binaries, and 36 disassembly analyses). Character sets, fonts, bitmap pairs, and sprite frames have lossless exports. `extraction/media-binding.json` subsequently reconciled those exports with the verified maps/requesters: 80 misleading bitmap/sprite exports were map matrices, not missing graphics or animation. Exact overworld sprite compositions and timed SID write traces have since been recovered; see workstream 5 for its small remaining projection/layout scope.
- **Blacksilver archive and finale data are extracted:** `extraction/blacksilver-finale-archive-analysis.json` preserves all 18 nonempty exhibit texts, prisoner tips, Taragas mechanics/arena data, and the associated raw graphics resources. Remaining work concerns picture interpretation and explicit battle return semantics, not lost text.
- Legacy and Blacksilver machine-code checkpoints contain many verified combat, RNG, monster, shop, economy, movement, and persistence rules. Preserve and reuse `extraction/legacy-machine-code-analysis.json` and `extraction/blacksilver-machine-code-analysis.json`; do not replace their exact formulas with Xle approximations.
- **No application or deterministic simulation has been implemented.**

### File-ID rules and corrected attributions

Request numbers in BASIC are decimal and are **not** plain-hex directory IDs:

```text
Legacy       request n        -> "1" + two hex digits of n          79 -> 14F
Blacksilver  request s*100+k  -> digit s + two hex digits of k     319 -> 313
             request n < 100  -> side 1                              27 -> 11B
BASIC comparisons are -1 when true:  363-3*(S0=215)  is 366 when S0=215
```

With these rules every `LOAD`/`SYS49185` request in both games (274 statements, 51 of them computed) resolves to a file present in the directory; `extraction/file-request-map.json` holds the full table. Consequences:

- The resources that `blacksilver-basic-analysis.json` program notes call "absent from the cartridge directory" (361..370, 417, 427..431, 448..451, casino overlays) are all present. The top-level note is corrected; the per-program remarks are superseded, not rewritten.
- `program_008_off_048000_load_3401.txt` is the **Blacksilver** overworld driver (file `303`). Legacy's OUTDRV is file `14E` (`program_010`, load `$3C01`).
- Files with no BASIC requester: Legacy `0FF`, `17C`, `A00`, `A01`, `134` (SINSTR) and Blacksilver `119` have no identified loader; the remainder are loaders, resident kernels and memory images.

Tools that run without the cartridge image (they read `extraction/files/` and the JSON records), in dependency order:

```text
python3 extraction/export-verified-maps.py        # maps/, map-recovery.json
python3 tools/build_file_request_map.py           # file-request-map.json, inventory overlay (run after recover_content.py)
python3 tools/build_state_index_usage.py          # state-index-usage.json
python3 tools/export_town_parameters.py           # town-parameters.json
python3 tools/build_media_binding.py              # media-binding.json
python3 tools/build_charset_patches.py            # charset-patches.json
python3 tools/export_overworld_sprites.py         # media/<game>/*_overworld_encounter_sprites.*
python3 tools/emulate_overworld_renderer.py       # overworld-renderer-emulation.json (about 1 minute)
python3 tools/prng_cycle_analysis.py              # prints the cycle table stored in legacy-machine-code-analysis.json
python3 tools/trace_sfx.py legacy|blacksilver     # media/audio-traces/<game>_sfx.json (1-3 minutes each)
python3 tools/trace_sfx_extras.py legacy|blacksilver   # legacy_tones.json, <game>_sfx_parameters.json
python3 tools/render_sfx_set.py                   # media/audio-renders/*.wav + sfx_index.json (needs render_sid.py; superseded by the vsid renders)
python3 tools/build_sfx_contexts.py [legacy|blacksilver]   # audio-traces/<game>_sfx_contexts.json, sfx_request_contexts.json (2-3 minutes each; after build_file_request_map.py)
python3 tools/trace_legacy_music.py               # audio-traces/legacy_music.json, media/sid/legacy_music.sid (about 1 minute)
python3 tools/trace_music.py                      # audio-traces/blacksilver_music.json, media/sid/blacksilver_title_music.sid
python3 tools/export_sid_files.py                 # media/sid/<game>_sfx_1.sid, sid_index.json (after build_sfx_contexts.py)
python3 tools/render_with_vsid.py                 # on the Mac, needs VICE's vsid: media/audio-renders-resid/*.wav, render_log.json (about 12 minutes)
```

`tools/mos6502.py` is the shared 6502 core (official opcodes, cycle counts, no ROMs or I/O). Its only independent check is the game's PRNG routine: 15,000 steps agree with a separate Python model.

### Findings and fixes from the extraction-files sessions (December 26)

Each line names the record that holds the detail. Everything here was derived from `extraction/files/` and the BASIC records; the cartridge image and the original disk were not read.

Maps and world geometry
- Legacy outdoor maps are `14F` Tarmalon, `150` Three Sisters, `151` Flight: request `79+ST%(12)` at `$E000`, 64x64 macro tiles, expanded 2x2 through file `10B` at `$A000`. `map-recovery.json` (`resolved`, `legacy_overworld_expansion_table`).
- Screen cell (column c, row r) of the 23x17 viewport shows display tile (`XP-75+c`, `YP-71+r`); the player is cell (11, 7). `overworld-renderer-emulation.json`.
- All 12 Legacy and 16 Blacksilver towns are named from the cartridge's own name tables. `map-recovery.json` (`town_name_evidence`).
- Town trailing blocks and the roof/interior swap files are decoded for 30 town files. `town-parameters.json`.

Files and state
- Every BASIC file request in both games resolves to a directory file; nothing is absent. `file-request-map.json`.
- `inventory.json` carries `basic_requesters` per file; 53 files reclassified, 207 still `data-or-machine-code`.
- Every BASIC read/write of the persistent arrays is listed per index, with masks and compared values. `state-index-usage.json`.
- The shared PRNG at `$03A6` has cycles of 156..744 steps. `legacy-machine-code-analysis.json` (`prng_cycle_analysis`).

Graphics
- Overworld encounter sprites: 32 records of 36 bytes at `$8780` in both games (16x17 shape, two colours, overlay frame), exported composed. Legacy `179`; Blacksilver `30B`, `311`, `132`.
- Character-set patches: every BASIC copy into the live set at `$0A00..$10C1`; binds Legacy `133` and `176`. `charset-patches.json`.
- Blacksilver archive files `41B..42E` are screen-RAM images (all 20 end at `$0800`).
- Unbound graphics sources remaining: Legacy `11A`, `13B`; Blacksilver `111`, `431` (`118` is the title picture, see below).

Audio
- Effects are queued by `SYS $C706,id` and played by a per-interrupt tick; per-tick SID register lists exist for ids 1..45 under every overlay. `media/audio-traces/<game>_sfx.json`.
- Effects can depend on a parameter byte. The recorded sweep covers ids 1..8 with parameters 0..7 (there, only 3 and 5 change); a spot check shows ids 9, 31, 32, 42 also change and that values above 7 matter. Not fully swept. `<game>_sfx_parameters.json`.
- Legacy tone entry is `$C730` (three literal calls traced). `legacy_tones.json`.
- 94 effect WAVs rendered with `render_sid.py`; approximate synthesis, and built from the one-trace-per-overlay set, so **superseded**: use `media/audio-renders-resid/`. `media/audio-renders/sfx_index.json`.
- Which effect table is in memory at each request is now derived from BASIC program flow (stacks of overlay loads per program), and every request is traced in that state. `media/audio-traces/sfx_request_contexts.json`, `<game>_sfx_contexts.json`.
- Effect tables have a shared "no data" entry that plays a stock 10-tick blip from the engine. Legacy tables have none. Blacksilver: ids 17 and 37 are on it in every table, id 18 in the dungeon-side tables, ids 19 and 38 in the full table.
- **Legacy theme music recovered.** Score = file `106` (`$85C0`), reached through table `107` entries 11 and 12; played by the ordinary effect engine. Confirmed by ear, as is the Blacksilver title render. `media/audio-traces/legacy_music.json`, `media/sid/legacy_music.sid`.
- reSID renders of everything (87 effect/tone subtunes, Blacksilver title, Legacy theme twice): 90 WAVs. `media/audio-renders-resid/render_log.json` (with measured signal length per file).
- Both scores are tuned for the NTSC SID clock (notes within 4 cents of equal temperament under NTSC, 35 cents off under PAL). All SID files now carry the NTSC flag.
- Blacksilver title/celebration music traced end to end (4993 frames) from the game's real start sequence in file `117`; native SID file exported. `media/audio-traces/blacksilver_music.json`, `media/sid/blacksilver_title_music.sid`.
- The per-request effect streams and the tone streams are packaged as PSID files for a real SID emulator (33 Legacy and 54 Blacksilver subtunes; each lists its load stacks, requesting program lines and whether it is the fallback blip). `media/sid/sid_index.json`.

- Blacksilver title picture bound and exported: file `118` is a multicolour bitmap shown by boot program 103 lines 31..33 (bitmap `$6000`, screen matrix `$7F40`, colour matrix `$8338`, background 6). `tools/export_title_picture.py`, `media/blacksilver/118_title_picture.png` (viewed: title art renders correctly). Unbound graphics sources remaining: Legacy `11A`, `13B`; Blacksilver `111`, `431`.

Retractions and corrections (do not reuse the older statements)
- Audio update (6) said scenes load further sound data before effects (naming Legacy `123`) and that this caused the click-only renders. Wrong: the cause was pairing ids with effect tables their programs never have loaded. See update (7) in queue section 5.
- **Renderer fenceposts:** reported, then retracted. The renderer never draws a byte outside `$E000..$EFFF`. The pointer is `$D6DA + 64*((YP+1)>>1) + ((XP+1)>>1)`, not the `XP`/`YP` form in earlier notes.
- **Legacy overworld loader:** the `304/307/315`, `$4000..$6000`, `130/133/13B` trail belonged to the Blacksilver driver and a wrong ID conversion.
- **`10D` is the overworld API** in both games; the dungeon engines are Legacy `119` and the Blacksilver file entered at `$6A00`.
- **"Absent" Blacksilver resources** are present; the casino selector yields 363/366/371 because BASIC truth is -1.
- **Blacksilver `11D`/`417`** are Galactic Archives resources; their `overworld-resource` file names were left unchanged.
- **Town "sprite sheets" and the three "full-screen bitmaps"** in `media-recovery.json` are map matrices.

Housekeeping left in the tree: `extraction/map-recovery.pre-overworld-fix.json` (backup of the record before the overworld correction) and `__pycache__` folders under `extraction/` and `tools/`; both can be deleted.

## Complete Pre-Repository Work Queue — December 26, 2026

This is the authoritative checklist of known work remaining **before generating the new repository**. It consolidates the residual gaps in the recovery manifests. Items marked closed above must not be reopened without new evidence. Continue extraction and verification only; no web application or deterministic simulation has been started.

### 1. Finish gameplay-file classification; exclude Saxxon features

- [ ] Resolve the **207 inventory entries** still classified `data-or-machine-code` (was 260) only as needed to establish their gameplay/media role or confidently exclude them. `extraction/file-request-map.json` now gives, for every file, the BASIC lines that request it and the load address they use: start there rather than rescanning.
- [ ] **Do not audit all 354 `original_or_patch: unreviewed` entries as a separate Saxxon project.** Ignore menu, trainer, documentation, EasyFlash loader/save, and container-only code. Inspect suspected gameplay patches only when they change a rule, data payload, or original save behavior.
- [ ] Expand Legacy machine-code coverage beyond `partial_verified_checkpoint`, including file `119` display/raycast lookup tables `$70D6..$7194` and any gameplay-relevant overlays not already covered by the verified BASIC, map, media, or minigame analyses.
- [ ] Reconcile gameplay-relevant classifications and explicit Saxxon exclusions back into `extraction/inventory.json` without changing authoritative file boundaries or hashes. *Partly done:* `tools/build_file_request_map.py` adds `basic_requesters` to every entry and classifies the 51 map sources, Legacy `10B` and the three overworld-API files; hashes and boundaries are untouched. Run it again after `tools/recover_content.py`, which rewrites the inventory.

### 2. Complete persistent save-state recovery

- [ ] **Legacy:** trace the banked targets behind `$F712/$F718` to establish exact character-disk/EasyFlash block allocation and decode the raw saved BASIC variable stream. Trace `SYS49287/$C4A4`. The `$9800` endpoints are BASIC pointers, not a proven flat save-record schema.
- [ ] **Blacksilver:** reconstruct the exact flash/disk filename write loop and full `$9000..$A000` persistence transport in `save_blob_transport`.
- [ ] **Blacksilver:** recover `ST%`, `PI%`, `PW%`, `PQ%`, `PM%`, `MQ%`, and `AH%` array serialization/restoration in `save_array_payloads`; file `10E` is a descriptor snapshot, not a flat character struct.
- [ ] Verify save/load round trips at the byte and gameplay-state levels before repository generation.

Evidence: `extraction/legacy-machine-code-analysis.json` (`persistence.unresolved`, `unresolved_gaps`) and `extraction/blacksilver-machine-code-analysis.json` (`persistent_save_format`, `unresolved_gaps`).

### 3. Finish gameplay helper and state semantics

- [ ] **Legacy:** finish naming/documenting `SYS11264..11309` map/encounter helper side effects. Coordinate persistence and encounter formulas are already verified; packed map-state mutations remain partial.
- [ ] **Legacy:** aggregate per-index usage for quest/status flags, especially `ST11`, `EX`, `ST32`, and transient `ST34` values; do not invent descriptive names from weak evidence. *Usage is aggregated* in `extraction/state-index-usage.json` (every read, write, literal mask and compared value per index, both games); naming from that evidence is still to do.
- [ ] **Blacksilver:** resolve `$31EB` comparison arithmetic and `$2939` contextual event indices for `random_event_helper`.
- [ ] **Blacksilver:** name every tile collision result from `$72AD/$72E0/$730B` for `dungeon_tile_helpers`; actor movement arrays and core AI are already recovered.
- [ ] **Blacksilver:** aggregate per-index meanings for `ST%(0..55)` and packed persistent flags in `state_bit_dictionary`. *Usage is aggregated* in `extraction/state-index-usage.json`; meanings are still to be assigned.
- [ ] **Blacksilver:** trace `$B79E/$BDCD` argument/return semantics for `final_HP_argument_writeback`, proving exact HP mutation. Score/counter updates and the six-hit battle threshold are already recovered.
- [ ] Preserve verified second-continent scaling, combat, monster, shop/economy, RNG, Trist, and other rules already recorded in the machine-code manifests. Hard Rock Melee's remaining gap is cosmetic animation only.
- [x] Optional verification hardening: the `$03A6` software PRNG (identical bytes in both games) is short-period: from the 256 possible seeds it falls into cycles of 444..744 steps with carry-in 0, or 156..456 with carry-in 1. See `prng_cycle_analysis` in `extraction/legacy-machine-code-analysis.json` and `tools/prng_cycle_analysis.py`. Not traced: the carry each caller presents to the first `ROL`.

Evidence: both `extraction/*-machine-code-analysis.json` files and `extraction/minigame-machine-code-analysis.json`.

### 4. Resolve map-adjacent metadata and renderer edge cases

- [x] The Legacy renderer `$2C36..$2CC6` has **no fenceposts**. The earlier report (`YP=71` showing `$DFC0..$DFFF`, `XP=75` wrapping a row) was a misreading: the routine takes its parity and base from `XP+1`/`YP+1` (`STX`/`INX`/`TXA`). Running the routine itself in `tools/mos6502.py` over 561 frames, including full sweeps of both axes, shows every cell is the correct matrix byte or the void tile and nothing outside `$E000..$EFFF` is drawn (`tools/emulate_overworld_renderer.py`, `extraction/overworld-renderer-emulation.json`). Screen cell (column c, row r) shows display tile (`XP-75+c`, `YP-71+r`); the player's tile is cell (11, 7). The RAM-under-I/O question no longer matters for the map.
- [x] Town names are assigned for all 12 Legacy and 16 Blacksilver towns from the cartridge name tables (Legacy `112`, stored last-VC-first; Blacksilver `30A`/`310`) and the town-map request formulas (`86+2*VC`, `322+2*VC`); the best-matching Xle town map agrees in every case. Blacksilver `121`/`124`/`127`/`133`/`11D` are the demo's side-1 copies. `11D`/`417` are Galactic Archives resources, not overworld resources (file names left unchanged). See `town_name_evidence` in `extraction/map-recovery.json`.
- [x] Town parameter data is decoded for both games in `extraction/town-parameters.json` (`tools/export_town_parameters.py`); all 12 Legacy and 18 Blacksilver town files parse with no leftovers. Trailing block: entry X/Y, up to 32 actor start positions, a per-type byte table, four combat/price parameters (`VE` actor hit points, `VD`, `VB`, `V0` stored multiplied by 99), then ten comma-separated shop names read through the BASIC DATA pointer. Separate overlay file (Legacy request `85+2*VC` at `$B900`, Blacksilver `321+2*VC` at `$A300`): door triggers (x, y, block offset) active within 4 tiles, each pointing to rectangles that are **swapped** with the map to hide or reveal an interior. Still open: no warp table was found in the town data; the meaning of the per-type table beyond the Legacy stock masks; the Blacksilver layout is confirmed by clean parsing and by its BASIC parameter offsets, not by tracing its swap routine; castle/fortress trailers; per-tile meanings.
- [ ] Do not repeat the superseded Legacy overworld search through `130/133/13B` or `$4000..$6000`. Legacy OUTDRV is `14E`; outdoor requests `79/80/81` select `14F/150/151` at `$E000`.

Evidence: `extraction/map-recovery.json` (`resolved`, `unresolved`) and per-map JSON records.

### 5. Complete graphics, animation, projection, and audio semantics

- [ ] Reconstruct sprite sequence ordering, coordinates, timing, and color-register use from `$A300`-linked tables and their callers; current PNG sheets preserve frames but not animations. *Rescoped:* the `*_sprites.png` sheets this item refers to are the town, temple and Legacy outdoor **map matrices** read as sprite data, and the `$A300` files are town parameters, so there is nothing to animate there (`extraction/media-binding.json`). The overworld encounter sprites are now decoded and exported with their real composition (16x17 shape, two colours, overlay frame, fixed positions): `tools/export_overworld_sprites.py`, `media/legacy/179_*`, `media/blacksilver/30B_*`/`311_*`. Still open: town/castle/dungeon actor sprites (source files and routines not yet identified), the overworld object sprite at `$34C0`, and frame sequencing for the minigame sprites.
- [ ] Resolve ambiguous hires/multicolor/screen-RAM/color-RAM bindings listed in `media-recovery.json`, including Legacy `11A/176` and the listed castle/fortress/interior/archive blocks. Retain candidate sheets until original usage proves a layout. *Mostly dissolved:* 80 of the 175 per-file media exports render tile matrices: all 36 `*_sprites.png` sheets, all 10 `char_or_bitmap_data` sheets, the three 'full-screen bitmaps' (the Blacksilver overworld matrices, 12 files), and the hires/multicolor data sheets of 11 map files. Seven sources remain genuinely unbound and are listed with their loaders in `media-binding.json`: Legacy `11A`, `133`, `13B`, `176`; Blacksilver `111`, `118`, `431`. *Update:* `extraction/charset-patches.json` (`tools/build_charset_patches.py`) lists every BASIC copy into or out of the live character-set buffer `$0A00..$10C1`. It binds Legacy `133` (celebration: four alternative pieces, each copied to end at glyph 140, starting at glyph 83, 64 or 52, plus one that starts mid-glyph at `$0AD7`) and `176` (stadium: `$6500..$682F` becomes glyphs 108..209). Five sources remain unbound: Legacy `11A`, `13B`; Blacksilver `111`, `118`, `431`.
- [ ] Trace the dungeon/exhibit projection engines and export representative runtime wall/exhibit composites if needed to prove presentation semantics; these images are dynamically composed, not missing static files.
- [ ] Interpret Blacksilver archive pictures `427..42E` and casino/Trap Shoot graphic resources using their routed callers. Raw resources and text are already recovered. *Partly done:* all 20 files `41B..42E` (requests 427..446) load at `$0408..$06C8` and end exactly at `$0800`, i.e. they are loaded straight into screen RAM as 40-column screen-code images; which character set is active for each exhibit, and the casino/Trap Shoot resources, are not yet traced.
- [ ] Decode SID playback/register-stream timing sufficiently for faithful audio reproduction. Xle WAV/Ogg assets are prerecorded/remade PCM, so byte equality is impossible; use original SID data/routines as authority and perform rendered-audio comparison where practical. *Sound effects done:* `SYS $C706,id` only queues an id; the interrupt handler calls the tick routine once per interrupt (KERNAL timer, or once per frame with the raster split on). `tools/trace_sfx.py` runs the original code in `tools/mos6502.py` and writes per-tick SID register lists for ids 1..45 under every effect-table overlay: `extraction/media/audio-traces/legacy_sfx.json` and `blacksilver_sfx.json`. Every id used by BASIC produces writes under at least one overlay; id 10 never ends in the trace under any overlay (taken to be a looping effect, not confirmed). *Four-parameter tone progress:* `tools/trace_audio.py` now exercises Blacksilver `$C703` through its BASIC argument-fetch hook. Six representative literal argument tuples complete and produce SID writes in `extraction/media/audio-traces/blacksilver_tones.json`: `(54,255,8,25)`, `(1,1,0,0)`, `(133,17,1,4)`, `(72,50,1,3)`, `(138,25,2,10)`, `(100,4,0,0)`. These confirm the decoded frequency, waveform/gate, duration, and release behavior. The corresponding Legacy entry is `$C730` (BASIC `Q3=50992`), not `$C709`: in Legacy `$C709` is the middle of the `$C706` request routine (`STX $C77E`), while in Blacksilver it is a jump-table vector. *WAV renderer:* `tools/render_sid.py` reads all existing trace schemas and writes mono 44.1 kHz PCM WAVs. It implements tick-boundary frequency, pulse width, basic waveform/gate, and approximate ADSR behavior; it is **not** a faithful SID emulator (notably, combined waveforms, filters, ring/sync, precise noise timing, and analog response are not implemented). Six tone WAVs are in `extraction/media/audio-renders/`; `blacksilver_title_music_music.wav` is silent because its trace failed and should not be treated as recovered music. No listening comparison with Xle assets has been performed. *Music blocker, reproduced exactly:* after loading Blacksilver `116` at `$E000`, calling init `$E000`, relocation `$E027` with `X=$36,Y=$E0`, and `$E012` for `(voice,track)=(0,0),(1,1),(2,2)`, the first `$E003` tick stops with `BRK at 0001`. Relocation patches `$E797/$E79D` to `$E049`; `$F113..$F115` becomes `00 01 02`, but `$E049..$E04B` remains `43 67 1C`, so track 2 loads pointer `$001C` and reaches BRK. Do not repeat generic relocation probes: determine the actual title score/track setup and why the driver’s track-pointer table remains unrelocated. The failed record is `extraction/media/audio-traces/blacksilver_title_music.json`. Still open: effects whose parameter byte comes from machine code, complete literal/dynamic tone-call coverage, the Blacksilver three-voice music driver (`116`/`231`), and meaningful rendered-audio comparison. *Update (extraction-files session):* (1) The Legacy tone entry is `$C730` (BASIC `Q3`), not `$C709`; its three fully literal calls, all in program `104`, are traced in `audio-traces/legacy_tones.json` (`tools/trace_sfx_extras.py`). Legacy tone calls with variable arguments are not traced. (2) Parameter-dependent effects are **only partly mapped**. The recorded sweep (`audio-traces/<game>_sfx_parameters.json`) covers the two-argument entry `SYS $C700,parameter,id` for ids 1..8 and parameters 0..7 under every overlay; within that range only ids 3 and 5 change. A later spot check outside that range (one overlay per game, parameters 1/3/7) shows ids 9, 31, 32 and 42 also change in Legacy and ids 31 and 32 in Blacksilver, and that values above 7 matter (Legacy id 5 differs again at 8 and at 100; Blacksilver id 3 does not return for 8 and above). Ids 9..45 and parameters above 7 are not swept or recorded, and which values machine code actually passes is unknown. (3) `tools/render_sfx_set.py` renders every effect id that BASIC requests, once per distinct stream across overlays, plus the Legacy tones: 94 WAVs (about 22 MB, regenerable) and `sfx_index.json` in `audio-renders/`. They use `render_sid.py`, so its limits apply; eight are silent (stop requests 1 and 2, Legacy 10 and Blacksilver 9 under overlay `107`) and four looping effects are cut at 8 s. Nothing has been listened to. The Blacksilver music blocker above is untouched. (4) For a real SID render: `tools/export_sid_files.py` packages the same streams as PSID files in `extraction/media/sid/` (100 subtunes; the embedded player is checked against the traces in `mos6502.py`), and `tools/render_with_sidplayfp.py` renders them with `sidplayfp` into `media/audio-renders-resid/`. The render script has not been run yet. (5) **Blacksilver music blocker resolved.** The real start sequence is in file `117` at `$5000`, called by boot program `103` lines 23..28 (`SYS20483` start, `SYS49330,2,20480` installs a line-0 raster interrupt that calls `$5000` -> `JSR $E003` once per frame, `SYS20486` polls `$E036`). It differs from the failed attempt in two ways: the pointer passed to `$E027` is `X=$37,Y=$E0` (not `$36`), and `$E012` is called with `(A,X)=(1,0),(2,1),(3,2)` after `$E000` and `$E00F`, followed by `$E015`. Run that way in `tools/trace_music.py`, the driver plays without error and sets its end flag at tick 4992 (4993 frames, about 83 s at NTSC frame rate): `audio-traces/blacksilver_music.json`. The celebration (program `22F` line 4020, stub `232` at `$6000`) uses the same sequence and a byte-identical driver file (`231` = `116`). `media/sid/blacksilver_title_music.sid` is a native tune (original driver and score plus that start sequence at `$F400`, NTSC, one call per frame); its stub reproduces the trace in `mos6502.py`, but it has not been played in a real SID player yet. `blacksilver_title_music.json` and its silent WAV are the earlier failed attempt and are superseded. Whether the celebration's own tick entry (`$6000` -> `$6074`) does anything beyond the music tick was not read. (6) **reSID renders exist but the effect set is only partly right.** VICE 3.10 is installed (Homebrew); `tools/render_with_vsid.py` rendered all 100 effect/tone subtunes and the title music with `vsid` into `media/audio-renders-resid/` (101 WAVs, `render_log.json`). The music WAV carries about 81 s of signal, matching the 4993-frame trace. By measurement 18 effect WAVs contain at most 80 ms of signal: the stop requests 1 and 2 (expected), and a cluster that is **wrong, not authentic**: Blacksilver ids 17, 19, 37, 38 under overlay `106` produce one byte-identical fallback blip, and Legacy id 37 under `114` (the 'fortress explodes' request in CASDRV 1880) writes only at tick 0. Cause, not yet fixed: the traces load only the sound file plus one effect-table overlay, but scenes load further sound data first (for example Legacy `123`, a `$CA00` piece of the sound engine that CASDRV 25000 loads at `$BA00`). Next step: build memory per requesting program (its loads at their explicit addresses and its `SYS49245`/`SYS49278` copies, in line order up to the request) and re-trace each request there, instead of one trace per overlay. A user listening pass confirmed the mix: some WAVs are clearly effects, some only a click. (7) **Per-request re-trace done; the cause given in (6) was wrong.** No scene loads extra sound data: BASIC loads nothing into `$C700..$CFFF` except the effect-table overlays, and Legacy `123` (loaded at `$BA00`) is not needed by any effect request (its role is still unread). The bad renders were (overlay, id) pairs the game never produces. `tools/build_sfx_contexts.py` derives, from the BASIC programs, the stack of overlay loads each program can have (boot program starts empty; a load followed within three lines by a program `LOAD` is handed to the next program; other loads apply in line order; a shorter overlay leaves the tail of a longer one in place) and traces each literal `SYS $C706,id` request under each stack of its program: `audio-traces/sfx_request_contexts.json` (program -> stacks, request -> stacks) and `<game>_sfx_contexts.json` (traces). Legacy: 188 requests, stacks `107`, `114`, `114-107`, `11B`, `11B-114`, `11B-114-107`, 83 (stack, id) pairs. Blacksilver: 280 requests, stacks `106`, `106-107`, `107`, `304`, `304-200`, `304-305`, `304-400`, 120 pairs; the six Blacksilver overlays are three byte-identical pairs (`106`=`304` 521 bytes, `107`=`305` 342, `200`=`400` 382, and `107` is a prefix of `200`). 303 line 30110 loads `304` in its start-up routine and lines 1375/1376 load `200`/`400`/`305` by destination side before chaining; 110 line 193/207 chains to `201`/`42F` with no overlay load, so a resumed game enters those programs with the side-1 stack. *Fallback entries:* the id table is at overlay+1 (two bytes per id); an entry shared by four or more ids that points into the resident engine is the "no data" slot (Blacksilver `$CB8E`; the Legacy tables have no such entry among ids 9..45) and plays a 10-tick blip (pulse, attack/decay 0, sustain 0). Blacksilver full table: ids 16, 17, 19, 37, 38; short tables: ids 9, 17, 18, 20, 37. Requests that reach it: demo `11B` line 1072 id 17 (always), lines 1275/1285 ids 38/19 while only `106` is loaded (real sounds once line 6040 has loaded `107`), `20F` lines 6321/6352 id 18 ("HYPNOTIC ATTACK!", "BRAIN DRAIN"), `216` line 130 id 37 ("THE CASE EXPLODES!"). Going by the cartridge's files these are blips in the game itself; whether the original disks had the same tables cannot be checked from here. Legacy id 37 now appears only as the 273-tick explosion under `11B`. *Legacy theme:* table `107` is the only one whose entries 11..17 and 37 point outside the sound region, into file `106` (2616 bytes at `$85C0`), which 104 line 25010 and CELDRV (131) line 105 load together with `107`. Title: 104 line 530 `SYS50950,11` inside a `FOR 0..8888` loop that restarts it; victory sequence: 131 line 120 id 11 and line 206 id 12. Id 11 = 120 silent ticks + 240-tick introduction + theme; id 12 = theme alone (identical notes from tick 360). `tools/trace_legacy_music.py`: 9010 and 8650 ticks until silent (150 s and 144 s at 60 Hz), three voices. The driver reads `$D41C` every tick and writes the filter cutoff from it; `mos6502.py` returns 0 for that read, so the JSON trace has placeholder `$D416` values. `media/sid/legacy_music.sid` therefore runs the original engine, table and score (memory `$85C0..$CF66`, start/play stub at `$CF70`, subtune 1 = id 11, 2 = id 12); the image alone reproduces the trace for 3000 ticks. Not read: whether the title code at `$1300` (`SYS4864`) installs a raster interrupt, which would make the tick once per frame instead of 60 per second. *Clock:* distinct note values of both scores are within 4 cents (Legacy) and 1 cent (Blacksilver) of equal temperament at the NTSC SID clock and 35 cents off at PAL, so every SID file is now flagged NTSC (the effect files were PAL before). *Renders:* `tools/export_sid_files.py` now takes its subtunes from the per-request traces (33 Legacy + 54 Blacksilver, tones included; replay player checked against the traces) and `tools/render_with_vsid.py` rendered them plus the three music subtunes: 90 WAVs, none failed, `render_log.json` has measured signal seconds. Music: Blacksilver 83.0 s, Legacy 150.4 s and 146.3 s. At most 80 ms of signal: the stop requests 1 and 2 (six files), the six fallback blips, and the two one-tick Blacksilver tones `prompt` and `short_tone`. Superseded files were moved, not deleted: `audio-renders-resid/_superseded/` (66 WAVs of the first run), `media/sid/_superseded/blacksilver_sfx_2.sid`; `media/audio-renders/` (rough synthesis) and the per-overlay `<game>_sfx.json` remain, the latter still used by `trace_sfx_extras.py`. *Listening check (Paul, December 26):* `legacy_music_1.wav` and `blacksilver_title_music.wav` both sound like the original themes. Not done: the re-rendered effect set has not been listened to; resident loads are applied in line order, which is not always execution order (demo programs `117` and `11B` list both states); parameter-byte and variable-argument tone coverage are unchanged. (8) **Render start artifacts removed (after Paul's listening pass).** Every vsid render began with a loud pop: the first volume write (`$D418` 0 -> 15) on a silent 6581, made by the PSID player's init (effects) or the driver's first writes (music). The game does not have it when an effect starts, because the volume is already up. Effect subtunes now start with 30 empty ticks (`sid_index.json` `preroll_ticks`) and both music stubs wait 30 play calls before the first driver tick (`trace_music.py`, `trace_legacy_music.py`; the Legacy stub also pre-sets `$D417 = $86`, `$D418 = $3F`); `render_with_vsid.py` cuts 0.48 s from the start of every WAV. Results: the stop request id 2 renders as silence; id 1 (chip reset) keeps a 20 ms click of its own, because it writes volume 0 and then 15; the fallback blip measures 30 ms. The Legacy engine's first tick switches the filter off and on again, which is a click at tick 0 in the game as well; the Legacy music WAVs have that muted (first 1.0 s of subtune 1, whose first note is at tick 122, and first 0.05 s of subtune 2), recorded as `muted_start_seconds` in `render_log.json`. Previous music WAVs are kept as `_superseded/*.with-start-pop.wav`. Ids 1 and 2 are stop commands, not sounds to reuse. *Deleted on Paul's instruction (December 26):* `media/audio-renders/` (the rough-synthesis WAVs and `sfx_index.json` referred to in earlier updates), `audio-renders-resid/_superseded/` and `media/sid/_superseded/`. The current audio deliverables are `media/sid/` and `media/audio-renders-resid/` only. (9) **Tone and two-argument call coverage.** `tools/trace_call_coverage.py` lists every BASIC call of the tone entry (`Q3`: Legacy `$C730`, Blacksilver `$C703`), of the two-argument entry (`Q2` `$C700`; **correction:** Legacy uses it too. No Legacy BASIC line assigns `Q2`, but file `112` is a BASIC variable image that presets `Q1`=50950, `Q2`=50944, `Q3`=50992, found by the interface-ledger pass; Legacy's two-argument calls, including those after `THEN` that the first enumeration missed in both games, are now traced) and every `Q1` request with a variable id, and traces those whose arguments are literal or finitely derivable: Legacy 12 literal tone argument lists plus two comparison-driven ones, Blacksilver 14 literal tone lists, the literal two-argument calls `1,3`, `2,3`, `4,5` and `TC AND 3,5`. `audio-traces/<game>_call_traces.json` holds the traces, the call sites and the open expressions. `build_sfx_contexts.py` now also includes requests whose id is chosen by one comparison (Legacy 198 requests, Blacksilver 288). The other session's Blacksilver tone tuples `(1,1,0,0)` and `(100,4,0,0)` do not occur in BASIC and were dropped; the four real ones are kept under numeric names. SID set: `legacy_sfx_1.sid` 45, `blacksilver_sfx_1.sid` 60, `blacksilver_sfx_2.sid` 13 subtunes; 121 WAVs rendered, none failed. Two-argument effect 5 with parameters 0..3 is silent under table `106` (demo) and a continuous sound under `304-400`; effect 10 and those continuous ones are cut at 10 s. *Effect 5 read after Paul's listening pass (it sounds like irregular clicks):* under the short/medium tables it is an open-ended click train by construction: voices 1 and 2 use a pulse wave with pulse width `$001` and frequency high byte 0, and the frequency low bytes step by `$9D` and `$63` every 7 ticks, so each voice clicks 0..15 times a second at a changing rate. The parameter (stored at `$C710` in Blacksilver) only selects the sustain level through the table `1A 2A 4A 7A FA` (levels 1, 2, 4, 7, 15), i.e. loudness: the museum driver `415` line 4752 passes `TC AND 3`, the character menu `110` line 29 passes 4. It runs until another request replaces it. **Verified by Paul against the cartridge running in VICE (December 26): the renders are accurate; the effect is the crackling of a torch.** (10) **Original-disk comparison for Legacy** (`tools/decode_legacy_iffl.py`, `extraction/original-disk-comparison.json`; details in `RECOVERY_NEXT.md` section 5): the sound engine, all three effect tables, the music score and all 19 map files are byte-identical between the cartridge and an independent 2007 disk crack, so the Legacy audio and map results do not depend on Saxxon's conversion. Nothing comparable exists for Blacksilver. **Rule decision (Paul, December 26):** where cartridge and disk differ in a Legacy game rule, the recreation follows the disk release: bank interest capped at 5000 of the balance (`154` 5007/5008), the extra `V8=0` condition (`154` 1700), the exhibit message condition (`13A` 4162) and the disk's fortune text. `extraction/legacy-rule-decisions.json` holds both texts and two pending machine-code differences (`10F` `$1B54`, `173` random source). `legacy-machine-code-analysis.json` still records the cartridge's uncapped `bank_interest` formula; the decisions file overrides it. (11) **Interface ledger complete; stopping rule met.** Paul set the goal as enough information for an accurate web recreation (stopping rule at the top of `RECOVERY_NEXT.md`). `extraction/interface-ledger.json` plus the eight slice files in `extraction/interface-ledger/` cover every `SYS`, `PEEK` and `POKE` the BASIC programs use: Legacy 113 entries and 23 variable targets, Blacksilver 179 and 18, none left open or `unknown`. `extraction/analysis-corrections.json` lists what this pass found wrong in the older analysis files (they were not rewritten). `extraction/persistent-state.json` replaces the byte-level save work: what persists and the new-game images. `extraction/legacy-rule-decisions.json` holds Paul's disk-versus-cartridge choices. Final checks: 356 file hashes match, all JSON parses, maps regenerate byte-identically.
- [ ] Do not assume converted Xle PNG/WAV/Ogg resources are byte-equivalent to C64 payloads; prior exact/nibble/tile comparisons found no direct equivalence.

Evidence: `extraction/media-recovery.json` (`unresolved_gaps`) and `extraction/blacksilver-finale-archive-analysis.json` (`unresolved_gaps`).

### 6. Original-disk and secondary-reference verification

- [ ] Decode the original Legacy `GAME.D64` IFFL stream sufficiently to compare game files/maps/routines against the Saxxon cartridge and identify original-versus-patch differences. The outdoor-map comparison was not performed because the disk stores resources in one packed IFFL file.
- [ ] Cross-check remaining gameplay formulas and content against Xle only after original-byte/control-flow recovery. Xle is a secondary reference; preserve documented cartridge differences rather than normalizing behavior to Xle.
- [ ] Record any unavoidable unverified provenance explicitly instead of guessing.

### 7. Final extraction-completeness audit and repository handoff

- [ ] Re-run all extraction/export validators, including `python3 extraction/export-verified-maps.py`, and verify all **51 map export hashes** plus media/source hashes. The cartridge-free tools and their order are listed under 'File-ID rules and corrected attributions'; the map, request-map, town-parameter, sprite, binding and renderer-emulation outputs were last regenerated byte-for-byte on December 26.
- [ ] Produce a coverage ledger for all 356 extracted files: gameplay/media role, decoded semantics, exports, explicit Saxxon-only exclusion where applicable, and any intentional residual gaps. No gameplay-relevant file should remain merely presumed irrelevant; Saxxon-only features need no behavioral recovery. `extraction/file-request-map.json` is the per-file requester index to build it from.
- [ ] Ensure every BASIC `SYS`, `PEEK`, and `POKE` gameplay interface is either resolved, assigned to a documented non-gameplay role, or listed as a concrete blocker with address and caller.
- [ ] Consolidate decoded data, routines, state layouts, tests/verification commands, and residual limitations into machine-usable recovery artifacts for the new repository.
- [ ] Only after the above audit is accepted, generate the new repository with the deterministic game simulation separated from the future TypeScript presentation layer. Do not start implementation while extraction items remain unreviewed.
