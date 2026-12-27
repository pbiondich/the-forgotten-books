import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/game.ts'; import * as Q from '../src/story.ts'; import { remember, story } from '../src/tale.ts';
const texts = (g: Game) => story(g.s).map((m) => `${m.day ?? '-'} ${m.text}`);
test('the story keeps each thing once, on its day, and every death', () => {
  const g = new Game(() => 1); g.begin(); remember(g.s); assert.deepEqual(texts(g), ['1 You set out from the shore near Folman.']);
  g.enterPlace(4); g.s.hero.day = 3; remember(g.s); remember(g.s); assert.equal(texts(g)[0], '3 You first set foot in Folman.'); assert.equal(texts(g).length, 2);
  g.s.town = null; g.s.hero.day = 5; g.s.hero.hp = 0; g.checkDeath(); remember(g.s); remember(g.s); assert.equal(texts(g)[0], '5 You died on the road, and Mesron pulled you back.'); assert.equal(texts(g).length, 3);
  g.resurrect(); g.s.hero.day = 9; g.s.hero.hp = 0; g.checkDeath(); remember(g.s); assert.equal(texts(g).filter((t) => /died/.test(t)).length, 2);
  Q.gives(g.s.quest, Q.WAND, Q.BREAD); g.s.hero.rank = 1; remember(g.s); assert.ok(texts(g).includes('9 You gained the Wand of Power.')); assert.ok(texts(g).includes('9 Mesron named you Adventurer.')); assert.ok(!texts(g).some((t) => /Bread/.test(t)));
  assert.ok(!texts(g).some((t) => /undefined|treasure|strange/.test(t)));
});
test('an older save gets its story without days, and a visit gets none', () => {
  const g = new Game(() => 1); g.begin(); g.s.hero.day = 80; g.s.hero.rank = 2; g.s.quest.stage = 4; g.s.quest.been = [4, 7, 26, 112]; delete g.s.tale; const h = new Game(() => 1, JSON.parse(JSON.stringify(g.s))); remember(h.s);
  const t = texts(h); assert.ok(t.includes('- Mesron named you Scout.')); assert.ok(t.includes('- You found the ruins of Cramford.')); assert.ok(t.includes('- Cramford fell to Mantor.')); assert.equal(t.at(-1), '1 You set out from the shore near Folman.');
  const v = new Game(() => 1); v.s.tour = true; remember(v.s); assert.equal(story(v.s).length, 0);
});
