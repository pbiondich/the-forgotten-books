from basic import *
from math import comb
def pat(n,k): return sum(comb(n,i)*(1/6)**i*(5/6)**(n-i) for i in range(max(k,0),n+1)) if k<=n else 0
PT={(n,k):pat(n,k) for n in range(6) for k in range(-9,12)}
def honest(s):
    v=s.v;n=s.AH[36];q=s.AH[37];own=[0]*7
    for J in range(q): own[s.AH[25+J*2+2]]+=1
    T=min(9,n+q);b=-1;m=(0,0);V5=v['V5'];V6=v['V6']
    for C in range(1,T+1):
        for F in range(1,7):
            if v['V2']<1 or C>V5 or (C==V5 and F>V6):
                p=PT[n,C-own[F]]
                if p>b+1e-12:b=p;m=(C,F)
    if v['V2']<1:return 0,*m
    return (b<0 or 1-PT[n,int(V5)-own[int(V6)]]>b+1e-12),*m
def wild(s):
    v=s.v;T=min(9,s.AH[36]+s.AH[37]);V5=int(v['V5']);V6=int(v['V6'])
    o=sum(s.AH[25+J*2+2]*7**J for J in range(s.AH[37]));h=(o*31+V5*101+V6*17+v['V2']*7)
    b=[(C,F) for C in range(1,T+1) for F in range(1,7) if v['V2']<1 or C>V5 or (C==V5 and F>V6)]
    if not b: return True,0,0
    lim=min(len(b),9 if v['V2']>0 else 14);m=b[h%lim]
    return (v['V2']>0 and h%5==0),*m
if __name__=='__main__':
    if len(sys.argv)>4: honest=wild
    want=int(sys.argv[1]);out=open(sys.argv[2],'w')
    st=[random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 3).getrandbits(48)]
    def rnd():
        st[0]=(st[0]*25214903917+11)&(2**48-1);return st[0]/2**48
    print(st[0])
    tr=[];r=Run(rnd,honest,tr);r.want=want;r.v['GD']=1e9;r.v['SM']=15;r.v['V1']=17
    try:r.go(108)
    except End:pass
    print('matches',len(r.res),'player won',sum(r.res),'SM',r.v['SM'],'nerve',r.ST[33],'moves',len(tr))
    for t in tr: out.write('%d %d %d\n'%tuple(int(x) for x in t))
