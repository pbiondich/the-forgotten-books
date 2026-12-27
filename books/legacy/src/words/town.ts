// What is said in the twelve towns. The original's program 154; the fortunes are records 0 to 36 of its store of long texts (data/text/messages.json,
// "fortune:0" and on: `fortune0` here), with the disk's words for number 20, which is Paul's choice. test/town.test.ts holds them to that file.
// Misprints stay for the copy edit: "Healing Herbss" comes of an S that is put behind every name.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const TOWN = book({
  // walking about
  walk: ['154:430', 'Walk {way}'], nowhere: ['154:1720', 'Move nowhere'], discovered: ['154:440', 'Discovered!!'],
  leave: ['154:1790', 'Leave {town}'], walkOut: ['154:1710', 'Walk out yourself.'],
  rememberYou: ['154:25100', 'We remember you – slime!'], lenderCalls: ['154:25120', 'This is your friendly lender.'], oweMe: ['154:25130', 'You owe me money!'],
  pass: ['154:1300', 'Pass'], xamine: ['154:3900', 'Xamine.'], youAreIn: ['154:3910', 'You’re in {town}.'], lookAbout: ['154:3910', 'Look about to see more.'], noEffect: ['154:20090', 'No noticeable effect.'],

  // fighting
  fightWith: ['154:2000', 'Fight with {weapon}'], whichWay: ['154:2005', 'Enter direction:'], way: ['154:2010', '{way}'],
  barsHold: ['154:2050', 'The jail bars hold.'], nothingHit: ['154:2070', 'Nothing hit'], merchantKilled: ['154:2150', 'Merchant killed by blow of {damage}'],
  fizzles: ['154:2505', '{spell} attack fizzles'], missed: ['154:2510', 'Attack on guard missed'], struck: ['154:2570', 'Guard struck {damage} H.P. blow'], guardKilled: ['154:2580', 'Guard killed'],
  whichMagic: ['154:2805', 'Use which magic?'], noSpell: ['154:2810', 'You have no {spell}s!'], attackWith: ['154:2840', 'Attack with {spell}'],
  attacked: ['154:3010', 'Attacked by guard!'], guardMissed: ['154:3020', '– missed'], blow: ['154:3040', '– blow {damage} H.P.'], died: ['154:3060', 'You died.'],

  // jail
  overwhelmed: ['154:8805', 'The guards overwhelm you!'], inJail: ['154:8850', 'You find yourself in jail'],
  letYouOut: ['154:8905', 'I’ll let you out for a price.'], itCost: ['154:8910', 'It has cost {gold} gold to get out.'], tookGold: ['154:8920', 'I’ve taken all your gold.'], fromLender: ['154:8940', 'I’ve gotten 100 gold from the lender – in your name.'], tookArm: ['154:8960', 'I’ll take your {arm}.'], getOut: ['154:8980', 'Now – get out of town!'],

  // speaking and robbing
  speak: ['154:4000', 'Speak'], nobodyAnswers: ['154:4010', 'Nobody answers'], noResponse: ['154:4130', 'No response'], salutes: ['154:4140', 'The guard salutes.'], scowls: ['154:4140 4150', 'The guard scowls.'], cannotTalk: ['154:4200', 'Sorry. I can’t talk to you.'],
  rob: ['154:12000', 'Rob'], nothingToRob: ['154:12000', 'Nothing to rob'], nothingToCarry: ['154:12050', 'There’s nothing to really carry here.'], mayNotRob: ['154:6565', 'The merchant won’t let you rob.'], outOfReach: ['154:6610', 'No items within reach here.'],
  robbery: ['154:4755', 'Robbery in progress'], bankEmpty: ['154:5000', 'Bank empty'], youGet: ['154:5004', 'You get {gold} gold.'], mintEmpty: ['154:12200', 'The mint is empty'], bagsOfGold: ['154:12210', 'You find {bags} bags of gold!'],

  // what all shops say
  sign: ['154:6010', '{name}'], makeChoice: ['154:6050', 'Make choice (hit 0 to cancel)'], shortOnGold: ['154:6130', 'You’re short on gold.'], howMany: ['154:6155', 'Purchase how many {thing}s?'],
  nothingTaken: ['154:6310', 'Nothing taken.'], nothingBought: ['154:6310 6311', 'Nothing purchased.'], carryTooMuch: ['154:6350', 'No purchase. You’re carrying too much.'], bought: ['154:6401', '{thing} purchased.'], stolen: ['154:6402', '{thing} stolen.'], tooMany: ['154:6480', 'You can’t buy this many.'],
  museumCoin: ['154:9020', 'Want a museum coin for {price} gold?'], gotCoin: ['154:9040 9050', 'You got a {coin}!'], gotCoinAn: ['154:9040 9050', 'You got an {coin}!'],

  // food, and letters
  food: ['154:4310', 'Food & water'], sellFood: ['154:4320 4330', 'We sell food for travel. Each ‘day’ of food will keep you fed for one day of travel (on foot).'], foodCost: ['154:4340', 'Cost is {price} gold per ‘day’'], mostFood: ['154:4360', 'Maximum purchase: {days} days'],
  daysBought: ['154:4380 4370', '{days} days of food bought'], daysTaken: ['154:4380 4368', '{days} days of food taken'],
  earnGold: ['154:4390', 'Would you like to earn some gold?'], deliverTo: ['154:4396', 'Here’s some mail to deliver to {town}.'], thanksLetter: ['154:4302', 'Thanks for the letter delivery'], hereIsGold: ['154:4304', 'Here’s {gold} gold.'],

  // weapons, armour and magic
  weapons: ['154:4500', 'Weapons'], armor: ['154:4600', 'Armor'], couldNotGrab: ['154:4870', 'You couldn’t grab the {arm}.'], payExactly: ['154:6450 6460', 'I’ll pay exactly {gold} gold for your {arm}.'],
  general: ['154:4903', 'general purpose'], dungeonOnly: ['154:4921 4990', 'dungeon use only'], outsideOnly: ['154:4922 4990', 'outside use only'], several: ['154:4970', '{count} {thing}s'],

  // the buy-back shop
  buyBack: ['154:7000', '{name} Buy-back shop'], purchaseUsed: ['154:7710 7720', 'I will happily purchase your used arms and armor'], chooseToSell: ['154:7740', 'Choose items to sell:'], select: ['154:7030', 'Select (0 to cancel)'], buyBackShop: ['154:7120', 'Buy-back shop'],
  weapon: ['154:7050', 'weapon'], armorOne: ['154:7050', 'armor'], whatSell: ['154:7800', 'What {what} will you sell me?'], whatSellHere: ['154:7800', 'What will you sell me?'], noTransaction: ['154:7840', 'No transaction.'],
  tooHigh: ['154:7501', '{asked} is too high!'], wayTooHigh: ['154:7501 7500', '{asked} is way too high!'], offer: ['154:7510', 'I’ll give {offer} gold for your {arm}'], finalOffer: ['154:7510 7520', 'I’ll give {offer} gold for your {arm} – final offer!!!'],
  latestOffer: ['154:7550', 'My latest offer: {offer}'], youAsked: ['154:7550', 'You asked for: {asked}'], sellFor: ['154:7560', 'What will you sell for? (0 to quit)'], seeYouLater: ['154:7570', 'See you later'],
  deal: ['154:7600', 'It’s a deal! {arm} sold for {gold} gold'], dealLater: ['154:7630', 'Maybe we can deal later'], whenSerious: ['154:7640', 'Come back when you’re serious'],

  // the bank and the lender
  bank: ['154:5009', 'Convenience Bank'], services: ['154:5010', 'Our services'], deposit: ['154:5010 5020', 'Deposit funds'], withdraw: ['154:5020', 'Withdraw funds'], inquiry: ['154:5020', 'Balance inquiry'],
  noBanking: ['154:5030', 'No transaction.'], nothingToDeposit: ['154:5100', 'You have nothing to deposit'], depositHowMuch: ['154:5110', 'Deposit how much?'], nothingToWithdraw: ['154:5150', 'Nothing to withdraw'], withdrawHowMuch: ['154:5160', 'Withdraw how much (of {bank} gold)'], withdrew: ['154:5180', 'Withdraw {gold} gold.'], balance: ['154:5070', 'Current balance: {bank} gold.'],
  lender: ['154:8000', 'Friendly Lending Association'], youOwe: ['154:8030', 'You owe: {gold} gold!'], dueNow: ['154:8040', 'Due date: now!!'], dueIn: ['154:8040 8050', 'Due date: {days} days'], payHowMuch: ['154:8080', 'Pay how much?'], payAtLeast: ['154:8080', 'Pay how much? (at least {least} gold)'],
  repaid: ['154:8095', 'Loan repaid.'], stillOwe: ['154:8110', 'You owe {gold} gold.'], takeYourTime: ['154:8110', 'Take your time'], betterPay: ['154:8140', 'Better pay up!'], fourteenDays: ['154:8190', 'You have 14 days to pay the rest!'],
  happyToLoan: ['154:8200', 'We’d be happy to loan you money at ‘friendly’ rates'], mayBorrow: ['154:8220', 'You may borrow up to {most} gold'], borrowHowMuch: ['154:8220', 'Borrow how much?'], tooMuch: ['154:8230', 'Too much'], borrowed: ['154:8250', '{gold} gold borrowed.'], willOwe: ['154:8260', 'You’ll owe {gold} gold in {days} days.'],

  // rafts and climbing gear
  travel: ['154:5205', '{name} Shop'], wantRaft: ['154:5210', 'Want to buy a raft for {price} gold?'], raft: ['154:5240', 'Raft'], boardOutside: ['154:5240', 'Board raft outside.'], howAbout: ['154:5270', 'How about some {thing} for {price} gold?'],

  // the healer
  sect: ['154:5310 5320', 'Our sect offers restorative cures for your wounds.'], woundCare: ['154:5340', 'Wound care'], notNeeded: ['154:5340', 'not needed'], herbs: ['154:5350', 'Healing herbs'], readyForHerbs: ['154:5356', 'You’re ready for herbs!'], notPrepared: ['154:5380', 'You aren’t prepared for {thing}'], cured: ['154:5400', 'You are cured.'],
  distantHealer: ['154:5460', 'A distant healer awaits you.'], allJewels: ['154:5470', 'You’ll need to get all 4 jewels.'], findFortress: ['154:5480', 'Find a way to the fortress!'],

  // gaming houses, schools, the fortune teller
  playSome: ['154:5510 5520', '{name} – would you like to play some {game}?'], blackjack: ['154:5500', 'Blackjack'], flipflop: ['154:5500', 'Flip-Flop'],
  school: ['154:5810', '{name}'], armorSchool: ['154:5800 5810', 'Armor training school.'], weaponSchool: ['154:5800 5810', 'Weapons training school.'], sessionCost: ['154:5820', 'Session cost: 50 gold.'],
  readFortune: ['154:8505', 'Read your fortune for {price} gold?'], knowNoMore: ['154:8515', 'I know no more.'],
  fortune0: ['', 'Buyback shops pay nicely once you learn to negotiate.'], fortune1: ['', 'I see you playing Flip-Flop and winning a fortune!'], fortune2: ['', 'The lender will give you money at good rates.'], fortune3: ['', 'Healers can help you after you find the Juton bush.'],
  fortune4: ['', 'Carry gold – merchants might sell you museum coins.'], fortune5: ['', 'Carry climbing gear. It will prove handy.'], fortune6: ['', 'The path to greatness lies through the museum.'], fortune7: ['', 'The Warlord’s agents are everywhere. Watch out!'],
  fortune8: ['', 'Learn to lie – so you’ll master the Stones of Wisdom.'], fortune9: ['', 'The Pirate’s Cave is west of Eagle Hollow.'], fortune10: ['', 'Only the 4 jewels can thwart the evil Compendium.'], fortune11: ['', 'You need herbs to succeed in dungeons.'],
  fortune12: ['', 'It works best to club the Slash Nettle to death.'], fortune13: ['', 'Keep money in the bank in case of death.'], fortune14: ['', 'Castle doors require four different keys.'], fortune15: ['', 'Behind the castle gardens lies a special flower.'],
  fortune16: ['', 'In the right places, magic seeds make you invisible.'], fortune17: ['', 'Hidden passageways line the castle! Look carefully!!!'], fortune18: ['', 'Many guards protect the mints. It’s worth the fight.'], fortune19: ['', 'An evil warlord’s man was here asking about you.'],
  fortune20: ['', 'You must use each museum display to its fullest.'], fortune21: ['', 'Healers are more than they seem. Bide your time.'], fortune22: ['', 'The Maston Leaper fears only a bladed staff.'], fortune23: ['', 'You must master the Spiral Room.'],
  fortune24: ['', 'Use the bladed staff to neutralize the Neural Cloud.'], fortune25: ['', 'Go back to school. You can learn more.'], fortune26: ['', 'Speak to the temptress in the castle.'], fortune27: ['', 'The castle wizards know many answers.'],
  fortune28: ['', 'There’s a path around the castle gas trap.'], fortune29: ['', 'You can’t climb up the knight’s dungeon. Stay away!'], fortune30: ['', 'You can flail the Sea Swallow to death.'], fortune31: ['', 'Watch out. The agents may be after you.'],
  fortune32: ['', 'One day you will travel high above the sea.'], fortune33: ['', 'Talk to the Guardians of the Scroll.'], fortune34: ['', 'Learn the password to the castle wizard’s quarters.'], fortune35: ['', 'You can trust the winged horse.'],
  fortune36: ['', 'You may find the evil fortress. Don’t get trapped.'],
});
