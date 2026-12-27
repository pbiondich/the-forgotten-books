import sys,random,itertools
sys.path.insert(0,'/home/claude/the-forgotten-books/research/tools')
from mos6502 import CPU
R='/home/claude/the-forgotten-books/research/extraction/original-disk/legacy/'
import glob
def mem():
    m=bytearray(65536)
    b=open(R+'113_171_5000.bin','rb').read(); m[0x5000:0x5000+len(b)]=b
    p=open('/home/claude/the-forgotten-books/research/extraction/files/legacy/012_109_033C.bin','rb').read()
    m[0x33c:0x33c+len(p)]=p
    # colour table by character 0FC0: distinct marks for codes
    m[0x314]=0x31;m[0x315]=0xEA
    return m
NTSC=17045
class M:
    def __init__(s,steal=1.067,rng=None):
        s.m=mem();s.arg=0;s.out={};s.reads=[];s.steal=steal;s.jif=0;s.rng=rng
        def c0af(c): c.x=s.arg
        def c066(c): s.out[c.x]=c.y
        h={0xC0AF:c0af,0xC066:c066,0xC01B:s.pr,0xC75F:lambda c:None,0xEA31:s.ea31}
        s.c=CPU(s.m,on_read=s.rd,hooks=h)
        if rng: s.c.hooks[0x3A6]=s.rand
        s.next=NTSC;s.watch=False;s.irqcost=900
    def rand(s,c): c.a=c.nz(s.rng.randrange(256))
    def pr(s,c):  # inline string after JSR, zero-terminated: skip it
        lo=c.pull();hi=c.pull();a=(hi<<8|lo)+1
        while s.m[a]: a+=1
        c.push(a>>8);c.push(a&255)
    def ea31(s,c):
        # stock handler: jiffy, keys (cost), restore, RTI. The hook's own rts is undone below.
        s.jif+=1;s.m[0xA2]=(s.m[0xA2]+1)&255
        s.m[0xA2]
        c.cycles+=s.irqcost
        c.y=c.pull();c.x=c.pull();c.a=c.pull();c.p=c.pull()|0x20
        lo=c.pull();hi=c.pull();pc=(hi<<8|lo)
        r=(pc-1)&0xffff;c.push(r>>8);c.push(r&255)
    def rd(s,c,a):
        if s.watch and 0x54AC<=c.pc<=0x5550 and 0x43F<=a<=0x67D: s.reads.append((s.jif,a,s.m[a]&1,s.time()))
        return None
    def time(s): return s.c.cycles*s.steal
    def irq(s):
        c=s.c
        c.push(c.pc>>8);c.push(c.pc&255);c.push(c.p&~0x10&255);c.p|=4
        c.push(c.a);c.push(c.x);c.push(c.y);c.cycles+=36
        c.pc=s.m[0x314]|s.m[0x315]<<8
    def pump(s,until=None):
        c=s.c
        if s.time()>=s.next:
            s.pend=True
            while s.next<=s.time(): s.next+=NTSC
        if s.pend and not c.p&4: s.pend=False;s.irq()
    pend=False
    def call(s,a,arg=0,irqs=True):
        c=s.c;s.arg=arg;c.pc=a;b=c.sp;c.p&=~4&255
        c.push(255);c.push(255)
        while c.pc!=0 or c.sp!=b:
            if irqs:s.pump()
            c.step()
    def idle(s,j):
        # sit in an endless loop for j jiffies
        s.m[0x9000:0x9003]=b'\x4c\x00\x90';s.c.pc=0x9000;t=s.time()+j*NTSC
        s.c.p&=~4&255
        while s.time()<t or s.c.pc!=0x9000: s.pump();s.c.step()
A=[]
_m=mem()
for i in range(32): A.append(_m[0x5112+2*i]|_m[0x5113+2*i]<<8)
ROW=[0,1,3,6,10,15,21,26]
def setb(m,bits):
    for i,b in enumerate(bits): m[A[i]+1]=0x7E|b
    for i,b in enumerate(bits): m[A[i]]=0x58|b
    return
    for i,b in enumerate(bits): m[A[i]]=m[A[i]+1]=0x58|b
def getb(m): return [m[a]&1 for a in A]
def model(bits):
    c=0;path=[]
    for r in range(6):
        i=ROW[r]+c;path.append(i);c+=bits[i]
    if c==0:y=1
    elif c==6:y=0
    else: i=20+c;path.append(i);y=bits[i]
    k=c+y-1;i=26+k;path.append(i);y2=bits[i]
    sl=2*k+y2
    return [6,5,4,3,2,1,1,2,3,4,5,6][sl],y2,path
