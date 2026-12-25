"""The copy edit of the original's words. data/copy-edit.json holds, for each written file, the original line and the line the game shows."""
import json, os
def edited(name, text):
    """Put the edited lines into the text of src/<name>.ts, just before it is written."""
    book = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'copy-edit.json')))[name]
    for old, new in book.items():
        hit = [q for q in {json.dumps(old), json.dumps(old, ensure_ascii=False)} if q in text]
        assert hit, f'{name}: not found: {old[:60]}'
        for q in hit: text = text.replace(q, json.dumps(new, ensure_ascii=False))
    return text
