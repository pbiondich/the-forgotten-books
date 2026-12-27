// What the people of the story say, and its first and last pages. The original's programs 174, 12E, 131 and 116. See src/words.ts for how an entry is written.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const STORY = book({
  // the Guardians of the Scroll
  welcome: ['174:300', 'Welcome to our secret society!!'],
  devoted: ['174:310 320 330', 'The ‘Guardians of the Scroll’ are devoted to keeping the Compendium out of evil hands. We need your help!'],
  fourJewels: ['174:350 360 380', 'There are 4 jewels at the bottom of a terrible dungeon. Only with these jewels can the Compendium be stopped!'],
  rubyCoin: ['174:390 392', 'This ruby coin may let you in the dungeon to get the jewels. Good luck!'],
  located: ['174:500', 'We have located the Compendium!'], inFortress: ['174:510', 'It is in a fortress far across the sea.'],
  beCareful: ['174:530 540 550', 'You must be careful!! The evil Warlord who has the scroll has gained control over it, and may use it against you!!'],
  congratulations: ['174:240', 'Congratulations!!!'], takeToMuseum: ['174:245', 'Take the Compendium to the museum!'], safeAgain: ['174:250', 'Our world is safe once again!'],

  // the castle's three side rooms
  meetWizard: ['12E:180', 'Meet the wizard of potions!!'], noMore: ['12E:200', 'I can do no more for you.'], wizardOffer: ['12E:210 220', 'My potion can help you. It will cost 2,500 gold.'], maybeLater: ['12E:230', 'No? Maybe later'], noGold: ['12E:240', 'You haven’t the gold.'], checkAttributes: ['12E:270', 'Check your attributes.'],
  notStrongEnough: ['12E:281 282 283', 'I would like to confide in you, but you are not strong enough to help. See me when your strength has grown.'],
  lastHope: ['12E:285 290', 'My health declines. You are my last hope. Find the Guardians of the Scroll.'], secretMark: ['12E:300 310', 'They are in many towns, but talk only to those with a special secret mark.'], markOnArm: ['12E:315 320', 'I’ve now put this magic mark on your forearm. Only Guardians can see it.'],
  casandra: ['12E:330', 'Casandra the temptress'], beGone: ['12E:350', 'I helped you already – be gone.'], magicalRoom: ['12E:360 370 380', 'You may visit my magical room only this once. My power can bring you different rewards.'], gold: ['12E:390', 'Gold'], charm: ['12E:390', 'Charm'],
  gold5000: ['12E:400', 'Gold +5,000'], charm15: ['12E:410', 'Charm +15'], passageways: ['12E:434 435 436', 'You should know that there are many secret passageways. The entrance to one is between two flower gardens.'],

  // the ending
  againstOdds: ['131:110', 'Against all odds!'],
  ending1: ['131:1000 1001 1002 1003 1004', 'Not long ago, an evil wizards’ Compendium sat on display in this museum. Since we knew nothing of its power or how to control it, the scroll was like a bomb awaiting a spark.'],
  ending2: ['131:1010 1011 1012 1013 1014', 'One day the Compendium was stolen from the museum. As it traveled through Tarmalon, a scourge of terror followed in its wake. Cities were burned. Monsters rampaged.'],
  ending3: ['131:1020 1021 1022 1023 1024', 'Our best agent managed to recover the scroll, but was killed before he could report on its hidden magic. Then, at Tarmalon’s darkest hour, the scroll reached the hands of a lowly peasant.'],
  ending4: ['131:1030 1031 1032 1033 1034', 'Thus {name} arrived at the great museum. Armed with bare hands, clad in flimsy rawhide, knowing nothing of the planet, {name} set out to vanquish the evil scroll.'],
  ending5: ['131:1040 1041 1042 1043 1044', 'The perils were great. But even when the Compendium was stolen in ambush, {name} was undaunted. By courage in battle and cunning in the museum, {name} pressed ahead.'],
  ending6: ['131:1050 1051 1052 1053 1054', 'Soon the entire planet buzzed with tales of conquest. {name} rescued the jeweled crown and sceptor of Mancella, returned the fountain tulip, and beat the knight’s test.'],
  ending7: ['131:1060 1061 1062 1063 1064', 'Yet ultimate triumph lay ahead. After recovering the four guard jewels, {name} flew the fabled Pegasus to find the scroll and its wielder, an evil and dangerous Warlord.'],
  ending8: ['131:1070 1071 1072 1073', 'The battle was fierce. There were traps to overcome, legions of guards to fight, and the evil Warlord to vanquish.'],
  ending9: ['131:1080 1081 1082 1083 1084', 'In the end, {name} was victorious, and placed the wizards’ Compendium for eternal safekeeping in this museum, now flanked by the four guard jewels.'],
  ending10: ['131:1090 1091 1092', 'Through this exhibit, the selfless heroism of {name} will always be remembered.'],
  ending11: ['131:1100 1101 1102 1103', 'There remain many different museums on many different planets, each with its own challenge and intrigue. The adventure awaits…'],
  credits1: ['131:310 311 312', 'Legacy of the Ancients by John & Charles Dougherty'], credits2: ['131:320 321', 'Music & sounds by Johnny Klonaris'], credits3: ['131:325 326', 'Artwork by Dan Stechow, Roseann Miller, C&J Dougherty, Ron Vanlent'],

  // the opening. No rule says these: they are the page's, before the first game begins, in the order of OPENING
  opening1: ['116:5010 5020 5030 5040 5050', 'You are only a poor peasant on the world of Tarmalon, so it’s hardly surprising that you’ve never seen a dead man before. His crumpled figure lies forlornly by the side of the road.'],
  opening2: ['116:5060 5070 5080 5090 5100', 'Fighting your fear, you kneel by the still-warm corpse. You see a look of panic on his face, a gold band around his wrist, and a large leather scroll clutched tightly to his chest.'],
  opening3: ['116:5200 5210 5220 5230 5240 5250 5260', 'You’ve never been a thief, yet something compels you to reach for the leather scroll. Getting the armband off is trickier, but you manage to snap it around your own wrist. You scoop up two green coins lying nearby and hasten on your way.'],
  opening4: ['116:5280 5290 5300 5310 5320 5330 5340', 'Before you’ve gone more than a few steps, your senses waver and shift. Rising from the mists, as though you’ve never been this way before, is a magnificient structure of polished stone. A shimmering archway beckons.'],
});
/** The original's two opening pages, two paragraphs to a page. */
export const OPENING = [['story.opening1', 'story.opening2'], ['story.opening3', 'story.opening4']] as const;
