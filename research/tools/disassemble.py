"""Produce load-addressed 6502 disassemblies for original code candidates."""

from pathlib import Path
import subprocess

from cartridge import EXTRACTED, game_files, read_chips

FILES = {
    ("legacy", "0FF"), ("legacy", "100"), ("legacy", "101"), ("legacy", "102"),
    ("legacy", "107"), ("legacy", "10D"), ("legacy", "114"), ("legacy", "11B"), ("legacy", "123"),
    ("blacksilver", "100"), ("blacksilver", "101"), ("blacksilver", "102"),
    ("blacksilver", "105"), ("blacksilver", "106"), ("blacksilver", "107"),
    ("blacksilver", "109"), ("blacksilver", "10D"), ("blacksilver", "116"), ("blacksilver", "200"),
    ("blacksilver", "213"), ("blacksilver", "304"), ("blacksilver", "305"),
    ("blacksilver", "400"),
}


def main() -> None:
    output = EXTRACTED / "disassembly"
    output.mkdir(exist_ok=True)
    for file in game_files(read_chips()):
        if (file.game, file.file_id) not in FILES:
            continue
        source = output / f"{file.game}_{file.file_id}_{file.load_address:04X}.bin"
        target = source.with_suffix(".asm.txt")
        source.write_bytes(file.data)
        subprocess.run(
            ["da65", "--cpu", "6502", "--start-addr", str(file.load_address), "-o", str(target), str(source)],
            check=True,
        )
    print(f"Disassembled {len(FILES)} engine candidates")


if __name__ == "__main__":
    main()
