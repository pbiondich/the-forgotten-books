import re
s=open('/tmp/audit/flip.c').read()
i=s.index('int main(')
s=s[:i]+r'''
int main(){ // whole sittings with the BASIC's bookkeeping
 int TMs[5]={0,500,1000,1500,2000};const char*nm[5]={"perfect","reads in 2 s, 3% slips a row","reads in 4 s, 3% slips a row","blind 1","blind 5"};
 for(int pl=0;pl<5;pl++)for(int ti=0;ti<5;ti+=(pl==0?1:4))for(int gi=0;gi<2;gi++){
  int gold0=gi?1000:200;double lim=800+TMs[ti];if(lim>2500)lim=2500;
  int M=4000;double tot=0,balls=0,bust=0,closed=0,mx=0;double sitavg[7]={0},lvl[7]={0};
  for(int m=0;m<M;m++){long s14=99,s15=99;int N=1;
   for(int sit=0;sit<6;sit++){double GD=gold0,S2=GD,S9=0;int nb=0;B x;memset(&x,0,sizeof x);for(int i=0;i<32;i++)x.b[i]=1;x.S=2;for(int i=0;i<20;i++)tick(&x);
    #define LEV {if((double)s14/s15>1.4){s14=s15=99;N=N+1-(N>7);}if((double)s14/s15<.94){s14=s15=99;N=N-1+(N<2);}x.S=SP[N];}
    LEV
    while(nb<60){if(S9>400){S9=1;LEV}
      double S3=GD<500?(int)GD:500;if(S3<1){break;}
      int bet=RI(2);scramble(&x);for(int i=RI(200);i>0;i--)tick(&x);int c,k;
      if(pl==0)k=land(x.b,&c);else if(pl==1)k=human(&x,120,.03);else if(pl==2)k=human(&x,240,.03);else k=pl==3?1:5;
      int got=fall(&x,&c);nb++;
      if(got==k){int SF=S3*pay[k],SA=c==bet?SF/2:0;GD+=SF+SA;S9+=SF+SA;s14=s14+(SF+SA)/9.0;if(s14>28000){s14=99+SF/9;s15=99;}}
      else{GD-=S3;S9-=S3;s15=s15+S3/9;if(s15>30000){s14=99;s15=99+S3/9;}}
      if(GD-S2>=lim){if(sit==0)closed++;break;}}
    sitavg[sit]+=GD-S2;lvl[sit]+=N;if(sit==0){tot+=GD-S2;balls+=nb;bust+=GD<1;if(GD-S2>mx)mx=GD-S2;}}}
  printf("%-30s day %4d purse %4d limit %4.0f: first sitting avg %+.0f, balls %.1f, closed %.0f%%, broke %.0f%%, largest %.0f | avg takings / level at end by sitting:",nm[pl],TMs[ti],gold0,lim,tot/M,balls/M,100*closed/M,100*bust/M,mx);
  for(int q=0;q<6;q++)printf(" %+.0f/%.1f",sitavg[q]/M,lvl[q]/M);printf("\n");}
}
'''
open('/tmp/audit/sit.c','w').write(s)
