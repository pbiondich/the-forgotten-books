"""Starting pictures for the last eleven creatures of the second land: approved figures in the grid of each sheet."""
s=open('sources/art/cast/make-starting-pictures.py').read().split("C=lambda")[0]; exec(s)
from PIL import ImageDraw
C=lambda *a:[(n,i) for n,i in a]+[(n,i+4) for n,i in a]; B='/tmp/w/b3/questron-realm-creatures/'
P={'31-creatures-realm-a':(4,2,C((4,2),(5,1),(9,1),(5,3)),(32,33,34,35)),
'32-creatures-realm-b':(4,2,C((10,3),(9,2),(8,1),(4,3)),(36,37,38,39)),
'33-creatures-realm-c':(3,2,None,(40,41,42))}
isle=Image.open('/tmp/w/repo/web/art/isle.png').convert('RGBA')
for k,(c,r,l,ms) in P.items():
    if l is None: l=[(4,2),(5,3),(10,0),(4,6),(5,7),(10,4)]
    if c==3:
        _h=height
        def height(cols,rows,cells,q): a=[get(*cells[j])[0].shape for j in (q%3,q%3+3)]; return min(380/a[0][0],480/max(z[1] for z in a),490/max(z[0] for z in a))
    sheet(B+'start-from/'+k+'.png',c,r,l)
    O=Image.new('RGB',(c*200,400),(255,0,255))
    for i,m in enumerate(ms):
        for p in (0,1): t=m*2+1+p; q=isle.crop((t%16*16,t//16*16,t%16*16+16,t//16*16+16)).resize((160,160),0); O.paste(q,(i*200+20,p*200+20),q)
    O.save(B+'originals/'+k+'.png')
V=Image.new('RGB',(1728,1152+400)); 
for i,k in enumerate(P): V.paste(Image.open(B+'start-from/'+k+'.png').resize((864,576)),(i%2*864,i//2*600))
V.save('/tmp/w/f.png')
