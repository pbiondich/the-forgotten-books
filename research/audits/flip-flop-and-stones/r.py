from ff import *
for s,c in((1.0,0),(1.12,2500),(1.1,2000)):
    y=M(steal=s);y.irqcost=c;y.call(0x5000,irqs=False);y.call(0x5003,250);setb(y.m,[1,0]*16);j=y.jif;y.watch=True;y.call(0x500F)
    print(s,c,[a[0]-j for a in y.reads if a[1] in A])
