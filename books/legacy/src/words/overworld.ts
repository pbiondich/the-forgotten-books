// What is said out of doors. The original's program 14E.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const OVERWORLD = book({
  move: ['14E:1000', 'Move {way}'],
  tryLeaving: ['14E:1001', 'Attempt to disengage'], leaveBlocked: ['14E:1003', 'is blocked.'], leaveDone: ['14E:1004', 'is successful.'],
  raftStays: ['14E:1073', 'The raft must stay in the water.'], noMountains: ['14E:1074', 'You are not equipped to cross the mountains.'], tooMuchWater: ['14E:1075', 'There is too much water for travel.'],
  backToMuseum: ['14E:1076', 'Return to museum?'], climbOnRaft: ['14E:1079', 'You climb onto a raft.'],
  stormBehind: ['14E:1080', 'You leave the storm behind'], stormAhead: ['14E:1081', 'You are sailing into stormy water.'], dangerPast: ['14E:1082', 'You are out of immediate danger.'],
  veryRough: ['14E:1083 1084', 'The water is now very rough. It will soon swamp your raft.'], raftSinks: ['14E:1085', 'Your raft sinks.'],
  sick: ['14E:1061', 'You grow sick from something you ate!'], hitPoints: ['14E:1062', 'Hit points: –{amount}'],
  died: ['14E:409', 'You died!!!'], resurrected: ['14E:430 431', 'The powers of the museum resurrect you from the grave!!'],

  enter: ['14E:1200 1201', 'Enter {place}?'], returnTo: ['14E:1200 1201', 'Return to {place}?'], rubble: ['14E:1204', 'Only rubble is left.'],
  castle: ['14E:6103', 'a castle'], museum: ['14E:6104', 'the museum'], dungeon: ['14E:6105', 'a dungeon'],

  unknownOne: ['14E:1312 1313', 'Unknown creature approaching from the {way}.'], unknownMany: ['14E:1312 1313', 'Unknown creatures approaching from the {way}.'],
  oneComes: ['14E:1338 1339', '{count} {kind} is approaching.'], manyCome: ['14E:1338 1339', '{count} {kind}s are approaching.'],
  attackedByOne: ['14E:1365', 'Attacked by {count} {kind}'], attackedByMany: ['14E:1365', 'Attacked by {count} {kind}s'], hits: ['14E:1366', 'Hits: {hits}  Damage: {damage}'],
  unconscious: ['14E:1370', 'You fall unconscious.'], sleepGood: ['14E:1376', 'The sleep does you good. You awake feeling better.'], checkSupplies: ['14E:1380', 'Check your supplies!!'],
  oneStands: ['14E:1400 1401', '{count} {kind} stands before you.'], manyStand: ['14E:1400 1401', '{count} {kind}s stand before you.'],
  avoidOne: ['14E:1470 1471', 'You avoid the creature.'], avoidMany: ['14E:1470 1471', 'You avoid the creatures.'],

  nothingToLeave: ['14E:1900', 'Nothing to disembark'], whichWay: ['14E:1911', 'Disembark in which direction?'],

  nobody: ['14E:4000', 'No one is there'], tooFarToHear: ['14E:4007 4008', 'The creature is too far away to hear you.'], tooFarToHearMany: ['14E:4007 4008', 'The creatures are too far away to hear you.'],
  silent: ['14E:4011 4012', 'The {kind} does not reply.'], silentMany: ['14E:4011 4012', 'The {kind}s do not reply.'],
  buyPotion: ['14E:4030 4040', 'Do you want to buy a potion worth {heals} hit points for {price} gold?'], buyFood: ['14E:4110 4120', 'Do you want to buy {days} days of food for {price} gold?'],
  buyArms: ['14E:4250', 'Do you want to buy a {state} {thing} for {price} gold?'], buyArmsAn: ['14E:4250 4246', 'Do you want to buy an {state} {thing} for {price} gold?'],
  owned: ['14E:4242', 'previously owned'], crafted: ['14E:4243', 'well crafted'], sparkling: ['14E:4244', 'sparkling new'], wonderful: ['14E:4245', 'wonderful'], awesome: ['14E:4246', 'awesome'],
  buyCoin: ['14E:4300', 'Would you like to buy a museum coin for {price} gold?'], useWell: ['14E:4320', 'Use this {coin} well!'],
  goodDeal: ['14E:4502', 'You passed up a good deal!'], maybeLater: ['14E:4503', 'Maybe later…'], noGold: ['14E:4520', 'You don’t have the gold!'], bought: ['14E:4600', 'Purchase completed'],

  nothingHappens: ['14E:5010', 'Nothing happens'], compass: ['14E:5030', 'Your compass is working.'],
  youAreIn: ['14E:6001', 'You are in {ground}.'], travel: ['14E:6003', 'Travel: {pace}  –  Food use: {use}'], nextTo: ['14E:6100', 'You are next to {place}.'],
  ground0: ['14E:6005', 'mixed terrain'], ground1: ['14E:6006', 'grasslands'], ground2: ['14E:6007', 'a forest'], ground3: ['14E:6008', 'a swamp'], ground4: ['14E:6009', 'a desert'],
  ground5: ['14E:6010', 'mountain foothills'], ground6: ['14E:6011', 'the mountains'], ground7: ['14E:6012', 'the water'],
  average: ['14E:6020', 'average'], easy: ['14E:6021', 'easy'], slow: ['14E:6022', 'slow'], medium: ['14E:6020', 'medium'], low: ['14E:6021', 'low'], high: ['14E:6022', 'high'],

  spellWith: ['14E:7100', 'Attack with {spell}.'], fizzles: ['14E:7110', 'Attack fizzles'], castSeek: ['14E:7200', 'Cast seek spell.'], tooFarAway: ['14E:7200', 'You’re too far away.'], waterMutes: ['14E:7205', 'The water mutes the spell.'],
  nothingToFight: ['14E:8005', 'Nothing to fight'], notInRange: ['14E:8006 8007', 'The creature is not in range.'], notInRangeMany: ['14E:8006 8007', 'The creatures are not in range.'],
  attack: ['14E:8020', 'Attack {kind} with {weapon}.'], misses: ['14E:8030', 'Your attack misses.'], enemyHit: ['14E:8045', 'Enemy hit by blow of {damage}.'], dies: ['14E:8060', 'The {kind} dies.'],
  useFlesh: ['14E:8110 8120', 'Do you want to use the {kind}’s flesh for food?'], useFleshMany: ['14E:8110 8120', 'Do you want to use the {kind}s’ flesh for food?'], foodGained: ['14E:8140', 'You gain {days} days of food.'],
  findGold: ['14E:8210', 'You find {gold} gold.'], findWeapon: ['14E:8300', 'You find a {quality} {weapon}!!'], findCoin: ['14E:8400 8401', 'You find a {coin}!!'], findCoinAn: ['14E:8400 8401', 'You find an {coin}!!'],

  pegasus: ['14E:3450', 'Pegasus sets you down'], pegasusMuseum: ['14E:3450 3110', 'Pegasus sets you down in the museum.'],
  ambush: ['14E:12000', 'You are ambushed by bandits!'], ambushFall: ['14E:12020', 'You fall unconscious.'], scrollGone: ['14E:12040', 'You awake. The Compendium is gone.'],
  voice: ['14E:12900', 'You hear a voice…'], voiceSays: ['14E:12901', 'Do not be discouraged. It was inevitable. Keep to your quest.'],
});
