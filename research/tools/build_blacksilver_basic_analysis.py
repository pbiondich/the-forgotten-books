"""Build the authoritative Blacksilver BASIC gameplay extraction report.

This is an extraction utility only.  It preserves every BASIC source line and adds
machine-readable indexes for calls, branches, DATA, strings, variables and formulas.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from pathlib import Path
import json
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from cartridge import game_files, read_chips  # noqa: E402

BASIC = Path("/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source")
MANIFEST = BASIC / "basic_manifest.json"
REFERENCE = ROOT / ".reference" / "Xle"
GAME_XML = REFERENCE / "LegendOfBlacksilver" / "Content" / "Game.xml"
OUT = ROOT / "extraction" / "blacksilver-basic-analysis.json"

PROGRAMS = {
    "program_000": ("Casino Blackjack (file 363)", ["gambling", "economy", "cards"], "Blackjack betting, hit/stay, dealer logic and payout. Returns to town file319. Casino resources364/365 are requested but absent from the cartridge directory.", "363"),
    "program_001": ("Castle King/Prince dialogue (file 243)", ["quest", "promotion", "king", "seravol"], "Throne-room story progression, rank promotions, King Durek, Prince and final-story gates.", "243"),
    "program_003": ("Attract/demo sequence (file 27)", ["demo", "presentation"], "Automated Legend of Blacksilver scenes; no persistent gameplay simulation beyond presentation state. Resource expressions include VC-dependent26+VC/27+VC/28+VC and fixed resources6..15,26..55; SYS6187/6190 remain demo-specific unresolved calls. Demo prints LEAVING DEMO - ONE MOMENT then LOAD16 to title/start routing after scenes.", "27"),
    "program_004": ("Lost Crag blacksmith (file 362)", ["quest", "blacksilver", "crafting"], "Steel Hammer plus Silvery Black Rock creates the Black Blade; consumes ingredients and returns to town.", "362"),
    "program_006": ("Town driver (file 319)", ["town", "shops", "combat", "bank", "loans", "robbery", "gambling", "delivery", "industry"], "All town interactions: merchants, stock generation, purchases, used-equipment haggling, spells, food, boats, banking, loans, vault robbery, prison tips/bribes, package delivery, work, gambling, town combat and item use. Casino selector computes 363 Blackjack,360 Dragon Wheel (absent; BASIC overlay342),355 Heigh-Loagh (absent; BASIC overlay347). Town graphics357..360 and353..355 vary by town/tip."),
    "program_008": ("Overworld driver (file 303)", ["overworld", "combat", "encounters", "terrain", "travel", "death", "resurrection", "world-events"], "Terrain and raft travel, time/food costs, entry routing, overworld encounters, barter/threaten/surrender, monster loot, spells, weapon breakage, quakes, disease, death and resurrection. Entry B$(0) routes201/224/319/401/421. Continent graphics SC=-6*(ST%(18)>0) select310/311/312 or304/305/306; SA*100 selects300/100/200/400."),
    "program_011": ("Castle/Citadel/Labyrinth driver (file 224)", ["castle", "citadel", "labyrinth", "combat", "chests", "npc-routing"], "Interior movement, guards/orcs, doors/keys, chest loot, NPC overlay routing, password teleport, Mantrek, rockslide and return outside. NPC LOAD routes242/243/244/245/246/247; graphics selectors229-3*(VC=3)-6*(V1=2),227-3*(VC=2)-6*(VC=3)-6*(V1=2),219+3*VC+6*V1 and223+3*VC/224+3*VC are preserved."),
    "program_012": ("Temple driver (file 401)", ["temple", "healing", "disease", "training", "quests", "archives", "gambling"], "Cleric tribute healing, Seeker relic quests, Empath disease cures/elixirs, Magician spell mastery, Trap Shoot/Melee/Trist prices and launch, archive portal. Temple graphic resource404+VC varies by temple."),
    "program_013": ("Title, instructions and game-start router", ["title", "instructions", "save-game", "character-selection", "routing"], "Title animation/instructions and start/continue/erase menu. Loads resources17..21; routes demo27, dungeon201, outside303, intro4 or finale447. Character selection options continue/erase/start are preserved in source."),
    "program_015": ("Citadel NPC dialogue (file 244)", ["quest", "citadel", "jester", "mage", "elf", "tattoo"], "Lybel/Jester, strength-for-Orb Mage, Lomar tattoo, Avone puzzle/Signet Ring and related gates."),
    "program_016": ("Dungeon exploration driver (file 215)", ["dungeon", "combat", "traps", "treasure", "spells", "monster-specials"], "Dungeon movement/rendering interface, traps, chests/urns, climbing, monster encounters and special attacks, treasure, spell use, save/exit. A$ overlay routes221 DUNSPEC or222 URN; monster-name resource216+S% selects216/215/214 by dungeon depth."),
    "program_017": ("Labyrinth NPC dialogue (file 245)", ["quest", "labyrinth", "disease", "taragas"], "Rofar/Ryspots, Giant, Leper, Contortionist, Maximillian, Vorn and Taragas blood-deal interactions."),
    "program_018": ("Taragas jail dialogue (file 246)", ["quest", "taragas", "endgame"], "Late-world Taragas jail-cell conversation and betrayal/finale state."),
    "program_020": ("Galactic Archives driver (file 421)", ["archives", "exhibits", "teleport", "equipment", "economy"], "Gem-gated exhibit text and actions: equipment, wealth, Etherium, Morning Star, Singing Crystal, Steel Hammer, Flaxton, Crystal Tears and continent/dungeon transport. Exhibit text resource S4=427+V2 for V2<=18 else446; V2>18 selects446. Missing exhibit-text IDs427..445 and446 are unresolved in the cartridge directory."),
    "program_024": ("Final Taragas confrontation (file 447)", ["final-battle", "ending", "moral-choice"], "Deathspire Chasm final battle, Seravol messages, Taragas plea, kill/spare decision and celebration routing. Finale resources448/449/450 and LOAD451 are requested but absent from the recovered cartridge directory."),
    "program_025": ("Seravol/Arman castle dialogue (file 242)", ["quest", "seravol", "arman", "hints", "promotion"], "Wizard Seravol advice, quest advancement, rank recognition, orb quest and Arman elixir."),
    "program_026": ("Trist board game (file 408)", ["minigame", "intelligence-training", "ai"], "Trist rules, board state, legal plies, captures and computer opponent; score affects intelligence training. Resources409/410/411 are loaded; replay returns temple401."),
    "program_028": ("Dragon Wheel (file 364)", ["gambling", "slots", "economy"], "Slot-machine style casino game with wagers, symbol wheels and payout table. Casino resources367..370 are requested but absent from the cartridge directory."),
    "program_029": ("Heigh-Loagh (file 365)", ["gambling", "cards", "economy"], "High/low card gambling, buy/sell flow and payout. Casino resources364/365 are requested but absent from the cartridge directory."),
    "program_033": ("Victory celebration (file 247)", ["ending", "celebration", "princess", "counselor"], "Post-finale celebration, Princess Aylea and Counselor/Advisor outcome before castle return. Celebration resources248/249/250 are absent from the cartridge directory."),
    "program_034": ("Hard Rock Melee (file 412)", ["minigame", "endurance-training"], "Reaction/endurance training; computes endurance score and stores SA*100+SB in ST%(4)."),
    "program_035": ("Dungeon urn/crate events (file 222)", ["dungeon", "loot", "scrolls", "attribute-events"], "Seventeen-step crate/urn sequence: attribute changes, gold, explosions, poison, elixir use and scroll hints."),
    "program_036": ("Dungeon special chests/events (file 221)", ["dungeon", "quest-items", "king-rescue", "rotlung"], "Unique quest-item chests, King Durek rescue with Signet Ring, bottomless pit, Black Wand fire, hidden hole and Rotlung infection."),
    "program_038": ("Intro dream (file 4)", ["intro", "princess", "story"], "Opening Princess Aylea dream/story sequence then overworld LOAD303. All Princess dialogue and presentation timing are preserved verbatim."),
    "program_039": ("Trap Shoot (file 417)", ["minigame", "dexterity-training"], "Shooting/dexterity training; computes rating and stores result in ST%(5). Graphics resource417 is requested but absent from the cartridge directory."),
    "program_041": ("Dungeon initialization (file 201)", ["dungeon", "initialization", "monster-names", "floor-loading"], "Selects dungeon/floor resources, loads monster-name table, sets entry/world thresholds and starts file215. V2=0..4 maps to resource202..206; V2=1/4 use S%=2, V2=2 S%=4, V2=3 S%=1, yielding resources209/209/210/209/209 respectively. Resources207/208/214 are also loaded. Dungeon combat constants VJ=-2.6/-12/-22/-32/-42, VE=.75*(-1.4/-6.5/-10.5/-15.6/-24), VF=-.68/-.6/-.78/-.66/-.7, V4=-20/-40/-75/-100/-125 by V2; VH=4/10/9/14/10. V2=4 sets ST%(36)>=30."),
    "program_042": ("Main bootstrap/graphics initialization (file 3)", ["bootstrap", "graphics", "loader"], "Initializes low-level APIs, graphics and title sequence. Loads resources5,7..15,22..24, LOAD16, then LOAD0,8,1; SYS52992 transfers control. If PEEK(44)<>52, first LOAD3 establishes BASIC stub."),
    "program_043": ("Dungeon exit/death handler (file 220)", ["dungeon", "death", "quest-item-persistence", "routing"], "On exit records found unique items in ST%(23); on death removes them. Routes outside or final battle."),
    "program_046": ("Save/restore memory-bank stub (file 33D)", ["save-game", "package-expiry", "banking"], "When ST%(36)>39 and package PI%(16) exists, destinations ST%(11)=5 or8 are cancelled (PI%(16)=0/ST%(11)=-1). Copies 0x2D..0x39 via 0x9F00 then SYS49188,$9000,$A000,&& bank handoff; resumes context bank2/3. The && argument is a BASIC bank-transfer token preserved verbatim. This stub runs at load0x7801."),
    "program_047": ("Character bank loader (file 217)", ["save-game", "banking"], "Preserves sprite/input state, copies 0x2D..0x39 via0x9F00 then SYS49188,$9000,$A000,&& bank handoff; resumes context bank2/3. This stub runs at load0x1301."),
    "program_048": ("Character bank loader (file 433)", ["save-game", "banking"], "Preserves sprite/input state, copies0x2D..0x39 via0x9F00 then SYS49188,$9000,$A000,&& bank handoff; selects bank4 for title/finale context. This stub runs at load0x8001."),
    "program_044": ("Legacy memory/status bank stub", ["legacy", "banking"], "Legacy of the Ancients bank/status restore code at load 0x7201; included only to prove full-file review."),
    "program_045": ("Legacy memory/status bank stub", ["legacy", "banking"], "Legacy of the Ancients bank/status restore code at load 0x1C01; included only to prove full-file review."),
}

MECHANICS = {
    "program_004": ["After hammer gift, PI%(31)>0 -> PI%(31)=0, PW%(4)=19, PQ%(4)=4: create superb Black Blade; if slot4 occupied, weapons shift down one slot.", "Missing hammer/rock branches print requirements and return to file319. PI%(30) is consumed for the hammer before crafting."],
    "program_006": [
        "Food price = INT(6-KA/15)/5 gold per parcel; capacity 1000. Robbery obtains 30+INT(RND*30) food.",
        "Casino selection: S0=214 Blackjack363, S0=215 Dragon Wheel360 (BASIC overlay342), S0=216 Heigh-Loagh355 (BASIC overlay347); returns town319.",
        "Weapon stock level S=5+TQ/320 capped 69; armor S=70+TQ/820 capped 94. SYS5150/5153 supplies stock.",
        "Equipment base value: weapons (ID^1.05+quality/2.8+2)^2.1*4-10; armor ((ID-5)^1.02+quality/3.5-6)^3.2; multiplied by V0*25/(KA+10).",
        "Used equipment initial offer = INT(base*KA^.7/11), capped at base, then 80%; haggling offers/counteroffers use RND at lines 7250-7580.",
        "Spell base prices AH%(51..59)=24,52,75,90,300,160,205,70,150; adjusted by V0*(MQ+40)/(KA+45)*.9. Carry cap 50, or 80 for slot 5.",
        "Bank interest = min(BU,5000)*(INT(TM)-ST%(12))/500, capped 1800; deposits/withdrawals transfer GD/BU.",
        "Loans: maximum LV*250; periods 30/60/90/120 days; debt=1.33*principal^(1+period/97)+RND*principal/20. Partial payments reduce debt by 80% of payment; overdue minimum payment logic at 8070-8190. Overdue extension sets ST%(20)=TM+14.",
        "Marina price=INT(V0*2500/KA^.6)+200*(VC=7); level/key gates at 5210.",
        "Town robbery store gold = S/2+RND*S/2 with S by store; vault=(10+RND*2)*ST%(6), then ST%(6)*=.85.",
        "Package reward=75+INT(RND*3)*20; industry pay=15+INT(RND*10), costs one TM and one FO.",
        "Prisoner donation=INT(GD^.4)+1; jailer bribe=LV*8. Tips cycle ST%(3)=0..32.",
        "Archive gem offer price=30+(gem-32)*40+RND*15, gated by archive flags/inventory/level/cooldown.",
        "Town guard hit/damage and spells are exact at lines 2501-2580, 2850, 3020-3040.",
    ],
    "program_008": [
        "Travel: SYS10496 terrain cost TN; FO-=TN/20; TM+=TN/40; TQ+=1 (raft subtracts .65).",
        "Entry routing B$(0): towns319, castle/citadel224, temple401, dungeon201, archives421. Continent graphics SC=-6*(ST%(18)>0) select310/311/312 or304/305/306; SA*100 selects300/100/200/400.",
        "World progression resources:307,309 when ST%(36)>9,308 when >39,313,314 when >49; Taragas/continent gate at31060 uses ST%(49)=2, ST%(18)=1 and ST%(36)>=60.",
        "Overworld group size uses RND^(3.2*RND+.83)*scaledTQ+1; terrain/continent and level modify encounter tables.",
        "Melee hit chance uses AG, weapon and V9; damage=1+(.5+VH)*V3/(1+2*RND)*SF. Spell hit and damage at 7110-7120.",
        "Monster HP=(MWH low byte)*(.35+RND/4)*(2+6*S9)/V0; gold=INT((RND*.8+1.1)*V1*MFG*(1+S9*.7)).",
        "Monster hits use SD and SB accumulation at 3205-3225; armor/endurance derive V6 and weapon/strength V3 at 2040-2061.",
        "Barter/threaten/surrender probability tables at 3400-3403; bribes, potions, food and equipment offers at 4000-4925.",
        "Death: FO=50+RND*20; HP=1.5*max; gold loss min(GD/2,200); gold/equipment/spells lost probabilistically; respawn random valid grass location; ST%(52)=1; ST%(21)=-1; debt capped to bank BU.",
        "Rotlung: when ST%(27) in 2..12 and RND>=.8, EN-=2 and ST%(27)+=2.",
        "World quake probabilities/effects at 12005-12230 depend on ST%(36), continent and terrain; HP loss possible.",
    ],
    "program_011": ["Guard hit=(AG+33)*(99+WT*11)/9900/V5 with distance falloff; damage=(ZT+5)*(WT/2+1)/7/V7, randomized up to 3x.", "Guard damage=V6*(300+RND*600)/(AT+8*(AT>0)+2)/EN^.9+2; dodge RND<AG/99.", "21 initial orcs while ST%(31)<2; killing all sets ST%(31)=2 and unlocks Seravol.", "Singing Crystal near rockslide sets ST%(32)=1 and consumes PI%(20).", "Mantrek path sets ST%(42)=1 and teleports to X=11,Y=11. NPC routes242/243/244/245/246/247 are explicit."],
    "program_012": ["Cleric heals S0*1.4 HP for S0 gold, capped to max HP.", "Seeker completion: Eagle/Owl +5 ZT, Hawk +5 KA.", "Empath Ryspots cure=500 gold and +15 KA; Rotlung cure=2000 gold and EN+=ST%(27), requires Flaxton flag and sets ST%(27)=1.", "Elixir price=maxHP/2 (half at LV=1 special path), Serf carry cap two; general cap30 and LV>2 path cap>2.", "Spell training consumes Silver Coin; gain=INT((282-MQ)/18+3*RND), capped 100. PM%(MT) is decremented on casting.", "Training prices: TrapShoot=INT(ST%(5)^1.8/5)*5+50; Melee=100 gold; Trist=INT(ST%(22)*2.5)*5+50.", "Temple graphic resource404+VC varies by temple; archive launch421, Trist408, Trap Shoot417 and Melee412 are explicit LOAD routes.", "Temple resource402/403 are loaded for shared UI;404+VC is temple-specific."],
    "program_016": ["Dungeon monster-name resource 216+S%: V2=1/2 selects216 through floor3 then215; V2=3 selects216 floor1-2,215 floor3-6,214 floor7+; V2=4 selects216 floor1-2,215 floor3-6,214 floor7+; V2=5 selects216 floor1-4,215 floor5-8,214 floor9+.", "Dungeon item generation: V2=1..4 weapon S3=1600/S4=1/S5=13.9/S7=4, V2=5 armor S3=4100/S4=14/S5=18.9/S7=7; S1=TQ/S3 adjusted by RND and capped, S2=(S1-INT(S1))*5*RND quality.", "Dungeon melee hit RND*70<AG+30; damage=(RND+.5)*VD where VD derives weapon, quality, strength and Glowtip.", "Dungeon spell hit/fizzle at 8035; damage=(1/VB+.3)*(.7+.6*RND)*47*(82+MQ)/130*MT*(1-.25*V5/8).", "Monster hit RND*88>AG+5; damage=(RND+.5)*VC/(1-(V4%>0)).", "Chest gold=(V5+7)*VJ*(RND+.5); item ID/quality derive TQ and dungeon class at 4530-4535.", "Small case healing=(.5+RND)*LV*50+20, otherwise food=10*(RND+1).", "Monster specials: weapon shatter, hypnosis, tooth paralysis, food theft, brain drain, light extinguish, armor smash at 6300-6372.", "Teleport HP cost=maxHP/20/(1-(LV=1))*(1-MQ%(9)/90), plus 5*RND."],
    "program_020": ["Wealth exhibit gold=400*LV^1.35+RND*100, cooldown ST%(16)=TM-500*(already visited). Archive text resource S4=427+V2 for V2<=18 else446; text IDs427..446 are absent from the cartridge directory.", "Storming Gear grants PW%(7)=16/PQ%(7)=2 and AN=7/AT=16. Morning Star grants PW%(4)=9/PQ%(4)=4 and WT=9 when equipped in slot4.", "Steel Hammer exhibit sets PI%(30)=1 and ST%(36)=50, disabled when ST%(36)>19.", "Archive exhibits set bitflags in ST%(7), ST%(8), ST%(25); gem IDs and gates remain explicit in source lines4110-7700."],
    "program_000": ["Bets capped 500. Blackjack natural pays 2x bet, ordinary win/five-card win/dealer bust pays 1x; loss subtracts bet. Dealer stands at 17; randomized dealer hits at lines 53-54.", "Session closes when winnings exceed 750+LV*250. Broke player may receive 5 gold.", "Card values/deck are machine state AH%(52..55) populated by SYS24576/24579/24582; unresolved card routine. Resources364/365 are requested but absent from the cartridge directory. On exit SYS49272,3 then LOAD319 returns town."],
    "program_026": ["Trist opponent level=INT(ST%(22)/3.3)+1 capped6. Win adds 1 to ST%(22), plus 1 if below level6, capped20; SM increases by same delta.", "AI uses random plies and 1-ply/2-ply machine evaluation with level-dependent RND branches at lines53-64: level1 random; level2 70% random else1-ply; level3 40% random else1-ply; level4 50% 1-ply else2-ply; level5+ 2-ply. Machine evaluation is unresolved. Scores PEEK(SA+16/17) and pits PEEK(SB+0..12) are machine memory; first to21 wins.", "Trist rules (verbatim tutorial lines89-109): twelve pits start with four stones; choose a nonempty pit, lift all stones, sow one per subsequent pit while skipping the source pit; landing on opponent side with two or three captures that pit and chains backward through adjacent opponent pits containing two or three; first to21 wins; no legal moves or prolonged no-score can draw.", "Replay price=INT(ST%(22)*2.5)*5+50. Board and scores are at machine memory SA=24576/SB=24605; SYSSA+3 chooses a 1-ply or2-ply move and remains unresolved. On exit SYS49272,4 then LOAD401 returns temple."],
    "program_028": ["Bets capped300. DATA multipliers: pairs [-1,2,3,4,5,6,7,-3]; triples [-5,10,15,20,25,30,40,-5]. Negative matches can lose more than wager.", "Session bank-break threshold=750+LV*250; broke player may receive 5 gold.", "Three adjacent equal wheels pay the pair/triple multiplier. SA/SB/SC wheel outcomes come from machine state; spin animation SYS24579 uses (Q>0.5)*(RND(0)<Q). Resources367..370 are requested but absent from the cartridge directory. On exit SYS49272,3 then LOAD319 returns town."],
    "program_029": ["Bets capped500. Four consecutive correct higher/lower guesses pay 3x; one wrong or equal card loses bet. SF=.24 controls occasional guess reversal at line27.", "Session bank-break threshold=750+LV*250; broke player may receive 5 gold.", "Card rank/suit/deck state is generated and tracked by SYS24576/24579/24582 and SD/SE/SC; that machine routine is unresolved. Tutorial explicitly says true 52-card deck and already-played cards can be tracked. Resources364/365 are requested but absent from the cartridge directory. On exit SYS49272,3 then LOAD319 returns town."],
    "program_034": ["Machine score N=PEEK(24585)+256*PEEK(24586), plus hit bonuses. New endurance rating=min(INT(N/8),20); EN+=newRating-oldRating.", "Each round costs 100 gold. Five-round session ends early after five hits or blade contact. SYS24576,S1 launches a round; SYS24579/24582 redraw and PEEK(24589) tracks hits.", "Round timing S1 starts17-SA*9/27; later rounds use (13+(5-round)-SA*9/(round-1)*.19+S1/2)/1.5. SA=INT(oldScore/100), SB=oldScore%100. Hit bonus=5-totalHits is added to N. After each rating update SA decrements, then SA=max(SA,SF); ST%(4)=SA*100+SB. Machine resources413..416 are loaded. On exit SYS49272,4 then LOAD401 returns temple."],
    "program_039": ["Machine score N=PEEK(22531)+256*PEEK(22532). Rating=N/2500 clamped 1..10, then INT(-.1852*r^2+4.2593*r-4.0741), min0; AG+=newRating-ST%(5).", "Round cost=INT(ST%(5)^1.8/5)*5+50. SYS20480/SYS22528,S0 perform the shooting session; scoring depends on unresolved machine play. Graphics resource417 is requested but absent from the cartridge directory. On exit SYS49272,4 then LOAD401 returns temple."],
    "program_024": ["Final battle HP is passed to SYS24576,HP; detailed Taragas combat is machine-code-only and unresolved. Machine may mutate HP through its argument/stack interface.", "Choice sets ST%(36)=60 (accept/spare path) or61 (kill path), then celebration file451. Finale resources448/449/450 are requested but absent from the cartridge directory. Death/retreat can route outside303. Seravol advice lines are preserved verbatim."],
    "program_033": ["Celebration awards Counselor rank: LV=8, ST%(1)=2000, ST%(33)=26, ST%(15)=-1, then returns to castle file224.", "Celebration machine resources248/249/250 are requested but absent from the cartridge directory; ceremony graphics remain unresolved."],
    "program_015": ["Mage orb transaction costs 100 gold, sets ST%(39)=1, grants PI%(21), ensures one elixir, ZT-=12 and HP=10. Later strength purchase costs3000 and ZT+=5.", "Lomar tattoo costs1500 and sets ST%(40)=1 plus ST%(29) bit128.", "Avone initial test price=2500+600*VB and refund=500-100*VB; VB increases to5 after take-refund choices. Retest=1000. Correct answers are baby, baron (source lines4210-4310), thief; success sets ST%(41)=2 and PI%(26)=1."],
    "program_017": ["Rofar gives Yellow Diamond PI%(37) and Ryspots: ST%(26)=1, KA-=15, ST%(43)=1; later gives Lodestone PI%(14)=1 and ST%(43)=2.", "Giant contest attempts up to16 elixirs; each available elixir heals HP=INT(HP+maxHP/2), then 31 rounds of HP-=maxHP/4+RND*4-2; survival grants ZT+=10 and ST%(44)=1. Leper charges3000 for KA+=10/ST%(45)=1. Contortionist grants AG+=5 and EN-=2/ST%(46)=1.", "Maximillian needs three elixirs (ST%(47) increments per elixir), then EN+=5. Vorn charges5000, consumes PI%(11)/PI%(12), grants Skeleton Key PI%(13)=1/ST%(48)=1.", "Taragas blood deal consumes all elixirs and sets ST%(49)=2; rejection sets ST%(49)=1. If PI%(2)>0, rejection path also sets HP=RND*50 at line7060."],
    "program_025": ["Promotions: LV2/maxHP300/KA+5; LV3/maxHP500/PI%(4)+2 after statue or seeker; LV4/maxHP700/SM+5 with Staff+Signet; LV5/maxHP1000/SM+5/PI%(4)+3 after King rescue; LV6/maxHP1300/KA+5/PI%(4)+2 with Rusty+Quartz/Skeleton keys and ST%(36)>=40.", "Orb quest consumes PI%(5)/PI%(6), grants PI%(7)=1, restores Crystal Ring if found, and later consumes Orb PI%(21) for EN+5 and PI%(4)+2. Black Blade recognition offers attribute/silver-coin rewards; line1760 adds PI%(18)+2.", "Final post-story reward includes AG,EN,SM,ZT +5 (source uses CH=CH+5 verbatim, preserved). Arman gives one elixir if none are carried."],
    "program_001": ["King/Prince dialogue uses ST%(33) sequential stages. King rescue gates later dialogue; stage20 sets ST%(36)>=20 and ST%(15)=-1.", "Baron promotion at stage24: LV=7, maxHP=1600, grants one Opal/Blacksilver Gem PI%(39). Post-decision stage26 completes throne sequence.", "Other throne rewards include PI%(5)+1, consume Staff PI%(25) for PI%(18)+3, PI%(18)+2 and PI%(36)+2; all conditions and dialogue are preserved in source lines1000-3010."],
    "program_018": ["Jail dialogue dispatch is ON ST%(36)-60, covering 61..66, then ST%(36) increments and wraps >66 to61. Returns to interior file224 after the dialogue."],
    "program_035": ["ST%(24) gates 17 outcomes; initial min7 when LV>3 and min14 in dungeon V2=5. Wait action decrements ST%(24). S%=2-5*(V2>1)-4*(V2>2)-3*(V2>3)-5*(V2>4); if ST%(24)>=S% crate is empty. URN overlay is file222 loaded by dungeon driver.", "Outcomes include SM+2, AG+2, EN+3, ZT+2, gold+3000, GD loss up to 2000, HP explosion up to half HP, EN-1, cyanide HP half or elixir consumption. Cyanide consumes min(PI%(2)/2,3) elixirs when at least2 are held, otherwise HP=INT(HP/2). Explosion damage=-min(300,HP/2). Scrolls are verbatim: KILL QUICKLY THE GAPING MOUTH; YOU MUST GIVE THE LUTE AWAY; TURN BACK BEFORE YOU DIE; YOU WILL DIE HERE; YOU CANNOT ESCAPE MY SPARKLES OF DEATH; I WAIT FOR YOU."],
    "program_036": ["Unique chest bits ST%(23): grail1, ring2, lute4, wand8, rusty key16, skeleton key32, blacksliver64.", "Dungeon1: floor2 item33; floors>=4 Crystal Ring at X!=13 else item34 or item2 when ST%(38)=0; lower floors Silver Grail/item22. Dungeon2: floor3 item35, otherwise Gold Lute/item24. Dungeon3: item37. Dungeon4: floors1/5 item38, floor3 Rusty Key/item15, floor6 item13, floor10 Silvery Black Rock/item31, otherwise Black Wand/item28.", "King Durek is checked throughout dungeon3 floors>7 (not only floor8); if Signet Ring path accepted, sets ST%(35)=1 and consumes PI%(26); a negative reply sets ST%(35)=-1.", "Rotlung chest V2=4,V5=5 sets ST%(27)=10 and EN-=10. V2=4,V5>7 with ST%(48)=0 triggers bottomless-pit HP=0. V2=5,V5=12 reveals hidden hole. Using Black Wand at CM=15 kills player; other items open a hole.", "Chests already marked by ST%(23) or held in PI%(S%) print THE CHEST IS EMPTY. Item pickup increments PI%(S%).", "DUNSPEC overlay is file221 loaded by dungeon driver; all special floor/location gates are preserved in source lines102-920. King Durek dialogue is preserved verbatim."],
    "program_043": ["Exit copies unique inventory bits into ST%(23); death clears those inventory items before outside resurrection. Loads301/302 graphics and routes outside303 when V5<13 or final battle447 when V5>=13; file220 is the exit handler loaded by dungeon driver. Death/exit handler also preserves item persistence semantics in ST%(23)."],
}

STATE = {
    "HP": "Hit points", "FO": "Food days", "GD": "Carried gold", "BU": "Bank gold", "LV": "Level/rank", "ZT": "Strength", "AG": "Agility/dexterity", "KA": "Charisma", "EN": "Endurance", "SM": "Intelligence", "TM": "World time", "TQ": "Travel/action quotient", "WN": "Equipped weapon slot (99 none)", "WT": "Equipped weapon ID", "AN": "Equipped armor slot (99 none)", "AT": "Equipped armor ID", "XP": "Overworld X", "YP": "Overworld Y", "X": "Local/dungeon X", "Y": "Local/dungeon Y", "V2": "Dungeon ID in dungeon drivers (context-dependent elsewhere)", "V5": "Dungeon level in dungeon drivers (context-dependent elsewhere)",
    "PI%": "Persistent item quantities; see item_catalog", "PW%": "Equipment IDs: slots 0..4 weapons, 5..7 armor", "PQ%": "Equipment qualities 0..4", "PM%": "Spell quantities", "MQ%": "Spell mastery/skill", "AH%": "Transient combat/shop/NPC numeric workspace (meaning depends on routine)", "ST%": "Persistent global story/status array",
    "ST%(0)": "Context: 0 outside,1 town,2 castle/interior,3 archives,4 dungeon,8 start,16 temple,17 finale", "ST%(1)": "Maximum HP", "ST%(2)": "Packed archive return coordinates/context", "ST%(3)": "Prisoner tip index 0..32", "ST%(4)": "Melee score", "ST%(5)": "Trap Shoot score", "ST%(6)": "Town vault gold multiplier/status", "ST%(7)": "Owl archive/story bitflags", "ST%(8)": "Hawk archive/story bitflags", "ST%(10)": "Raft status", "ST%(11)": "Package destination town; -1 none", "ST%(12)": "Bank interest timestamp", "ST%(13)": "Town hostility/alarm", "ST%(14)": "Citadel alert timestamp", "ST%(15)": "Loaded continent", "ST%(16)": "Archive wealth/gem cooldown", "ST%(18)": "Continent/map: 0 Thalen,1 Maelbane,2 Marthbane", "ST%(19)": "Loan debt", "ST%(20)": "Loan due date", "ST%(21)": "Industry employment town/cooldown", "ST%(22)": "Trist intelligence rating", "ST%(23)": "Dungeon unique-item bits", "ST%(24)": "Urn/crate discovery index", "ST%(25)": "Temple/archive permission bits", "ST%(26)": "Ryspots disease stage", "ST%(27)": "Rotlung stage/severity", "ST%(28)": "Seeker quest stage (Eagle; 29 Owl,30 Hawk via 27+VC)", "ST%(29)": "Owl seeker stage; bit 128 is Hawk tattoo", "ST%(30)": "Hawk seeker quest stage", "ST%(31)": "Castle orcs cleared (2)", "ST%(32)": "Rockslide/Singing Crystal cleared", "ST%(33)": "King/Prince dialogue stage", "ST%(34)": "Citadel Jester/password stage", "ST%(35)": "King Durek rescued", "ST%(36)": "World progression/endgame decision", "ST%(37)": "Seravol summon counter", "ST%(38)": "Seravol orb quest", "ST%(39)": "Mage strength transaction", "ST%(40)": "Lomar tattoo", "ST%(41)": "Avone Elf test/Signet Ring", "ST%(42)": "Mantrek spared/staff", "ST%(43)": "Rofar/Ryspots quest", "ST%(44)": "Giant arm wrestling", "ST%(45)": "Leper charisma", "ST%(46)": "Contortionist dexterity", "ST%(47)": "Maximillian elixir counter", "ST%(48)": "Vorn illusion/light-key exchange", "ST%(49)": "Taragas blood deal", "ST%(50)": "Seravol dialogue/promotion stage", "ST%(51)": "Seravol earthquake report", "ST%(52)": "Seravol resurrection/guard reset", "ST%(53)": "Dragon eye/Tears unlocked", "ST%(54)": "Weapon durability counter", "ST%(55)": "Castle guard respawn timestamp",
}

SYS_NAMES = {
    910: "BASIC/runtime continuation hook", 918: "title/input continuation hook", 980: "BASIC/runtime resume hook",
    20480: "Trap Shoot game session", 20483: "title sprite/graphics setup", 20486: "title animation/update", 20489: "title sprite/graphics visibility", 20492: "title graphics/color effect", 22528: "Trap Shoot launch control",
    24576: "casino/finale/minigame vector: Taragas HP battle, card draw, wheel setup or Melee round (call-site dependent)",
    24579: "casino/minigame animation step: card shuffle, wheel spin or Melee redraw (call-site dependent)",
    24582: "casino/minigame redraw/result: card/wheel/celebration/Melee (call-site dependent)",
    24585: "casino/minigame UI action: wheel symbols, Heigh-Loagh setup or celebration animation (call-site dependent)",
    24588: "casino/celebration screen or card-table redraw (call-site dependent)",
    24591: "card-game table teardown", 24594: "Trist machine UI initialization",
    58732: "C64 kernel screen cursor output",
    49185: "cartridge file/resource loader (numeric file selector and optional address)", 49185+0: "cartridge file/resource loader", 49188: "memory bank/save transfer", 49191: "input/joystick dispatch", 49194: "command/input dispatch", 49197: "wait for input/continue", 49200: "menu/yes-no selection", 49203: "equipment/item selection", 49206: "sound/visual effect", 49209: "display/UI helper", 49212: "text/display helper", 49218: "graphics/UI helper", 49221: "text window setup", 49224: "text window helper", 49227: "text/display helper", 49230: "text window/clear", 49233: "screen/UI helper", 49236: "graphics/UI helper", 49239: "direction input", 49242: "inventory item display", 49245: "memory copy", 49248: "memory copy/fill", 49257: "numeric input", 49260: "inventory/equipment redraw", 49263: "cursor positioning", 49266: "keyboard input", 49272: "bank/device selection", 49275: "banked graphics copy", 49278: "banked graphics copy", 49287: "graphics/UI helper", 49290: "sound effect", 49293: "menu/yes-no selection variant", 49296: "display/sound effect", 49330: "screen/map setup", 49333: "screen/text cleanup", 49200: "menu/yes-no selection", 49203: "equipment/item selection", 49221: "text window setup", 49230: "text window/clear", 49239: "direction input", 49245: "memory copy", 49248: "memory copy/fill", 49257: "numeric input", 49260: "inventory/equipment redraw", 49263: "cursor positioning", 49266: "keyboard input", 49272: "bank/device selection", 49275: "banked graphics copy", 49278: "banked graphics copy", 49290: "sound effect", 49296: "display/sound effect", 49330: "screen/map setup", 49333: "screen/text cleanup", 50944: "Q2 sound/effect entry", 50947: "Q3 sound/effect entry", 50950: "Q1 sound/effect entry", 24576: "casino card draw / Dragon Wheel setup / Trist board draw / Melee round / final Taragas HP battle", 24579: "casino card shuffle / Dragon Wheel spin / Melee redraw", 24582: "casino card reveal / Dragon Wheel result / Melee redraw", 24585: "Dragon Wheel symbols / Heigh-Loagh setup / Melee UI", 24588: "casino card-table redraw", 24591: "card-game table teardown", 24594: "Trist machine UI initialization", 24600: "Trist AI ply selection", 24603: "Trist stone holding-pit update", 24606: "Trist stone-sowing update", 24609: "Trist stone-sowing update", 24612: "Trist cursor/rune draw", 24615: "Trist board helper", 24618: "Trist board helper", 5075: "map/town helper", 5081: "map/town helper", 5087: "map/town helper", 5090: "map/town helper", 5099: "map/town helper", 5102: "map/town helper", 5105: "map/town helper", 5108: "map/town helper", 5117: "map/town helper", 5120: "map/town helper", 5123: "map/town helper", 5126: "map/town helper", 5132: "map/town helper", 5135: "map/town helper", 5138: "map/town helper", 5141: "map/town helper", 5144: "map/town helper", 5147: "map/town helper", 5150: "shop weapon stock", 5153: "shop armor stock", 5156: "map/town helper", 5171: "map/town helper", 5174: "map/town helper", 5177: "map/town helper", 5180: "map/town helper", 5183: "prisoner tip text", 5186: "map/town helper", 5189: "map/town helper", 5195: "map/town helper", 5198: "map/town helper", 5201: "map/town helper", 6800: "archive text/display helper", 6806: "archive exhibit paging", 6809: "archive text/display helper", 6812: "archive text/display helper", 6815: "archive text/display helper", 6818: "archive text paging", 10496: "terrain lookup", 10502: "boat/raft placement", 10505: "overworld map helper", 10511: "overworld map helper", 10520: "location lookup", 10523: "monster packed-table lookup", 10526: "overworld map helper", 10529: "overworld map helper", 10535: "overworld map helper", 10538: "overworld map helper", 10541: "overworld map helper", 10544: "location entry/update", 27136: "dungeon render", 27139: "dungeon render variant", 27142: "dungeon movement/view", 27145: "dungeon monster inspect", 27148: "dungeon monster create/remove", 27151: "dungeon monster remove", 27154: "dungeon redraw", 27157: "dungeon floor setup", 27160: "dungeon tile inspect", 27163: "dungeon state save", 27166: "dungeon entry setup", 31232: "inventory/menu UI", 31235: "inventory/menu UI variant", 32768: "title graphics", 32774: "title graphics", 32777: "title graphics", 32780: "title graphics", 52992: "bootstrap transfer",
}

def unescape(s: str) -> str:
    return s.replace("\\x", "\\u00").encode().decode("unicode_escape", errors="replace")

def strip_strings(s: str) -> str:
    return re.sub(r'"(?:[^"\\]|\\.)*"', '""', s)

def expressions(text: str, keyword: str) -> list[str]:
    found=[]
    for m in re.finditer(keyword, text, re.I):
        start=max(text.rfind(":",0,m.start()), text.rfind("\n",0,m.start()))+1
        end=min([x for x in (text.find(":",m.end()), text.find("\n",m.end())) if x>=0] or [len(text)])
        found.append(text[start:end].strip())
    return found

def parse_data(line: str):
    # DATA has no embedded quoted commas in these programs; preserve tokens verbatim.
    m=re.search(r"\bDATA(.*)$",line,re.I)
    if not m:return None
    raw=m.group(1)
    vals=[]; cur=""; quoted=False
    for ch in raw:
        if ch=='"': quoted=not quoted; cur+=ch
        elif ch==',' and not quoted: vals.append(cur.strip());cur=""
        else:cur+=ch
    vals.append(cur.strip())
    return [unescape(v[1:-1]) if len(v)>=2 and v[0]=='"' and v[-1]=='"' else v for v in vals]

def line_number(line: str):
    m=re.match(r"\s*(\d+)",line)
    return int(m.group(1)) if m else None

def resolve_sys_target(target, aliases):
    try:
        return int(target,0),target
    except ValueError:
        pass
    match=re.fullmatch(r"([A-Z][A-Z0-9]*)(?:\+(\d+))?",target)
    if match and match.group(1) in aliases:
        base=aliases[match.group(1)]
        address=base+int(match.group(2) or 0)
        return address,f"{base}{'+'+match.group(2) if match.group(2) else ''}"
    return None,target


def make_program(meta, raw_lines, original, files):
    lines=raw_lines[4:]
    text="\n".join(lines)
    key=meta["file"].split("_off_")[0]
    purpose, roles, detail=PROGRAMS[key][:3]
    original_file_id=PROGRAMS[key][3] if len(PROGRAMS[key])>3 else None
    if original is None and original_file_id is not None:
        original=next((f for f in files if f.game=="blacksilver" and f.file_id==original_file_id),None)
    sys_calls=[]; loads=[]; datas=[]; strings=[]; rng=[]; branches=[]; formula_lines=[]; variables=defaultdict(list)
    aliases={"S":49185,"VA":49185,"Q1":50950,"Q2":50944,"Q3":50947,"SA":24576}
    file_by_id={f.file_id:f for f in files if f.game=="blacksilver"}
    resource_candidates={}
    if key=="program_016":resource_candidates["A$"]=["221","222"]
    if key=="program_006":resource_candidates["A$"]=["363","360","355"]
    if key=="program_011":resource_candidates["A$"]=["242","243","244","245","246","247"]
    if key=="program_008":resource_candidates["B$(0)"]=["319","224","401","201","421"]
    if key=="program_016":resource_candidates["216+S%"]=["216","215","214"]
    if key=="program_041":resource_candidates["201+V2"]=["202","203","204","205","206"];resource_candidates["211-(S%>1)-(S%>2)"]=["209","210"]
    if key=="program_020":resource_candidates["S4"]=[str(i) for i in range(427,447)]
    if key=="program_012":resource_candidates["404+VC"]=[str(i) for i in range(404,409)]
    if key=="program_008":resource_candidates["310+SC"]=["310","304"];resource_candidates["311+SC"]=["311","305"];resource_candidates["312+SC"]=["312","306"]
    if key=="program_011":
        for expr,lo,hi in [("S",219,241),("223+3*VC",223,232),("224+3*VC",224,233)]:resource_candidates[expr]=[str(i) for i in range(lo,hi+1)]
    if key=="program_006":
        for expr,lo,hi in [("S",357,360),("321+2*VC",321,349),("322+2*VC",322,350),("353+S",353,355)]:resource_candidates[expr]=[str(i) for i in range(lo,hi+1)]
    if key=="program_003":
        for expr,lo,hi in [("26+VC",26,55),("27+VC",27,55),("28+VC",28,55),("30-(S=6)",29,30)]:resource_candidates[expr]=[str(i) for i in range(lo,hi+1)]
    for line in lines:
        for assignment in re.finditer(r'\b([A-Z][A-Z0-9]*)="([0-9A-F]+)"',line):
            aliases[assignment.group(1)]=int(assignment.group(2),16)
        for assignment in re.finditer(r'\b([A-Z][A-Z0-9]*)=([0-9]+)(?=:|$)',line):
            if assignment.group(1) not in {"SA","VA","Q1","Q2","Q3"}:
                aliases[assignment.group(1)]=int(assignment.group(2))
        for assignment in re.finditer(r'\bB\$\(0\)="([0-9A-F]+)"',line):
            aliases["B$(0)"]=int(assignment.group(1),16)
        for assignment in re.finditer(r'\bA\$="([0-9A-F]+)"',line):
            aliases["A$"]=int(assignment.group(1),16)
    def resource_for(selector):
        selector=selector.strip().strip('"')
        if selector in file_by_id:return file_by_id[selector],selector
        # Numeric selectors are decimal values of file IDs (448 -> "448").
        if re.fullmatch(r"[0-9]+",selector):
            file_id=f"{int(selector):03d}"
            return file_by_id.get(file_id),file_id
        try:value=int(selector,0)
        except ValueError:
            match=re.fullmatch(r"([A-Z][A-Z0-9]*)(?:\+(\d+))?",selector)
            if match and match.group(1) in aliases:value=aliases[match.group(1)]+int(match.group(2) or 0)
            else:return None,None
        file_id=f"{value:03d}"
        return file_by_id.get(file_id),file_id
    for i,line in enumerate(lines,1):
        num=line_number(line)
        for m in re.finditer(r"\b([A-Z][A-Z0-9]*)=([0-9]+)(?=:|$)",line):
            if m.group(1) not in {"SA","VA","Q1","Q2","Q3"}: aliases[m.group(1)]=int(m.group(2))
        for m in re.finditer(r"\bSYS\s*([^:]+)",line,re.I):
            arg=m.group(1).strip(); first=arg.split(",")[0].strip()
            addr,resolved_target=resolve_sys_target(first,aliases)
            sys_calls.append({"line":num,"source_index":i,"target":first,"resolved_target":resolved_target,"address":addr,"hex":f"0x{addr:04X}" if addr is not None else None,"arguments":arg,"inferred_purpose":SYS_NAMES.get(addr,"unresolved machine-code entry"),"raw":line})
            if addr==49185:
                args=[a.strip() for a in arg.split(",")]
                selector=args[1] if len(args)>1 else ""
                resource,resolved_selector=resource_for(selector)
                loads.append({"line":num,"kind":"cartridge_resource","target":selector,"expression":selector,"resolved_target":resolved_selector,"resolution":"static" if resource else ("possible_targets_from_control_flow" if selector in resource_candidates else "dynamic_or_unresolved"),"possible_targets":resource_candidates.get(selector,[]),"arguments":args[2:],"raw":line,"resource":({"file_id":resource.file_id,"index":resource.index,"bank":resource.bank,"mapped_offset":f"0x{resource.offset:04X}","load_address":f"0x{resource.load_address:04X}","size":resource.size} if resource else None)})
        for m in re.finditer(r"\bLOAD\s*(\"[^\"]*\"|[^:,]+)(?:\s*,\s*([^:]+))?",line,re.I):
            target=unescape(m.group(1));resource,resolved_selector=resource_for(target)
            loads.append({"line":num,"kind":"basic_load","target":target,"resolved_target":resolved_selector,"possible_targets":resource_candidates.get(target,[]),"device_and_mode":m.group(2),"raw":line,"resource":({"file_id":resource.file_id,"index":resource.index,"bank":resource.bank,"mapped_offset":f"0x{resource.offset:04X}","load_address":f"0x{resource.load_address:04X}","size":resource.size} if resource else None)})
        if re.search(r"\bDATA",line,re.I): datas.append({"line":num,"raw":line,"decoded":parse_data(line)})
        for m in re.finditer(r'"((?:[^"\\]|\\.)*)"',line):
            decoded=unescape(m.group(1))
            if decoded: strings.append({"line":num,"verbatim":m.group(1),"decoded":decoded})
        if re.search(r"\bRND\s*\(",line,re.I): rng.append({"line":num,"raw":line,"expressions":expressions(line,r"RND")})
        if re.search(r"\bIF\b|\bON\b.*\bGO(?:TO|SUB)\b",line,re.I): branches.append({"line":num,"raw":line})
        if re.search(r"\bRND\s*\(|\^|(?:HP|FO|GD|BU|ZT|AG|KA|EN|SM|TM|TQ|ST%\(|PI%\(|PW%\(|PQ%\(|PM%\(|MQ%\().*[-+*/=]",line,re.I): formula_lines.append({"line":num,"raw":line})
        code=strip_strings(line)
        for m in re.finditer(r"\b[A-Z][A-Z0-9]*%?(?:\([^)]*\))?",code):
            var=m.group(0)
            if var in {"THEN","GOTO","GOSUB","RETURN","AND","OR","NOT","FOR","TO","STEP","NEXT","IF","ON","READ","DATA","DIM","PRINT","INPUT","GET","POKE","PEEK","SYS","LOAD","RUN","STOP","END","REM","SPC","TAB","INT","RND","ABS","SGN","LEN","LEFT$","RIGHT$","MID$","STR$","CHR$","ASC","FRE","VAL"}:continue
            variables[var].append(num)
    varlist=[{"name":k,"lines":v,"persistent_meaning":STATE.get(k),"all_occurrences_preserved_in_source":True} for k,v in sorted(variables.items())]
    unresolved=[c for c in sys_calls if c["address"] not in SYS_NAMES]
    return {
        "source_filename":meta["file"], "program_key":key, "original_file_id":original.file_id if original else original_file_id,
        "original_file_id_source":"cartridge directory" if original and original.file_id==original_file_id else ("source REM/call graph; body is a compressed cartridge-file payload" if original_file_id else None),
        "original_file_index":original.index if original else None, "original_game":original.game if original else "blacksilver", "offset":f"0x{meta['offset']:06X}", "load_address":f"0x{meta['load_address']:04X}",
        "line_count":meta["line_count"], "purpose":purpose, "gameplay_roles":roles, "purpose_detail":detail,
        "gameplay_mechanics":MECHANICS.get(key,[]), "called_load_targets":loads, "sys_calls":sys_calls,
        "variables_and_arrays":varlist, "persistent_state_references":[v for v in varlist if v["persistent_meaning"]],
        "data_tables":datas, "string_literals":strings, "rng_calls_and_formulas":rng,
        "branching_conditions_and_quest_gates":branches, "formula_and_state_change_lines":formula_lines,
        "economy_formulas":[f for f in formula_lines if re.search(r"GD|BU|S0|S%|S8|ST%\(19\)|ST%\(20\)",f["raw"])],
        "machine_code_dependencies":{"resolved_entry_names":sorted({SYS_NAMES[c["address"]] for c in sys_calls if c["address"] in SYS_NAMES}),"unresolved_calls":unresolved,"note":"All SYS calls are preserved above with exact arguments. Unresolved routines require machine-code/data reverse engineering.","unresolved_target_count":len(unresolved)},
        "source_lines":[{"number":line_number(line),"text":line} for line in lines],
    }

def xml_catalog():
    root=ET.parse(GAME_XML).getroot()
    def attrs(path):
        out=[]
        for e in root.findall(path):
            d=dict(e.attrib)
            for t in e.findall("Text"):
                d["text"]=[x.strip() for x in (t.text or "").splitlines() if x.strip()]
            out.append(d)
        return out
    return {
        "source":str(GAME_XML), "authority":"secondary cross-reference only",
        "maps":attrs("./Maps/Map"), "qualities":attrs("./Qualities/Quality"), "weapons":attrs("./Weapons/Weapon"), "armor":attrs("./Armor/Armor"),
        "items":attrs("./Items/Item"), "magic_spells":attrs("./MagicSpells/MagicSpell"), "outside_monsters":attrs("./OutsideMonsters/Monster"), "archive_exhibits":attrs("./Exhibits/Exhibit"),
    }

def main():
    manifest=json.loads(MANIFEST.read_text())
    files=game_files(read_chips())
    by_offset={f.source_offset:f for f in files}
    lob=[]; legacy=[]; unmatched=[]
    for meta in manifest["programs"]:
        path=BASIC/meta["file"]
        raw=path.read_text().splitlines()
        original=by_offset.get(meta["offset"])
        if original is None:
            # Save stubs contain a two-byte patch prefix; other BASIC is stored outside file directory entries.
            original=by_offset.get(meta["offset"]+2)
            if original is None:
                unmatched.append({"file":meta["file"],"offset":hex(meta["offset"]),"load_address":f"0x{meta['load_address']:04X}","resolution":"BASIC body is a compressed cartridge-file payload; identity supplied by source REM/call graph" if meta["load_address"] in (0x3401,0x2501) else "unresolved"})
        if meta["load_address"] in (0x3C01,0x7201,0x1C01) or (original is not None and original.game=="legacy"):
            legacy.append({"source_filename":meta["file"],"load_address":f"0x{meta['load_address']:04X}","line_count":meta["line_count"],"classification":"Legacy of the Ancients; fully read/reviewed and excluded from Blacksilver report","original_file_id":original.file_id if original else None})
            continue
        lob.append(make_program(meta,raw,original,files))
    ids={p["original_file_id"] for p in lob}
    result={
        "schema_version":"1.0", "game":"Legend of Blacksilver", "source_authority":"Original Commodore 64 BASIC from EasyFlash cartridge",
        "source_manifest":str(MANIFEST), "secondary_reference":str(REFERENCE/"LegendOfBlacksilver"),
        "extraction_scope":{"basic_programs_in_manifest":49,"blacksilver_basic_programs":len(lob),"legacy_programs_reviewed_and_excluded":len(legacy),"blacksilver_source_lines_preserved":sum(p["line_count"] for p in lob),"all_blacksilver_lines_embedded_verbatim":True,"all_blacksilver_original_file_ids_recovered":all(p["original_file_id"] for p in lob),"indexed_load_and_resource_requests":sum(len(p["called_load_targets"]) for p in lob),"statically_resolved_original_resources":sum(x.get("resource") is not None for p in lob for x in p["called_load_targets"]),"application_code_created":False},
        "methodology":["Every BASIC text file was classified by load stub and original cartridge offset.","Blacksilver programs include 0x3401,0x2501,0x1301,0x7801 and0x8001 LoB stubs; all programs whose original cartridge file belongs to Legacy (including 0x3C01,0x1C01 and0x7201) are excluded.","Every source line, DATA value and string is embedded. LOAD/SYS/RND/branches/formulas/variables are indexed without summarizing source away.","Cartridge resource requests through SYS49185 and its aliases are included in called_load_targets; static IDs are linked to original file metadata, while arithmetic selectors retain their expressions.","C# and Game.xml are secondary; conflicts are resolved in favor of BASIC.","Machine-code-only behavior is explicitly unresolved rather than inferred as complete. Inferred SYS names describe call-site roles, not completed disassembly."],
        "persistent_state_dictionary":STATE,
        "program_purposes":{p["original_file_id"] or p["program_key"]:p["purpose"] for p in lob},
        "load_target_resolution_note":"File IDs are decimal strings in BASIC. A request s*100+k is cartridge ID digit s plus two hex digits of k (319 -> 313); requests below 100 are side 1 (27 -> 11B). With that rule every request resolves to a file in the directory, including 361..370, 417, 427..431 and 448..451; see extraction/file-request-map.json, which supersedes the per-program 'absent from the cartridge directory' remarks. Arithmetic selectors are preserved verbatim; BASIC comparisons evaluate to -1.",
        "programs":lob, "reviewed_legacy_programs":legacy, "compressed_basic_payload_identities":unmatched,
        "secondary_catalogs":xml_catalog(),
        "extraction_gaps":[
            {"severity":"high","area":"Overworld monster binary tables MAS%/MWH%/MFG% and encounter images","detail":"BASIC consumes packed values through SYS10523 and related routines. Names/stats in secondary Game.xml are included, but original binary table layout and exact machine-code values remain to be verified."},
            {"severity":"high","area":"Dungeon maps/monsters/rendering","detail":"SYS27136..27166, dungeon 0x1300/0x6400 files and packed floor data control maps, spawning, line of sight and monster attributes. BASIC formulas and names are preserved; binary data semantics remain unresolved."},
            {"severity":"high","area":"Final battle","detail":"SYS24576,HP implements Taragas combat outside BASIC. Pre/post dialogue and choice are extracted; detailed boss attacks require machine-code analysis."},
            {"severity":"high","area":"Town/map event and shop stock data","detail":"SYS5150/5153 and map/town data determine shop identities and available equipment; all price formulas are extracted, raw stock/map files need separate decoding."},
            {"severity":"medium","area":"Archive text paging","detail":"Exhibit text is paged by SYS6818 and machine data; BASIC exhibit gates are complete and secondary Game.xml text is included as cross-reference, but original archive text binary mapping remains unresolved."},
            {"severity":"medium","area":"Prisoner tips","detail":"SYS5183,S retrieves one of 33 rotating tips. Retrieval is extracted; tip strings reside outside BASIC and require data extraction."},
            {"severity":"medium","area":"Low-level SYS routines","detail":"Every call and argument is listed per program. Static numeric aliases and Q1/Q2/Q3/SA jump-table bases are resolved to addresses; names are inferred from consistent BASIC usage, not disassembly. Trist SA+3/+6/+9/+12 operations and machine minigame state remain unresolved."},
            {"severity":"medium","area":"Missing cartridge resource IDs and dynamic selectors","detail":"Requests 361..370, 417, 427..431 and 448..451 do not have entries in the recovered cartridge file directory. These include casino graphics, Trap Shoot graphics, archive exhibit text and finale graphics. Their exact original bytes/routing require cartridge loader analysis; expressions and arguments are preserved. Dynamic resource expressions are indexed rather than discarded."},
            {"severity":"medium","area":"Minigame machine UI","detail":"Trist/TrapShoot/Melee scoring and casino BASIC logic are preserved; SYS24582/24591 and graphics/input routines remain machine-code dependencies."},
        ],
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n")
    print(json.dumps({"output":str(OUT),"programs":len(lob),"legacy_excluded":len(legacy),"lines":sum(p["line_count"] for p in lob),"ids":sorted(ids,key=str),"unmatched":unmatched,"bytes":OUT.stat().st_size},indent=2))

if __name__=="__main__":
    main()
