"""Build the dungeons' pictures and data from the original disk files.
Usage: python3 tools/dungeon.py <GAMEDATA dir>
Writes web/art/dungeon-foes.png (16 monsters), dungeon-stone.png (wall, door, floor, roof) and src/dungeon-data.ts.
The .OUT files are plain lists of pictures: rows-1 (2 bytes), width in bytes (1), 0, then ST interleaved words."""
import sys,os,json
from edited import edited
import numpy as np
from PIL import Image
G=sys.argv[1]; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAL=[0x000,0x000,0x041,0x252,0x511,0x731,0x743,0x763,0x025,0x047,0x121,0x233,0x343,0x344,0x455,0x777] # the program's own dungeon palette
RGB=[tuple(((v>>s)&7)*255//7 for s in(8,4,0)) for v in PAL]
def parse(f):
    b=open(os.path.join(G,f),'rb').read(); i=0; out=[]
    while i+4<=len(b):
        h=int.from_bytes(b[i:i+2],'big')+1; w=b[i+2]; n=h*w*4
        if h>200 or w==0 or w>40 or i+4+n>len(b): break
        d=b[i+4:i+4+n]; a=np.zeros((h,w*8,4),np.uint8)
        for y in range(h):
            for g in range(w//2):
                r=d[y*w*4+g*8:y*w*4+g*8+8]; p=[int.from_bytes(r[q*2:q*2+2],'big') for q in range(4)]
                for x in range(16):
                    c=sum(((p[q]>>(15-x))&1)<<q for q in range(4)); a[y,g*16+x]=(*RGB[c],0 if c==0 else 255)
        out.append(a); i+=4+n
    return out
def scale3(a):
    """Scale3x: enlarge pixel art and keep its edges clean."""
    h,w=a.shape[:2]; key=(a.astype(np.uint32)*np.array([1,256,65536,16777216],np.uint32)).sum(2,dtype=np.uint32); P=np.pad(key,1,mode='edge'); o=np.zeros((h*3,w*3),np.uint32)
    A,B,C=P[:-2,:-2],P[:-2,1:-1],P[:-2,2:]; D,E,F=P[1:-1,:-2],P[1:-1,1:-1],P[1:-1,2:]; Gg,H,I=P[2:,:-2],P[2:,1:-1],P[2:,2:]
    ok=(B!=H)&(D!=F); W=np.where
    o[0::3,0::3]=W(ok&(D==B),D,E); o[0::3,1::3]=W(ok&(((D==B)&(E!=C))|((B==F)&(E!=A))),B,E); o[0::3,2::3]=W(ok&(B==F),F,E)
    o[1::3,0::3]=W(ok&(((D==B)&(E!=Gg))|((D==H)&(E!=A))),D,E); o[1::3,1::3]=E; o[1::3,2::3]=W(ok&(((B==F)&(E!=I))|((H==F)&(E!=C))),F,E)
    o[2::3,0::3]=W(ok&(D==H),D,E); o[2::3,1::3]=W(ok&(((D==H)&(E!=I))|((H==F)&(E!=Gg))),H,E); o[2::3,2::3]=W(ok&(H==F),F,E)
    return np.stack([(o>>s)&255 for s in(0,8,16,24)],2).astype(np.uint8)
def blur(x,n=1):
    for _ in range(n):
        for ax in(0,1): x=(np.roll(x,1,ax)+2*x+np.roll(x,-1,ax))/4
    return x
def shade(a):
    """Give the enlarged figure in-between tones and a rounder body, lit from the upper left."""
    al=(a[...,3]>0).astype(float); c=a[...,:3].astype(float); m=al[...,None]
    soft=blur(c*m,2)/np.maximum(blur(m,2),1e-3); lum=c.sum(2)/765; ink=(lum<.05)&(al>0)          # keep black outlines black
    out=np.where(ink[...,None],c*.0+np.array([14,8,16]),c*.45+soft*.55)
    depth=blur(al,14)*al; gy,gx=np.gradient(blur(depth,2)); n=np.clip((-gx*.7-gy)*-9,-.32,.32)       # rounder towards the edges
    grain=(np.indices(al.shape).sum(0)%2-.5)*.03
    k=1+np.where(ink,0,-n+grain); out=np.clip(out*k[...,None],0,255)
    out=np.round(out/9)*9
    return np.dstack([np.clip(out,0,255),al*255]).astype(np.uint8)
foes=[a for f in('MON0.OUT','MON1.OUT') for a in parse(f)[3::4]]
W,H=64*3,56*3; sheet=np.zeros((H*4,W*4,4),np.uint8)
def grounded(a): # the original draws a black shadow in the art; drop none of it, but stand the figure on the last row
    r=np.where(a[...,3].any(1))[0]; return np.roll(a,55-r[-1],0)
for i,a in enumerate(foes):
    a=grounded(a); s=shade(np.pad(scale3(a),0)); sheet[(i//4)*H:(i//4+1)*H,(i%4)*W:(i%4+1)*W]=s
Image.fromarray(sheet).save(os.path.join(ROOT,'web/art/dungeon-foes.png'),optimize=True)
L=parse('WALLS_L.OUT'); wall,door=L[9][:55,:56,:3],L[20][:55,:56,:3]
def stone(a):
    b=scale3(np.dstack([a,np.full(a.shape[:2],255,np.uint8)]))[...,:3].astype(float); s=blur(b,1); return np.round(np.minimum(b*.5+s*.5,190)*.86/8)*8
rng=np.random.default_rng(7)
def cobbles(n,count,lo,hi,squash=1.): # rounded stones that join up at the edges; invented, in the wall's own greys
    pts=rng.random((count,2))*n; tone=rng.random(count); y,x=np.mgrid[0:n,0:n]; d1=np.full((n,n),1e9); d2=d1.copy(); who=np.zeros((n,n),int)
    for i,(px,py) in enumerate(pts):
        dx=np.abs(x-px); dx=np.minimum(dx,n-dx); dy=np.abs(y-py); dy=np.minimum(dy,n-dy); d=np.hypot(dx,dy*squash); near=d<d1; d2=np.where(near,d1,np.minimum(d2,d)); who=np.where(near,i,who); d1=np.minimum(d1,d)
    e=np.clip((d2-d1)/7,0,1); t=(.35+.4*tone[who])*(.25+.75*e)+(rng.random((n,n))-.5)*.09+np.clip((np.roll(e,1,0)-e)*-.8,-.2,.2)
    ramp=np.array([lo,[(a+b)/2 for a,b in zip(lo,hi)],hi],float); q=np.clip(np.round(t*7)/7,0,1)[...,None]*2; i=np.minimum(q.astype(int),1); f=q-i; i=i[...,0]
    return ramp[i]*(1-f)+ramp[i+1]*f
n=168; atlas=np.zeros((n,n*4,3)); pad=lambda a: np.asarray(Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((n,n),0),float)
atlas[:,:n]=pad(stone(wall)); atlas[:,n:2*n]=pad(stone(door)); atlas[:,2*n:3*n]=cobbles(n,46,(26,34,34),(150,164,158)); atlas[:,3*n:]=cobbles(n,18,(20,24,28),(104,112,116))
Image.fromarray(np.clip(atlas,0,255).astype(np.uint8)).save(os.path.join(ROOT,'web/art/dungeon-stone.png'),optimize=True)

P=lambda k: json.load(open(os.path.join(ROOT,'data/places',k+'.json')))
mazes={n:[dict(walls=l['walls'],cells=l['cells']) for l in P(f'dungeon-{n}')['levels']] for n in(26,27)}
names=['Shape Shifter','Hell Hulk','Soul Seeker','Warlock','Winsel','Thunder Lizard','Mindless Drone','Zabor','Rotan Knight','Mind Zap','Disembowler','Death Wraith','Shredder Serpent','A Vision','A Squealer','Churl Ogre']
data=dict(mazes=mazes,names=names,strength=[2750,2750,2990,2950,2850,2780,2850,2870,3200,3500,3900,3500,3600,3950,3500,3700],
 skill=[1300,1400,1200,1100,1500,1700,1600,1500,1580,1800,1680,1900,2000,1900,2000,1800],hp=[58,68,75,88,96,79,85],coffins=[t.strip().replace('\r','\n') for t in P('dungeon-coffins')['texts']])
open(os.path.join(ROOT,'src/dungeon-data.ts'),'w').write(edited('dungeon-data', '// Written by tools/dungeon.py from the original disk. Do not edit.\n// walls: north east south west for each square, 0 open 1 wall 2 door. cells: what lies there, as docs/original-endgame.md lists it.\nexport const DUNGEON = '+json.dumps(data,separators=(',',':'))+' as const;\n'))
