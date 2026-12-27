# Recovery handoff — targeted remaining work

Date: December 26, 2026

## Objective and current stage

Recreate Legacy of the Ancients and Legend of Blacksilver faithfully for web/mobile/PC. Original cartridge behavior is authoritative, except for the Legacy rules listed in `extraction/legacy-rule-decisions.json`, where Paul chose the disk release (December 26); Xle is a secondary reference. Preserve game-specific rules and keep the future deterministic simulation separate from TypeScript presentation.

**No application or deterministic simulation has been started. As of December 26 the extraction meets the stopping rule below: implementation can start.** Final checks run that day: all 356 extracted files match their inventory hashes, all JSON under `extraction/` parses, `export-verified-maps.py` regenerates the 102 map files byte-identically. Tools that read the cartridge image itself (`recover_content.py`, `recover_media.py`, `disassemble.py`) were not re-run in this pass.

Residual list for the build, none blocking: entries marked `inferred` in the ledger; each slice file's `open_questions` (for example what opens the Legacy fortress doors, if anything); sound calls whose arguments depend on game state (section 4); Blacksilver has no second source; Blacksilver's own decisions are in `extraction/blacksilver-rule-decisions.json` (Paul chose a proper card shuffle; Dragon Wheel's forced-win rule stays as in the game; fallback blips deferred). Ground truth for anything doubtful is the cartridge running in VICE.

This file is the concise current work queue. `RECOVERY_HANDOFF.MD` contains the detailed history, evidence, corrections, and older duplicated updates. Do not repeat investigations already marked complete there.

## Scope and stopping rule (Paul, December 26)

The goal is enough information to reproduce both games accurately as a modern web application. Stop when that is met; do not recover things only the original hardware or media needed.

- **Needed:** every rule the BASIC programs and the machine code they call apply to game state. All BASIC is recovered verbatim, so the open part is the machine code behind `SYS` calls and the memory cells behind `PEEK`/`POKE`. Sufficiency test: an interface ledger in which every `SYS`, `PEEK` and `POKE` used by a gameplay program is either presentation-only or has its inputs, outputs and state effects written down. A first rough count: BASIC calls about 95 distinct numeric `SYS` addresses in Legacy (about 820 call sites) and about 123 in Blacksilver (about 1,200); most are jump-table entries of the town, dungeon and overworld modules, and the existing analysis files document them by module, not per entry. This ledger is sections 2 and 6 combined and is the next work item. **Ledger complete (December 26).** `python3 tools/build_interface_ledger.py` writes `extraction/interface-ledger.json` and attaches the per-entry readings from `extraction/interface-ledger/<game>_*.json` (eight slice files written by delegated Opus agents, each covering an address range; role, arguments, returns, state effects, evidence and confidence per entry). Nothing is left open: Legacy 113 of 113 entries read (46 checked by running the original code against an independent model, 59 read from code, 8 inferred) plus 23 of 23 calls through variables; Blacksilver 179 of 179 (197 readings because one address can mean different files in different programs: 84 emulated, 96 read from code, 17 inferred) plus 18 of 18. No entry has role `unknown`. The inferred ones and each slice's `open_questions` are the residual list; `summary.unknown_or_inferred` in the ledger names them. Spot checks by the main session: slice coverage against the ledger, the overworld result codes against BASIC's branch table, the Blacksilver encounter tables against the file bytes, `Q2` in file `112`, tile thresholds agreeing between two independent slices.
- **Corrections to older analysis files** found by this pass are collected in `extraction/analysis-corrections.json` (Blacksilver encounter tables and dungeon entry addresses, Dragon Wheel, Hard Rock Melee, the Taragas fight, Legacy Flip-Flop and stadium details). The older files were not rewritten; the corrections file and the ledger slices take precedence.
- **Reduced and done:** saves (section 1); see `extraction/persistent-state.json` (new-game images in files `112` and `10E`, what persists, what the save preparation packs, what does not persist). A web application stores state its own way, so the byte layout on disk or flash is not needed. What is needed: which state persists (the BASIC variables and arrays, plus any memory cells the save preparation packs into them) and what save and load change in play.
- **Reference only:** pixel-exact projection engines, the four unbound graphics files and actor sprite sheets (section 3), since presentation is being redrawn. Keep only what decides play: what a view lets the player see, reach or hit.
- **Done:** maps, text, audio, the original-disk comparison and the rule decisions from it.

## Completed recovery — do not reopen without new evidence

- All 128 cartridge CHIP packets verified; 356 original files extracted with hashes and boundaries in `extraction/inventory.json` and `extraction/files/`.
- All 49 BASIC programs recovered and exhaustively indexed. BASIC request/file-ID mapping is complete in `extraction/file-request-map.json`.
- Map recovery complete: 49 recovered maps plus two graphics-resource instances, representing 48 unique matrices. Verified by `extraction/export-verified-maps.py` and `extraction/map-recovery.json`.
- Overworld renderer semantics and viewport mapping verified; earlier fencepost reports were retracted.
- Town names and town parameter blocks decoded. Overworld encounter sprites recovered with their actual composition.
- Requested minigame gameplay overlays and drivers analyzed; remaining minigame work is cosmetic only.
- Blacksilver archive text, prisoner tips, finale data, Taragas mechanics, and arena data extracted.
- Many exact combat, monster, progression, shop/economy, RNG, movement, and persistence rules are recorded in the machine-code analysis JSON files. Preserve those findings.
- Audio: effect engine decoded, every BASIC effect request traced in its real table state, both games' theme music recovered and confirmed by ear. See section 4.

## Targeted remaining gaps

### 1. Persistent saves — both games

- Legacy: trace banked targets behind `$F712/$F718`, character-disk/EasyFlash allocation, the raw saved BASIC variable stream, and `SYS49287/$C4A4`.
- Blacksilver: reconstruct the flash/disk filename write loop and `$9000..$A000` transport in `save_blob_transport`; recover `ST%`, `PI%`, `PW%`, `PQ%`, `PM%`, `MQ%`, and `AH%` serialization/restoration in `save_array_payloads`.
- Verify save/load round trips at byte and gameplay-state levels.

Started December 26 (Legacy). Approach changed: derive the Legacy save format from the decoded disk release (save program = disk member 83, file `153`; character-disk code in the resident image that corresponds to `101`), and use the cartridge's flash path only as a cross-check, since that path is the conversion's own. First reading of the save programs (disk `153` against cartridge `153`/`17E`, which are identical to each other):

- Common preparation, lines 200..230: `ST%(26..29)` (or only 25 when `ST%(12)>0`) are filled from `SYS11309,I-25` (`S0*256+S1-32767`, or 32767 when `S0=255`); `ST%(30)` packs three 5-bit values read with `SYS5955`; the same three values are written back with `SYS5952`; when `ST%(34)=0`, `ST%(9)=V0`.
- Disk: `SYS49284,0,0` reads the character-disk directory into memory; lines 321..340 look the character name `NA$` up in eight 32-byte entries starting at 10757 (`$2A05`), taking `Q=PEEK(entry+17)`; `SYS49281,Q,0` writes the save for slot value `Q`. Disk member 0 (`100` on the disk side, a raw 256-byte block for `$2A00`) is that directory buffer's initial content.
- Cartridge: `SYS49245,002D,0039,9800` copies the BASIC pointers `$2D..$39` to `$9800`, then `SYS49281` with no arguments. So the saved state includes the BASIC variable-area pointers, i.e. the save is a dump of BASIC variable memory rather than a list of named fields.
- Not yet read: what `SYS49281` (`$C081`) writes on the disk side (memory range, track/sector layout, how `Q` selects the slot), the matching load (`SYS49287`), and the directory entry format.

Evidence: `extraction/legacy-machine-code-analysis.json` and `extraction/blacksilver-machine-code-analysis.json` persistence gaps.

### 2. Remaining gameplay helpers and state meanings

- Legacy: finish `SYS11264..11309` map/encounter helper side effects; assign meanings to aggregated `ST11`, `EX`, `ST32`, and transient `ST34` uses.
- Blacksilver: resolve `$31EB` comparison arithmetic and `$2939` contextual event indices; name collision results from `$72AD/$72E0/$730B`; assign meanings to aggregated `ST%(0..55)` and packed persistent flags; prove `$B79E/$BDCD` HP mutation semantics.
- Legacy machine-code coverage remains a partial verified checkpoint, including file `119` display/raycast lookup tables `$70D6..$7194` and gameplay-relevant overlays not already covered.
- Resolve inventory entries still classified `data-or-machine-code` only as needed to establish gameplay/media roles or explicit Saxxon-only exclusions. Start with `extraction/file-request-map.json`; do not broadly audit menu/trainer/container code.

Evidence: the two machine-code analysis files, `extraction/state-index-usage.json`, and `extraction/inventory.json`.

### 3. Graphics and projection

- Trace dungeon/exhibit projection engines and export representative runtime wall/exhibit composites if needed to establish presentation semantics.
- Unbound graphics sources: four remain (Legacy `11A`, `13B`; Blacksilver `111`, `431`). **Blacksilver `118` is the title picture** (multicolour bitmap; layout and display setup from boot program 103 lines 21 and 31..33 and the colour copy in file `117`): `tools/export_title_picture.py`, `extraction/media/blacksilver/118_title_picture.png`, viewed. Legacy `11A` (`$6000..$6C7F`) ends exactly where the dungeon display code `119` (`$6C80`) begins and is loaded by the dungeon driver, and `13B` is loaded at `$6000` by the museum driver `13A` (MUSDRV); both belong with the projection-engine item above, not with tile graphics.
- Interpret casino/Trap Shoot graphic resources through their routed callers. Blacksilver archive files `41B..42E` are already known to be screen-RAM images; their active character sets still need binding.
- Town/castle/dungeon actor sprite sources, the overworld object sprite at `$34C0`, and remaining minigame frame sequencing are unresolved. Do not reopen the already reclassified map-matrix “sprite sheets.”

Evidence: `extraction/media-binding.json`, `extraction/media-recovery.json`, `extraction/charset-patches.json`, and `extraction/blacksilver-finale-archive-analysis.json`.

### 4. Audio

Closed for the current milestone (December 26). Detail and evidence: `RECOVERY_HANDOFF.MD`, queue section 5, update (7).

- **Effects.** Each literal `SYS $C706,id` request is traced under the effect-table load stack its BASIC program really has (`tools/build_sfx_contexts.py`; `extraction/media/audio-traces/sfx_request_contexts.json`, `<game>_sfx_contexts.json`). The older one-trace-per-overlay set (`<game>_sfx.json`, 100 subtunes) paired ids with tables their programs never load and is superseded for deliverables.
- **SID files** (`extraction/media/sid/`, index `sid_index.json`): `legacy_sfx_1.sid` (60 subtunes), `legacy_sfx_2.sid` (3), `blacksilver_sfx_1.sid` (60), `blacksilver_sfx_2.sid` (16), `blacksilver_title_music.sid`, `legacy_music.sid` (2). All flagged NTSC/6581: both scores are within 4 cents of equal temperament at the NTSC SID clock and 35 cents off at PAL. Effect subtunes and music stubs carry a 30-tick lead-in so a renderer can cut the pop of the first volume write.
- **Legacy theme recovered.** Score file `106` (`$85C0`) through table `107` ids 11 (title and victory sequence, with introduction) and 12 (theme alone); original engine, about 150 s.
- **Blacksilver title/celebration theme recovered** (driver/score `116` = `231`, start sequence from file `117`).
- **reSID renders** (VICE `vsid`, `tools/render_with_vsid.py`): 142 WAVs in `extraction/media/audio-renders-resid/`, measured in `render_log.json`. Paul confirmed both themes by ear and spot-checked effects (Legacy 37 explosion good).
- **Blacksilver fallback blips are in the game data.** Ids 17 and 37 have no data in any Blacksilver table, id 18 none in the dungeon-side tables, ids 19 and 38 none in the full table; requests for them ("THE CASE EXPLODES!", "HYPNOTIC ATTACK!", "BRAIN DRAIN", three demo requests) play the engine's stock 10-tick blip. Paul: decide at remake time whether to keep the blip or substitute a sound. Not checkable against original Blacksilver disks (none on hand).
- Ids 1 and 2 are stop commands (chip reset, voices off), not sounds.
- Blacksilver two-argument effect 5 is the torch crackle (open-ended click train; the parameter is its loudness, 0..4). Paul compared the render with the cartridge in VICE: accurate.
- `sidplayfp` is not installed and not needed; `tools/render_with_sidplayfp.py` was never run.

Remaining, non-blocking:

- Every BASIC tone call (`SYS Q3,a,b,c,d`) and two-argument effect call (`SYS Q2,parameter,id`; both games: Legacy's `Q2` is not assigned in BASIC but preset to 50944 by the variable image in file `112`, which an earlier pass missed) is enumerated and, where the arguments are literal or can take only a few values, traced and rendered: `tools/trace_call_coverage.py`, `audio-traces/<game>_call_traces.json` (29 tone streams, 11 two-argument streams). Requests whose id is chosen by one comparison ("38+8*(TN>15)") are in the per-request set. The earlier Blacksilver tones `prompt` (1,1,0,0) and `short_tone` (100,4,0,0) were test values, not calls the game makes, and are removed.
- Open, with expressions listed in `<game>_call_traces.json`: tone calls with variable arguments (Legacy `243,J,4,1`, `35,15+N/5,1,3`, `48,12+6*V2,1,3`; Blacksilver `138,SF,2,10`, `48,12+6*V2,1,3`, `48,12+8*V2,1,3`), Blacksilver two-argument calls `1,MT+30`, `S2/3,S`, `VB-1,30+MT`, `VB-1,32+MT`, and requests with a variable id (`S`, `S%`, `SF`, `I`, `Q`, `SC`, `32+MT`). Their value ranges need the surrounding game logic. Parameter bytes supplied by machine code are still unmapped.
- Legacy title: whether the code at `$1300` (`SYS4864`) installs a raster interrupt (tick once per frame instead of 60 per second) is unread.
- Effect load stacks apply a program's own table loads in line order, which is not always execution order (demo programs `117`, `11B`).
- Housekeeping done: `extraction/media/audio-renders/` (rough synthesis, 102 files) and both `_superseded/` folders were deleted on Paul's instruction (December 26). `tools/render_sfx_set.py` and `tools/render_sid.py` would recreate the rough set and are obsolete.

### 5. Original-disk verification

- Decode Legacy `GAME.D64` IFFL sufficiently to compare gameplay files/maps/routines with the Saxxon cartridge and identify original-versus-patch differences. Inspect suspected gameplay patches only; do not start a separate Saxxon menu/trainer audit.

**Decode and comparison done (December 26); classification of the differences is open.** `python3 tools/decode_legacy_iffl.py` (about 12 s) writes `extraction/original-disk/legacy/` (124 members) and `extraction/original-disk-comparison.json`. Work by a delegated agent; re-run and spot-checked here (90 members equal the cartridge files by SHA-256 and load address).

- The reference disks are a 2007 crack re-release ("cracked by Antitrack and 6R6", +8 trainer, "loader fixes", "bugfix"; loader "N0SDOS V1.3"), not pristine disks. Member n of the archive is BASIC file request n; packed members use an Exomizer-style stream and were decoded by running the disk's own decruncher in `tools/mos6502.py`.
- **Identical (90):** includes the sound engine `10A`, effect tables `107`/`114`/`11B`, music score `106`, and all 19 `map-data` files. So the Legacy maps and all Legacy sound data are the same in two independent lineages.
- **Same BASIC, only line-link pointers differ (8):** `117`, `12E`, `131`, `16D`, `16F`, `172`, `174`, `177`.
- **Differs (15):** `100`, `101`, `102`, `103`, `104`, `10F`, `113`, `116`, `118`, `134`, `13A`, `14E`, `153`, `154`, `173`. Cartridge only: `L.A`, `0FF`, `EFF`, `17C`, `17E`, `A00`, `A01`, `FF0`, `FF2`, `FF3`. Disk only: `10E`, `12F`, `130`, `135`..`139`, `152`, `17A`, `17B`.
- Proven cartridge-specific: `102` `$C4C3` calls `$DF03` (the EasyFlash loader entry) where the disk has `STA $D020`. Proven crack-specific: disk `14E` lines 27000/27010 load and checksum member `152`, a release-group welcome screen.
- Cartridge `EFF` is the disk's message text (members 134..136) unpacked, with repeated copies dropped and one fortune different (disk "YOU MUST USE EACH MUSEUM DISPLAY TO ITS FULLEST", cartridge "THE WINGED HORSE CAN FLY ACROSS THE SEA").

Still to do (each needs reading the code, not more decoding):

- **Differences read (December 26).** Which side is the 1987 text is still undetermined for all of them; the pattern (extra conditions and a cap on the disk side) would fit two official revisions, with the disk the later one, but nothing proves it.
  - *Rules that change play.* **Decided by Paul, December 26: follow the disk release** for the first four (bank interest cap, line 1700 condition, exhibit message, fortune text); recorded with both texts in `extraction/legacy-rule-decisions.json`. The `10F` and `173` items were read afterwards and are not rules (`10F` writes the dimension-count byte of the first BASIC array's header, the shape of a tamper trap; `173` only differs in how often it re-initialises the voice-3 random source); see the same file. Paul's calls: the casino is to be truly random (proper uniform source, same ranges), and the `10F` write is dropped.
    - `154` (town driver) bank interest, lines 5007/5008: disk `N=BU:IF N>5000 THEN N=5000` then `BU=INT(BU+N*(INT(TM)-ST%(36))/999)`; cartridge `BU=INT(BU+BU*(INT(TM)-ST%(36))/999)`. Disk caps the interest-earning balance at 5000; cartridge has no cap.
    - `154` line 1700: disk `IF S0<>215 AND AF=0 AND V8=0 THEN 1730`; cartridge lacks `AND V8=0` (V8 is the theft/"DISCOVERED!!" counter set at 2100/2110).
    - `13A` (museum driver) line 4162: disk `IF V4>0 AND (V2<>1 OR V4<>1) THEN PRINT:GOTO4164`; cartridge `IF V4>0 THEN ...`. On the disk, exhibit 1 with V4=1 still prints "YOU HAVEN'T USED THIS EXHIBIT."
    - `EFF` text: one fortune differs (see above).
    - `10F` `$1B54`: disk `LDY #4 / STA ($F7),Y / RTS`; cartridge replaces the store with two NOPs. What the store writes is unread.
    - `173` (casino code loaded by `172`): voice-3 noise is the random source. Disk re-initialises voice 3 (`$7868`, noise with gate off) before every read of `$D41B`; cartridge initialises once (noise with gate on) and reads `$D41B` directly.
  - *Not rules:*
    - `14E` (overworld driver): disk line 1202 `Q1=-Q1*(TN<>10)`, line 1205 `GOSUB27000`, and lines 27000/27010 belong to the release-group museum screen and its checksum (line 1202 zeroes the effect-entry variable when the museum is entered); the cartridge enters the museum directly (`IF TN=10 THEN 3111`). Disk-only line 1303 `IF RND(1)<.5 THEN Q3=-Q3*(PEEK(511)=8)` zeroes the tone-entry variable half the time unless `PEEK(511)=8`: a tamper check of the same style, whose author (publisher or release group) is not established. Lines 3110/3111 only move `POKE53269,0`. Line 3010: disk also prints "PEGASUS SETS YOU DOWN" (`GOSUB3450`) at the end of the outbound flight; **Paul chose the disk behaviour here too** (in the decisions file).
    - `116` line 1040: disk calls `GOSUB4500` (read the character name from `$10C2..`) before testing `PEEK(786)`, cartridge after. `118` line 3510: disk loads the disk save program (request 83), cartridge the flash one (126).
    - `102` `$C20B..$C212` (`JSR $C64B / LDX #$08 / JMP $A437`) and `101` `$A8D8..$A8E1` (two argument fetches) are NOPs on the cartridge; the first passes device 8, the purpose of the second is unread. `113` writes `$DD00` with the same VIC bank bits and different serial-line bits.
- Save path: `153`/`17E` and the character-disk code in `101`/`104` differ by design (disk vs flash); belongs with section 1.
- Not determined: which side is the 1987 original where they differ; what the release's "bugfix" is; whether the trainer patches game code at run time; purpose of the eight all-zero 1,024-byte disk members at `$9000`.

### 6. Final audit before implementation

- Regenerate and verify map, media, and source exports/hashes using the commands in `RECOVERY_HANDOFF.MD`.
- Produce a coverage ledger for all 356 files: role, decoded semantics, exports, explicit Saxxon exclusion, or intentional residual gap.
- Resolve or document every gameplay-relevant BASIC `SYS`, `PEEK`, and `POKE` interface.
- Consolidate machine-usable recovery artifacts and residual limitations.
- Only after these checks are accepted, generate the new repository with deterministic simulation separated from presentation.

## Working rules

- Do not repeat completed map, overworld-renderer, minigame, or broad resource-discovery investigations.
- Do not treat Xle converted PNG/WAV/Ogg files as byte-equivalent to original C64 payloads.
- Do not port Saxxon menu, trainer, documentation, EasyFlash loader/save, or container-only features.
- Keep exact original formulas and game-specific differences; do not normalize them to Xle approximations.
- Update this concise queue when a targeted gap closes; use the old handoff only for detailed evidence and historical corrections.
