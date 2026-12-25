import re
L=open('q2.asm').read().split('\n')
jt={}
for l in L:
    m=re.match(r'([0-9a-f]{6})  jmp     \$([0-9a-f]+)\.l',l)
    if m and int(m[1],16)<0x5b2: jt[int(m[1],16)]=m[2]
out=[]
for l in L:
    m=re.search(r'jsr     \$([0-9a-f]+)\(a5\)',l)
    if m and int(m[1],16) in jt: l=l.replace(m[0],'jsr     F_'+jt[int(m[1],16)])
    l=re.sub(r'jsr     \$([0-9a-f]+)\(pc\)',r'jsr     F_\1',l)
    l=re.sub(r'-?\$[0-9a-f]+(\(a4\).*)   ; (-?\d+)( |$)',lambda m:'['+m[2]+']'+m[1][4:]+' '+m[3],l)
    out.append(l.replace('andi.w  #$ff, ','&ff '))
open('q3.asm','w').write('\n'.join(out))
