"""Decode the fortress, Conclave, dungeons and all spoken text into data/places/*.json.
Usage: python3 -I tools/places.py <GAMEDATA dir>   (rules for them are in docs/original-rules.md)"""
import sys,os,json,base64
G=sys.argv[1]; out=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'data','places')
rd=lambda f:open(os.path.join(G,f),'rb').read()
b64=lambda b:base64.b64encode(bytes(b)).decode()
def save(n,d): json.dump(d,open(os.path.join(out,n+'.json'),'w'),indent=1)
def mapof(n):
    m=rd(f'T{n}.MAP'); w,h=m[0],m[2]
    return dict(w=w,h=h,out=m[4],facing=m[5]>>4,x=m[9],y=m[10],walk=m[11]-1,grid=b64(m[12:12+w*h])),m[12:12+w*h],w
def at(g,w,*t): return [[i%w,i//w] for i in range(len(g)) if g[i] in t]
CTRL={13:'\n',9:'\t'}
def lines(f):
    """Split exactly as the program counts them: a line ends at a 0 byte or a byte with the high bit set."""
    r=[];s='';b=rd(f);skip=0
    for c in b:
        k=c&127
        if skip: skip-=1
        elif k==6 or k==19: skip=1          # 6: colour, 19: indent; one argument each
        elif 32<=k<127: s+=chr(k)
        elif k in CTRL: s+=CTRL[k]
        if c&128 or c==0: r.append(s); s=''; skip=0
    while r and not r[-1]: r.pop()
    return r

m,g,w=mapof(28)
save('fortress',dict(place=28,name='A Great Fortress',tiles='FORTRESS.ICN',floor=100,map=m,
 doors=[[29,6,31,8,8,0],[16,15,18,17,8,0],[16,18,18,20,9,0],[27,25,29,26,10,1],[27,32,29,33,10,1],[27,39,29,40,10,1],[42,41,44,43,9,0]],
 doorsNote='x1 y1 x2 y2 item upright. Stand in the box and use the item. 8 Ruby, 9 Agate, 10 Sapphire. Item 1, the Opal Key, opens all of them.',
 rooms=dict(simon=[38,28,43,35],kelfar=[14,9,19,11]),
 keyChests=at(g,w,74),goldChests=at(g,w,76),keyChestGives=[10,8],
 goldChest=dict(mask=63,add=15,note='g=(r&63)+15, plus 5 half the time, less a quarter'),
 treasure=dict(x=37,y=12,tile=60,item=15,rank=0,floorAfter=135),
 guards=at(g,w,80),people=at(g,w,83),guardHp=[60,75]))
m,g,w=mapof(31)
save('conclave',dict(place=31,name='The Conclave of Sorcerers',tiles='CONCLAVE.ICN',floor=94,map=m,
 guards=at(g,w,80),wizards=at(g,w,82),mantor=at(g,w,69)[0],book=at(g,w,48)[0],guardHp=[90,105],wizardHp=[90,105],
 morle=dict(tiles=[[22,25],[23,25],[22,26],[23,26]],barrier=[[21,27],[22,27],[23,27]],callsAt=[23,28],
   says='Morle yells: Quickly! In moments the evil book will be born!'),
 wake=dict(x=28,y1=7,y2=10),castBox=[34,9,41,17],mindZap=[20,51]))
KIND={1:'spikes',2:'bearTrap',3:'rocks',4:'pitTrap',7:'holeUp',8:'pitDown',9:'ladderUp',10:'ladderDown',11:'chest',12:'coffin',13:'urn',14:'doorway'}
QUEST={2:21,3:17,5:9,7:7}
for n,name in((26,'A dungeon'),(27,'The Dungeon of Despair')):
    b=rd(f'T{n}.MAP'); L=[]
    for l in range(8):
        p=b[l*768:l*768+768]; wall=[]; cell=[]; th=[]
        for c in range(256):
            wall+=[p[c]>>4,p[c]&15,p[256+c]>>4,p[256+c]&15]; k=p[512+c]&15; cell.append(k)
            if k in KIND: th.append([c%16,c//16,KIND[k]])
        L.append(dict(level=l+1,walls=''.join(map(str,wall)),cells=''.join('%x'%k for k in cell),things=th,chestItem=QUEST.get(l)))
    save(f'dungeon-{n}',dict(place=n,name=name,size=16,start=dict(level=1,x=1,y=1,facing='south'),
      note='walls: 4 digits a cell in row order, north east south west; 0 open, 1 wall, 2 door. cells: one hex digit a cell, 15 is solid rock. Row 0 and column 0 are filler outside the maze.',
      kinds=KIND,levels=L))
save('text',{k:lines(f) for k,f in dict(cathedral='C3.TXT',castle='C4.TXT',fortress='C5.TXT',rivercrestTomb='TOMB1.TXT',twilightTomb='TOMB2.TXT',ending='WINMSG.TXT').items()})
