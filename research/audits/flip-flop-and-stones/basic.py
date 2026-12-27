# Runs the original's own BASIC lines (raw tokens of file 177), with screen and SYS calls ignored and the menu call answered by a player.
import sys,re,math,random
sys.path.insert(0,'/tmp/audit')
from detok import *
R='/home/claude/the-forgotten-books/research/extraction/original-disk/legacy/119_177_0801.bin'
L,_=lines(open(R,'rb').read(),0x801)
def split(s):
    o=[];q=False;c=''
    for ch in s:
        if ch=='"': q=not q
        if ch==':' and not q: o.append(c);c=''
        else: c+=ch
    o.append(c);return o
class End(Exception):pass
def expr(e):
    parts=re.split(r'("[^"]*"?)',e);r=''
    for p in parts:
        if p.startswith('"'): r+=repr(p.strip('"'));continue
        p=p.replace('<>',' != ').replace('>=',' GE ').replace('<=',' LE ')
        p=re.sub(r'(?<![!<>])=(?!=)',' == ',p).replace(' GE ','>=').replace(' LE ','<=').replace('!  ==','!=').replace('! =','!=')
        p=p.replace('^','**')
        p=re.sub(r'(AH%|ST%|B\$|CH\$)\(',lambda m:{'AH%':'AH[','ST%':'ST[','B$':'BS[','CH$':'CHS['}[m[1]]+'(',p)
        r+=p
    # array brackets: close matching
    out='';st=[]
    i=0
    while i<len(r):
        if r[i:i+2]=='[(' : st.append(']');out+='[int(';i+=2;continue
        if r[i]=='(':st.append(')')
        elif r[i]==')':
            k=st.pop();out+=')'+(']' if k==']' else '');i+=1;continue
        out+=r[i];i+=1
    out=re.sub(r'(\d)(AND|OR|NOT)',r'\1 \2',out)
    return out
def cond(e):
    e=expr(e);return e
TOK=re.compile(r"'[^']*'|\d*\.\d+|\d+\.?\d*|[A-Z][A-Z0-9]*[\$%]?|\*\*|[<>!=]=|.")
def norm(e):
    out=[]
    for t in TOK.findall(e):
        if t[0] in "'\"" or not t[0].isalpha(): out.append(t);continue
        # BASIC packs keywords against names: AND / OR inside
        for kw in ('AND','OR'):pass
        out.append(t)
    return ''.join(out)
def tok(raw):
    # walk raw bytes so that AND/OR tokens get spaces and names stay whole
    s='';q=False
    for c in raw:
        if c==34:q=not q
        if c>=128 and not q:
            t=T[c-128];s+=(' '+t.lower()+' ') if t in('AND','OR','THEN','TO','STEP','GOTO','GOSUB') else t
        else: s+=chr(c) if 32<=c<=95 else '~'
    return s
P=[(n,split(re.sub(r'\((SM[<>]\d+)\)',r'(-(\1))',tok(r)))) for n,r,_ in L]
IDX={n:i for i,(n,_) in enumerate(P)}
class Run:
    def __init__(s,rnd,player,trace=None):
        s.v={};s.AH=[0]*200;s.ST=[0]*40;s.BS=['']*20;s.CHS=['']*20;s.rnd=rnd;s.pl=player;s.trace=trace;s.data=[17,0,0,0,0,33,3,0,0,0,50,8,0,0,0,67,17,2,0,0,83,28,5,0,0];s.res=[]
        class NS(dict):
            def __missing__(d,k): return '' if k.endswith('_S') else 0
        s.v=NS();s.v.update(int=int,AH=s.AH,ST=s.ST,BS=s.BS,CHS=s.CHS,INT=math.floor,RND=lambda x:s.rnd(),LEN=len,ABS=abs,SGN=lambda x:(x>0)-(x<0))
        s.cache={}
    def ev(s,e):
        if e not in s.cache:
            x=expr(e);x=re.sub(r'\b([A-Z][A-Z0-9]*)\$',r'\1_S',x);x=re.sub(r'\b([A-Z][A-Z0-9]*)%',r'\1_I',x)
            x=re.sub(r'(?<![A-Z0-9_])0+(\d)',r'\1',x);s.cache[e]=compile(x.strip(),e,'eval')
        return eval(s.cache[e],{'__builtins__':{'int':int}},s.v)
    def let(s,l,val):
        l=l.strip()
        m=re.match(r'(AH%|ST%|B\$|CH\$)\((.*)\)$',l)
        if m:
            a={'AH%':s.AH,'ST%':s.ST,'B$':s.BS,'CH$':s.CHS}[m[1]];a[int(s.ev(m[2]))]=math.floor(val) if m[1][-1]=='%' else val
        else: s.v[l.replace('$','_S').replace('%','_I')]=val
    def go(s,n):
        i=IDX[n];j=0;gs=[];fs=[];steps=0
        while True:
            if j>=len(P[i][1]): i+=1;j=0;continue
            st=P[i][1][j].strip();j+=1
            while True:  # an IF hands its THEN part back here
                m=re.match(r'IF(.*?) (then|goto) ?(.*)$',st+' ')
                if not m: break
                c=s.ev(m[1])
                if not c: j=len(P[i][1]);st='';break
                st=m[3].strip()
                if re.match(r'\d+$',st): st='goto '+st
            if not st: continue
            if st.startswith('goto'):
                n=int(st[4:])
                if n==29000: raise End
                i=IDX[n];j=0;continue
            if st.startswith('gosub'):
                n=int(st[5:])
                if n in(400,1010,9000,8700,24010,7105): continue
                if n==2005: s.res.append(s.v['SE']==2);s.over() ;continue
                gs.append((i,j,len(fs)));i=IDX[n];j=0
                if n==7501 and s.trace is not None: s.pre=(s.v['V5'],s.v['V6'])
                continue
            if st=='RETURN': i,j,k=gs.pop();del fs[k:];continue
            if st.startswith('FOR'):
                m=re.match(r'FOR(\w+)=(.*?) to (.*?)( step (.*))?$',st);a=s.ev(m[2]);b=s.ev(m[3]);s.v[m[1]]=a
                if m[1] in [f[0] for f in fs]: del fs[[f[0] for f in fs].index(m[1]):]
                fs.append((m[1],b,i,j));continue
            if st.startswith('NEXT'):
                n_,b,fi,fj=fs[-1];s.v[n_]+=1
                if s.v[n_]<=b: i,j=fi,fj
                else: fs.pop()
                continue
            if st.startswith('SYS49200'):
                a=[s.ev(x) for x in st[9:].split(',')];s.menu(a);continue
            if re.match(r'(SYS|PRINT|POKE|REM|DATA|ON )',st): continue
            if st.startswith('READ'): s.let(st[4:],s.data.pop(0));continue
            if st.startswith('LOAD'): raise End
            m=re.match(r'([A-Z][A-Z0-9]*[\$%]?(?:\((?:[^()]|\([^()]*\))*\))?)=(.*)$',st)
            if not m: raise Exception((P[i][0],st))
            if m[1]=='A$' and s.trace is not None and P[i][0] in(7920,7930,7940):s.trace.append((1,s.v['V5'],s.v['V6']))
            s.let(m[1],s.ev(m[2]) if m[2] else '')
    def over(s):
        if len(s.res)>=s.want: raise End
    def menu(s,a):
        v=s.v
        if a[0]==5: # bid or challenge
            ch,c,f=s.pl(s);s.mv=(c,f);v['CH']=6 if ch else 5
            if s.trace is not None and ch:s.trace.append((2,0,0))
        elif a[0]>=100 and P is not None:
            if v['V2']<1 and not s.half: ch,c,f=s.pl(s);s.mv=(c,f)
            if not s.half: v['CH']=s.mv[0];s.half=1;assert a[0]-100<=s.mv[0]<a[0]-100+a[1],(a,s.mv,v['V5'],v['V6'])
            else:
                v['CH']=s.mv[1];s.half=0;assert a[0]-100<=s.mv[1]<a[0]-100+a[1],(a,s.mv)
                if s.trace is not None:s.trace.append((2,)+s.mv)
    half=0
