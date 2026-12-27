import sys;sys.path.insert(0,'/tmp/audit')
from detok import *
import re,json
B='/home/claude/the-forgotten-books/books/legacy/data/listings/'
for f,l,b in(('105_16F_3C01','16F-flip-flop',0x3c01),('113_177_3C01','177-stones',0x3c01)):
    L,_=lines(open('files/legacy/%s.bin'%f,'rb').read(),b);mine={n:det(r) for n,r,_ in L}
    n=lambda s:re.sub(r'\{[^}]*\}','',re.sub(r'\s','',s)).upper()
    th={}
    for x in open(B+l+'.bas',encoding='utf8'):
        m=re.match(r'\s*(\d+)\s(.*)',x.rstrip('\n'))
        if m: th[int(m[1])]=m[2]
    print(l,len(mine),len(th),[(k,mine[k][:90],th.get(k,'')[:90]) for k in mine if n(mine[k])!=n(th.get(k,''))][:6])
