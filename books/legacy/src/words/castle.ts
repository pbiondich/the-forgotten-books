// What is said in the castle and the fortress. The original's program 122. See src/words.ts for how an entry is written.
// The people in the castle's three side rooms are the story's (src/words/story.ts). `hiddenCorridor` can never be read: no map has its square.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const CASTLE = book({
  walk: ['122:440', 'Walk {way}'], nowhere: ['122:1600', 'Move nowhere'], paralyzed: ['122:410', 'Legs paralyzed.'], goOutside: ['122:1800', 'Go outside.'], died: ['122:1810', 'You died!'],
  forgot: ['122:1855 25990', '* You forgot the Compendium *'], explodes: ['122:1880', 'The fortress explodes behind you!'],

  privateLevel: ['122:1680', 'Private level!'], gasTrap: ['122:1700', 'Gas trap!'], slamShut: ['122:1940', 'Doors slam shut…'], gasFills: ['122:1950', 'Gas fills the room…'], fallAsleep: ['122:1955', 'You fall asleep.'], eyed: ['122:2210', 'The guards eye you warily.'],

  fightWith: ['122:2400', 'Fight with {weapon}'], whichWay: ['122:2405', 'Enter direction:'], toward: ['122:2410', '{way}'], arrowDrops: ['122:2415', 'Your arrow drops.'], compendiumMissed: ['122:2465 25990', 'Compendium missed.'], nothingHit: ['122:2470', 'Nothing hit'], doorHolds: ['122:2480', 'Hit door. It holds.'],
  fizzles: ['122:2505', '{spell} fizzles.'], guardMissed: ['122:2520 2700', 'Attack on guard missed'], warlordMissed: ['122:2520 2700', 'Attack on Warlord missed'], guardStruck: ['122:2560 2700', 'Guard struck {amount} H.P. blow'], warlordStruck: ['122:2560 2700', 'Warlord struck {amount} H.P. blow'],
  guardKilled: ['122:2585 2700', 'Guard killed'], warlordKilled: ['122:2585 2700', 'Warlord killed'],
  whichMagic: ['122:2800', 'Use which magic?'], haveNo: ['122:2810', 'You have no {spell}s!'], attackWith: ['122:2840', 'Attack with {spell}'],

  warlordDead: ['122:2900', '** Warlord killed **'], alert: ['122:2930', 'Security alert…'], leaderKilled: ['122:2940', 'Our leader has been killed.'], blockDoors: ['122:2940 2950', 'Block all doors. Explosive charges set.'], destruction: ['122:2960', 'Self-destruction in 5 minutes!'],
  attackedBy: ['122:3010 2700', 'Attacked by guard!'], missed: ['122:3020', '– missed'], blow: ['122:3215', '– blow {amount} H.P.'], gasDamage: ['122:3800 3810', 'Gas damage'],

  password: ['122:4050', 'Password.'], nobody: ['122:4060', 'Nobody to speak to.'], greetings: ['122:4070', 'Greetings soldier.'], startled: ['122:4080', 'The guard looks startled.'], ignores: ['122:4080 4090', 'The guard ignores you.'],
  walksOver: ['122:4400', 'The guard walks over.'], shutTrap: ['122:4460', 'Shut yer trap or I’ll reach through and bop you!'], surprise: ['122:4510', 'You surprise the guard and kill him.'], findRod: ['122:4530', 'You find a rod on the body…'], unlocks: ['122:4530', 'It unlocks the door.'], findWeapon: ['122:4560', 'You find a {weapon}.'],

  seeCompendium: ['122:5000 25990', 'You see the Compendium!'], sonic: ['122:5030', 'Sonic magic…'], cantMove: ['122:5040', 'You can’t move.'], warlordAppears: ['122:5050', 'The Warlord appears at the wall.'],
  youFool: ['122:5100', 'You fool! You can’t stop me!'], helpless: ['122:5100 5110 5115', 'As you stand helpless, I’ll use this scroll to cast the Spell of Death.'], allLife: ['122:5120', 'All life outside this fortress will cease.'],
  compendiumAttack: ['122:5550 25990', 'Compendium attack – blow {amount} H.P.'], herbsDestroyed: ['122:5595', '** {count} {thing} destroyed! **'], warlordAttack: ['122:5701', 'Warlord attack – blow {amount} H.P.'],

  iceBeneath: ['122:6000', 'Ice glistens beneath you.'], hiddenCorridor: ['122:6030', 'You’re in a hidden corridor.'], pulses: ['122:6040', 'The floor pulses around you.'], river: ['122:6050', 'A river races by.'], fountain: ['122:6060', 'A fountain sprinkles.'], oldMan: ['122:6090', 'You see an old man'], stuffedHead: ['122:6120', 'A stuffed head gapes at you.'],
  largeCastle: ['122:6200', 'In a large castle.'], levelTwo: ['122:6210', 'On castle level 2.'], noOther: ['122:6220', 'No other information available here.'], seeChest: ['122:6300', 'You see a treasure chest.'], massiveDoor: ['122:6310', 'A massive door looms before you. It is locked.'],
  plant: ['122:6400', 'You see a strange plant.'], noSeedsNow: ['122:6410', 'There are no seeds now.'], bearsSeeds: ['122:6420', 'It bears several seeds.'], barrenRoom: ['122:6500', 'You’re in a barren room. Some of the air looks cloudy.'], youngWoman: ['122:6600 6610', 'A lovely young woman stands behind a counter. Magic fills the air.'],
  boxIsOpen: ['122:6700', 'A box is open.'], seeBox: ['122:6710', 'You see a box.'], grate: ['122:6720', 'A grate blocks the way.'], foulWater: ['122:6740', 'Foul water bubbles.'], iceGlistens: ['122:6750', 'Ice glistens.'], scrollStand: ['122:6760', 'You see a scroll stand.'], office: ['122:6770', 'An ornate office. The table is bare.'],
  cannons: ['122:6780', 'You see cannons.'], stoneWalls: ['122:6790', 'You see stone walls.'], jail: ['122:6800 6810', 'You’re in a jail. You see a guard. He may be within hearing distance.'],

  wholeBox: ['122:7010', 'You can’t carry the whole box'], putOnArmor: ['122:7020', 'You put on armor.'], wholeChest: ['122:7050', 'You can’t “take” the whole chest.'], nothingToTake: ['122:7090', 'Nothing to take'], noSeeds: ['122:7100', 'No seeds.'], takeSeeds: ['122:7110', 'You take {count} seeds.'], cantHold: ['122:7205', 'You can’t hold it.'], grab: ['122:7210', 'You grab the {thing}.'],
  nothingOpens: ['122:11020', 'Nothing opens'], chest: ['122:11030', 'Chest'], alreadyOpen: ['122:11030', 'Already open.'], tooFar: ['122:11050', '– too far.'], findGold: ['122:11105', 'You find {gold} gold.'], findItem: ['122:11120', 'You find a {thing}.'], doorsLocked: ['122:11200', 'Doors locked.'], boxOpen: ['122:11300', 'Box open already.'], seeArmor: ['122:11350', 'You see yellow guard armor in the bottom.'],
  noEffect: ['122:20090', 'No effect'], unlock: ['122:20120', 'Unlock door.'], wrongKey: ['122:20140', 'This key does nothing here.'], noWater: ['122:20270', 'No water close enough.'], frozen: ['122:20280', 'Water frozen'], invisible: ['122:20302', 'You’re invisible.'],
  weakens: ['122:20500 25990', 'Compendium weakens.'], toFar: ['122:20505', 'To far.'], attackStops: ['122:20540', 'The attack stops.'],
});
