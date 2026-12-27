// What is said in the dungeons. The original's program 118. See src/words.ts for how an entry is written.
// Not here, because it can never be said: "YOU AVOID THE ..." [118:1130], which only a thing in plain sight could cause and which only a hidden one reaches.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const DUNGEON = book({
  befuddled: ['118:400', 'You are befuddled.'], died: ['118:420', 'You died!'],
  turn: ['118:1010', 'Turn'], turnTo: ['118:1010 1100', 'Turn {way}'], move: ['118:1070', 'Move'], moveTo: ['118:1070 1100', 'Move {way}'],
  fallThrough: ['118:1150', 'You fall through a hidden hole.'], ambushed: ['118:1160', 'You’re ambushed by a {thing}.'], hitPointsLost: ['118:1181', 'H.P. –{amount}'],

  nothingToClimb: ['118:3000', 'Nothing to climb'], up: ['118:3010', 'Up'], down: ['118:3010', 'Down'], levelNow: ['118:3070', 'You are now at level {level}.'],
  climbOut: ['118:3100', 'You climb out of the dungeon.'], strength: ['118:3120', 'Strength: +{amount}'],

  nothingInSight: ['118:4001', 'Nothing unusual is in sight.'], hiddenFound: ['118:4010', 'Hidden objects detected!!!'], stalking: ['118:4020', 'A {beast} is stalking you!'],
  inSight: ['118:4050', 'A {thing} is in sight.'], standingNext: ['118:4060', 'You are standing next to a {thing}.'],
  thing9: ['118:4102', 'poison gas vent'], thing10: ['118:4103', 'floor hole'], thing11: ['118:4104', 'slime splotch'], thing12: ['118:4105', 'trip wire'], thing13: ['118:4106', 'ceiling hole'], thing14: ['118:4107', 'treasure chest'], thing15: ['118:4108', 'box'],

  nothingToOpen: ['118:4500', 'Nothing to open'], chest: ['118:4510 4107', 'Treasure chest'], box: ['118:4510 4108', 'Box'],
  chestEmpty: ['118:4520', 'The chest is empty.'], boobyTrapped: ['118:4523', 'The chest is booby trapped!!!'], findGold: ['118:4545', 'You find {gold} gold.'], findArm: ['118:4565', 'You find a {quality} {thing}.'],
  findCoin: ['118:4582 4583', 'You find a {coin}!!!'], findCoinAn: ['118:4582 4583', 'You find an {coin}!!!'], findCrown: ['118:4593', 'You find a jewelled crown!!'], findJewel: ['118:4597', 'You find a large pulsating jewel!!'],
  findCompass: ['118:4605', 'You find a compass!'], hitPointsGained: ['118:4620', 'Hit points: +{amount}'], findNothing: ['118:4630', 'You find nothing'],

  nothingHappens: ['118:5010', 'Nothing happens.'], working: ['118:5020', 'Working…'],

  attackedBy: ['118:6020', 'Attacked by {beast}!'], attackedRight: ['118:6020 6023 6021', 'Attacked from the right.'], attackedBehind: ['118:6020 6023 6021', 'Attacked from behind.'], attackedLeft: ['118:6020 6023 6022', 'Attacked from the left.'],
  attackMissed: ['118:6040', 'Attack missed.'], hitBy: ['118:6055', 'Hit by blow of {amount}!'],
  weaponBroken: ['118:6211', 'Knuckles broke your {weapon}!!'], armorEaten: ['118:6221', 'The {beast} ate your {armor}!!'], enduranceDrain: ['118:6232', 'Endurance drain: endurance –{amount}'],

  nothingToFight: ['118:7000', 'Nothing to fight'], outOfRange: ['118:7015', 'The {beast} is out-of-range'], outOfRangeOf: ['118:7015', 'The {beast} is out-of-range of your {weapon}.'],
  hitWith: ['118:7020', 'Hit {beast} with {weapon}.'], misses: ['118:7025', 'Your attack misses.'], enemyHit: ['118:7035', 'Enemy hit by blow of {damage}!'], psycho: ['118:7036', '(Psycho Strength spell in effect)'], dies: ['118:7080', '{beast} dies!!'],

  other: ['118:8001', 'Other'], whichMagic: ['118:8010', 'Use which magic?'], haveNo: ['118:8020', 'You have no {spell}s.'], shoot: ['118:8030', 'Shoot {spell}.'], noEffect: ['118:8040', 'There is no effect.'], fizzles: ['118:8050', 'Attack fizzles'],
  noMagic: ['118:8101', 'Select no magic'], cast: ['118:8120', 'Cast {spell}'], backfires: ['118:8155', 'The spell backfires!'], confused: ['118:8160', 'The {beast} looks confused.'], inEffect: ['118:8200', 'Already in effect'], strong: ['118:8210', 'You feel very strong!'],
});
