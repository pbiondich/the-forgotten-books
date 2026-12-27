import sys
T="END FOR NEXT DATA INPUT# INPUT DIM READ LET GOTO RUN IF RESTORE GOSUB RETURN REM STOP ON WAIT LOAD SAVE VERIFY DEF POKE PRINT# PRINT CONT LIST CLR CMD SYS OPEN CLOSE GET NEW TAB( TO FN SPC( THEN NOT STEP + - * / ^ AND OR > = < SGN INT ABS USR FRE POS SQR RND LOG EXP COS SIN TAN ATN PEEK LEN STR$ VAL ASC CHR$ LEFT$ RIGHT$ MID$ GO".split()
def lines(b,base):
    p=0;out=[]
    while p+4<=len(b):
        link=b[p]|b[p+1]<<8
        if link==0: break
        n=b[p+2]|b[p+3]<<8;q=p+4;e=b.index(0,q)
        out.append((n,bytes(b[q:e]),link-base-(e+1)));p=e+1
    return out,p
def det(raw):
    s='';quo=False;rem=False
    for c in raw:
        if c==34: quo=not quo
        if c>=128 and not quo and not rem:
            s+=T[c-128] if c-128<len(T) else ('{pi}' if c==255 else '{%02X}'%c)
            if c==0x8f: rem=True
        elif 32<=c<=95: s+=chr(c)
        else: s+='{%02X}'%c
    return s
if __name__=='__main__':
    b=open(sys.argv[1],'rb').read();L,p=lines(b,int(sys.argv[2],16))
    bad=[(n,d) for n,_,d in L if d]
    for n,r,_ in L: print(n,det(r))
    print('## lines',len(L),'end at',p,'of',len(b),'bad links',bad[:5],len(bad),file=sys.stderr)
