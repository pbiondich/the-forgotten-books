from ff import *
print([hex(a) for a in A])
x=M();x.call(0x5000,irqs=False);print('after draw, bumper chars',set(x.m[a] for a in A),set(x.m[a+1] for a in A))
# 1. every direction-per-row state plus random boards on the real code
from collections import Counter
bad=0;C=Counter();n=0
for v in range(256):
    bits=[0]*32
    for r in range(8):
        for i in range(ROW[r],(ROW+[32])[r+1]): bits[i]=v>>r&1
    y=M();y.c.hooks[0x559D]=lambda c:None;y.call(0x5000,irqs=False);setb(y.m,bits);y.call(0x500F,irqs=False)
    a=(y.out[1],y.out[0]);b=model(bits)[:2];bad+=a!=b;n+=1;C[a]+=1
print('row-state runs',n,'disagree with my model',bad);print(sorted(C.items()))
rr=random.Random(5)
bad=0
for t in range(150):
    bits=[rr.randrange(2) for _ in A];y=M();y.c.hooks[0x559D]=lambda c:None;y.call(0x5000,irqs=False);setb(y.m,bits);y.call(0x500F,irqs=False)
    bad+=(y.out[1],y.out[0])!=model(bits)[:2]
print('random boards 150 disagree',bad)
# timing with interrupts
y=M();y.call(0x5000,irqs=False);y.call(0x5003,250);setb(y.m,[1,0]*16);t0=y.time();j0=y.jif;y.watch=True;y.call(0x500F);print('fall jiffies wall',(y.time()-t0)/NTSC,'irqs served',y.jif-j0,'reads',[(r[0]-j0,round((r[3]-t0)/NTSC,1),A.index(r[1])) for r in y.reads if r[1] in A])
