import sys,struct,re
from capstone import *
b=open('q2.prg','rb').read(); T,D,B=struct.unpack('>III',b[2:14]); img=b[28:28+T+D]
def cs(a):
    if not 0<=a<len(img): return None
    e=img.find(b'\0',a)
    s=img[a:e]
    if len(s)>=3 and all(32<=c<127 or c in(10,13,9) for c in s): return s.decode()
    return None
md=Cs(CS_ARCH_M68K,CS_MODE_BIG_ENDIAN|CS_MODE_M68K_000)
A4=int(sys.argv[1],0) if len(sys.argv)>1 else None
o=open('q2.asm','w'); a=0
while a<T:
    n=0
    for i in md.disasm(img[a:T],a):
        t=f'{i.address:06x}  {i.mnemonic:8}{i.op_str}'
        c=[]
        if A4:
            for m in re.finditer(r'(-?)\$([0-9a-f]+)\(a4\)',i.op_str):
                off=int(m[2],16)*(-1 if m[1] else 1); 
                if off>=0x8000: off-=0x10000
                ad=A4+off; s=cs(ad) if off>=0 else None; c.append(f'{off}'+(f' "{s[:60]}"' if s else ''))
        for m in re.finditer(r'(?<!#)\$([0-9a-f]+)(?:\.l|\(pc\))',i.op_str):
            s=cs(int(m[1],16)); 
            if s: c.append(repr(s[:70]))
        o.write(t+('   ; '+' '.join(c) if c else '')+'\n'); a=i.address+i.size; n+=1
    if a<T: o.write(f'{a:06x}  dc.w    ${img[a]*256+img[a+1]:04x}\n'); a+=2
