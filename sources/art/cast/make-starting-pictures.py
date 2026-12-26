"""Starting pictures for pack 2: approved figures laid out in the grid of each sheet."""
import sys; sys.path.insert(0,'/tmp/w/repo/tools')
import numpy as np, os
from PIL import Image
from intake import cut,shrink,settle
import density, sheets
R='sources/art/returns/'; KEY=(255,0,255)
names={2:'02-townsfolk',3:'03-creatures-a',4:'04-creatures-b',5:'05-creatures-c',6:'06-creatures-d',7:'07-creatures-e',8:'08-creatures-f',9:'09-creatures-g',10:'10-creatures-h',17:'17-portraits-main'}
S={}
def get(n,i):
    if n not in S:
        f=R+names[n]; im=Image.open(f+('.jpg' if os.path.exists(f+'.jpg') else '.png')).convert('RGB')
        if n==17: import cast; S[n]=([p for p in cast.busts(im,3,2)],1)
        else: S[n]=(cut(im,names[n]),density.density(im)[0]*im.width/1728)
    g,b=S[n]; return g[i],b
def tidy(p):
    p=p.copy(); c=p[...,:3].astype(int); on=p[...,3]>0
    # the pink rim goes
    pink=(np.minimum(c[...,0],c[...,2])-c[...,1]>70)&(abs(c[...,0]-c[...,2])<90)&(c[...,0]>70); p[pink&on]=0; return p
def height(cols,rows,cells,k): # one size for both poses of a creature
    same=[j for j in range(len(cells)) if cols==4 and j%4==k%4] or [k]
    a=[get(*cells[j])[0].shape for j in same]; top=400 if cols==3 else 370
    return min(top/a[0][0],(1728//cols-44)/max(q[1] for q in a),(576-80)/max(q[0] for q in a))
def sheet(out,cols,rows,cells):
    W=Image.new('RGB',(1728,1152),KEY); cw,ch=1728//cols,1152//rows
    for k,(n,i) in enumerate(cells):
        p,b=get(n,i); p=tidy(p) if n!=17 else p;  f=height(cols,rows,cells,k) if n!=17 else .97; q=Image.fromarray(p).resize((round(p.shape[1]*f),round(p.shape[0]*f)),Image.NEAREST)
        if n==7: # drawn finer than the rest: brought to the size it has in the game
            z=5; a={0:shrink(p,f/z)}; settle(a,40); q=Image.fromarray(a[0]); q=q.resize((q.width*z,q.height*z),Image.NEAREST)
        W.paste(q,(k%cols*cw+(cw-q.width)//2,k//cols*ch+ch-45-q.height),q)
    W.save(out,optimize=True); return W
C=lambda *a:[(n,i) for n,i in a]+[(n,i+4) for n,i in a]
mage=(2,2);folk=(2,3)
P={
'19-portraits-others':(3,2,[(17,3),(17,0),(17,2),(17,2),(17,1),(17,0)]),
'18-figures-others':(3,2,[(2,0),(4,0),(2,1),mage,mage,mage]),
'21-figures-conclave':(3,2,[mage,mage,(3,1),(3,5),(3,6),mage]),
'22-creatures-tomb-a':(4,2,C((9,2),(6,1),(6,2),(5,3))),
'23-creatures-tomb-b':(4,2,C((8,1),(7,2),(10,0),(4,3))),
'24-creatures-dungeon-a':(4,2,C((8,3),(3,3),(7,2),(3,0))),
'25-creatures-dungeon-b':(4,2,C((8,0),(6,0),(3,3),(5,3))),
'26-creatures-dungeon-c':(4,2,C((4,0),(10,0),(7,0),(3,0))),
'27-creatures-dungeon-d':(4,2,[(6,2),folk,(5,3),(3,3),(6,6),(3,4),(5,7),(3,7)]),
}
O='/tmp/w/b2/questron-cast-2/start-from/'; os.makedirs(O,exist_ok=True)
V=Image.new('RGB',(1740,1170))
for i,(k,(c,r,l)) in enumerate(P.items()): V.paste(sheet(O+k+'.png',c,r,l).resize((576,384)),(i%3*580,i//3*390))
V.save('/tmp/w/start.png')
