from ff import *
for st_,cost in((1.0,0),(1.0,400),(1.067,900),(1.10,2000),(1.12,2500)):
    y=M(steal=st_);y.irqcost=cost;y.call(0x5000,irqs=False);y.call(0x5003,250);setb(y.m,[1,0]*16);t0=y.time();j0=y.jif;y.watch=True;y.call(0x500F)
    r=[(a[0]-j0) for a in y.reads if a[1] in A]
    print('VIC steal',st_,'interrupt cost',cost,'-> interrupts served at the reads',r[:7]+r[-1:],'end',y.jif-j0,'wall jiffies',round((y.time()-t0)/NTSC,1))
