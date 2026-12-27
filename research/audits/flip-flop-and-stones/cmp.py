import sys;sys.path.insert(0,'/tmp/audit')
from detok import *
for c,d in(('files/legacy/105_16F_3C01.bin','original-disk/legacy/111_16F_0801.bin'),('files/legacy/113_177_3C01.bin','original-disk/legacy/119_177_0801.bin')):
    a=open(c,'rb').read();b=open(d,'rb').read()
    A,p=lines(a,0x3c01);B,q=lines(b,0x801)
    links=set()
    off=0
    for n,r,_ in A: links|={off,off+1};off+=5+len(r)
    df=[i for i in range(min(len(a),len(b))) if a[i]!=b[i]]
    print(c,len(a),len(b),'differing bytes',len(df),'outside link bytes',[i for i in df if i not in links],'text equal',[(x[0],x[1]) for x in A]==[(x[0],x[1]) for x in B],'link faults',[x[0] for x in A if x[2]],[x[0] for x in B if x[2]], 'tail',a[p:].hex(),b[q:].hex())
print('171 equal',open('files/legacy/107_171_5000.bin','rb').read()==open('original-disk/legacy/113_171_5000.bin','rb').read())
