// What is said in the gaming houses, at the Stones and in the training schools. The original's programs 16D, 16F, 177 and 172.
// See src/words.ts for how an entry is written. What the original showed in windows of its own (your gold, your bet, the last bid, the numbers under the buckets) is not here: it is in `table` in the state.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const CONTESTS = book({
  // Blackjack
  wantInstructions: ['16D:190', 'Do you want instructions?'],
  blackjackHow: ['16D:841 842 843 844 845 847', 'You play the dealer. Each of you is dealt 2 cards. Choose ‘hit’ if you want another, ‘stay’ if you don’t. To win, be closest to 21 (without going over). Dealer draws after you stay.'],
  blackjackRules: ['16D:851 856 861 862', 'House rules. Aces count as 11 or 1. You win with five cards under 21. Dealer stops with 17 or more. Natural blackjack pays double. To quit – bet 0'],
  enterBet: ['16D:702', 'Enter bet. Enter 0 to quit'], smallerBet: ['16D:705', 'Try a smaller bet.'], betAgain: ['16D:697', 'Bet {bet} gold, again?'], wantToQuit: ['16D:750', 'Do you want to quit?'],
  total: ['16D:360', 'Total = {total}'], hit: ['177:29000', 'Hit'], stay: ['177:29000', 'Stay'],
  dealerWins: ['16D:590', 'Dealer wins with {sum}.'], fiveCards: ['16D:595', 'Five cards under 21 – you win!'], tie: ['16D:600', 'It’s a tie.'], dealerBusts: ['16D:610', 'Dealer busts with {sum}. You win!'], over21: ['16D:620', 'You’re over 21. You lose.'],
  natural: ['16D:630', 'Natural blackjack – pays double!'], youWinWith: ['16D:640', 'You win with {sum}!'], dealerBlackjack: ['16D:810', 'Dealer has blackjack!'], youLoseHand: ['16D:814', 'You lose!!'],
  brokeTheBank: ['16D:2010', 'You broke the bank. The house is closed!'], rottenLuck: ['16D:2020', 'Rotten luck. Here’s 5 gold to tide you over.'], couldHaveWon: ['16D:2030', 'You could have won big'], greatJob: ['16D:2040', 'Great job!'],

  // Flip-Flop
  parlour: ['16F:1020', '** Flip-Flop Parlour **'], forInstructions: ['16F:1050', 'For instructions.'], wantPractice: ['16F:1060', 'Want practice?'],
  betOnAgain: ['16F:2120', 'Bet {bet} gold on {color} again?'], white: ['16F:2110', 'White'], red: ['16F:2110', 'Red'],
  enterBetOrQuit: ['16F:2132', 'Enter bet (0 to quit)'], notEnough: ['16F:2135', 'You don’t have enough'], betLimit: ['16F:2137', 'Bet limit is 500'], readyToQuit: ['16F:2140', 'Ready to quit?'], whatColor: ['16F:2160', 'What bucket color?'],
  practiceTry: ['16F:2205', '** Practice try **'], toRelease: ['16F:2210', 'Enter bucket number to release ball'], willPay: ['16F:2300', 'A winning bucket will pay {times} times!'],
  oops: ['16F:2350', 'Oops.'], morePractice: ['16F:2350', 'More practice?'], youLose: ['16F:2400', 'You lose.'], practiceWin: ['16F:3010', 'You win –'], winGold: ['16F:3010', 'You win {gold} gold!'], colorBonus: ['16F:3015', 'Color bonus: {gold} gold'], houseClosed: ['16F:3220', 'The house is closed.'],
  flipHow1: ['16F:10000 10010', 'Flip-Flop is a gambling game of skill and chance.'],
  flipHow2: ['16F:10050 10060 10070 10080', 'You drop a ball from the top of the screen. It bounces from bumper to bumper, and falls into a bucket at the bottom.'],
  flipHow3: ['16F:10100 10110', 'Green bumpers bounce the ball left. Purple bumpers bounce the ball right.'], flipHow4: ['16F:10130', 'Something like this.'],
  flipHow5: ['16F:10200 10210 10220', 'You win gold by correctly guessing which bucket (1 thru 6) the ball will fall into.'], flipHow6: ['16F:10250 10260', 'You can also win a special bonus by guessing the correct color!'],
  flipHow7: ['16F:10300 10310 10320', 'Since the ball is less likely to fall into the outer buckets they pay back more gold.'],
  flipHow8: ['16F:10350 10360 10370 10380', '*** Payoffs *** Buckets 1–2: wins the amount you bet. Buckets 3–4: wins double your bet. Buckets 5–6: wins five times bet.'],
  flipHow9: ['16F:10400 10410 10420', 'Of course we don’t believe in giving away our gold. To make things fair, the bumpers flip-flop back and forth.'],
  flipHow10: ['16F:10500 10510 10520', 'After you place your bet, you’ll have a few moments to decide which bucket you think the ball will drop into.'],
  flipHow11: ['16F:10550 10560 10570 10580', '* You’ll have a while to study the bumpers and pick a bucket. * If time runs out, we’ll drop the ball and pretend you chose bucket 6.'],
  repeatInstructions: ['16F:10700', 'Repeat instructions?'], remember: ['16F:10710 10720 10730', 'Remember: Flip-Flop is as much skill as chance. Watch the flippers and choose buckets carefully!'], hint: ['16F:10800', 'Hint: keyboard is easiest.'],

  // Stones of Wisdom
  lookInBooklet: ['177:9065 9080', 'If you need instructions, look in the instruction booklet.'],
  yourMove: ['177:215', 'Your move:'], bid: ['177:987', 'Bid'], challenge: ['177:987', 'Challenge'], howManyDice: ['177:235', 'How many dice?'], ofWhatValue: ['177:250', '{count} of what value?'],
  no: ['177:910', 'no'], one: ['177:981', 'one'], two: ['177:981', 'two'], three: ['177:981', 'three'], four: ['177:981', 'four'], five: ['177:981', 'five'], six: ['177:981', 'six'], seven: ['177:987', 'seven'], eight: ['177:987', 'eight'], nine: ['177:987', 'nine'],
  bidOne: ['177:7920', 'one {value}'], bidSixes: ['177:7930', '{count} sixes'], bidMany: ['177:7940', '{count} {value}s'], dealerBids: ['177:325', 'Dealer bids {bid}'], challengeCry: ['177:350', 'Challenge!!'],
  youChallenge: ['177:8014 8015', 'You challenge'], dealerChallenges: ['177:8014 8015', 'Dealer challenges'], foundLost: ['177:8030', '{found} – you lost.'], foundWon: ['177:8035', '{found} – you win.'],
  smarter: ['177:8050 8051', 'Your intelligence increases by {by} to {now}.'], duller: ['177:8050 8051', 'Your intelligence decreases by {by} to {now}.'],
  noGoldAgain: ['177:2005', 'You don’t have enough gold to play again.'], again50: ['177:2020', 'You have {gold} gold. Play again for 50 gold?'],

  // the training schools
  armorTraining: ['172:150 170', 'Armor training'], weaponTraining: ['172:150 170', 'Weapon training'], endurance: ['172:150', 'endurance'], dexterity: ['172:150', 'dexterity'],
  needBriefing: ['172:170', 'Do you need briefing?'], repeatBriefing: ['172:9270', 'Repeat briefing?'], practice: ['172:9300', 'Practice'],
  brief1: ['172:9030 9040', 'This school is your chance to perfect your use of {what}.'], brief2: ['172:9050 9070', 'As you stand in the center of this stadium, magic firebolts will approach from all sides.'],
  brief3: ['172:9080 9100', 'Use your {what} to {verb} the firebolts before they hit you.'], brief4: ['172:9100 9120', 'If you do well, your {stat} will increase.'],
  brief5: ['172:9120 9140 9160', 'As you repeat training, your {stat} may go either up or down, depending on whether you do better or worse.'], brief6: ['172:9160 9180', 'Use the joystick or the direction keys to turn about.'],
  brief7: ['172:9200 9210', 'Use either the stick button, space bar, return key, or shift key to fire arrows. Hold down for continuous fire.'],
  brief8: ['172:9240 9260', 'For your safety, training will be over if you’re hit 5 times. Then we’ll figure your rating.'],
  wave: ['172:5060', 'Level {level} – wave {wave}'], completed: ['172:5290 5295', 'You’ve completed level {level} – wave {wave}. Total hits: {hits}'], endOfSession: ['172:2020', 'End of training session'],
  noGains: ['172:2100 2110', 'Oh well. You made no real gains. No change in {stat}.'], wastedTime: ['172:2200', 'What kind of performance was that? You’ve wasted our time.'], goneWell: ['172:2300', 'Your training has gone well.'],
  decreaseOne: ['172:2230', '{stat} decrease: {by} point'], decreaseMany: ['172:2230', '{stat} decrease: {by} points'], increaseOne: ['172:2310 2330', '{stat} increase: {by} point'], increaseMany: ['172:2310 2330', '{stat} increase: {by} points'],
  currentStat: ['172:2900', 'Current {stat}: {now}'], trainMore: ['172:2920', 'Train more?'], noGoldToTrain: ['172:2930', 'You don’t have the gold'],
});
