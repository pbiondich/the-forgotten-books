// Flip-Flop from 16F and 171. Bumper reads in served interrupts measured on the original code.
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
static uint64_t s=88172645463325252ULL;static double U(){s^=s<<13;s^=s>>7;s^=s<<17;return (s>>11)*(1.0/9007199254740992.0);}
static int RI(int n){return (int)(U()*n);}
static int R[9]={12,39,66,93,120,147,174,201,224};
static int ROW[8]={0,1,3,6,10,15,21,26};
static int BK[12]={6,5,4,3,2,1,1,2,3,4,5,6};
static int pay[7]={0,1,1,2,2,5,5};
// original generator, carry-in 0
static int G=0;static uint8_t gv=77,ga=0,gc=10;
static int gen(){unsigned a=(gv<<1)&255;int c;a^=gv;c=a&1;a=(a>>1)|((gv>>7)<<7);ga++;unsigned t=a+ga+c;int ov=(~(a^ga)&(a^t)&0x80)!=0;a=t&255;c=t>>8;gv=a;if(ov)ga++;gc--;if(!gc){ga+=5+c;gc=12;}return a;}
static int snd=1;
static int bump(){if(G){int a=gen()&31;if(snd)gen();return a;}return RI(32);}
static int land(uint8_t*b,int*col){int c=0;for(int r=0;r<6;r++)c+=b[ROW[r]+c];int y=c==0?1:c==6?0:b[20+c];int k=c+y-1;int z=b[26+k];*col=z;return BK[2*k+z];}
typedef struct{uint8_t b[32];int ph,S;}B;
static void tick(B*x){if(++x->ph>x->S){x->ph=0;x->b[bump()]^=1;}}
static int fall(B*x,int*col){int t=0,c=0,y;for(int r=0;r<8;r++){while(t<R[r]){tick(x);t++;}
  if(r<6)c+=x->b[ROW[r]+c];else if(r==6){y=c==0?1:c==6?0:x->b[20+c];c=c+y-1;}else y=x->b[26+c];}
  while(t<R[8]){tick(x);t++;}*col=y;return BK[2*c+y];}
static void scramble(B*x){int S=x->S;x->S=2;for(int i=0;i<100;i++)tick(x);x->S=S;}
static int SP[9]={70,70,52,46,40,38,36,34,31};
// human: reads row r at time -D+D*(r+1)/8 before release, misreads a bumper with prob e
static int human(B*x,int D,double e){int c=0,y=0,t=0;for(int r=0;r<8;r++){int T=D*(r+1)/8;while(t<T){tick(x);t++;}int i=r<6?ROW[r]+c:r==6?20+c:26+c;
  int v; if(r==6&&c==0)v=1;else if(r==6&&c==6)v=0;else{v=x->b[i];if(U()<e)v^=1;}
  if(r<6)c+=v;else if(r==6)c=c+v-1;else y=v;}return BK[2*c+y];}
static int best(B*x,int n,double*ev){int h[7]={0};for(int i=0;i<n;i++){B z=*x;int c;if(G){fprintf(stderr,"no");exit(1);}h[fall(&z,&c)]++;}
  int bb=1;double be=-9;for(int k=1;k<7;k++){double p=(double)h[k]/n,e=p*pay[k]*1.25-(1-p);if(e>be){be=e;bb=k;}}*ev=be;return bb;}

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
