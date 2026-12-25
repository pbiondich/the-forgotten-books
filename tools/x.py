# compact: print fn with short lines joined
import sys
L=open('q3.asm').read().split('\n'); st=[i for i,l in enumerate(L) if 'link.w  a6' in l]
for t in sys.argv[1:]:
    t=t.zfill(6); i=max(x for x in st if L[x][:6]<=t); j=min([x for x in st if x>i]+[len(L)])
    tg={l.split('$')[-1].zfill(6) for l in L[i:j] if ' b' in l[7:11]}
    o='== '+L[i][:6]+' '
    for l in L[i:j]:
        a=l[:6]; b=' '.join(l[8:].split()).replace('move.','m.').replace('addq.l #$2, a7','').replace('addq.l #$4, a7','').replace('ext.l d0','').replace('cmpi.w','cmp.w')
        if a in tg: o+='\n'+a[1:]+': '
        if b: o+=b+' | '
    print(o)
