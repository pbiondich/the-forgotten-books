"""Runs sprites/scripts/generate_sprites.py with both providers replaced by stand-ins. Run from sprites/ by art.test.mjs."""
import base64
import contextlib
import io
import json
import os
import sys
import tempfile
import types
from pathlib import Path
from unittest import mock

sys.path.insert(0, "scripts")
import generate_sprites as g

PNG = b"a picture"
sent = []


class Answer(io.BytesIO):
    headers = {}


def openrouter(req, timeout=None):
    assert req.full_url == g.OPENROUTER_CHAT_URL, req.full_url
    assert req.get_header("Authorization") == "Bearer stand-in"
    body = json.loads(req.data)
    assert body["modalities"] == ["image", "text"] and body["image_config"] == {"aspect_ratio": "3:2"}
    *pictures, words = body["messages"][0]["content"]
    assert all(p["type"] == "image_url" and p["image_url"]["url"].startswith("data:image/png;base64,") for p in pictures)
    sent.append((body["model"], [base64.b64decode(p["image_url"]["url"].split(",", 1)[1]) for p in pictures], words["text"]))
    url = "data:image/jpeg;base64," + base64.b64encode(PNG).decode()
    return Answer(json.dumps({"choices": [{"message": {"images": [{"image_url": {"url": url}}]}}], "usage": {"cost": 0.01}}).encode())


def gemini(model, contents, config):
    *pictures, words = contents
    sent.append((model, pictures, words))
    part = types.SimpleNamespace(inline_data=types.SimpleNamespace(data=PNG))
    return types.SimpleNamespace(candidates=[types.SimpleNamespace(content=types.SimpleNamespace(parts=[part]))])


client = types.SimpleNamespace(models=types.SimpleNamespace(generate_content=gemini))
fake_types = types.SimpleNamespace(GenerateContentConfig=dict, ImageConfig=dict)
fake_genai = types.SimpleNamespace(Client=lambda api_key: client, types=fake_types)
modules = {
    "google": types.SimpleNamespace(genai=fake_genai), "google.genai": fake_genai, "google.genai.types": fake_types,
    "PIL": types.SimpleNamespace(Image=types.SimpleNamespace(open=lambda p: Path(p).read_bytes())),
}


def run(*argv, **keys):
    """The pictures and words that were sent, and what was printed."""
    sent.clear()
    said = io.StringIO()
    clean = {k: v for k, v in os.environ.items() if k not in ("GEMINI_API_KEY", "OPENROUTER_API_KEY")}
    with mock.patch.dict(os.environ, clean | keys, clear=True), mock.patch.dict(sys.modules, modules), \
            mock.patch("urllib.request.urlopen", openrouter), mock.patch.object(sys, "argv", ["generate_sprites.py", *argv]), \
            contextlib.redirect_stdout(said):
        g.main()
    return list(sent), said.getvalue()


def stops(*argv, **keys):
    try:
        run(*argv, **keys)
    except SystemExit as stop:
        return str(stop)
    raise AssertionError(f"{argv} did not stop")


CASES = [
    ("characters", "guard", "guard", ["master/master_reference.png"], "CHANGE ONLY WHO IT IS"),
    ("steps", "hero_ring_mail", "hero_ring_mail__step_near", ["out_6x/hero_ring_mail.png"], "CHANGE ONLY THE LEGS AND ARMS"),
    ("creatures", "giant_slug", "giant_slug", ["master/creature_mound_green.png", "originals/giant_slug.png"], "#00FF00"),
    ("things", "key_iron", "key_iron", ["master/thing_key.png"], "CHANGE WHAT IT IS"),
]
PROVIDERS = [("gemini", "GEMINI_API_KEY", "gemini-2.5-flash-image", ".png"), ("openrouter", "OPENROUTER_API_KEY", "google/gemini-nano-banana-3", ".jpg")]

for provider, key, model, ext in PROVIDERS:
    for kind, only, name, pictures, words in CASES:
        with tempfile.TemporaryDirectory() as out:
            argv = ["--kind", kind, "--only", only, *(["step_near"] if kind == "steps" else []), "--out-dir", out]
            made, _ = run(*argv, **{key: "stand-in"})                     # --provider auto finds the key that is there
            assert len(made) == 2, (provider, kind, len(made))
            for used, images, prompt in made:
                assert used == model and words in prompt, (provider, kind)
                assert images == [Path(p).read_bytes() for p in pictures], (provider, kind)
            assert sorted(p.name for p in Path(out).iterdir()) == [f"{name}_c1{ext}", f"{name}_c2{ext}"]
            again, said = run(*argv, "--provider", provider, **{key: "stand-in"})
            assert not again and said.count("[skip]") == 2, (provider, kind, said)

with tempfile.TemporaryDirectory() as out:
    for k, ext in enumerate((".png", ".jpg", ".jpeg"), 1):
        (Path(out) / f"guard_c{k}{ext}").write_bytes(PNG)
    made, said = run("--only", "guard", "--candidates", "4", "--out-dir", out, OPENROUTER_API_KEY="stand-in")
    assert len(made) == 1 and said.count("[skip]") == 3, said

    both = {"GEMINI_API_KEY": "stand-in", "OPENROUTER_API_KEY": "stand-in"}
    made, _ = run("--only", "pixie", "--kind", "creatures", "--candidates", "1", "--out-dir", out, **both)
    assert made[0][0] == "gemini-2.5-flash-image"
    made, _ = run("--only", "strider", "--kind", "creatures", "--candidates", "1", "--provider", "openrouter", "--model", "another", "--out-dir", out, **both)
    assert made[0][0] == "another" and len(made[0][1]) == 2

    assert "GEMINI_API_KEY or OPENROUTER_API_KEY" in stops("--only", "guard", "--out-dir", out)
    assert "Set OPENROUTER_API_KEY" in stops("--only", "guard", "--provider", "openrouter", "--out-dir", out, GEMINI_API_KEY="stand-in")
    missing = stops("--kind", "steps", "--only", "hero", "--done-dir", out, "--out-dir", out, **both)
    assert "finish hero first" in missing, missing
