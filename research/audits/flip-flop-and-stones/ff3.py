from ff import *
import sys;sys.path.insert(0,'/home/claude/the-forgotten-books/research/tools')
from prng_cycle_analysis import step as ps
R=[12,39,66,93,120,147,174,201,224]
def fast(bits,ph,S,st,snd):
    b=list(bits);t=0;c=0;st=tuple(st)
    def tick():
        nonlocal ph,st
        ph+=1
        if ph>S:
            ph=0;st=ps(st,0);b[st[0]&31]^=1
            if snd: st=ps(st,0)
    y=0
    for r in range(8):
        while t<R[r]: tick();t+=1
        if r<6:c+=b[ROW[r]+c]
        elif r==6:
            y=1 if c==0 else 0 if c==6 else b[20+c];c=c+y-1
        else:y=b[26+c]
    return [6,5,4,3,2,1,1,2,3,4,5,6][2*c+y],y
rr=random.Random(11);ok=n=0;chg=0
for t in range(36):
    y=M();y.call(0x5000,irqs=False)
    y.c.on_write=None
    S=rr.choice([31,34,40,52,70]);ph=rr.randrange(S);bits=[rr.randrange(2) for _ in A];st=[rr.randrange(256),rr.randrange(256),rr.randrange(1,13)]
    y.call(0x500C,1);y.call(0x5003,S);y.idle(3);setb(y.m,bits);y.m[0x96]=ph;y.m[0x393:0x396]=bytes(st)
    # the emulated 0fc0 colour is zero: no effect on bits
    y.call(0x500F);a=(y.out[1],y.out[0]);f=fast(bits,ph,S,st,1);ok+=a==f;n+=1;chg+=model(bits)[:2]!=a
print('original code with its own generator vs my fast model: agree',ok,'of',n,'; landing changed by flips in',chg)
