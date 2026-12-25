"""Write src/words.ts from data/places/text.json: what people say in the cathedrals, tombs, fortress and ending, by the line numbers the docs use."""
import json, os, re
from edited import edited
at = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
d = json.load(open(at + '/data/places/text.json')); c = json.load(open(at + '/data/places/tomb-creatures.json'))
tidy = lambda t: re.sub(r'\n{3,}', '\n\n', re.sub(r'[ \t]+', ' ', t.replace('\t', ' '))).strip().replace('frought', 'fraught')
out = '// Written by tools/words.py from data/places. The original\'s own words, by the line numbers used in docs/original-endgame.md.\nexport const WORDS = {\n'
for k, v in d.items():
    if k != 'castle': out += f'  {k}: {json.dumps([tidy(t) for t in v], ensure_ascii=False)},\n'
out += '} as const;\n/** The creatures of the tombs, and where they start: some wait, some hunt. */\nexport const TOMB_CREATURES = '
out += json.dumps([[x['name'], x['strength'], x['hp']] for x in c['creatures']]) + ' as const;\nexport const LAIRS = ' + json.dumps({29: c['rivercrest'], 30: c['twilight']}, separators=(',', ':')) + ' as unknown as Record<number, { still: [number, number][]; hunt: [number, number][] }>;\n'
open(at + '/src/words.ts', 'w').write(edited('words', out))
