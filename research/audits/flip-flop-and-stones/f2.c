// Flip-Flop from 16F and 171. Bumper reads in served interrupts measured on the original code.
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
static uint64_t s=88172645463325252ULL;static double U(){s^=s<<13;s^=s>>7;s^=s<<17;return (s>>11)*(1.0/9007199254740992.0);}
static int RI(int n){return (int)(U()*n);}
static int R[9]={13,42,71,100,129,158,187,216,240};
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
int main(int ac,char**av){int N=200000;G=ac>1&&atoi(av[1]);
 for(int L=1;L<=8;L++){B x;memset(&x,0,sizeof x);for(int i=0;i<32;i++)x.b[i]=1;x.S=2;x.ph=0;gv=RI(256);ga=0;gc=10;for(int i=0;i<60;i++)tick(&x);x.S=SP[L];
  int win=0;double g=0;int bw[7]={0},bn[7]={0};long hist[13]={0};int hw[4]={0};double hg[4]={0};
  for(int n=0;n<N;n++){if(G&&n%20==0){gv=RI(256);ga=0;gc=10;}
   int bet=RI(2);scramble(&x);int w=60+RI(240);for(int i=0;i<w;i++)tick(&x);
   int c;int rd=land(x.b,&c);int cc;int got=fall(&x,&cc);hist[got*2+cc-1]++;bn[rd]++;if(rd==got){win++;bw[rd]++;g+=pay[rd]*(1+.5*(cc==bet));}else g-=1;for(int i=0;i<60;i++){int S=x.S;x.S=8;tick(&x);x.S=S;}}
  printf("L%d S=%d perfect read, bets what it reads: win %.3f net/ball %+.3f  by bucket read:",L,SP[L],(double)win/N,g/N);for(int k=1;k<7;k++)printf(" %.2f",(double)bw[k]/bn[k]);
  int Ds[4]={60,120,180,240};for(int q=0;q<4;q++){int w=0;double gg=0;for(int n=0;n<N/2;n++){if(G&&n%20==0){gv=RI(256);ga=0;gc=10;}int bet=RI(2);scramble(&x);for(int i=RI(60);i>0;i--)tick(&x);int k=human(&x,Ds[q],q>=2?.03:0.0),c;int got=fall(&x,&c);if(got==k){w++;gg+=pay[k]*(1+.5*(c==bet));}else gg-=1;}printf(" | D%ds %.3f %+.3f",Ds[q]/60,2.0*w/N,2*gg/N);}
  if(!G){double g2=0;int w2=0,M=6000,dif=0;for(int n=0;n<M;n++){int bet=RI(2);scramble(&x);for(int i=RI(200);i>0;i--)tick(&x);double e;int k=best(&x,300,&e),c;int r=land(x.b,&c);dif+=k!=r;int got=fall(&x,&c);if(got==k){w2++;g2+=pay[k]*(1+.5*(c==bet));}else g2-=1;}printf(" | best-EV bucket: win %.3f net %+.3f (differs from read %.2f)",(double)w2/M,g2/M,(double)dif/M);}
  printf("\n   where balls fell, 1w..6r /256:");for(int i=1;i<13;i++)printf(" %.1f",hist[i+0]*256.0/N);printf("\n");}
 // blind
 for(int k=1;k<7;k++){double p[7]={0,70/256.,70/256.,42/256.,42/256.,16/256.,16/256.};printf("blind %d: win %.4f net %+.4f\n",k,p[k],p[k]*pay[k]*1.25-(1-p[k]));}
}
