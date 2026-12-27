def unpack(b):
    n=int.from_bytes(b[32:34],'big')
    if n!=len(b)-34: return None,bytes(b[32:]),0
    m=b[34]; i=35; o=bytearray()
    while i<len(b):
        c=b[i]; i+=1
        if c==0:
            k=int.from_bytes(b[i:i+2],'big'); o+=bytes([b[i+2]])*k if i+2<len(b) else b''; i+=3
        elif c<128: o+=b[i:i+c]; i+=c
        else: o+=bytes([b[i]])*(256-c) if i<len(b) else b''; i+=1
    return m,bytes(o),i-len(b)
def pal(b):
    r=[]
    for k in range(16):
        w=int.from_bytes(b[2*k:2*k+2],'big'); r.append(tuple(((w>>s)&7)*255//7 for s in(8,4,0)))
    return r
