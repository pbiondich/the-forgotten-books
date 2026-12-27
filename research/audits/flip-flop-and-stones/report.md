# Flip-Flop and Stones of Wisdom, checked against the original's own files

## Findings

**Flip-Flop: yes, the original really pays a player who can read the board, and by design.** Someone who picks a bucket without looking loses 38 to 55 hundredths of his bet per ball. Someone who reads the bumpers perfectly wins 77% of balls at the easiest speed and 59% at the hardest, gaining about 1.5 and 0.9 bets per ball. The game's own text says "Flip-Flop is as much skill as chance. Watch the flippers and choose buckets carefully!" The house's protection is a ladder of eight speeds and a closing limit. When it closes on a winner, it also sets the town's alarm. The builder's "7 in 10 and one and a half bets" is right for the easiest speed only. **The port has one real error here: its ball falls about a quarter too slowly, so more bumpers turn during the fall and the port is harder than the original** (72% instead of 77% at level 1, 53% instead of 59% at level 8).

**Stones of Wisdom: the dealer is sound but beatable. "One match in four" describes a weak player, not the dealer.** He never looks at your dice. The player who wins 26% uses bare odds and ignores what the dealer's bids give away; since the dealer mostly bids what he holds, that player challenges true bids. Add one rule, "credit him with one die of each value he has named", and the same player wins 51%. A player tuned by search wins 65%. The port plays the dealer correctly. The builder's sentence in OPEN.md is what misleads.

Paul's truly random numbers do not change the character of either game.

## 1. Are the files the original's?

| File | Cartridge against 2007 disk |
|---|---|
| 16F Flip-Flop | 130 bytes differ, all BASIC link bytes; all 130 lines identical |
| 177 Stones | 132 bytes differ, all link bytes; all 132 lines identical |
| 171 board and ball | identical, 1,450 bytes |
| 134 Stones help | **cannot be compared**: disk file 134 is unrelated message text, and no decoded disk file contains the help text |

No rule differs. The help text therefore rests on the cartridge alone. Both copies of 177 tell the player to look in the instruction booklet (9065-9080), and I found no line that loads 134. I decoded the BASIC with my own decoder; the book's two listings agree with it on every line, control codes aside.

## 2. Flip-Flop

**Rules (16F).**
- Bet up to 500 (2137). You name a colour before the board is scrambled (2160-2180), so colour is a coin toss.
- You then choose a bucket while bumpers turn. When time runs out you get bucket 6 (2260).
- Buckets 1-2 pay 1x, 3-4 pay 2x, 5-6 pay 5x (117). The right colour adds half the winnings (3000). A miss costs the bet (2400).

**Where the ball falls.** I ran the original code in 171 for all 256 combinations of row directions, plus 150 random boards. My model of the path agreed every time. Out of 256, buckets 1 and 2 get 70 each, 3 and 4 get 42 each, 5 and 6 get 16 each; colours are even. With bumpers turning and its own generator, the original code agreed with my fast simulation in 36 falls of 36.

**(a) Without looking**, net per ball in bets: buckets 1-2 -0.38, 3-4 -0.43, 5-6 -0.55.

**(b) and (c) Reading the board** (win rate / net bets per ball; 200,000 balls per level for (b), 100,000 for (c)):

| Level (interval) | Perfect at release | 2 s to read, no slips | 4 s, 3% slip per bumper | Perfect, waits for an outer bucket |
|---|---|---|---|---|
| 1 (70) | 77% / +1.48 | 71% / +1.28 | 60% / +0.89 | 75% / +1.81 |
| 2 (52) | 71% / +1.29 | 64% / +1.04 | 55% / +0.70 | 71% / +1.73 |
| 3 (46) | 68% / +1.20 | 62% / +0.95 | 52% / +0.62 | 68% / +1.58 |
| 4 (40) | 65% / +1.09 | 58% / +0.83 | 50% / +0.52 | 64% / +1.44 |
| 5 (38) | 64% / +1.04 | 57% / +0.79 | 49% / +0.49 | 63% / +1.38 |
| 6 (36) | 63% / +1.00 | 55% / +0.74 | 48% / +0.45 | 63% / +1.32 |
| 7 (34) | 61% / +0.96 | 54% / +0.69 | 47% / +0.42 | 61% / +1.24 |
| 8 (31) | 59% / +0.88 | 52% / +0.62 | 45% / +0.35 | 58% / +1.16 |

The win rate is also how often a correct reading still holds when the ball lands. Allowing for turns still to come almost never changes the best bucket. The human-like reader follows the line row by row, never looks back, then lets go. The slip rate and reading times are my assumptions, not measurements of people.

**What bounds a good player.**
- *Speed* (120-148, 2000): each time he is more than 400 ahead, or comes in anew, the house goes up a level if winnings are over 1.4 times losses, and down if under 0.94.
- *Closing* (3210-3220): the house closes once he is up 800, plus 500 per full 500 days, at most 2,500. The last ball can overshoot, so the most in one sitting is 4,549 before day 500 and 6,249 late in the game.
- *Alarm*: closing sets AF=1, and the town program keeps it on return (154:100, 25000), so the guards attack. Quitting first avoids that. He may come back; the limit starts afresh but the speed level stays.

Average first sitting, 1,000 gold, betting the most allowed: perfect reader +1,555 in about 2 balls before day 500, +2,940 late; the 2-second reader with 3% slips +1,186 and +2,342; blind on bucket 1 -644 and -909.

## 3. Stones of Wisdom

**Rules (177).** Five dice each. Each bid must be more dice, or as many of a higher value. A challenge shows all dice: if the bid is true the challenger loses a die, otherwise the bidder does. Out of dice loses the match. The loser of a round starts the next (8040). You start the first (V1 is not 1 on arrival; read from 13A, not traced).

**The dealer's method.**
1. If his own dice alone beat your bid, he bids one of those values (7725-7747).
2. If not, he works out how many he needs from you and challenges if his odds are under his "nerve", which starts at 50 (7525-7555).
3. Otherwise, 15% of the time, he bluffs: once a round, early only (7750, 7810).
4. Otherwise he counts your earlier bids as dice you hold (7751), or takes the likeliest of the next six bids (7610).
5. If his chosen bid looks poor (under half his nerve), he challenges instead (8210-8230).

**Does he see your dice?** No. Your dice are read only to draw them, to settle a challenge (7210), and afterwards to see whether your last bid was false (8460).

**In his favour:** he learns. Catching him out when your own last bid was false raises his nerve by a fifth (8470); a failed challenge lowers it 5% (8520). It never goes under 40.

**Against him:** his odds table is too generous. For one die among 3, 4 or 5 hidden he uses 50, 67 and 83%; the truth is 42, 52 and 60%. So he believes you too readily.

**Odd habits, which look like slips:**
- With two or more values to choose from he can never pick the highest (7740).
- One bluff bids as many dice as the face of his last die; the other is always sixes (7815, 7820: leftover loop values).
- The 10% discount for values you have named tests the wrong cell, because VE was overwritten one line earlier (7655, 7670).

**Checking my simulation.** I also ran the original's own BASIC lines through a small interpreter. Over 15,000 matches with a sensible and an erratic player (about 358,000 moves), my version matched move for move. This caught one mistake of mine, the VE slip, before any figure below was made.

**Results** (40,000 matches each; average change in intelligence per match, by where you stand):

| Player | Wins | at 15-29 | at 35 | at 45 | at 55 |
|---|---|---|---|---|---|
| Odds only, bids the likeliest | 26% | -0.22 | -0.48 | -1.22 | -1.96 |
| Odds only, bids as high as evens allow | 17% | -0.50 | -0.66 | -1.50 | -2.33 |
| Odds, plus one die per value he has named | 51% | +0.52 | +0.01 | -0.48 | -0.98 |
| My liar's-dice player | 42% | +0.26 | -0.16 | -0.74 | -1.33 |
| Tuned by search, 7 settings | 65% | +0.97 | +0.31 | -0.03 | -0.38 |

My liar's-dice player leans mildly on the dealer's bids, presses upward and varies his bids at random. The tuned one leans on them heavily (belief 2.86), hardly bluffs, and challenges when the bid is more than 41% likely to be false and that beats his own best bid. 65% is the best I found, not a proven ceiling.

The stakes favour the low (8050): below 30 a win gives 2 (3 below 15) and a loss takes 1 (nothing at 9 or less), so winning one in three breaks even at 15-29. From 50 to 59 a win gives 1 and a loss takes 3. From 60 a win gives nothing. Replays cost 50 gold (2020-2065).

## 4. Differences from the port

1. **The ball's fall is too slow. This is an error.** `flipflop.ts`: `AT_ROW = [16, 50, 84, 118, 152, 187, 221, 255], FALL = 286`; the same in `gaming.json` ("times"). Original, 171 at $53A7-$55A9:
   - The whole fall is 3,538,501 cycles, or 208 sixtieths with no interrupts. With interrupts that cost nothing, the board's counter reads 11, 35, 59, 84, 108, 132, 156, 180 as the ball meets each row.
   - With my estimate of screen and interrupt load it takes 236 sixtieths (3.9 s, not 4.8). The counter reads **12, 39, 66, 93, 120, 147, 174, 201, and 224 at the end**.
   - Even with a far heavier load than I think likely (12% screen, 2,500 cycles per interrupt), the last row is read at 238, not 255.
   - The port's numbers come from the research ledger (SYS 20495). 286 is what you get by charging about 3.6 cycles per instruction; the real average is 2.6, because most of the time is a tight delay loop. That cause is my inference.
   - The port's test skips that delay loop (hook at $559D in `test/original/contests.ts`), so it could not notice. OPEN.md call 34 says the ball is "exact"; it is not.
   - Effect: about 4 to 9 turns per fall instead of 3 to 7. Playing the port itself, a perfect reader won 71.6% at level 1 and 52.7% at level 8.
2. **OPEN.md line 205** ("seven balls in ten ... one and a half times") holds for level 1. The builder's bot in the port: 71% / +1.61 at level 1, 48% / +0.74 at level 8.
3. **OPEN.md line 206** ("The Stones dealer is strong ... one match in four") should say that this is a player who makes little or no use of the dealer's bids (the builder's bot credits only the bid that stands, and forgets the earlier ones). In the port the builder's bot won 22%, my odds-only player 27% and my "named values" player 50%, matching the original.
4. **`gaming.json`, dealer's patience "kept within 40 to 67"** is not quite right: 67 is applied only when he wins his own challenge (8012), so it can go higher. The port's code does this correctly; only the note is wrong.
5. The comment "mostly the highest" at 7740 in `stones.ts` is wrong in words only; the code is right.

I read the rest of both ports against the original (pay, colour bonus, levels, limit, alarm, the dealer's slips, intelligence) and found no other difference, apart from the one the builder already declares (call 32: a bid nobody can top, where the original hangs).

## 5. For Paul, in plain words

- **Flip-Flop** leans toward a player with a good eye and against everyone else. That is the design. The house answers with speed, a limit and the guards. The port should speed the ball up; that makes it slightly *more* generous, as the original was.
- **Stones** leans against a player who only counts odds and toward one who listens to the bids. The dealer plays fair, as the help text says. His slips mostly weaken him. Nothing in the port's rules needs mending.
- **Random numbers:** with the original's bumper generator, Flip-Flop's figures move by about one point or less. With the Commodore's RND, Stones gives 65.4% against 65.5% (tuned) and 28.1% against 26.0% (odds only).

## What I could not check

- The exact interrupt and screen load during the fall. I assumed 6.7% screen load and about 900 cycles per interrupt; the sound routine's cost was not measured. The last row's 201 could really be anywhere from about 180 to 225; the port's 255 is outside that.
- How long the player has to choose. It is counted in BASIC loops and there is no BASIC ROM here. I used the port's estimate (7.6 s down to 4.4 s), close to my own rough one. Only the "waits" column depends on it.
- My model of the Commodore's RND is approximate in its last digits, and its starting value was arbitrary.
- How real people do at either game. No screen was looked at, in the original or the remake.
- Where the first match's fee is taken; I read only the 50 gold for replays.

My scripts are in `/tmp/audit/`. Nothing in the repository was changed.
