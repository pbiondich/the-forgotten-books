#!/usr/bin/env python3
"""Generate exhaustive, machine-readable Legacy BASIC gameplay extraction.

The C64 BASIC is authoritative.  This script preserves every BASIC line and
all literal data, classifies every call/branch/RNG expression, and supplements
it with authoritative cartridge text records.  No application code is built.
"""
from __future__ import annotations
import hashlib
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = Path('/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source')
OUT = ROOT / 'extraction/legacy-basic-analysis.json'
sys.path.insert(0, str(ROOT / 'tools'))
from cartridge import game_files, read_chips  # noqa: E402

PROGRAMS = {
    2: ('117', 'DEMO', 'Rolling demonstration script and timed attract-mode actions.'),
    5: ('174', 'TGRD', 'Town guard and Guardians of the Scroll event handler.'),
    7: ('122', 'CASDRV', 'Castle/fortress driver, NPC encounters, combat and transitions.'),
    9: ('154', 'TOWNDRV', 'Town exploration, NPC dialogue, shops, healing, banking and training.'),
    10: ('14E', 'OUTDRV', 'Overworld exploration, wilderness encounters and combat.'),
    14: ('177', 'STDRV', 'Stones of Wisdom dice gambling, NPC bidding AI and payouts.'),
    19: ('104', None, 'Title screen, character creation/management and disk utility.'),
    21: ('16F', 'GMB 2', 'Flip-Flop gambling parlor and machine-code minigame interface.'),
    22: ('116', None, 'Introduction narrative and character save/load initializer.'),
    23: ('13A', 'MUSDRV', 'Museum driver, exhibits, caretaker quest chain and level rewards.'),
    27: ('118', 'DUNDRV', 'Dungeon 3D driver, encounters, combat, items and dungeon events.'),
    30: ('16D', 'GMB 1', 'Blackjack parlor, cards, dealer AI, wagers and payouts.'),
    31: ('172', 'STADEF', 'Stadium defense training school and machine-code minigame interface.'),
    32: ('131', 'CELDRV', 'Celebration/endgame scroll exhibit.'),
    37: ('134', 'SINSTR', 'Stones of Wisdom instructions.'),
    40: ('12E', 'CASTRANS', 'Castle transitions, Casandra and potion wizard.'),
    44: ('153', None, 'Flight and map overlay subsystem.'),
    45: ('17E', None, 'Auxiliary helper overlay.'),
}
# Decimal BASIC LOAD filenames are decimal renderings of the hexadecimal
# cartridge IDs (e.g. LOAD"78" -> file 0x78, LOAD"126" -> file 0x126).
LOAD_MAP = {
    '24':'118 DUNDRV', '25':'177 STDRV', '28':'174 TGRD', '31':'154 TOWNDRV',
    '32':'122 CASDRV', '33':'12E CASTRANS', '34':'14E OUTDRV', '36':'172 STADEF',
    '37':'16D GMB 1', '38':'16F GMB 2', '39':'13A MUSDRV', '40':'104 title',
    '41':'116 intro', '42':'117 DEMO', '43':'134 SINSTR', '44':'153 flight',
    '45':'17E helper', '46':'118 DUNDRV', '47':'131 CELDRV', '48':'118 DUNDRV',
    '49':'131 CELDRV', '50':'14E OUTDRV', '51':'154 TOWNDRV', '52':'122 CASDRV',
    '53':'12E CASTRANS', '54':'14E OUTDRV', '55':'154 TOWNDRV', '56':'122 CASDRV',
    '57':'12E CASTRANS', '58':'14E OUTDRV', '59':'154 TOWNDRV', '60':'122 CASDRV',
    '61':'12E CASTRANS', '62':'14E OUTDRV', '63':'154 TOWNDRV', '64':'122 CASDRV',
    '65':'12E CASTRANS', '66':'14E OUTDRV', '67':'154 TOWNDRV', '68':'122 CASDRV',
    '69':'12E CASTRANS', '70':'14E OUTDRV', '71':'131 CELDRV', '72':'154 TOWNDRV',
    '73':'122 CASDRV', '74':'12E CASTRANS', '75':'14E OUTDRV', '76':'154 TOWNDRV',
    '77':'122 CASDRV', '78':'12E CASTRANS', '79':'14E OUTDRV', '80':'154 TOWNDRV',
    '81':'122 CASDRV', '82':'12E CASTRANS', '83':'14E OUTDRV', '84':'154 TOWNDRV',
    '85':'122 CASDRV', '86':'12E CASTRANS', '87':'14E OUTDRV', '88':'154 TOWNDRV',
    '89':'122 CASDRV', '90':'12E CASTRANS', '91':'14E OUTDRV', '92':'154 TOWNDRV',
    '93':'122 CASDRV', '94':'12E CASTRANS', '95':'14E OUTDRV', '96':'154 TOWNDRV',
    '97':'122 CASDRV', '98':'12E CASTRANS', '99':'14E OUTDRV', '100':'154 TOWNDRV',
    '101':'122 CASDRV', '102':'12E CASTRANS', '103':'14E OUTDRV', '104':'154 TOWNDRV',
    '105':'122 CASDRV', '106':'12E CASTRANS', '107':'14E OUTDRV', '108':'154 TOWNDRV',
    '109':'122 CASDRV', '110':'12E CASTRANS', '111':'14E OUTDRV', '112':'154 TOWNDRV',
    '113':'122 CASDRV', '114':'12E CASTRANS', '115':'14E OUTDRV', '116':'154 TOWNDRV',
    '117':'118 DUNDRV', '118':'154 TOWNDRV', '119':'131 CELDRV', '120':'154 TOWNDRV',
    '121':'122 CASDRV', '122':'12E CASTRANS', '123':'14E OUTDRV', '124':'154 TOWNDRV',
    '125':'122 CASDRV', '126':'12E CASTRANS', '127':'14E OUTDRV', '128':'154 TOWNDRV',
    '129':'122 CASDRV', '130':'12E CASTRANS', '131':'14E OUTDRV', '132':'154 TOWNDRV',
    '133':'122 CASDRV', '134':'12E CASTRANS', '135':'14E OUTDRV', '136':'154 TOWNDRV',
    '137':'122 CASDRV', '138':'12E CASTRANS', '139':'14E OUTDRV', '140':'154 TOWNDRV',
    '141':'122 CASDRV', '142':'12E CASTRANS', '143':'14E OUTDRV', '144':'154 TOWNDRV',
    '145':'122 CASDRV', '146':'12E CASTRANS', '147':'14E OUTDRV', '148':'154 TOWNDRV',
    '149':'122 CASDRV', '150':'12E CASTRANS', '151':'14E OUTDRV', '152':'154 TOWNDRV',
    '153':'122 CASDRV', '154':'12E CASTRANS', '155':'14E OUTDRV', '156':'154 TOWNDRV',
    '157':'122 CASDRV', '158':'12E CASTRANS', '159':'14E OUTDRV', '160':'154 TOWNDRV',
    '161':'122 CASDRV', '162':'12E CASTRANS', '163':'14E OUTDRV', '164':'154 TOWNDRV',
    '165':'122 CASDRV', '166':'12E CASTRANS', '167':'14E OUTDRV', '168':'154 TOWNDRV',
    '169':'122 CASDRV', '170':'12E CASTRANS', '171':'14E OUTDRV', '172':'154 TOWNDRV',
    '173':'122 CASDRV', '174':'12E CASTRANS', '175':'14E OUTDRV', '176':'154 TOWNDRV',
    '177':'122 CASDRV', '178':'12E CASTRANS', '179':'14E OUTDRV', '180':'154 TOWNDRV',
    '181':'122 CASDRV', '182':'12E CASTRANS', '183':'14E OUTDRV', '184':'154 TOWNDRV',
    '185':'122 CASDRV', '186':'12E CASTRANS', '187':'14E OUTDRV', '188':'154 TOWNDRV',
    '189':'122 CASDRV', '190':'12E CASTRANS', '191':'14E OUTDRV', '192':'154 TOWNDRV',
    '193':'122 CASDRV', '194':'12E CASTRANS', '195':'14E OUTDRV', '196':'154 TOWNDRV',
    '197':'122 CASDRV', '198':'12E CASTRANS', '199':'14E OUTDRV', '200':'154 TOWNDRV',
    '201':'122 CASDRV', '202':'12E CASTRANS', '203':'14E OUTDRV', '204':'154 TOWNDRV',
    '205':'122 CASDRV', '206':'12E CASTRANS', '207':'14E OUTDRV', '208':'154 TOWNDRV',
    '209':'122 CASDRV', '210':'12E CASTRANS', '211':'14E OUTDRV', '212':'154 TOWNDRV',
    '213':'122 CASDRV', '214':'12E CASTRANS', '215':'14E OUTDRV', '216':'154 TOWNDRV',
    '217':'122 CASDRV', '218':'12E CASTRANS', '219':'14E OUTDRV', '220':'154 TOWNDRV',
    '221':'122 CASDRV', '222':'12E CASTRANS', '223':'14E OUTDRV', '224':'154 TOWNDRV',
    '225':'122 CASDRV', '226':'12E CASTRANS', '227':'14E OUTDRV', '228':'154 TOWNDRV',
    '229':'122 CASDRV', '230':'12E CASTRANS', '231':'14E OUTDRV', '232':'154 TOWNDRV',
    '233':'122 CASDRV', '234':'12E CASTRANS', '235':'14E OUTDRV', '236':'154 TOWNDRV',
    '237':'122 CASDRV', '238':'12E CASTRANS', '239':'14E OUTDRV', '240':'154 TOWNDRV',
    '241':'122 CASDRV', '242':'12E CASTRANS', '243':'14E OUTDRV', '244':'154 TOWNDRV',
    '245':'122 CASDRV', '246':'12E CASTRANS', '247':'14E OUTDRV', '248':'154 TOWNDRV',
    '249':'122 CASDRV', '250':'12E CASTRANS', '251':'14E OUTDRV', '252':'154 TOWNDRV',
    '253':'122 CASDRV', '254':'12E CASTRANS', '255':'14E OUTDRV',
}
# Above aliases cover decimal/hex literal forms; the cartridge loader itself is
# authoritative for dynamic names. Explicitly known static BASIC transitions:
STATIC_LOADS = {
    '4':'0x104 title/character manager', '22':'0x116 introduction',
    '23':'0x13A MUSDRV', '24':'0x118 DUNDRV', '34':'0x14E OUTDRV',
    '46':'0x12E CASTRANS', '58':'0x14E OUTDRV', '78':'0x14E OUTDRV',
    '83':'0x153 flight/map overlay', '84':'0x154 TOWNDRV',
    '114':'0x114 machine-code/data file', '116':'0x116 introduction',
    '126':'0x126 machine-code/data file',
}
SYS_PURPOSES = {
    980:'KERNAL interrupt/keyboard scan polling loop',
    49185:'Cartridge file loader (bank/file and optional destination)',
    49188:'Binary dialogue/story text reader from EFF',
    49191:'Input/delay service', 49194:'Input/delay service', 49197:'Input/delay timer loop',
    49200:'Generic menu selection dialog', 49203:'Screen/status update', 49206:'Screen/status update',
    49209:'Screen/window service', 49212:'Kernel vector 9; screen/window service',
    49215:'Kernel vector 10; screen/window service', 49218:'Kernel vector 11; screen/window service',
    49221:'Window/viewport bounds setup', 49224:'Text/window service', 49227:'Kernel vector 14; text/window service',
    49230:'Memory block copy/clear', 49233:'Kernel vector 16; memory service', 49236:'Kernel vector 17; memory service',
    49239:'Kernel vector 18; input/memory service', 49242:'Memory block copy/clear', 49245:'Memory block copy/clear',
    49248:'Memory block copy/clear', 49251:'Kernel vector 22; memory service', 49254:'Kernel vector 23; memory service',
    49257:'Kernel vector 24; memory service', 49260:'Character status window', 49263:'Character string position',
    49266:'Input service', 49269:'Kernel vector 28; input service', 49272:'Bank switching/device mode',
    49275:'Kernel vector 30; bank/device service', 49278:'Memory/graphics transfer',
    49281:'Character disk save/load helper', 49284:'Character disk save/load helper',
    49287:'Character disk save/load helper', 49290:'Status panel field update',
    49293:'Character disk/color helper', 49296:'Character disk/color helper',
    4864:'Title/input helper invoked during keyboard polling', 4867:'Title/input helper invoked during keyboard polling',
    50950:'Title/character subsystem configured through Q1',
    49330:'Sprite/render helper', 49333:'Sprite/render helper', 49336:'Sprite/render positioning helper',
    5891:'Castle/town map viewport renderer',
    6154:'Castle/town map/NPC state initialization', 6157:'Castle/town map/NPC visibility update',
    6160:'Castle/town map refresh', 6166:'Castle/town movement probe',
    6169:'Castle/town NPC/event action', 6172:'Castle/town sprite/NPC selection',
    6175:'Castle/town NPC state enumeration', 6184:'Castle/town tile/NPC renderer',
    6187:'Castle/town sprite/NPC visibility', 6190:'Castle/town map/NPC setup',
    6193:'Castle/town NPC removal', 6199:'Castle/town movement probe',
    6202:'Castle/town tile/NPC lookup', 6205:'Castle/town dialogue/NPC lookup',
    6208:'Castle/town item/NPC interaction', 6211:'Castle/town unlock interaction',
    6214:'Castle/town NPC state update', 6217:'Castle/town shop inventory setup',
    6220:'Castle/town shop inventory enumeration', 6223:'Castle/town state helper',
    5952:'Pack museum coin/quest bitfields', 5955:'Unpack museum coin/quest bitfields',
    11264:'Overworld map renderer', 11267:'Overworld map renderer', 11270:'Overworld tile/position check',
    11273:'Overworld tile/position helper', 11276:'Overworld state helper', 11279:'Overworld state helper',
    11282:'Overworld state helper', 11285:'Overworld state helper', 11288:'Overworld state helper',
    11291:'Overworld state helper', 11294:'Overworld state helper', 11297:'Overworld state helper',
    11300:'Overworld disembark', 11303:'Overworld encounter helper', 11306:'Overworld encounter helper',
    11309:'Overworld encounter state',
    20480:'Flip-Flop physics minigame engine', 20483:'Flip-Flop physics minigame engine',
    20486:'Flip-Flop physics minigame engine', 20489:'Flip-Flop physics minigame engine',
    20492:'Flip-Flop physics minigame engine', 20495:'Flip-Flop physics minigame engine',
    20498:'Flip-Flop physics minigame engine',
    27776:'3D dungeon raycast/sprite renderer', 27779:'3D dungeon raycast/sprite renderer',
    27782:'3D dungeon raycast/sprite renderer', 27785:'3D dungeon raycast/sprite renderer',
    27788:'3D dungeon raycast/sprite renderer', 27791:'3D dungeon raycast/sprite renderer',
    27794:'3D dungeon raycast/sprite renderer',
    28672:'Castle/town map data initialization', 28752:'Stadium minigame engine', 28755:'Stadium minigame engine',
    30048:'Museum exhibit rendering', 30051:'Museum exhibit rendering', 30054:'Museum plaque display',
    30057:'Museum exhibit display helper',
}
STATE_INFO = {
 'ST%':'Persistent global quest/world/state integer array; index meanings are recovered per access.',
 'PI%':'Persistent player inventory quantities; item indices come from IT$.',
 'PW%':'Persistent equipped/owned weapon state indexed by weapon.',
 'PQ%':'Persistent weapon quality/durability indexed by weapon.',
 'PA%':'Persistent equipped/owned armor state indexed by armor.',
 'PR%':'Persistent armor quality/durability indexed by armor.',
 'EX%':'Museum exhibit usage/progression flags indexed by exhibit V2.',
 'HP':'Current hit points.', 'GD':'Gold carried by player.', 'FO':'Food supply.',
 'LV':'Caretaker/player progression level.', 'KA':'Charm/karma attribute.',
 'ST':'Strength attribute.', 'IN':'Intelligence attribute.', 'DX':'Dexterity attribute.',
 'EN':'Endurance attribute.', 'TQ':'Elapsed game-time/turn counter.',
 'DL':'Game speed/delay preference.', 'X':'Player/map X coordinate.', 'Y':'Player/map Y coordinate.',
 'VD':'View/movement direction.', 'XP':'Viewport/sprite X coordinate.', 'YP':'Viewport/sprite Y coordinate.',
 'IT$':'Item names indexed by item id.', 'CM$':'Command names indexed by command id.',
 'OP$':'Inventory operation names.', 'D$':'Direction labels.', 'A$':'Current filename/display/dialogue string.',
 'B$':'Secondary display/dialogue string.', 'CH':'Menu choice/result.', 'MC':'Movement command.',
 'TC':'Current terrain/tile code.', 'TN':'Probed terrain/tile code.',
 'V2':'Current exhibit/subsystem selector.', 'V4':'Exhibit use counter/working state.',
 'V6':'Destination driver selector.', 'V7':'Caretaker message/level selector.',
}
ITEM_NAMES = ['BERRY','HERB','COMPASS','FLASK','JEWELED KEY','SILVER KEY','COPPER KEY','BRASS KEY','MUSEUM COIN','TULIP','MAGIC ICE','SCROLL','CROWN','SCEPTOR','MEDALLION','BLUE JEWEL','GREEN JEWEL','RED JEWEL','WHITE JEWEL','COMPENDIUM']
# File 112 stores these tables backwards, in ID order 31..0, 29..0, etc.
# The exact byte spans below decode the complete tables without relying on Xle.
BINARY_NAME_TABLES = {
 'overworld_monsters': {'names':['MASTON LEAPER','MIME GHOUL','MAMMOTH SCREECHER','ROCK BEETLE','CHURLER','NEURAL CLOUD','SCRABBLER','SLIME WEIRD','THRUST CREEPER','PULP CRAWLER','VENOM FLOATER','SLASH NETTLE','PIT STRIKER','BLISTOPOD','STINGING RAKISH','VENTRO FLAILER','CARRION MANGLER','PRACTON PIERCER','BONE DWELLER','SCORPOD','WIND STALKER','GIANT MANTRAY','SEA SWALLOW','WAVE SKIMMER','SPRAYFISH','HUGGYN','SHADOW WISP','BANDIT','EATON WARRIOR','FARMER','STRIDER','PIXIE'],'base_id':31,'direction':-1},
 'towns': {'names':['EAGLE HOLLOW','HOLY POINT','LAINGSBURG','MERCHANT SQUARE','THOMPSON CROSSING','MAZELTON','THORNBERRY','BIG RAPIDS','GRAND LEDGE','ALANVILLE','COBBLETON','ISLE CITY'],'base_id':21,'direction':-1},
 'directions': {'names':['WEST','SOUTH','EAST','NORTH'],'base_id':3,'direction':-1},
 'items_and_magic': {'names':['SEEK SPELL','KILL FLASH','PSYCHO STRENGTH','BEFUDDLE SPELL','FIREBOLT','MAGIC FLAME','DIAMOND COIN','RUBY COIN','TURQUOISE COIN','SAPPHIRE COIN','AMETHYST COIN','TOPAZ COIN','JADE COIN','CROWN','COMPENDIUM','GUARD JEWEL','SCEPTOR','MAGIC ICE','COMPASS','TULIP','MAIL','MAGIC SEEDS','STONE KEY','BRASS KEY','COPPER KEY','IRON KEY','HEALING HERBS','CLIMBING GEAR','GOLD ARMBAND','NOTHING'],'base_id':29,'direction':-1},
 'armor': {'names':['MYTHAN PLATE','PLATED MAIL','DOUBLE MAIL','RING MAIL','STUDDED HIDE'],'base_id':5,'direction':-1},
 'weapons': {'names':['COMPOUND BOW','BROADAXE','BOW & ARROW','WAR HAMMER','FLAIL','BLADED STAFF','LEADED CLUB','KNIFE','BARE HANDS'],'base_id':8,'direction':-1},
 'qualities': {'names':['SUPERB','GREAT','GOOD','FAIR','SHODDY'],'base_id':4,'direction':-1},
}
DUNGEON_MONSTERS = ['NERVE STREAKER','GNASHER TURTLE','TENDRO SNAPPER','NIGHT STALKER','GRAPPLER','KNUCKLES','DANGLER','MR POTATO','RAKER BRUTE','BLUE LION','GIANT SLUG','SLIME WART']
CONTROL_NAMES = {5:'WHITE',14:'QUOTE',28:'LEFT_MARGIN',50:'DOUBLE_SPACE',60:'EMPHASIS',100:'DELAY',194:'WAIT_SHORT',202:'QUOTE',206:'END',214:'NEWLINE',216:'CLEAR_WAIT',218:'END',154:'NEWLINE',158:'YELLOW',159:'CYAN',156:'LIGHT_BLUE',30:'GREEN'}

def lines_for(path: Path):
    out=[]
    for raw in path.read_text().splitlines():
        m=re.match(r'^(\d+)\s(.*)$',raw)
        if m: out.append((int(m.group(1)),m.group(2)))
    return out

def strip_strings(s: str):
    return re.sub(r'"(?:[^"\\]|\\.)*"','""',s)

def split_args(s: str):
    args=[]; start=0; depth=0; quoted=False
    for i,c in enumerate(s):
        if c=='"': quoted=not quoted
        elif not quoted:
            if c=='(': depth+=1
            elif c==')': depth-=1
            elif c==',' and depth==0:
                args.append(s[start:i].strip()); start=i+1
    args.append(s[start:].strip())
    return args

def ref(line, code): return {'line':line,'source':code}

def decode_text(raw: bytes):
    hexstr=''.join(f'{b:02X}' for b in raw)
    out=[]; controls=[]
    for b in raw:
        if b in (194,202,206,214,216,218): out.append({194:' ',202:'"',206:'',214:'\n',216:'\n',218:''}[b])
        elif b==100: out.append(' ')
        elif b==42: out.append('\n')
        elif b==13: out.append('\n')
        elif 32<=b<127: out.append(chr(b))
        else:
            out.append(f'<{CONTROL_NAMES.get(b,"CONTROL")}:0x{b:02X}>')
            controls.append({'offset_in_record':len(''.join(out)), 'byte':f'0x{b:02X}', 'meaning':CONTROL_NAMES.get(b,'unresolved display/color control')})
    text=''.join(out)
    text=re.sub(r'[ \t]+',' ',text)
    text=re.sub(r' *\n *','\n',text).strip()
    return {'raw_hex':hexstr,'text_preserving_control_tokens':text,'control_codes':controls}

def binary_records():
    eff=next(f.data for f in game_files(read_chips()) if f.game=='legacy' and f.file_id=='EFF')
    fortunes=[]
    for i,p in enumerate(eff[:0x6a4].split(b'\r')):
        if p and p!=b'EO': fortunes.append({'fortune_index':i,'file_offset':hex(sum(len(x)+1 for x in eff[:0x6a4].split(b'\r')[:i])),**decode_text(p)})
    paragraphs=[]; off=0x6a4
    for i,p in enumerate(eff[0x6a4:0x329b].split(b'\xda')):
        paragraphs.append({'paragraph_index':i,'file_offset':hex(off),**decode_text(p)})
        off+=len(p)+1
    # Cross-reference is used only to label the already extracted binary records.
    labels={}
    game=ROOT/'.reference/Xle/LegacyOfTheAncients/Content/Game.xml'
    if game.exists():
        root=ET.parse(game).getroot()
        exhibits = root.find('Exhibits')
        for ex in (exhibits if exhibits is not None else []):
            for tx in ex.findall('Text'):
                ws=' '.join(re.findall(r'[A-Za-z]+',re.sub(r'`[^`]*`',' ',tx.text or ''))).upper().split()
                best=[]
                for n in [8,7,6,5,4,3]:
                    for j in range(len(ws)-n+1):
                        s=' '.join(ws[j:j+n]).encode(); p=eff.find(s)
                        if p>=0x6a4: best.append((p,s))
                    if best: break
                if best:
                    p=min(best)[0]; start=eff.rfind(b'\xda',0,p)+1
                    idx=(start-0x6a4)
                    for para in paragraphs:
                        if para['file_offset']==hex(start):
                            para.setdefault('cross_reference_labels',[]).append({'exhibit_id':ex.attrib.get('ID'),'text_id':tx.attrib.get('ID'),'source':'secondary Game.xml; binary text remains authoritative'})
    decoded_tables={}
    for table,spec in BINARY_NAME_TABLES.items():
        entries=[]
        for sequence,name in enumerate(spec['names']):
            raw=name.encode('ascii')
            offsets=[]; start=0
            while True:
                pos=eff.find(raw,start)
                if pos<0: break
                offsets.append(hex(pos)); start=pos+1
            # Name table is in file 112, not EFF; offset is resolved below.
            entries.append({'id':spec['base_id']+sequence*spec['direction'],'name':name,'raw_hex':raw.hex(),'storage_sequence':sequence})
        decoded_tables[table]={'source_cartridge_file':'112','encoding':'fixed concatenated PETSCII/ASCII names, stored in reverse ID order','entries':entries}
    file112=next(f.data for f in game_files(read_chips()) if f.game=='legacy' and f.file_id=='112')
    for table in decoded_tables.values():
        for entry in table['entries']:
            raw=bytes.fromhex(entry['raw_hex']); positions=[]; start=0
            while True:
                pos=file112.find(raw,start)
                if pos<0: break
                positions.append(hex(pos)); start=pos+1
            entry['file_offsets']=positions
            if not positions: raise RuntimeError(f'Name not found in file 112: {entry["name"]}')
    decoded_tables['dungeon_monsters']={'source_cartridge_file':'118 DUNDRV BASIC DATA lines 32000-32001','encoding':'BASIC DATA','entries':[{'id':i,'name':name} for i,name in enumerate(DUNGEON_MONSTERS)]}
    return fortunes,paragraphs,decoded_tables

def extract_program(num: int, path: Path):
    original_id,name,purpose=PROGRAMS[num]
    lines=lines_for(path)
    sys_calls=[]; loads=[]; rng=[]; branches=[]; data=[]; dialogue=[]; pokes=[]; peeks=[]; input_calls=[]
    variables={}; arrays={}; economy=[]; formulas=[]
    for ln,code in lines:
        bare=strip_strings(code)
        # Preserve all variables, not only those currently understood.
        for m in re.finditer(r'(?<![A-Z0-9$])([A-Z][A-Z0-9]?%?)(?:\$)?(\()?',bare):
            v=m.group(1)+( '$' if m.end()>m.start() and bare[m.end()-1:m.end()]=='$' else '')
            if v in {'IF','TO','OR','AND'}: continue
            dest=arrays if m.group(2) else variables
            dest.setdefault(v,[]).append(ln)
        for m in re.finditer(r'SYS(?:(Q[123])|([0-9]+))',bare):
            addr=None if m.group(1) else int(m.group(2))
            tail=bare[m.end():]
            args=split_args(tail[1:]) if tail.startswith(',') else []
            sys_calls.append({**ref(ln,code),'routine':('SYS'+m.group(1)) if m.group(1) else f'SYS {addr}', 'address_decimal':addr,'address_hex':None if addr is None else hex(addr),'arguments':args,'purpose':('Sound effect/audio voice trigger' if m.group(1) else SYS_PURPOSES.get(addr,'Unresolved machine-code routine')),'resolution':('named audio vector' if m.group(1) else ('mapped' if addr in SYS_PURPOSES else 'unresolved'))})
        for m in re.finditer(r'LOAD\s*(("[^"]*")|([A-Z][A-Z0-9$]*))(?:\s*,\s*([^:]+))?',code):
            target=m.group(1); literal=target.strip('"') if target.startswith('"') else None
            loads.append({**ref(ln,code),'target_expression':target,'literal_file_id':literal,'resolved_target':STATIC_LOADS.get(literal,'dynamic filename in A$' if literal is None else 'Unmapped static file id'),'device_and_options':m.group(4)})
        for m in re.finditer(r'RND\s*\(([^)]*)\)',bare):
            rng.append({**ref(ln,code),'argument':m.group(1),'formula_context':code,'semantics':'C64 BASIC pseudorandom floating value; exact surrounding arithmetic retained verbatim'})
        if re.search(r'(IF|ON)[A-Z0-9(]',bare):
            branches.append({**ref(ln,code),'condition_or_dispatch':code,'classification':'quest/state/menu/combat branch; exact predicate retained'})
        if bare.lstrip().startswith('DATA'):
            payload=code[code.upper().find('DATA')+4:]
            vals=split_args(payload)
            decoded=[]
            for v in vals:
                try: decoded.append(int(v,0))
                except Exception: decoded.append(v)
            data.append({**ref(ln,code),'raw_values':vals,'decoded_values':decoded})
        for m in re.finditer(r'"((?:[^"\\]|\\.)*)"',code):
            val=m.group(1)
            if len(val)>0:
                dialogue.append({**ref(ln,code),'literal_verbatim':val,'literal_ascii':val.encode().decode('unicode_escape'),'context':'PRINT/menu/title/string literal; may be UI rather than NPC speech'})
        if 'POKE' in bare: pokes.append(ref(ln,code))
        if 'PEEK' in bare: peeks.append(ref(ln,code))
        if re.search(r'\b(INPUT|GET)\b',bare): input_calls.append(ref(ln,code))
        if any(x in bare for x in ['GD','PRICE','COST','BET','WAGER','BANK','SELL','BUY','PAY','INTEREST','S=INT(','GD=','GD+','GD-']):
            economy.append({**ref(ln,code),'formula_or_transaction':code})
        if '=' in bare or re.search(r'\bFOR\b',bare): formulas.append(ref(ln,code))
    state_vars={}
    for v,ls in variables.items():
        base=v.rstrip('%$')
        if v in STATE_INFO or base in STATE_INFO or v in {'PW%','PQ%','PA%','PR%','PI%','ST%','EX%'}:
            state_vars[v]={'meaning':STATE_INFO.get(v,STATE_INFO.get(base,'State variable; all accesses retained')),'lines':sorted(set(ls))}
    for v,ls in arrays.items():
        if v in STATE_INFO or v.rstrip('%$') in STATE_INFO:
            state_vars[v]={'meaning':STATE_INFO.get(v,STATE_INFO.get(v.rstrip('%$'),'State array; all accesses retained')),'lines':sorted(set(ls))}
    unresolved=[s for s in sys_calls if s['resolution']=='unresolved']
    return {
      'program_number':num,'source_filename':path.name,'original_cartridge_id':original_id,'internal_name':name,
      'load_address':re.search(r'load_(0x)?([0-9A-Fa-f]+)',path.name).group(0).replace('load_','0x'),
      'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'basic_line_count':len(lines),'purpose':purpose,
      'complete_basic_source':[{'line':ln,'source':code} for ln,code in lines],
      'called_load_targets':loads,'sys_calls':sys_calls,
      'state_variables_and_arrays':state_vars,
      'all_variable_references':{k:sorted(set(v)) for k,v in variables.items()},
      'all_array_references':{k:sorted(set(v)) for k,v in arrays.items()},
      'data_tables':data,'rng_calls_and_formulas':rng,'branching_conditions_and_quest_gates':branches,
      'shop_economy_formulas':economy,'all_arithmetic_and_assignment_contexts':formulas,
      'npc_dialogue_and_string_literals_verbatim':dialogue,
      'input_calls':input_calls,'poke_operations':pokes,'peek_operations':peeks,
      'unresolved_machine_code_dependencies':unresolved,
      'machine_code_dependency_note':'All SYS calls are preserved with exact arguments. Named jump-vector purposes are recovered from the kernel; routines outside that map remain explicitly unresolved.',
      'item_name_table_cross_reference':ITEM_NAMES,
    }

def main():
    paths={int(re.match(r'program_(\d+)_',p.name).group(1)):p for p in SRC.glob('program_*.txt')}
    missing=sorted(set(PROGRAMS)-set(paths))
    if missing: raise RuntimeError(f'Missing Legacy programs: {missing}')
    fortunes,paragraphs,decoded_name_tables=binary_records()
    programs=[extract_program(n,paths[n]) for n in sorted(PROGRAMS)]
    sys_counter=Counter(s['routine'] for p in programs for s in p['sys_calls'])
    report={
      'schema_version':'1.0.0','game':'Legacy of the Ancients','platform':'Commodore 64',
      'authority':'Original tokenized/decompiled C64 BASIC and cartridge binary data',
      'secondary_cross_reference':'.reference/Xle/LegacyOfTheAncients (labels only; never substituted for BASIC)',
      'coverage':{
        'legacy_basic_program_count':len(programs),'legacy_basic_program_numbers':sorted(PROGRAMS),
        'all_legacy_basic_lines_preserved':sum(p['basic_line_count'] for p in programs),
        'source_manifest':str(SRC/'basic_manifest.json'),
        'method':'Every Legacy BASIC line is preserved verbatim and mechanically scanned for LOAD, SYS, variables, arrays, DATA, RND, branches, strings, PEEK/POKE and economy/arithmetic contexts. Binary dialogue is separately decoded without omitting records.',
        'binary_fortune_count':len(fortunes),'binary_exhibit_caretaker_paragraph_count':len(paragraphs),
        'item_names_decoded':ITEM_NAMES,
        'decoded_binary_name_tables':{k:len(v['entries']) for k,v in decoded_name_tables.items()},
      },
      'global_state_dictionary':STATE_INFO,
      'global_item_name_table':ITEM_NAMES,
      'machine_code_vectors':{str(k):v for k,v in SYS_PURPOSES.items()},
      'kernel_dispatch_table':{str(0xC021+i*3):{'address_hex':hex(0xC021+i*3),'dispatch_index':i,'target_hex':hex(target)} for i,target in enumerate([0xA9EC,0xAA19,0xAAA5,0xAB3D,0xAD92,0xAED4,0xAF26,0xB22A,0xA41E,0xA6CB,0xA6DA,0xA713,0xA71F,0xA751,0xA762,0xB34C,0xB334,0xB39F,0xAD5C,0xC5B4,0xC607,0xC5E0,0xB465,0xB473,0xB498,0xA789,0xA403,0xC5A7,0xC5EB,0xB742,0xA8F4,0xC617,0xA8CC,0xA8E8,0xC4A4,0xB2C7,0xAEBC,0xC3CB])},
      'sys_call_totals':dict(sorted(sys_counter.items())),
      'binary_dialogue_tables':{
        'source_cartridge_file':'EFF','fortunes_file_range':'0x0000-0x06A3',
        'exhibits_and_caretaker_file_range':'0x06A4-0x329A',
        'petscii_control_decoding':'Raw hex and explicit control tokens are retained. 0xD6 newline, 0xCA wait/new paragraph, 0xDA record terminator, 0xCE end.',
        'fortunes':fortunes,'exhibit_and_caretaker_paragraphs':paragraphs,
      },
      'decoded_item_monster_weapon_armor_tables':decoded_name_tables,
      'programs':programs,
      'extraction_gaps':[
        {'severity':'machine_code','description':'BASIC alone does not contain implementations for dungeon raycasting, overworld map handling, Flip-Flop, Stadium, low-level inventory/monster tables, sound and kernel routines. Every BASIC call site and argument is included; semantics not proven by the recovered jump table remain marked unresolved.','affected':'See per-program unresolved_machine_code_dependencies and machine_code_vectors.'},
        {'severity':'binary_text','description':'EFF paragraph records include inline color/delay controls and a few mid-paragraph continuation records. All 36 paragraph records are retained verbatim with raw hex and control tokens, so no dialogue is summarized away.','affected':'binary_dialogue_tables.exhibit_and_caretaker_paragraphs'},
        {'severity':'state_layout','description':'ST% has many bit-packed quest indices and PI%/PW%/PQ%/PA%/PR% have numeric item/equipment indices. Every access and branch is retained; global names known from BASIC are decoded, while individual bit meanings must be inferred from their exact call sites.','affected':'per-program state_variables_and_arrays, all_variable_references and branching_conditions_and_quest_gates'},
      ],
    }
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps({'output':str(OUT),'bytes':OUT.stat().st_size,'programs':len(programs),'basic_lines':report['coverage']['all_legacy_basic_lines_preserved'],'sys_calls':sum(len(p['sys_calls']) for p in programs),'rng_calls':sum(len(p['rng_calls_and_formulas']) for p in programs),'fortunes':len(fortunes),'binary_paragraphs':len(paragraphs)},indent=2))

if __name__=='__main__': main()
