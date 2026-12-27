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

int main(){int N=200000;for(int L=1;L<=8;L++){ // waits for a line to an outer bucket, up to the house's own limit less half a second; lets go 'late' jiffies after seeing it
  int W=(int)((8-(L<3?1:L<6?2:3))*(14.5+(29-L)*1.8))-30;printf("L%d window %d:",L,W+30);
  for(int late=0;late<=60;late+=30){B x;memset(&x,0,sizeof x);for(int i=0;i<32;i++)x.b[i]=1;x.S=2;for(int i=0;i<60;i++)tick(&x);x.S=SP[L];int w=0;double g=0;int out=0;
   for(int n=0;n<N;n++){int bet=RI(2);scramble(&x);for(int i=RI(20);i>0;i--)tick(&x);int k,c;for(int t=0;;t++){k=land(x.b,&c);if(k>4||t>W-late-20)break;tick(&x);}out+=k>4;for(int i=0;i<late;i++)tick(&x);int got=fall(&x,&c);if(got==k){w++;g+=pay[k]*(1+.5*(c==bet));}else g-=1;for(int i=0;i<60;i++){int S=x.S;x.S=8;tick(&x);x.S=S;}}
   printf("  late %d: outer %.2f win %.3f net %+.3f",late,(double)out/N,(double)w/N,g/N);}printf("\n");}}
