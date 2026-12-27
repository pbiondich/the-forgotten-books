# hand check of the delay: count cycles by address in the original fall, no interrupts
from ff import *
from collections import Counter
import mos6502
y=M(steal=1.0);y.call(0x5000,irqs=False);setb(y.m,[1,0]*16)
n=Counter();cy=Counter();st=y.c.step
def step():
    a=y.c.pc;c=y.c.cycles;st();n[a]+=1;cy[a]+=y.c.cycles-c
y.c.step=step
y.call(0x500F,irqs=False)
g=lambda lo,hi:(sum(v for k,v in n.items() if lo<=k<=hi),sum(v for k,v in cy.items() if lo<=k<=hi))
for nm,lo,hi in(('delay loop 55A3-55A5',0x55A3,0x55A5),('delay rest 559B-55A9',0x559B,0x55A2),('delay end 55A6-55A9',0x55A6,0x55A9),('main 53A7-5444',0x53A7,0x5444),('move 5445-54AB',0x5445,0x54AB),('row 54AC-559A',0x54AC,0x559A)): print(nm,g(lo,hi))
T=sum(cy.values());I=sum(n.values());print('instructions',I,'cycles',T,'per instr',T/I,'NTSC jiffies',T/17045,' PAL timer (16421)',T/16421)
print('if every instruction took 3.5 cycles',I*3.5/17045,' 3.6',I*3.6/17045)
