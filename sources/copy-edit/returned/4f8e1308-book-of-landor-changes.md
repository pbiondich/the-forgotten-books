# The Book of Landor: Copy Edit Changes & Notes

> [!NOTE]
> **470 substantive edits** + **68 typography-only updates** across all 1,578 entries. All codes, `{placeholders}`, `{this | that}` choices and `{maybe: ...}` blocks have been verified intact, with zero em-dashes.

A cohesive, accessible, lightly sarcastic copy edit of all 1,578 game entries: keeping the epic story beats grand, adding a dry wink to everyday moments, and making UI, settings and instructions effortless for a 10th grader to read.

## Style Sheet Applied

- **Voice:** Grand and sweeping for story climaxes (Opening, Mesron, Seacrest, tomb guardians, Conclave, Ending); light-hearted with subtle dry sarcasm in towns, shops, casino, looting, guards, death and coffin mishaps.
- **Accessibility:** Removed archaic or UK-idiomatic phrasing (*“have not got them”*, *“gone round”*, *“untended”*, *“put up their swords”*, *“All of it settles down”*) while keeping **British spellings** (*armour, rumours, travellers, coloured, offence, valour, vapour, centre*) in prose and preserving classic 1988 shop/place/creature names.
- **Typography:** Standardised on curly quotes (`“...”`, `‘...’`), curly apostrophes (`’`) and proper ellipses (`…`), with no em-dashes anywhere. *(Note for Claude: verify the in-game pixel/bitmap fonts render curly quotes and ellipses cleanly; convert back to ASCII if any retro font lacks those glyphs.)*
- **Consistency:** Title-cased proper keys and artefacts (`Gold Key`, `Onyx Key`, `Black Key`, `Book of Magic`, `Orb of Enchantment`); retired `H.P.` in favour of `hit points` (prose) and `HP` (compact deltas); lowercased `gold` with commas in four-digit numbers (`1,000`, `1,500`, `2,000`, `3,000`, `5,000`); removed double spaces after periods.
- **Special 1988 updates:** Renamed `BEAST-2` (`Gypsy Imp` → `Rogue Imp`), trimmed leading `A ` from `BEAST-65` (`Vision`) and `BEAST-66` (`Squealer`), and updated `RUMOUR-23` (`Room of Maps` → `Hall of Maps`).

## Bugs & Code Flags for Claude

All flagged in place with `<<comments>>` in both files:

- `END-2` (`w{number}`): looks like an internal/debug token rather than player-facing text.
- `PAD-6` (`Strength +10`): appears misfiled under controller button hints (`Pages`, `Zoom`, `Aim`, `Look closer`, `Actions`).
- `FIGHT-68` (`foe{number}`), `ITEM-46` (`relic{number}`), `MENU-4` (`page{page}`): appear to be internal labels or missing a space.
- `FIGHT-65` & `FIGHT-70`: exact duplicates (`hit point`).
- `FIGHT-38` (`{An  | A }{creature}`): fixed double space after `An`.
- `LAND-26` (`That place is not built yet.`): check whether this dev stub is still reachable.
- `TOMB-3` & `TOMB-5`: `TOMB-3` is a trailing-concatenation fragment (`Thank you for returning the`); `TOMB-5` had no period/verb (updated to `The priest won’t let you pass.`, revert if concatenated).
- `BEAST-65` (`A Vision`) & `BEAST-66` (`A Squealer`): trimmed leading `A ` to avoid `the A Vision` / `A A Squealer` in combat.
- `OPEN-7`/`OPEN-9`/`END-11`/`END-14`: quotation marks standardised assuming separate slide captions (annotated in `<<comments>>` in case any pair renders in one block).

## Substantive Edits (470 entries)

Each entry is shown in paste-ready `CODE` format, with the original text directly beneath for quick review.

### Title screen, naming your hero, and dying

`TITLE-3` True to the 1988 original. You start broke, fights are long, and death strips away your gear, your magic and all but 200 gold.
- *Was:* The original's own numbers. You start poor, fights are long, and death takes your gear, your magic and all but 200 gold.

`TITLE-4` The same story and the same prices, with less sting. Fights take half as long, guards are slower to spot you, and death lets you keep your gear and half your gold.
- *Was:* The same story and the same prices. Fights take half as long, guards are slower to see you, and death leaves you your gear and half your gold.

`TITLE-5` Choose your difficulty
- *Was:* How hard the game is

`TITLE-7` What shall we call you?
- *Was:* What are you called?

`TITLE-10` Your current game is safely tucked away under Saved games.
- *Was:* The game you were playing is kept under Saved games.

`TITLE-17` {maybe: You can try the last road again with everything you brought to it, or }Mesron can call you back from the winds of time. {You’ll wake with 200 hit points, some food, 200 gold, a single dagger and battered armour, with no magic to speak of. Your keys and banked gold stay safe. | You’ll wake with 200 hit points and all your gear{maybe: , though {number} of your gold won’t make the trip}. Your banked gold stays safe.}
- *Was:* {maybe: You can take the last road again, with all you brought to it. Or }Mesron can call you back from the winds of time. {You will have 200 hit points, food and gold, but no magic, one dagger, and little of your armour. Your keys and your gold in the bank are safe. | You will have 200 hit points and all that you carry{maybe: , but {number} of your gold will be gone}. Gold in the bank is safe.}

`TITLE-23` Mesron pulls you back from the winds of time.
- *Was:* Mesron resurrects you from the winds of time.

`TITLE-24` {number} gold didn’t survive the trip back.
- *Was:* {number} of the gold you carried is gone.

`TITLE-25` You wake with 200 gold, a dagger and {your | some} {armour} to put on.
- *Was:* You have 200 gold, a dagger, and {your | some} {armour} to put on.

### The opening

`OPEN-3` {hero}, on your home world of Questron, you teamed up with the great wizard Mesron to defeat the evil sorcerer Mantor and seize his Book of Evil Magic.
- *Was:* {hero}, with the aid of the great and kind wizard Mesron, you sought and destroyed the evil wizard Mantor and retrieved the immensely evil book of magic.

`OPEN-4` Yet the book’s dark power cannot be destroyed, and while it exists, Questron will never be safe.
- *Was:* But this was only the first part of your quest.

`OPEN-5` As Mesron’s spell carries you across an endless black void, his voice reaches you:
- *Was:* Through what seems to be an endless black void you hear Mesron's voice:

`OPEN-6` “The Evil Book was forged long ago on a distant planet by six twisted sorcerers.”
- *Was:* “The evil book was created long ago on a distant planet. It is the creation of six twisted sorcerers.”

`OPEN-7` “I am sending you to that world, Landor, and back to the age before the book was ever written.” <<Added closing quote assuming OPEN-7 and OPEN-8 show as separate captions; remove if rendered together in one block.>>
- *Was:* “You are traveling to the planet Landor, the book's origin, and back to the time before the book was made.

`OPEN-8` “You must stop the Evil Book from ever being created!”
- *Was:* You must prevent the book from ever being created!”

`OPEN-9` “Though you are a Baron on Questron, you will arrive on Landor with no title, no gold and no allies.” <<Added closing quote assuming OPEN-9 and OPEN-10 show as separate captions; remove if rendered together in one block.>>
- *Was:* “Although you are now a baron on Questron, you will have no title on Landor.

`OPEN-10` “Remember the people of Questron, and good luck.”
- *Was:* Remember your people and good luck.”

`OPEN-11` Blinded by sudden sunlight, you squint at an unfamiliar shore.
- *Was:* Blinded by the sun, you begin to take in your surroundings.

`OPEN-12` You feel strangely weaker, almost younger…
- *Was:* You feel somewhat weaker, almost younger...

### Mesron

`MESRON-1` Do not be afraid. The Hall of Visions lets us speak across time and space, and you have done well to reach it! By my power, I name you Adventurer!  
Agility +5, Strength +5!  
Still, this hall is fading with age. Find the Wand of Power soon, or my voice will be lost to you. I am counting on you.
- *Was:* Be not afraid. The Hall of Visions lets us talk past the bounds of time and space. You have done well on your quest! By my power I appoint thee adventurer! ↵ Agility +5, Strength +5! ↵ The Hall of Visions grows weak with age. You must find the Wand of Power soon or we will be unable to speak. I am counting on you.

`MESRON-2` The Wand! I feared you would reach it too late. Well done, noble Adventurer. I hereby name you Scout! Stamina +10!
- *Was:* The Wand! I was fearful you would find it too late. You have done well, noble adventurer. I hereby appoint thee Scout! Stamina +10

`MESRON-3` You have succeeded beyond my hopes. By my power, I name you Apprentice! Strength +10! Take this Silver Key; it replaces every other key in the castle.  
Yet even in victory, dark news follows. Time is short: Mantor will soon arrive on Landor in search of the Evil Book. You must cross to the Realm of Sorcerers. It is our only chance.
- *Was:* You have succeeded beyond my hopes. By my power I appoint thee Apprentice! Strength +10! Here is a silver key to replace all other castle keys. ↵ In spite of my gladness, I am worried. Time is short. Mantor will soon arrive on Landor to search for the Evil Book. You must go to the Realm of Sorcerers. It is our only chance.

`MESRON-4` Listen closely: Mantor has arrived in Cramford. The city has sent an urgent call for help.
- *Was:* You must know, Mantor has arrived in Cramford. The city has sent an urgent signal of distress.

`MESRON-5` Mantor grows stronger by the hour! He has turned his dark magic against Seacrest. Reach the town soon, or all will be lost!
- *Was:* Mantor is becoming more powerful! He is using his skills to attack Seacrest. You must arrive soon or all will be lost!

`MESRON-6` Well done at Seacrest. You have made me proud!  
Intelligence +5!
- *Was:* Well done at Seacrest. You made me proud! ↵ Intelligence +5

`MESRON-7` You have shown true courage and sharp judgment since we last spoke. I hereby name you Knight of Landor! In honour of your new rank: Agility +5, Strength +5, Intelligence +5!  
There is grave news as well. Morle has been kidnapped by dark forces, and our time is nearly out.
- *Was:* You have done well since we last spoke. You have shown courage and insight in the face of adversity. I appoint thee Knight of Landor! As a reward fitting your new stature, Agility +5, Strength +5, Intelligence +5. ↵ I must tell you, Morle has been kidnapped by evil forces. Our time is very short.

`MESRON-8` Keep faith and press on. There is still more you must uncover.  
A moment later, he flickers and vanishes.
- *Was:* Have faith and continue adventuring. You must learn more. ↵ After a moment he flickers and vanishes.

`MESRON-9` A moment later, he flickers and vanishes.
- *Was:* After a moment he flickers and vanishes.

`MESRON-10` You must stop the Evil Book from ever being created! Gather your strength, win over your allies, and discover where the sorcerers hide and how to strike them. Remember your people, and good luck.
- *Was:* You must prevent the book from ever being created! Gather your strength. Marshal your allies. Learn where the Sorcerers are and how to attack them. Remember your people and good luck.

`MESRON-11` Keep faith and press on. There is still more you must uncover.
- *Was:* Have faith and continue adventuring. You must learn more.

### The journal: your next task

`TASK-2` From the Realm, sail a boat or ride a trained eagle past the edge of the map to return home.
- *Was:* From the Realm, a boat or an eagle will carry you home over the edge of the map.

`TASK-4` Mantor is gone, and both books with him. Landor is at peace, and yours to explore for as long as you like.
- *Was:* Mantor is gone, and both books with him. The land is at peace, and yours to wander for as long as you like.

`TASK-6` From Questron, Mesron can reach you only in the Hall of Visions at Redstone Castle, in the far southwest of Landor. You already carry the Gold Key to its door.
- *Was:* From Questron the wizard can reach you only in the Hall of Visions at Redstone Castle, in the far southwest of Landor. You carry the Gold Key to its door.

`TASK-9` It rests in the Inner Sanctum of the tomb beneath Rivercrest Cathedral, in the northwest. The Emerald Key opens the gate. Whatever guards it hits hard, so bring magic.
- *Was:* It lies in the Inner Sanctum of the tomb under Rivercrest Cathedral, in the northwest. The Emerald Key opens the sanctum's gate. What lives there hits hard, so take magic with you.

`TASK-11` The Wand of Power lies in the tomb beneath Rivercrest Cathedral, locked behind the Emerald Key’s gate. You’ll find the key in one of the five finest chests in Redstone Castle. Fair warning: opening any chest there brings the guards running, so bank your gold first and pack Fireballs.
- *Was:* The Wand of Power lies in the tomb under Rivercrest Cathedral, behind a gate that only the Emerald Key opens. The key is in one of the five finest chests in Redstone Castle, and opening any chest there brings the guards. Bank your gold first, and take Fireballs.

`TASK-14` The Orb of Enchantment is locked away in Redstone Castle, behind a brass door and then a copper one. Morle lives in the tomb beneath Rivercrest Cathedral and holds the Brass Key.{maybe: Bring 200 gold: a blind priest on the way asks for a donation.}
- *Was:* The Orb of Enchantment is kept in Redstone Castle, behind a brass lock and then a copper one. Morle lives in the tomb under Rivercrest Cathedral, and has the Brass Key.{maybe: Carry 200 gold: a blind priest on the way down asks for it.}

`TASK-16` It’s locked away in Redstone Castle, behind a brass door and then a copper one. {You have both keys. | You have the Brass Key, and the Copper Key is hidden in one of the castle’s five finest chests. Expect the guards to object when you open one.}
- *Was:* It is kept in Redstone Castle, behind a brass lock and then a copper one. {You have both keys. | You have the Brass Key. The Copper Key is in one of the five finest chests in the castle, and opening any chest brings the guards.}

`TASK-19` Show the Orb to Morle the Magician, in the tomb beneath Rivercrest Cathedral, and he’ll teleport you straight there. You can also sail a boat or ride a trained eagle past the edge of the map.
- *Was:* Show the Orb to Morle the Magician, in the tomb under Rivercrest Cathedral, and he can send you there. A boat or a trained eagle can also carry you over the edge of the map.

`TASK-21` It’s on the sixth level of a dungeon in the east of the Realm, and it opens the way to King Kelfar in the Great Fortress. Bring Rope & Hooks: getting down is easy, getting back out without them is impossible.
- *Was:* It is on the sixth level of a dungeon in the east of the Realm. It opens the way to King Kelfar in the Great Fortress. Take Rope & Hooks, or you will not climb out again.

`TASK-24` It opens the tomb beneath Twilight Cathedral, in the Realm, and sits on the eighth and lowest level of the eastern dungeon. Don’t go without Rope & Hooks, or you won’t be climbing back out.
- *Was:* It opens the tomb under Twilight Cathedral, in the Realm. It is on the eighth and lowest level of the dungeon in the east. Take Rope & Hooks, or you will not climb out again.

`TASK-26` A pitch-black hall in Twilight Tomb snuffs out every ordinary light. The Eternal Flame burns in the Great Fortress, in the southwest of the Realm, behind a door locked to the Ruby Key.
- *Was:* A hall in Twilight Tomb puts out every other light. The Flame burns in the Great Fortress, in the southwest of the Realm, behind a door that needs the Ruby Key.

`TASK-28` The entrance lies inside Twilight Cathedral, in the northwest of the Realm. The Onyx Key unlocks it, and the Eternal Flame will keep the dark hall at bay. It’s a long trek down there, so pack plenty of food.
- *Was:* The way down is in Twilight Cathedral, in the northwest of the Realm. The Onyx Key opens it, and the Eternal Flame will light the dark hall. It is a very long way down there, so take plenty of food.

`TASK-32` Mantor himself is in the town, in the west of Landor. Fight your way to him and land a single blow. {number} more meal(s) on the road and Seacrest is lost.
- *Was:* Mantor himself is in the town, in the west of Landor. Reach him and strike once. {number} more meal(s) on the road and it will be too late.

`TASK-34` The Black Key lies in Twilight Tomb, past a hall that snuffs out every ordinary light. The Eternal Flame burns in the Great Fortress, behind a door locked to the Ruby Key.
- *Was:* The Black Key lies in Twilight Tomb, past a hall that puts out every other light. The Flame burns in the Great Fortress, behind a door that needs the Ruby Key.

`TASK-36` It lies at the far end of Twilight Tomb, past the hall where only the Eternal Flame stays lit. It’s a long walk, so pack plenty of food.
- *Was:* It lies at the far end of Twilight Tomb, past the hall where only the Eternal Flame will burn. It is a very long way, so take plenty of food.

`TASK-38` Morle has been kidnapped, and the sorcerers are moments from finishing a new Evil Book. As a Knight, the Black Key opens the dungeon door for you. On the lowest level, a pit drops straight into their Conclave. Reach their circle and read Destruct from your Book of Magic. Mantor will scorch you all along that final road, so go in with at least {number} hit points. Knights have no health cap, and any healer will sell you more.
- *Was:* Morle has been kidnapped, and the sorcerers are about to finish a new Evil Book. You are a Knight, and the Black Key opens the door. The lowest level has a pit that leads to them. Read the Destruct spell from your Book of Magic inside their circle. Mantor will burn you all along that last road, so go with {number} hit points or more: a Knight has no limit, and any healer sells them.

`TASK-39` Innkeepers, bartenders, barbers, mystics and strangers on the road all love to talk, for the right price. Pay one for the latest rumours.
- *Was:* Innkeepers, barkeepers, barbers, mystics and strangers on the road all hear things. Buy a word from one of them.

`TASK-41` “{Mesron's latest words}”{maybe: On Landor, he can reach you only in the Hall of Visions at Redstone Castle.}
- *Was:* “{Mesron's latest words}”{maybe: Here he can reach you only in the Hall of Visions, at Redstone Castle.}

`TASK-42` It lies in the tomb beneath Rivercrest Cathedral, behind a gate of green stone. Someone out there knows where the key went.
- *Was:* It lies in the tomb under Rivercrest Cathedral, behind a gate of green stone. Someone must know what became of the key.

`TASK-43` It lies in the tomb beneath Rivercrest Cathedral, in the northwest of Landor.
- *Was:* It lies in the tomb under Rivercrest Cathedral, in the northwest of Landor.

`TASK-44` It unlocks the gate before the Wand of Power, and sits in one of the five finest chests in Redstone Castle. Opening any chest there brings the guards running, so bank your gold first and pack Fireballs.
- *Was:* It opens the gate before the Wand of Power, and it is in one of the five finest chests in Redstone Castle. Opening any chest there brings the guards: bank your gold first, and take Fireballs.

`TASK-45` Mesron needs it soon, or the Hall of Visions will go silent for good. {You have the Emerald Key, but nobody | Nobody} has told you where the Wand is yet.
- *Was:* Mesron needs it soon, or the Hall of Visions will fall silent. {You have an Emerald Key, but nobody | Nobody} has told you where the Wand is.

`TASK-46` He lives in the tomb beneath Rivercrest Cathedral and may know what comes next.{maybe: Bring 200 gold: a blind priest on the way asks for a donation.}
- *Was:* He lives in the tomb under Rivercrest Cathedral, and he may know what comes next.{maybe: Carry 200 gold: a blind priest on the way down asks for it.}

`TASK-48` Mesron has the Wand and has named you Scout, though he didn’t mention what Landor needs next. Time to ask around.
- *Was:* Mesron has the Wand, and has made you a Scout. He did not say what the land needs now.

`TASK-50` Morle says it’s locked in Redstone Castle behind a brass door and then a copper one. You have the Brass Key, but nobody has told you where the Copper Key is yet.
- *Was:* Morle says it is in Redstone Castle, behind a brass lock and then a copper one. You have the Brass Key. Nobody has told you where the copper one is.

`TASK-52` Mesron says it’s your only chance, just not how to actually get there. Someone must know a way.
- *Was:* Mesron says it is your only chance, but not how to get there.

`TASK-54` Mesron sent you here, though even he doesn’t know where to start. Ask around and explore.
- *Was:* Mesron sent you here, but not even he knows where to begin.

`TASK-56` He has taken Cramford, and Mesron doesn’t know what he’s after. Someone in the Realm of Sorcerers might.
- *Was:* He has taken Cramford, and Mesron does not know what he wants. In the Realm of Sorcerers they may.

`TASK-57` The entrance is inside Twilight Cathedral, in the northwest of the Realm. It’s locked, and nobody has told you where the Onyx Key is yet.
- *Was:* The way down is in Twilight Cathedral, in the northwest of the Realm. It is locked, and nobody has told you where the Onyx Key is.

`TASK-58` The entrance is inside Twilight Cathedral, in the northwest of the Realm, and you have the Onyx Key ready.
- *Was:* The way down is in Twilight Cathedral, in the northwest of the Realm, and you have the Onyx Key.

`TASK-59` Seacrest is behind you, yet Mantor isn’t done. Mesron asks you to keep faith and keep digging.
- *Was:* Seacrest is behind you, but Mantor is not finished. Mesron asks you to have faith, and to keep looking.

`TASK-60` It unlocks Twilight Tomb, where the Black Key is hidden. You’ll find it on the lowest level of the dungeon in the east of the Realm.
- *Was:* It opens Twilight Tomb, where the Black Key is. It is on the lowest level of the dungeon in the east of the Realm.

`TASK-61` It lies in Twilight Tomb, but the entrance is locked, and nobody has told you where the Onyx Key is yet.
- *Was:* It lies in Twilight Tomb. The way down is locked, and nobody has told you where the Onyx Key is.

`TASK-62` It lies in Twilight Tomb, past a pitch-black hall that snuffs out every ordinary light.
- *Was:* It lies in Twilight Tomb, past a hall that puts out every light.

`TASK-64` Morle has been kidnapped and time is running out. Wherever the sorcerers are hiding, the Black Key must open the way. Knights have no health cap, so stock up on all the hit points you can buy.
- *Was:* Morle has been kidnapped, and time is very short. Wherever they are hiding, the Black Key must open it. A Knight has no limit to hit points, so gather all you can.

`TASK-66` The circle waits at the far northeast end of the road. No weapon can touch Mantor. Step inside the circle and read Destruct from your Book of Magic. Keep 120 hit points ready to cast it.
- *Was:* The circle is at the far end of the road, in the northeast. No weapon can hurt Mantor. Stand inside the circle and read Destruct from your Book of Magic. It costs 120 hit points.

`TASK-68` A pit on the eighth and lowest level drops straight into their Conclave. {Mantor will scorch you along the road ahead, so jump with at least {number} hit points. | There’s no way to them but down.}
- *Was:* A pit on the eighth and lowest level drops into their Conclave. {Mantor will burn you at every step from there: have {number} hit points or more when you jump. | There is no way to it but down.}

### The journal: rumours people tell you

`RUMOUR-1` Food is scarce, though you can sometimes forage it in the wild.
- *Was:* Food is rare but can be found outside.

`RUMOUR-5` The Gold Key unlocks the Hall of Visions.
- *Was:* The gold key will unlock the Hall of Visions.

`RUMOUR-7` Keep your gold in the bank, just in case you don’t make it back.
- *Was:* Put money in the bank, in case of death.

`RUMOUR-17` I looted a merchant once and actually got away with it.
- *Was:* I looted a merchant and got away.

`RUMOUR-20` Be nice to Morle. He might just help you.
- *Was:* Be nice to Morle - he may help you.

`RUMOUR-23` Use the Hall of Maps. <<Changed “Room of Maps” to “Hall of Maps” to match NAME-7 and MENU-95.>>
- *Was:* Use the Room of Maps.

`RUMOUR-25` Word is the Wand of Power lies in the tomb beneath Rivercrest Cathedral, in the northwest of Landor. Search the south side.
- *Was:* The Wand of Power lies in the tomb under Rivercrest Cathedral, in the northwest of Landor. Look in the south of the tomb.

`RUMOUR-26` The Emerald Key unlocks the gate before the Wand. It’s stashed in one of the five finest chests in Redstone Castle.
- *Was:* An emerald key opens the gate before the Wand. It is in one of the five finest chests in Redstone Castle.

`RUMOUR-27` Morle the Magician knows what Mesron needs next. He lives in the tomb beneath Rivercrest Cathedral. Bring 200 gold for the blind priest along the way.
- *Was:* Morle the Magician knows what Mesron needs next. He lives in the tomb under Rivercrest Cathedral. Carry 200 gold for the blind priest on the way.

`RUMOUR-28` The Copper Key opens the room of the Orb. You’ll find it in one of the five finest chests in Redstone Castle.
- *Was:* A copper key opens the room of the Orb. It is in one of the five finest chests in Redstone Castle.

`RUMOUR-29` Show the Orb to Morle beneath Rivercrest Cathedral and he can send you straight to the Realm. Failing that, a boat or a trained eagle will carry you past the edge of the map.
- *Was:* Show the Orb to Morle, under Rivercrest Cathedral, and he can send you to the Realm. A boat or an eagle will also carry you over the edge of the map.

`RUMOUR-30` There’s a dungeon in the east of the Realm. The Agate Key waits on its sixth level, and it opens the way to King Kelfar.
- *Was:* There is a dungeon in the east of the Realm. The Agate Key is on its sixth level, and it opens the way to King Kelfar.

`RUMOUR-31` Mantor’s secret is buried under Twilight Cathedral, in the northwest of the Realm. Only the Onyx Key unlocks the way down.
- *Was:* Mantor's secret is in the tomb under Twilight Cathedral, in the northwest of the Realm. Only the Onyx Key opens the way down.

`RUMOUR-32` The Onyx Key sits on the eighth and lowest level of the dungeon in the east of the Realm.
- *Was:* The Onyx Key is on the eighth and lowest level of the dungeon in the east of the Realm.

`RUMOUR-33` A hall in Twilight Tomb snuffs out every light except the Eternal Flame. You’ll find the Flame in the Great Fortress, in the southwest of the Realm, behind a Ruby Key door.
- *Was:* A hall in Twilight Tomb puts out every light but the Eternal Flame. It burns in the Great Fortress, in the southwest of the Realm, behind a door that needs the Ruby Key.

`RUMOUR-34` The Black Key lies in the southwest of Twilight Tomb, past the pitch-black hall.
- *Was:* The Black Key lies in the southwest of Twilight Tomb, past the dark hall.

`RUMOUR-35` The sorcerers hide beneath the Dungeon of Despair, in the middle of the Realm. The Black Key opens the door, but only for a Knight. Bring all the Bread of Life you can carry.
- *Was:* The sorcerers are under the Dungeon of Despair, in the middle of the Realm. The Black Key opens it, but only to a Knight. Take the Bread of Life, all you can carry.

`RUMOUR-36` Face {creature} with {weapon} in hand. There’s nothing it dreads more.
- *Was:* Meet {creature} with {weapon} in your hand. There is nothing it dreads more.

### Walking the land, sailing and flying

`LAND-2` On Landor, Mesron can reach you only in the Hall of Visions at Redstone Castle, far to the southwest.
- *Was:* Here Mesron can reach you only in the Hall of Visions at Redstone Castle, far to the southwest.

`LAND-4` Down to 20 food. Time to stock up in town.
- *Was:* Only 20 food left. Buy more in a town.

`LAND-6` You have died…
- *Was:* You have died...

`LAND-8` Seacrest cannot hold out much longer. {number} more meal(s) on the road, and it falls.
- *Was:* Seacrest cannot hold out much longer. {number} more meal(s) on the road, no more.

`LAND-11` Open sea as far as the eye can see. {land} lies somewhere beyond it.
- *Was:* Open sea as far as you can see. {land} lies somewhere beyond it.

`LAND-14` You’ll need a boat for that!
- *Was:* You need a boat!

`LAND-23` You turn back. The coast of {land} rises ahead once more.
- *Was:* You turn about. The coast of {land} comes up again.

`LAND-26` That place is not built yet. <<Leftover dev message? Check if reachable in-game.>>
- *Was:* That place is not built yet.

`LAND-31` The guards remember you, and not fondly!
- *Was:* The guards remember you!

`LAND-89` Attack the {townsperson | merchant | old man | guard}? {Every guard in the castle | The entire town} will turn on you.
- *Was:* Attack the {townsperson | merchant | old man | guard}? {Every guard in the castle | The whole town} will turn on you.

`LAND-91` {Sail | Fly} across the open sea to {place}? It’s a long trip and takes {number} food.{maybe: Fair warning: a boat is a small thing to whatever lives out there.}
- *Was:* {Sail | Fly} on over open sea to {place}? It is a long way, and takes {number} food.{maybe: A boat is a small thing to whatever lives out there.}

`LAND-96` Map of the parts of {land} you’ve explored
- *Was:* Chart of the parts of {land} you have seen

`LAND-98` Open the map to see the whole land, or travel straight to any place you’ve discovered.
- *Was:* Open the map to see the whole land, or to walk to a place you know.

### In a town

`TOWN-9` You see a stout man flashing a smile of gold-capped teeth.
- *Was:* You see a stout man with gold capped teeth.

`TOWN-14` Before your blow can land, Mantor vanishes!  
The spell is broken! Seacrest is saved!
- *Was:* Before your attack hits Mantor, he vanishes! ↵ The spell is broken! Seacrest has been saved!

`TOWN-15` The alarm rings out. The castle guards are on their way!
- *Was:* The alarm is raised. The castle guards come for you!

`TOWN-19` The guards shake off the freeze!
- *Was:* The guards can move again.

`TOWN-21` The merchant isn’t having any of that.
- *Was:* The merchant won't let you.

`TOWN-23` Nothing within arm’s reach.
- *Was:* You can't reach any items.

`TOWN-35` Better hang onto your last one.
- *Was:* You keep your last one.

`TOWN-42` You jot it down in your journal.
- *Was:* You write it in your journal.

`TOWN-46` Help yourself to someone else’s goods? The guards tend to take that personally.
- *Was:* Take what is not yours? The guards will come running.

`TOWN-50` Map of the parts of {place} you’ve explored
- *Was:* Plan of the parts of {place} you have seen

`TOWN-51` They’ll stop chasing once you’re out of sight outside, though they hold a grudge for a while.
- *Was:* They give up once you are out of sight outside, though they will not forget you at once.

`TOWN-56` visited today
- *Was:* been today

`TOWN-58` Every guard in Seacrest obeys him now. Land just one blow of any kind on Mantor to break the spell.
- *Was:* Every guard in Seacrest does his bidding. One blow that reaches him, of any kind, will break the spell.

`TOWN-61` Nobody here will trade with you right now. The guards stop chasing once you make it out of town, though they won’t forget your face anytime soon.
- *Was:* Nobody here will trade with you now. The guards give up once you are out of the town, but it will be a while before they forget you.

`TOWN-63` Prices here are fair and average.
- *Was:* Prices here are ordinary.

`TOWN-64` Bargain town: prices run cheaper here.
- *Was:* Things are cheaper here than elsewhere.

`TOWN-65` Bring extra gold: prices run steep here.
- *Was:* Things cost more here than elsewhere.

`TOWN-79` {kind of shop}. The shopkeeper looks up as you approach the counter.
- *Was:* {kind of shop}. The keeper looks up as you come to the counter.

`TOWN-88` Nobody’s watching the counter. {number} tries left before someone notices and clears it out.
- *Was:* The counter is unattended. {number} tries left before someone clears it out.

### At a shop counter

`SHOP-1` “Handle with care. I don’t offer refunds for singed eyebrows.”
- *Was:* "Handle with care."

`SHOP-4` “Where are you headed?”
- *Was:* "Where are you bound?"

`SHOP-5` “Have a seat. You’d be surprised what people let slip in here.”
- *Was:* "Sit down. People talk in here."

`SHOP-6` “Sit. I’ve been expecting you.”
- *Was:* "Sit. I have been expecting you."

`SHOP-7` “Pull up a stool. Folks get chatty after a mug or two.”
- *Was:* "Pull up a stool. People talk in here."

`SHOP-8` Hits one foe for 30+ damage
- *Was:* Strikes one foe for 30 or more

`SHOP-9` Hits one foe for 60+ damage
- *Was:* Strikes one foe for 60 or more

`SHOP-14` Faster across open fields
- *Was:* Quicker over open field

`SHOP-15` Handles rough terrain with ease
- *Was:* Easy going in rough country

`SHOP-17` Flies over everything, and nothing can touch you
- *Was:* Flies over everything, and nothing attacks

`SHOP-40` {number to number} damage{maybe: , range {number} squares}
- *Was:* {number to number} a blow{maybe: , reaches {number} squares}

`SHOP-41` The white line marks your equipped weapon.
- *Was:* The white line marks the weapon you are using.

`SHOP-42` Currently equipped
- *Was:* What you are wearing

`SHOP-43` Takes {number}% less damage than your current armour
- *Was:* Blows land {number}% softer than now

`SHOP-44` Weaker than your current armour
- *Was:* Weaker than what you wear

`SHOP-45` The white line marks your equipped armour.
- *Was:* The white line marks the armour you are wearing.

`SHOP-47` Already owned
- *Was:* You have one

`SHOP-53` That brings you to {number} food.
- *Was:* You will have {number} food.

`SHOP-56` “You’re as healthy as your rank allows.”
- *Was:* "You are as healthy as your rank allows."

`SHOP-61` You’ll want at least {number} for the final road.
- *Was:* The last road asks for {number}.

`SHOP-62` You don’t have any gold to pay with.
- *Was:* You have no gold to pay with.

`SHOP-67` Get a trim
- *Was:* Have a trim

`SHOP-71` A bed for the night. You’ll recover a few hit points, and travellers love to gossip over supper.
- *Was:* A bed for the night. You may wake with a few more hit points, and travellers talk over supper.

`SHOP-73` For a little gold, the mystic will share something worth knowing.
- *Was:* For a little gold the mystic will tell you something worth knowing.

`SHOP-74` Buy a round, and someone’s bound to spill what they’ve heard.
- *Was:* Buy a round, and someone will tell you what they have heard.

`SHOP-82` That’s all the gossip you’ll get out of them today.
- *Was:* You have had what there is to have here today.

`SHOP-83` You’re {number} gold short.
- *Was:* You are {number} gold short.

`SHOP-84` Max
- *Was:* The most

`SHOP-99` You have no gold, neither in your purse nor in the vault.
- *Was:* You have no gold, here or in the vault.

`SHOP-100` The bank pays 5% interest every 256 days. Best of all, vaulted gold stays safe if you die.
- *Was:* The bank pays 5% every 256 days. Gold in the vault is safe if you die.

### The casino

`CASINO-6` Higher or lower than an 8?
- *Was:* Above or below an eight?

`CASINO-8` “Fair games, fast payouts.”
- *Was:* "Fair games, quick payment."

`CASINO-13` “The house pays, grudgingly.”
- *Was:* "The house pays."

`CASINO-16` “You’re going to ruin me!”
- *Was:* "You will ruin me!"

`CASINO-17` “Better luck next hand.”
- *Was:* "Better luck on the next."

`CASINO-18` “The house appreciates your generosity.”
- *Was:* "The house thanks you."

`CASINO-19` “So close, yet still mine.”
- *Was:* "So close."

`CASINO-20` “A push. Nobody’s gold moves.”
- *Was:* "Nobody's gold moves."

`CASINO-24` “Hands off the ball.”
- *Was:* "No touching the ball."

`CASINO-26` “Bust! Too many.”
- *Was:* "Too many."

`CASINO-32` An ace with a 10 or face card. Drawing five cards without busting wins too.
- *Was:* An ace with a ten or a face card. Five cards without going over wins too.

`CASINO-35` Adjacent squares pay three to one
- *Was:* The squares joined to it pay three to one

`CASINO-36` Will the next card be higher or lower than an 8?
- *Was:* Is the next card above or below an 8?

`CASINO-37` A right guess pays one to one. An 8 is a tie.
- *Was:* A right guess pays even money. An 8 is a tie.

`CASINO-39` “Put some gold on the table first.”
- *Was:* "Put something down first."

`CASINO-40` “Whoa there! 1,000 gold is the house limit.”
- *Was:* "Too much! A thousand is the most the house will take."

`CASINO-41` “You’re betting gold you don’t have.”
- *Was:* "That is more than you carry."

`CASINO-61` “Only one split per hand, friend.”
- *Was:* "One split a hand, friend."

`CASINO-62` “You can only split two cards of the same value.”
- *Was:* "Only two cards worth the same can be split."

`CASINO-63` “You don’t have enough gold for that.”
- *Was:* "You have not the gold for that."

`CASINO-70` Both bust (over 21)
- *Was:* Both over twenty-one

`CASINO-72` The dealer busts!
- *Was:* The dealer goes over

`CASINO-75` Bust! Over 21
- *Was:* Over twenty-one

`CASINO-81` An 8. It’s a tie.
- *Was:* An eight. A tie.

`CASINO-84` Square {number}{, your pick | {maybe: , next to yours}}
- *Was:* Square {number}{, your guess | {maybe: , joined to yours}}

`CASINO-93` “Cleaned out! Come back when you’ve got more gold.”
- *Was:* "That was the last of it. Come back with gold."

### Fights and magic

`FIGHT-6` , losing {number} hit points
- *Was:* , for {number} of your hit points

`FIGHT-11` Nothing here to cast that on.
- *Was:* There is nothing here to cast that on.

`FIGHT-14` The spell fizzles out.
- *Was:* The spell fizzles.

`FIGHT-16` The Time Sap backfires! You’re frozen solid!
- *Was:* The Time Sap backfires! You are frozen.

`FIGHT-21` Nobody is lined up with your spell.
- *Was:* No one is in line with your spell.

`FIGHT-23` They’re already frozen.
- *Was:* They stand frozen already.

`FIGHT-29` That spell only works outdoors.
- *Was:* It only works on the open land.

`FIGHT-30` Nobody is lined up with it.
- *Was:* Nobody is in line with it.

`FIGHT-31` Nothing here to cast a spell on.
- *Was:* There is nothing here to cast a spell on.

`FIGHT-32` Not enough hit points.
- *Was:* Too few hit points.

`FIGHT-33` The Book of Magic drains {number} of your hit points.
- *Was:* The Book of Magic takes {number} of your hit points.

`FIGHT-35` The monsters thaw out and move again!
- *Was:* The monsters can move again.

`FIGHT-38` {An | A }{creature} <<Removed extra double space after “An”.>>
- *Was:* {An  | A }{creature}

`FIGHT-49` You raise your {weapon} again.
- *Was:* You take up your {weapon} again.

`FIGHT-50` “I can patch you up: {number} hit points for {number} gold.”
- *Was:* "I can mend you: {number} hit points for {number} gold."

`FIGHT-56` A stranger on the road. They might have something useful to sell, and they don’t always take “no” gracefully.
- *Was:* A stranger on the road. They may have something to sell, or they may not like being refused.

`FIGHT-65` hit point <<Duplicate of FIGHT-70 (“hit point”); check if one should be plural or merged.>>
- *Was:* hit point

`FIGHT-68` foe{number} <<Looks like an internal label or missing a space (“Foe {number}”); verify in code.>>
- *Was:* foe{number}

`FIGHT-70` hit point <<Duplicate of FIGHT-65.>>
- *Was:* hit point

`FIGHT-72` {number}% chance to escape
- *Was:* {number}% to escape

`FIGHT-76` It dreads the {weapon}, though you don’t have one.
- *Was:* It dreads the {weapon}, but you carry none.

`FIGHT-79` {number} damage{maybe: . It dreads this}
- *Was:* {number} a blow{maybe: . It dreads this}

`FIGHT-80` Equip
- *Was:* Take up

`FIGHT-84` Gold in the bank stays safe.
- *Was:* Gold in a bank is safe.

`FIGHT-85` If you fall, you’ll lose {number} of your {number} gold.{maybe: Gold in the bank stays safe.}
- *Was:* If you fall, you lose {number} of your {number} gold.{maybe: Gold in a bank is safe.}

`FIGHT-89` If you die, you lose {list of things lost}.{maybe: Gold in the bank stays safe.}
- *Was:* Death takes {list of things lost}.{maybe: Gold in a bank is safe.}

### Redstone Castle

`CASTLE-1` Alas, you’re already as charming as I can make you. There’s nothing more I can teach!
- *Was:* Sadly, there is nothing more I can do for you.

`CASTLE-2` Welcome, my friend! You have potential: mostly just potential, really. With a little coaching, you could be a real charmer. For a modest fee, naturally.  
  
Cost: 1,500 gold
- *Was:* Welcome, my friend. You have potential but nothing more. With some instruction, you could be a real charmer. Of course, there's a small fee. ↵  ↵ Cost: 1500 Gold

`CASTLE-3` Welcome back! You’re far more charming already, yet methinks there’s still room for polish.  
  
Cost: 3,000 gold
- *Was:* Welcome once again. You're much more charming, yet methinks there's room to improve. ↵  ↵ Cost: 3000 Gold

`CASTLE-6` Mesron flickers and vanishes. “Keep faith and press on.”
- *Was:* Mesron flickers and vanishes. "Have faith and continue adventuring."

`CASTLE-7` Mesron names you {rank}!{ You already held that rank, so your stats stay as they are. |  {gains, such as Strength +5}.}
- *Was:* Mesron appoints you {rank}!{ You already held that rank, so your scores stay as they are. |  {gains, such as Strength +5}.}

`CASTLE-10` Mantor is attacking Seacrest! The town can hold out for {number} meals on the road.
- *Was:* Mantor is attacking Seacrest! It can hold out for {number} meals eaten on the road.

`CASTLE-15` Come back when you’re better.
- *Was:* Come back when you are better.

`CASTLE-17` Elfron works his magic on your manners. Charisma +{number}.
- *Was:* Elfron teaches you to charm. Charisma +{number}.

`CASTLE-18` The maps are yours to view whenever you like.
- *Was:* The maps are yours to consult whenever you like.

`CASTLE-19` You’re already at full health.
- *Was:* You are already in full health.

`CASTLE-20` You wave the Wand of Power. HP +{number}.
- *Was:* You wave the Wand of Power. Hit points +{number}.

`CASTLE-21` You eat the Bread of Life. HP +{number}.
- *Was:* You eat the Bread of Life. Hit points +{number}.

`CASTLE-24` The note rattles your teeth. Definitely not meant for you. HP -10.
- *Was:* The note shakes your teeth. That was not meant for you. HP -10

`CASTLE-25` You gaze into the Orb and lose {number} turns staring into the light.
- *Was:* You gaze into the Orb, and cannot look away for {number} turns.

`CASTLE-30` Map of Redstone Castle
- *Was:* Plan of Redstone Castle

`CASTLE-32` They stop chasing once you leave the castle, and conveniently forget your face by your next visit.
- *Was:* They give up once you leave the castle, and will not know you when you come back.

`CASTLE-39` “Every land there is, drawn true. One look costs 1,000 gold, and once you’ve seen them, the maps are yours to keep.”
- *Was:* "Every land there is, drawn true. One look costs 1,000 gold, and the maps are yours to remember."

`CASTLE-42` 1,000 gold
- *Was:* 1000 gold

`CASTLE-45` {maybe: {number} of 45 chests opened. }Doors on the map are colour-coded to match the keys that unlock them.
- *Was:* {maybe: {number} of 45 chests opened. }Doors on the plan are coloured like the keys that open them.

`CASTLE-52` Fireballs stop them cold: ten give you a fighting chance, and you have {{number of Fireballs} | none}.
- *Was:* Fireballs stop them: ten would give you a fair chance, and you have {{number of Fireballs} | none}.

`CASTLE-53` Whatever’s inside is yours, though every guard in the {castle or fortress} will chase you until you get out.
- *Was:* What is inside is yours, but every guard in the {castle or fortress} will come for you until you leave.

### Cathedrals and tombs

`TOMB-2` Your Onyx Key unlocks the door.
- *Was:* Your Onyx key unlocks the door.

`TOMB-3` Thank you for returning the <<Sentence fragment concatenated with item name; see TOMB-46.>>
- *Was:* Thank you for returning the

`TOMB-5` The priest won’t let you pass. <<Added “pass.” assuming standalone message; if concatenated with a verb, revert to “The priest won’t let you”.>>
- *Was:* The priest won't let you

`TOMB-6` A blind priest in robes turns toward your footsteps and says…  
Many rewards await those who help the poor. Please spare 200 gold.
- *Was:* You see a blind robed priest. He turns to you and says... ↵ There are many rewards for those who help the poor. Please give 200 gold.

`TOMB-7` May your journey be bountiful.
- *Was:* May your trip be bountiful.

`TOMB-8` Thank you, kind traveller. The way beyond me is now open to you.
- *Was:* Thank you, kind explorer. The way beyond me is now open to you.

`TOMB-9` A wizened man in flowing blue robes rises to greet you…
- *Was:* A wizened man in flowing blue robes stands up to greet you...

`TOMB-10` Welcome to my home. I sense great danger hanging over the land, an evil gathering from afar. You must find the Orb of Enchantment; until you do, there is little I can offer. Take this Brass Key to help you on your way.
- *Was:* Welcome to my home. I sense the land is in great danger. Evil threatens from afar. You must find the enchanted orb. I can be of little help until you do. This Brass Key may help.

`TOMB-11` With the power of the Orb, I can send you straight to the Realm of Sorcerers.
- *Was:* With the power of the Orb I can transport you to the Realm of Sorcerers.

`TOMB-12` You must find the Orb of Enchantment. Until you do, I cannot help you.
- *Was:* You must find the Enchanted Orb. Until you do I cannot help you.

`TOMB-18` A voice whispers ‘Oolatek!’ HP +
- *Was:* A voice whispers 'Oolatek!' HP +

`TOMB-20` A gnarled old man stands before you, almost translucent.  
  
Give me 500 gold, and I’ll help you.
- *Was:* A gnarled old man stands before you. He seems almost translucent. ↵  ↵ Give me 500 gold and I will help you.

`TOMB-22` Ahead, the hallway dissolves into living darkness. It reaches out and chokes your torch until the flame sputters and dies.  
You cannot go any further.
- *Was:* Strangely, the hallway ahead dissolves into darkness. The darkness extends towards you, trying to extinguish the light of your flame as your torch sputters for life. ↵ You cannot go any further.

`TOMB-23` Your Eternal Flame blazes even brighter as you step into the darkness.
- *Was:* Your Eternal Flame glows even more brightly as you enter this hallway.

`TOMB-27` That gold was promised to the poor. Steal it, and every guard in the cathedral will come after you.
- *Was:* This is what the poor were promised. Take it, and every guard in the cathedral will come for you.

`TOMB-30` Empty! Word of your reputation got here first.
- *Was:* Empty! Word of you has gone round.

`TOMB-33` “The Bread of Life may ease your way.” Each loaf restores 100 hit points whenever you eat it. {maybe: “Until you prove yourself worthy, I can sell you only {number} {loaf | loaves}.” Something sacred is missing from this cathedral. }You’re carrying {number}.
- *Was:* "The Bread of Life may ease your way." Each loaf restores 100 hit points, whenever you eat it. {maybe: "Until you prove yourself worthy, I can only sell {number} {loaf | loaves}." Something holy is missing from this place. }You carry {number}.

`TOMB-36` “Is that truly all you can spare?”
- *Was:* "Can you spare no more than that?"

`TOMB-39` “Would you care to make a donation? How much will you give?”
- *Was:* "Please give a donation. How much will you give?"

`TOMB-43` A priest tends the altar, and the Holy One waits in the chamber behind it.{maybe: An unseen barrier fills the doorway and refuses to let you pass.}{maybe: A trapdoor leads down into the tomb.}
- *Was:* A priest keeps the altar, and the Holy One waits in a chamber behind it.{maybe: Something unseen fills the chamber's doorway, and will not let you by.}{maybe: A trapdoor leads down to the tomb.}

`TOMB-45` You return the {item}.
- *Was:* You give back the {item}.

`TOMB-46` {text of TOMB-3} {item}.  
{text of TOMB-4}  
The Bread of Life may ease your way. I’ll now sell you {number} more loaves than before, at {number} gold each.
- *Was:* {text of TOMB-3} {item}. ↵ {text of TOMB-4} ↵ The Bread of Life may ease your way. I will sell you {number} loaves more than before, at {number} gold each.

`TOMB-49` A gate of green stone with an emerald lock, and nothing in your satchel fits it.
- *Was:* A gate of green stone. The lock is emerald, and you have nothing to fit it.

`TOMB-60` “{text of TOMB-11}” You’ll arrive on foot; any mount or boat stays behind in Landor.
- *Was:* "{text of TOMB-11}" You will arrive on foot, and anything you ride stays in Landor.

`TOMB-62` “{text of TOMB-12}” It’s locked away in Redstone Castle, behind a brass door and then a copper one.
- *Was:* "{text of TOMB-12}" It is kept in Redstone Castle, behind a brass lock and then a copper one.

`TOMB-63` “Many rewards await those who help the poor. Please spare 200 gold.”
- *Was:* "There are many rewards for those who help the poor. Please give 200 gold."

`TOMB-66` “Give me 500 gold, and I’ll help you.”
- *Was:* "Give me 500 gold and I will help you."

`TOMB-70` Chests, urns and coffins refill on every visit, and so do the shadows.
- *Was:* Chests, urns and coffins are full again on every visit, and so are the shadows.

`TOMB-72` The Black Key lies in the far southwest, past the hall that snuffs out every light.
- *Was:* The Black Key is in the far southwest, past the hall that puts out every light.

`TOMB-74` The gate to the Inner Sanctum lies along the middle of the south wall.
- *Was:* The gate of the Inner Sanctum is in the middle of the south.

`TOMB-75` The gate to the Inner Sanctum lies along the middle of the south wall, though you don’t have the key yet.
- *Was:* The gate of the Inner Sanctum is in the middle of the south, but you have no key to it yet.

`TOMB-76` Morle the Magician lives in the middle of the north section, down the passage the blind priest opened.
- *Was:* Morle the Magician has his home in the middle of the north, along the passage the blind priest opened.

`TOMB-77` Morle the Magician lives in the middle of the north section. The only way in is past the blind priest, just to the west.
- *Was:* Morle the Magician has his home in the middle of the north. The only way there is past the blind priest, just to the west of it.

`TOMB-85` A single hit down there can cost {number} hit points. You have {number}{maybe: of {most hit points}}{maybe: {, if you are hurt} and {few | no} spells}. {Pack five Fireballs, and fall back on the Book of Magic when they run out. | A healer can patch you up for one gold per hit point.}
- *Was:* One blow down there can take {number} hit points. You have {number}{maybe: of {most hit points}}{maybe: {, if you are hurt} and {few | no} spells}. {Take five Fireballs, and read the Book of Magic when they are gone. | A healer can mend that, for a gold piece each.}

### The two dungeons

`DUNGEON-7` Reaching the far end of this tomb and getting back takes about {number} food. You’re carrying {number}, and there are no shops down there.
- *Was:* The far end of this tomb and back is about {number} food. You carry {number}, and nobody sells any down there.

`DUNGEON-8` You don’t have Rope & Hooks. Most ways back up are holes in the ceiling; drop down a level or two and you’ll be stuck for good.
- *Was:* You have no Rope & Hooks. Most ways back up are holes in the ceiling, so once you had dropped down a level or two you would never climb out.

`DUNGEON-9` Mantor will scorch you at every step of the final road. Bring at least {number} hit points (you have {number}). Any healer sells them, and a Knight has no health cap.
- *Was:* Mantor will burn you at every step of the last road. Carry {number} hit points or more: you have {number}. Any healer sells them, and a Knight has no limit.

`DUNGEON-11` Only a Knight bearing the Black Key may enter.
- *Was:* Only a Knight with the Key may enter.

`DUNGEON-12` Your Black Key turns, and the huge door swings open.
- *Was:* Your black key turns, and the huge door swings open.

`DUNGEON-22` {trap line, as above} HP -{number}.
- *Was:* {trap line, as above} Hit points -{number}.

`DUNGEON-26` You spot {{number} traps | a trap} ahead.
- *Was:* You find {{number} traps | a trap} ahead.

`DUNGEON-27` All clear. No traps ahead.
- *Was:* You see no traps ahead.

`DUNGEON-28` You find fragrant herbs. HP +{number}.
- *Was:* You find fragrant herbs. Hit points +{number}.

`DUNGEON-29` The urn flares with blinding light. HP -{number}.
- *Was:* The urn shimmers brightly. Hit points -{number}.

`DUNGEON-33` You swing at empty air.
- *Was:* You strike at the air.

`DUNGEON-38` Your Time Sap backfires! You’re frozen solid!
- *Was:* Your Time Sap backfires and freezes you!

`DUNGEON-64` The Scroll of Scalna maps every square you explore on this visit.
- *Was:* The Scroll of Scalna remembers every square you walk on this visit.

`DUNGEON-65` You can only remember your last few steps. Rumour has it something down here can map the dungeon for you.
- *Was:* You remember only the last few steps. Something down here is said to draw the way for you.

`DUNGEON-67` Word is the Agate Key lies on the sixth level.
- *Was:* You were told that the Agate Key is on the sixth level.

`DUNGEON-68` Word is the Onyx Key lies on the eighth and lowest level.
- *Was:* You were told that the Onyx Key is on the eighth and lowest level.

`DUNGEON-71` Mantor waits below. Find the pit on the eighth level: it drops straight into the Conclave of Sorcerers.
- *Was:* Mantor waits below. Find the pit on the eighth level: it opens into the Conclave of Sorcerers.

`DUNGEON-72` A scroll on the third level maps the dungeon for whoever carries it. Two keys lie deeper still.
- *Was:* A scroll on the third level is said to draw the dungeon for whoever holds it. Two keys lie deeper still.

`DUNGEON-77` A sweet scent drifts out. HP +400!
- *Was:* A sweet scent escapes. H.P. +400

`DUNGEON-78` Drums and trumpets echo inside your skull. Strength +3!
- *Was:* Martial music sounds inside your head. Strength +3

`DUNGEON-79` A bat dives straight at your face. You spend several hectic minutes dodging it. Agility +2!
- *Was:* A bat darts toward you.  You spend minutes dodging it. Agility +2

`DUNGEON-80` You find a corpse. Not quite the treasure you hoped for.
- *Was:* You find a corpse.

`DUNGEON-81` You find 1,000 gold pieces!
- *Was:* You find 1000 gold pieces.

`DUNGEON-82` The lid snaps open and smacks you right in the forehead. Agility -1.
- *Was:* The top pops off and hits your head. Agility -1

`DUNGEON-83` Blue powder puffs into your face. You blink, and suddenly everything makes sense.  
Intelligence +5!
- *Was:* Blue powder flies into your eyes.  You blink and feel refreshed. ↵ Intelligence +5

`DUNGEON-85` The coffin explodes! HP -150.
- *Was:* The coffin explodes.  H.P. -150

`DUNGEON-86` Strange liquid splashes onto your hand. Your vision blurs… then sharpens. Agility +3!
- *Was:* A liquid splashes on your hand.  Your vision fades... and returns.  Agility +3

`DUNGEON-87` A spider bites your finger. Stamina -1.
- *Was:* A spider bites your finger.  Stamina -1

`DUNGEON-89` A sweet-smelling vapour drifts out, and you nod right off. When you wake up, your purse is noticeably lighter.
- *Was:* A sweet smelling vapor escapes.  You fall asleep.  When you awaken you find that some of your gold is gone.

### King Kelfar’s Great Fortress

`FORT-1` Uh, hi there. I’m not too good with words, but I’ve got a magic spell. Doesn’t work on me, uh, but it can make you real smart.  
It’s 2,000 gold. Deal?
- *Was:* Uh, hi there. Uh, I'm not too good with words but I have a magic spell. It doesn't work on me but, uh, it can make you real smart. ↵ It's 2000 Gold. Ok?

`FORT-2` Your head goes light. You start to drool…
- *Was:* Your head feels light. You start to Drool...

`FORT-3` The fog clears, and suddenly you feel brilliant! Intelligence +10!
- *Was:* The feeling passes: Intelligence +10!

`FORT-4` Uh, real sorry, but that’s all the smarts I’ve got left.
- *Was:* Uh, I'm real sorry but I can't help you anymore.

`FORT-5` So! You dare speak to me after ransacking my own fortress? You have the gall of a crow!  
  
Lucky for you, I respect nerve, and I know how to put it to use. An evil force is invading my realm, and I need a hero.  
Are you the one?
- *Was:* So! You dare talk to me after pillaging my fortress! You have the gall of a crow! ↵  ↵ Luckily for you, I respect power. I also use it. An evil force is invading my realm. I need a hero. ↵ Is it you?

`FORT-6` Good! Take this Opal Key (it replaces every other fortress key) along with 5,000 gold.  
My physicians have boosted your Stamina by 5!  
Use these gifts wisely to crush the evil sorcerers hiding deep beneath the earth.
- *Was:* Good! Take this Opal key to replace your other fortress keys and 5000 gold. ↵ My physicians have increased your Stamina by 5! ↵ Use these gifts wisely to defeat the evil sorcerers who hide in the bowels of the earth.

`FORT-9` King Kelfar awards you the Opal Key and 5,000 gold. Stamina +5!
- *Was:* King Kelfar gives you the Opal Key and 5000 gold. Stamina +5.

`FORT-10` The king raises a hand, and his guards sheathe their swords.
- *Was:* The king lifts a hand, and his guards put up their swords.

`FORT-11` A horn blasts from the walls. The fortress guards are coming for you!
- *Was:* A horn sounds from the walls. The guards of the fortress come for you!

`FORT-15` “{text of FORT-8}” He refuses to look at you again today.
- *Was:* "{text of FORT-8}" He will not look at you again today.

`FORT-16` “An evil force is invading my realm, and I need a hero. Are you the one?”
- *Was:* "An evil force is invading my realm. I need a hero. Is it you?"

`FORT-19` “Doesn’t work on me, uh, but it can make you real smart. It’s 2,000 gold. Deal?”
- *Was:* "It doesn't work on me but, uh, it can make you real smart. It's 2000 Gold. Ok?"

`FORT-20` Pay 2,000 gold
- *Was:* Pay 2000 gold

`FORT-22` “Uh, OK.”
- *Was:* "Uh, ok."

`FORT-23` The Opal Key unlocks every door here. {You already have the Eternal Flame. | The Eternal Flame burns in its vault along the middle of the north wall.}
- *Was:* The Opal Key opens every door here. {You have the Eternal Flame. | The Eternal Flame burns in its vault, in the middle of the north.}

`FORT-24` Three locks bar the way: sapphire, ruby and agate. One of the finest chests sits right in the open by the west wall.
- *Was:* Three locks bar the way: sapphire, ruby and agate. One of the finest chests stands open to anyone, by the west wall.

`FORT-25` You have the Sapphire Key. It unlocks the three cells east of the centre; check the southernmost one for the other fine chest.
- *Was:* You have the Sapphire Key. It opens the three cells east of the middle. The other fine chest is in the southernmost.

`FORT-26` You have the Ruby Key. It unlocks the Eternal Flame’s vault{, which you’ve already cleared | , in the middle of the north}, as well as the outer door to the king. {The Agate Key unlocks his inner door. | His inner door takes the Agate Key, and you won’t find that one here.}
- *Was:* You have the Ruby Key. It opens the vault of the Eternal Flame{, which you have emptied | , in the middle of the north}, and the outer door to the king. {The Agate Key opens his inner door. | His inner door wants an Agate Key, and that is not here.}

### The Conclave of Sorcerers

`CONCLAVE-2` Destruct costs 120 hit points, and you don’t have enough.
- *Was:* Destruct asks for 120 hit points, and you have not got them.

`CONCLAVE-3` You speak the words of Destruct, and nothing happens. The spell only works from inside the circle.
- *Was:* You read the words of Destruct. Nothing happens. They must be spoken inside the circle.

`CONCLAVE-7` “You weakling! You will never outfight me!”
- *Was:* You weakling! You will never outfight me!

`CONCLAVE-9` Behind bars of light, an old man in blue struggles to his feet.  
“Quickly! In moments the Evil Book will be born!”
- *Was:* Behind the bars of light an old man in blue struggles to his feet. ↵ Quickly! In moments the evil book will be born!

`CONCLAVE-22` Mantor’s mind scorches yours {at every step | every few steps}, no matter where you stand, so don’t linger. {The Evil Book is almost born. | Somewhere ahead, they’re writing a new Evil Book.} Reach the circle at the far end of the road and read Destruct inside it.
- *Was:* Mantor's mind finds yours {at every step | every few steps}, wherever you stand, so do not linger. {The book is almost born. | Somewhere ahead they are writing a new Evil Book.} The circle is at the far end of the road. Destruct must be read inside it.

### The ending

`END-2` w{number} <<Looks like an internal/debug token rather than player-facing text; verify in code.>>
- *Was:* w{number}

`END-5` Your Book of Magic and the Evil Book in the circle both vanish into nothing.
- *Was:* Your Magic Book and the Book in the circle disappear.

`END-7` With a swift gesture, the Conclave fades away and darkness swallows you.
- *Was:* He gestures quickly and the conclave fades. You are plunged into darkness.

`END-8` In a flash, daylight returns. You stand outside beneath an open sky, with Mesron and Morle before you.
- *Was:* Suddenly it is light again. You are outside. Mesron and Morle stand before you.

`END-9` Behind them rise the spires of Redstone Castle, and a cheering crowd stretches all the way to the horizon.
- *Was:* Behind them you see the spires to the castle. A throng of cheering patriots stretches to the horizon.

`END-10` Mesron raises his hands for silence and speaks:
- *Was:* Mesron stretches his hands for silence and begins to speak:

`END-11` “Only a short time ago, all hope seemed lost. The Book of Evil Magic threatened everything we hold dear.” <<Added closing quote assuming END-11 and END-12 show as separate captions; remove if rendered together in one block.>>
- *Was:* “Only a short time ago, it seemed all hope was lost. The all-powerful Book of Evil Magic threatened all.

`END-12` “Yet in our darkest hour, the noble {hero} stepped forward to face the invincible.”
- *Was:* Yet, in our darkest hour, the noble {hero} accepted the challenge to fight the invincible.”

`END-13` “The road was fraught with peril across a strange and forbidding world…”
- *Was:* “The way was fraught with peril. A strange and forbidding world...”

`END-14` “{hero}, for valour, wisdom and generosity, I hereby name you <<Added opening quote to match END-11 to END-13; paired with closing quote in END-15.>>
- *Was:* {hero}, for valor, wisdom, and charity, I appoint you

`END-15` Count of Questron and Baron {hero} of Landor.”
- *Was:* Count of Questron and Baron {hero} of Landor.

`END-16` “Congratulations once again. You have succeeded beyond measure. Your people await you.”
- *Was:* Congratulations once again. You have succeeded beyond measure. Your people await you.

`END-18` With Mantor and the Book of Evil Magic gone at last, Landor and Questron were safe once more.
- *Was:* Thus with Mantor and the Book of Evil Magic gone, Landor and Questron were safe once more.

`END-19` For centuries to come, people would tell stories of {hero}’s legendary deeds.
- *Was:* For hundreds of years to come people would speak of {hero}'s legendary feats.

`END-20` Then one day, while a young child was playing among ancient dungeon ruins…
- *Was:* Then one day while a young child was playing amongst ancient dungeon ruins...

`END-24` Keep exploring Landor
- *Was:* Walk on in Landor

`END-30` Mantor flickers and vanishes. Mesron names you Count of Questron and Baron of Landor!
- *Was:* Mantor flickers and vanishes. Mesron appoints you Count of Questron and Baron of Landor!

### Your satchel: treasures and what they do

`ITEM-14` Opens the Inner Sanctum gate in Rivercrest Tomb
- *Was:* Opens the gate of the Inner Sanctum, in Rivercrest Tomb

`ITEM-17` Opens the Eternal Flame’s vault in the Great Fortress
- *Was:* Opens the flame's vault in the Great Fortress

`ITEM-22` Opens the Dungeon of Despair, for a Knight
- *Was:* Opens the Dungeon of Despair, to a Knight

`ITEM-26` A sacred relic. Someone will definitely want this back
- *Was:* A holy thing. Someone will want it back

`ITEM-34` Lets you pass the unseen barrier in cathedrals, and fills an empty food pack
- *Was:* Lets you pass the strange force in the cathedrals, and fills an empty larder

`ITEM-38` For climbing mountains and escaping dungeon pits
- *Was:* For mountains, and holes in ceilings

`ITEM-46` relic{number} <<Looks like an internal label or missing a space (“Relic {number}”); verify in code.>>
- *Was:* relic{number}

`ITEM-51` Lets you pass the unseen barrier in cathedrals
- *Was:* Lets you pass the strange force in the cathedrals

`ITEM-53` Nothing but your fists. Bold choice.
- *Was:* Nothing but your fists.

`ITEM-54` No armour at all. Try not to get hit.
- *Was:* No armour at all.

`ITEM-55` {number} damage{maybe: , range {number} squares}{maybe: . A {creature} dreads it}
- *Was:* {number} a blow{maybe: , reaches {number} squares}{maybe: . A {creature} dreads it}

`ITEM-56` Takes {number}% more damage than your current armour
- *Was:* Blows land {number}% harder than now

`ITEM-57` Same protection as your current armour
- *Was:* The same as what you wear

`ITEM-58` Equip
- *Was:* Put on

`ITEM-64` You’re in a fight! Switch weapons or read the Book of Magic right from the battle screen.
- *Was:* You are in a fight. Change weapon, or read the Book of Magic, from the fight itself.

### The map, the journal page, saves and visits

`MENU-4` page{page} <<Looks like an internal label or missing a space (“Page {page}”); verify in code.>>
- *Was:* page{page}

`MENU-9` Zoom in
- *Was:* Closer

`MENU-10` Zoom out
- *Was:* Further away

`MENU-13` That’s in the other land.
- *Was:* It is in the other land.

`MENU-17` An underground entrance
- *Was:* A way below ground

`MENU-30` Nothing yet. Innkeepers, bartenders, barbers and mystics share rumours when you spend a little gold, and so do some strangers on the road.
- *Was:* Nothing yet. Innkeepers, barkeepers, barbers and mystics share what they hear when you buy from them, and so do some strangers on the road.

`MENU-31` Your story so far
- *Was:* What has happened

`MENU-35` Auto-saves as you play
- *Was:* The game also saves itself as you go

`MENU-36` Visuals, sound, speed, hints and text size
- *Was:* Picture, sound, pace, guidance, words

`MENU-37` Keyboard, controller and touch controls
- *Was:* Keys, controller and touch

`MENU-39` Jump straight there without touching your main save
- *Was:* See it at once, without touching your game

`MENU-40` Return to title screen
- *Was:* Leave to the title

`MENU-42` Your progress is saved
- *Was:* Your game is kept

`MENU-47` {name of the save} has been cleared.
- *Was:* {name of the save} is empty again.

`MENU-51` Your saves also sync with your account, so you can pick up on another device.
- *Was:* Your games are kept with your account too, so you can carry on from another device.

`MENU-52` Your saves are stored in this browser on this device.
- *Was:* Your games are kept in this browser on this device.

`MENU-53` Your saves are stored in this browser.
- *Was:* Your games are kept in this browser.

`MENU-54` The game auto-saves as you play. Use these slots whenever you want a backup before doing something risky.
- *Was:* The game saves itself as you go. Save here as well when you want to be able to come back to a moment.

`MENU-55` Choose a saved game to continue.
- *Was:* Choose a game to go on with.

`MENU-56` Auto-save
- *Was:* This game, saved by itself

`MENU-62` Previous game
- *Was:* The game you played before

`MENU-64` Your browser couldn’t save the game. Private browsing mode or low disk space can cause that.
- *Was:* This browser would not keep the save. Private browsing or a full disk can cause that.

`MENU-65` Tour any location right away as a fully geared Knight with every key. Your real game is saved first and stays untouched; nothing you do on a visit carries over.
- *Was:* See a place at once, as a seasoned Knight with every key. Your own game is saved first and stays as you left it. Nothing you do on a visit is kept.

`MENU-86` You haven’t found a path to {place} yet.
- *Was:* You do not know a way to {place} yet.

`MENU-87` No clear path there.
- *Was:* You see no way there.

`MENU-88` No clear way out.
- *Was:* You see no way out.

`MENU-93` You haven’t found a way there yet.
- *Was:* You have not found a way there yet.

`MENU-96` This browser isn’t allowing controller access on this page.
- *Was:* This page is not allowed to see controllers.

`MENU-98` Plug in or pair a controller and press any button.
- *Was:* Connect one and press any button on it.

### Settings

`SET-1` Journal hints
- *Was:* What the journal tells you

`SET-2` Accessibility & comfort
- *Was:* Comfort

`SET-3` Text size
- *Was:* Size of the words

`SET-7` Screen motion
- *Was:* Movement on the screen

`SET-9` Reduced
- *Was:* Less

`SET-10` Takes full effect the next time you open the game.
- *Was:* All of it settles down the next time you open the game.

`SET-11` Thumb side
- *Was:* Your thumb is on the

`SET-14` Drag on screen to walk
- *Was:* Drag on the picture to walk

`SET-19` Gameplay
- *Was:* Play

`SET-23` Walking speed
- *Was:* Walking

`SET-27` Visuals
- *Was:* Picture

`SET-29` Close-up detail
- *Was:* Figures up close

`SET-34` Screen shake when hit
- *Was:* Shaking when you are hurt

`SET-35` Just Mesron’s clues and whatever rumours you uncover. The map shows only places you’ve visited.
- *Was:* You have Mesron's words and whatever people tell you. The map marks only what you have seen.

`SET-36` Places appear in your journal and on your map as soon as someone tells you about them.
- *Was:* The journal and the map name a place once someone has told you of it.

`SET-37` Your journal always tells you where to go next, and your map marks the spot.
- *Was:* The journal always says where to go next, and the map marks it.

`SET-38` Your browser doesn’t support the new lighting, so you’re seeing the original visuals.
- *Was:* This browser cannot draw the new lighting, so you are seeing the original look.

`SET-41` Enhanced lighting
- *Was:* New light

`SET-43` Your browser doesn’t support the 3D view, so you’re seeing the redrawn visuals.
- *Was:* This browser cannot draw the 3D world, so you are seeing the redrawn look.

`SET-44` A 3D world populated by flat, pixel-art characters.
- *Was:* A solid world with flat, pixel-drawn characters.

`SET-45` Newly painted top-down art for the world and towns.
- *Was:* The land and towns painted new, seen from above.

`SET-46` Original pixel art upgraded with dynamic lighting and weather.
- *Was:* The original pixels, with light and weather.

`SET-47` Pure 1988 Atari ST graphics, pixel for pixel.
- *Was:* The Atari ST picture, pixel for pixel.

`SET-48` Sharper
- *Was:* Finer

`SET-60` Repeat encounters
- *Was:* Creatures you have met before

`SET-61` Quick resolve on map
- *Was:* Settle on the map

`SET-62` Full battle scene
- *Was:* Full scene

`SET-63` Always quick resolve
- *Was:* Always on the map

`SET-64` {The first time you meet a creature type, you get the full battle scene. After that, fights resolve quickly right on the map. | Every fight plays out in the full battle scene. | Even first encounters resolve quickly right on the map.} Bosses always get the full battle scene, and the combat rules and odds never change.
- *Was:* {The first meeting with each kind has a scene of its own. After that it is settled where you stand. | Every fight has the full scene. | Even a first meeting is settled where you stand.} Bosses always have the full scene. The rules and the odds are the same.

`SET-65` Full battle scene
- *Was:* The full scene

`SET-66` Full
- *Was:* Full show

`SET-68` Minimal
- *Was:* Plain

`SET-69` Rumours only
- *Was:* What you are told

### How to play, and the credits

`HELP-2` Arrow keys, WASD or click
- *Was:* Arrow keys or WASD, or click

`HELP-3` Left stick or D-pad
- *Was:* Left stick or cross

`HELP-4` Use the highlighted gold button
- *Was:* Do what the gold button says

`HELP-6` Open or grab what’s in front of you
- *Was:* Open or take what is in front of you

`HELP-7` Pick a shop in town
- *Was:* Choose a shop in a town

`HELP-11` Space (when no gold button is active)
- *Was:* Space, when nothing is gold

`HELP-13` Choose with A
- *Was:* Choose it with A

`HELP-19` Equip the weapon it dreads
- *Was:* Take up the weapon it dreads

`HELP-23` Mount, board or dismount; climb underground
- *Was:* Mount, board or step off; climb below ground

`HELP-25` Equip armour
- *Was:* Put on armour

`HELP-26` Steal from an unattended counter
- *Was:* Take from an untended counter

`HELP-27` Check for traps underground
- *Was:* Look for traps below ground

`HELP-28` Continue your journey
- *Was:* Carry on a journey

`HELP-37` Explore the map, step onto any town to enter it, and walk up to a counter to trade. Your current objective appears right below the location name. Ask around: innkeepers, bartenders, barbers, mystics and road strangers all trade in rumours, and everything they tell you is logged in your journal and marked on your map. Want clearer directions? Switch to Full guide in Settings. The game auto-saves as you play.
- *Was:* Walk about, step onto a town to enter it, and stand at a counter to trade. Your next task stands under the name of the place. Ask about: innkeepers, barkeepers, barbers, mystics and strangers all hear things, and what they tell you goes into your journal and onto the map. If you would rather be shown the way, choose the full guide in Settings. The game saves itself.

`HELP-38` On a phone, press and drag anywhere on the screen to walk in that direction, or tap a spot to walk straight there.
- *Was:* On a phone, put your thumb anywhere on the picture and lean it the way you want to go. A tap walks to that spot.

`HELP-39` Action
- *Was:* What

`HELP-42` You start out broke. Buy a better weapon first, then armour, and always keep enough food for the walk home. Folman, your starting town, only sells armour and food.
- *Was:* You begin poor. Get a better weapon first, then armour, and keep food for the walk back. Folman, where you begin, has only armour and food.

`HELP-43` Hit points don’t regenerate on their own. Healers in Santor, Lyton and Seacrest sell health, and sleeping at an inn recovers a few points.
- *Was:* Hit points do not come back by themselves. Healers in Santor, Lyton and Seacrest sell them, and a night at an inn gives a few.

`HELP-44` Know when to fight and when to run. Until your first promotion, most fights cost more in healing than they pay in gold, and forests, swamps and mountains hide far nastier things than open fields.
- *Was:* Learn what to fight and what to flee. Before your first promotion a fight costs more than it pays, and rough ground hides worse than open field.

`HELP-45` Magic is your best friend in the toughest places. Fireballs stop castle guards and tomb monsters cold, and Time Sap freezes them in their tracks. Your Book of Magic casts the same spells, paid for out of your hit points.
- *Was:* Magic is what gets you through the hardest places. Fireballs stop the castle's guards and the creatures in the tombs, and a Time Sap freezes them. Your Book of Magic has the same spells, and takes hit points for them.

`HELP-46` Gold stored in a bank survives your death, along with your keys, your rank and your story progress.
- *Was:* Gold in a bank is still there after you die. So are your keys, your rank and your place in the story.

`HELP-47` Always save before cracking open a castle chest or climbing down into a tomb. Trust us on this one.
- *Was:* Save the game before you open a chest in the castle or go down into a tomb.

`HELP-48` From the 1988 original
- *Was:* From the original program

`HELP-50` Combat, encounters, spells, theft and healing rules
- *Was:* Combat, encounter, spell, theft and healing rules

`HELP-51` Travel, hunger and mountain-climbing rules
- *Was:* Travel, hunger and mountain rules

`HELP-52` Casino odds and payouts (except Blackjack)
- *Was:* Casino odds and payouts, except at Blackjack

`HELP-53` Layouts, locks, keys and chests for the castle, fortress, cathedrals, tombs and dungeons
- *Was:* The castle, fortress, cathedrals, tombs and dungeons: their plans, locks, keys and chests

`HELP-54` The full story, and nearly every line spoken by Mesron and the rest of the cast
- *Was:* The whole story, and nearly every word that Mesron and the others say

`HELP-55` New in this edition
- *Was:* New in this version

`HELP-56` The title, The Book of Landor, and the sequel teased at the end (the original promised Questron III).
- *Was:* The name, The Book of Landor, and the name of the sequel the ending promises. The original promises Questron III.

`HELP-57` Casual difficulty, for a smoother ride. Normal uses the 1988 original’s exact numbers.
- *Was:* The Casual difficulty, for anyone who wants it. Normal uses the original's own numbers.

`HELP-58` The two tomb guardians, directions inside the tombs, and warnings before risky descents or guarded chests.
- *Was:* The two guardians in the tombs, the directions given there, and the warnings at a way down or a guarded chest.

`HELP-59` The terrain shapes, the palette of the Realm, and the ominous sky over Seacrest.
- *Was:* The shape of the hills, the colours of the Realm, and the dark sky over Seacrest.

`HELP-60` Crossing the sea in a single trip, unless something in the water interrupts you. The original made you steer every mile.
- *Was:* Crossing the sea in one go, unless something in the water stops you. The original makes you steer every mile.

`HELP-61` Illustrated icons for keys and treasures, which used to be text only.
- *Was:* The pictures of the keys and treasures, which were only names.

`HELP-62` Visit mode, the interactive map, the journal, and the directional rumours. All other rumours come from the 1988 original.
- *Was:* The Visit page, the map, the journal, and the rumours that say where things are. The other rumours are the original's.

`HELP-63` Torches, carpets, banners and banquet tables inside the castle.
- *Was:* The torches, carpet, banners and laid tables in the castle.

`HELP-64` The light and fanfare whenever Mesron promotes you.
- *Was:* The light and the fanfare when Mesron raises your rank.

`HELP-65` The illustrated opening sequence (adapted from the original story).
- *Was:* The pictures of the opening. Its story is the original's, shortened.

`HELP-66` Gentler death penalties on Casual. Normal matches the original, except you wake up with the dagger already in your hand.
- *Was:* What dying costs on Casual. Normal follows the original, except that the dagger is already in your hand.

`HELP-67` Expanded town and shopkeeper dialogue, plus redesigned casino tables and cards.
- *Was:* What townsfolk and shopkeepers say, and the look of the casino tables and cards.

`HELP-68` Upgraded Blackjack: doubling, splitting and double payouts for a true blackjack only (in 1988, any 21 paid double).
- *Was:* Blackjack: doubling, splitting, and double pay for a true blackjack only. In 1988 any 21 paid double.

`HELP-69` On Casual, all melee hits in regular fights deal double damage (both yours and the enemy’s), so battles finish twice as fast. Tomb and dungeon monsters still hit normally. Guards are slower to spot you, Mantor’s Mind Zap strikes only every third turn, and dying in the Conclave lets you retry from the start of the road.
- *Was:* On Casual, the blows you trade in a fight do twice the harm, yours and theirs, so fights are shorter. Those of a creature in a tomb or a dungeon do not. Guards are slower to see you, Mantor's Mind Zap falls on every third turn, and dying in the Conclave lets you try again.

### First-time tips

`TIP-1` Forests, swamps and mountains hide tougher foes. Out of spells? Your Book of Magic casts them using hit points.
- *Was:* Forests, swamps and mountains hide worse foes. Out of spells? Your Book of Magic casts them for hit points.

`TIP-2` Press F to strike once. Press G to auto-fight; it stops automatically before you’re in danger.
- *Was:* F strikes once. G fights on by itself, and stops before you are in danger.

`TIP-3` Attack strikes once. Fight it out battles automatically and stops before you’re in danger.
- *Was:* Attack strikes once. Fight it out carries on by itself, and stops before you are in danger.

`TIP-4` Aim with the stick and press A to strike. Press X to auto-fight; it stops automatically before you’re in danger.
- *Was:* Choose with the stick and A. X fights on by itself, and stops before you are in danger.

`TIP-5` Walk with the arrow keys or WASD, or click where you want to go.
- *Was:* Walk with the arrow keys, or click where you want to go.

`TIP-6` Press and drag anywhere on screen to walk, or tap where you want to go.
- *Was:* Put your thumb on the picture and lean it to walk. Or tap where you want to go.

`TIP-7` Walk with the left stick or D-pad.
- *Was:* Walk with the left stick or the cross.

`TIP-8` The town’s shops are listed beside the screen. Press a number or click a shop to walk right to its counter.
- *Was:* The town's shops are listed beside the picture. Press a number, or click one, to walk to its counter.

`TIP-9` The town’s shops are listed here. Tap one to walk straight to its counter.
- *Was:* The town's shops are listed here. Tap one to walk to its counter.

`TIP-10` Press A to jump into the shop list, pick one, and press A again to walk straight to its counter.
- *Was:* Press A to step into the list of shops, choose one, and press A again to walk to its counter.

`TIP-11` Hit points don’t regenerate on their own. Healers sell them, and a night at an inn restores a few.
- *Was:* Hit points do not come back by themselves. A healer sells them, and a night at an inn gives a few.

`TIP-13` Press M to open or close the map. It fills in as you explore.
- *Was:* M opens the map and closes it again. It fills in as you explore.

`TIP-14` Tap Map to see where you are. It fills in as you explore.
- *Was:* Map shows where you are. It fills in as you explore.

`TIP-15` Press Y to open the map. It fills in as you explore.
- *Was:* Y opens the map. It fills in as you explore.

`TIP-16` Everything people tell you is saved in your journal. Press Q to open it.
- *Was:* What people tell you is kept in your journal. Q opens it.

`TIP-17` Everything people tell you is saved in your journal.
- *Was:* What people tell you is kept in your Journal.

`TIP-18` Everything people tell you is saved in your journal, one tab over from the map.
- *Was:* What people tell you is kept in your journal, one page along from the map.

`TIP-19` Your gear and treasures live in your satchel. Press I to open it and swap weapons or armour.
- *Was:* What you own is in your satchel. I opens it, and you can change weapon and armour there.

`TIP-20` Your gear and treasures live in your satchel. Open it anytime to swap weapons or armour.
- *Was:* What you own is in your Satchel. You can change weapon and armour there.

`TIP-21` Press the left shoulder button to open your satchel and swap weapons or armour.
- *Was:* The left shoulder opens your satchel. You can change weapon and armour there.

`TIP-22` New to Landor? Turn on quick tips to learn the controls as you go.
- *Was:* First time here? A few short tips can show you the controls, each when you need it.

### Button hints for a game controller

`PAD-6` Strength +10 <<Misfiled string? “Strength +10” appears under controller button hints alongside Pages/Zoom/Aim. Verify in code.>>
- *Was:* Strength +10

### Names: people

`NAME-6` a stout man with gold-capped teeth
- *Was:* a stout man with gold capped teeth

### Names: creatures

`BEAST-2` Rogue Imp
- *Was:* Gypsy Imp

`BEAST-65` Vision <<Trimmed leading “A ” so combat text does not print “the A Vision” or “A A Vision”.>>
- *Was:* A Vision

`BEAST-66` Squealer <<Trimmed leading “A ” so combat text does not print “the A Squealer” or “A A Squealer”.>>
- *Was:* A Squealer

### The page itself, and descriptions for screen readers

`PAGE-1` Map. Use the arrow keys to pan, and plus or minus to zoom.
- *Was:* Map. Arrow keys move it, plus and minus look closer.

## Typography-Only Updates (68 entries)

These entries kept their exact wording and only converted straight quotes/apostrophes/ellipses (`'`, `"`, `...`) to curly typographic equivalents (`’`, `“...”`, `…`):

- `TASK-40` Mesron’s words
- `TASK-65` Reach the sorcerers’ circle
- `RUMOUR-15` Don’t get lost in the tombs.
- `RUMOUR-24` Simon isn’t what he seems.
- `LAND-19` Can’t dismount here.
- `LAND-36` You don’t get away.
- `TOWN-8` “Good day to you, {rank}.”
- `TOWN-11` “Welcome to {shop}. Step up to the counter.”
- `TOWN-30` You can’t afford that.
- `TOWN-89` “Get out! Guards!”
- `TOWN-90` “Which table will it be?”
- `SHOP-2` “Try the balance of this one.”
- `SHOP-3` “Good armour is cheaper than a healer.”
- `SHOP-48` “One gold buys {number} food.”
- `SHOP-55` “One gold for each hit point.”
- `SHOP-75` “Come back another day.”
- `SHOP-76` “We have a room free.”
- `SHOP-94` “Your gold is safe with us, whatever becomes of you.”
- `CASINO-2` Wizard’s Squares
- `CASINO-7` “Take a seat. The cards are warm.”
- `CASINO-9` “Fortune likes a full purse.”
- `CASINO-10` “No gold, no game.”
- `CASINO-11` “Finish this one first, friend.”
- `CASINO-12` “Well played.”
- `CASINO-14` “Lucky hands today.”
- `CASINO-15` “By the wizard’s beard!”
- `CASINO-21` “Another card?”
- `CASINO-22` “Draw or stand?”
- `CASINO-23` “Round it goes.”
- `CASINO-25` “A fresh shuffle.”
- `CASINO-38` {Your | The dealer’s} cards
- `CASINO-51` “Choose a square first.”
- `CASINO-59` “And your second hand?”
- `CASINO-60` “You can only {double or split} on your first two cards.”
- `FIGHT-51` “I know something worth {number} gold.”
- `FIGHT-52` “A fine {weapon}, {number} gold.”
- `FIGHT-53` “Good {armour}, {number} gold.”
- `CASTLE-38` “You know the way of the world now. Look as long as you like.”
- `TOMB-35` “Visit the Holy One.”
- `TOMB-38` “Bless you. Visit the Holy One.”{maybe: He glances at your bare neck. “If the way will let you.”}
- `TOMB-42` “The choice is yours.”
- `CONCLAVE-6` Time keeps to Mantor’s pace here. The spell does nothing.
- `CONCLAVE-11` Mantor’s Mind Zap burns you for {number}.
- `MENU-27` Mesron’s last words to you
- `NAME-12` the king’s jester
- `PLACE-11` Risky Pete’s
- `PLACE-12` Bruno’s Armor Shop
- `PLACE-20` Jack’s Splash
- `PLACE-34` Sissy’s Smithy
- `PLACE-51` Gimbel’s Grub
- `PLACE-55` Winner’s Square
- `PLACE-56` Arthur’s Armor
- `PLACE-57` Enid’s Used Weapons
- `PLACE-60` Sandy’s Salves
- `PLACE-66` Paula’s Pantry
- `PLACE-75` Pawn’s Gambit
- `PLACE-78` Mom’s
- `PLACE-79` Griffon’s Mane
- `PLACE-83` Monty’s Place
- `PLACE-85` Alexor’s
- `PLACE-88` Fab’s World
- `PLACE-89` Fabulous Fab’s
- `PLACE-91` Fab’s Cafe
- `PLACE-92` Fab’s Foils
- `PLACE-102` Danny’s
- `PLACE-103` Belinda’s
- `PLACE-109` Pig’s Snout
- `PLACE-130` Clipping’s
