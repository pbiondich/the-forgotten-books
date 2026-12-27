# research

The recovery of Legacy of the Ancients and Legend of Blacksilver from the original Commodore 64 data. Start with `RECOVERY_NEXT.md` (the short state of things and the stopping rule); `RECOVERY_HANDOFF.MD` has the long history and the evidence.

- Run the tools from this folder: `python3 tools/<name>.py`. Paths inside the documents and data files (`extraction/...`, `tools/...`) are relative to this folder.
- `extraction/` is what was recovered: the original files, maps, text, analyses, the interface ledger, Paul's rule decisions, and the audio as SID files.
- `.reference/` (not in the repository) holds the disk images of a 2007 release of Legacy and a copy of another remake, used only for comparison. The cartridge image itself is outside the project folder; the tools that read it say where.
- `extraction/media/audio-renders-resid/*.wav` are not in the repository either: `tools/render_with_vsid.py` makes them again from the SID files (it needs VICE's `vsid`), and `render_log.json` beside them records what each should contain.

Nothing in a book reads this folder when it runs.
