import cross,basic,random
from basic import *
st=[random.Random(3).getrandbits(48)]
def rnd():
    st[0]=(st[0]*25214903917+11)&(2**48-1);return st[0]/2**48
tr=[];r=Run(rnd,cross.honest,tr);r.want=100;r.v['GD']=1e9;r.v['SM']=15;r.v['V1']=17
oe=r.ev
def ev(e):
    x=oe(e)
    if len(tr)==2642: print(e,'=>',x)
    return x
r.ev=ev
try:r.go(108)
except End:pass
