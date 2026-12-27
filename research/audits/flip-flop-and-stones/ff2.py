from ff import *
from collections import Counter
y=M(steal=1.0);y.call(0x5000,irqs=False);setb(y.m,[1,0]*16);y.watch=True
cnt=Counter();st=y.c.step
def step():
    a=y.c.pc;c=y.c.cycles;st();cnt[a]+=1
y.c.step=step
c0=y.c.cycles;y.call(0x500F,irqs=False)
print('cycles total',y.c.cycles-c0,'=',(y.c.cycles-c0)/NTSC,'jiffies'); 
rd=[(round((r[3]-c0)/NTSC,1),A.index(r[1])) for r in y.reads if r[1] in A];print(rd)
print('steps at 53D0',cnt[0x53D0],'inner dex',cnt[0x55A3])
print(open('/home/claude/the-forgotten-books/research/extraction/original-disk/legacy/113_171_5000.bin','rb').read()[0x59b:0x5aa].hex())
