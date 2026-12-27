#include "st.h"
static double PB[6][12];static double pat(int n,int k){if(k<=0)return 1;if(k>n)return 0;return PB[n][k];}
static void initp(){for(int n=0;n<6;n++)for(int k=0;k<12;k++){double s=0;for(int i=k;i<=n;i++){double c=1;for(int j=0;j<i;j++)c=c*(n-j)/(j+1);s+=c*pow(1/6.,i)*pow(5/6.,n-i);}PB[n][k]=s;}}
static int own(G*g,int f){int s=0;for(int J=1;J<=g->A[S3+2];J++)s+=g->A[S2+(J-1)*2+2]==f;return s;}
// belief: probability that the dealer holds >=k of f, given which faces he has named. w = how much a naming is believed
static double bel(G*g,int f,int k,double w){int n=g->A[S3+1];if(k<=0)return 1;if(k>n)return 0;int m=0;for(int i=0;i<g->hn;i++)if(g->hw[i]==1&&g->hf[i]==f)m++;if(!m)return pat(n,k);
  double t=0,h=0;for(int i=0;i<=n;i++){double p=pat(n,i)-pat(n,i+1);p*=(1+w*i);if(m>1)p*=(1+w*i);t+=p;if(i>=k)h+=p;}return h/t;}
static double Bw=1,Bch=.5,Bbl=0,Bsafe=.5,Blead=0,Bstep=0,Bnam=0;
// 1. reckons with odds only: bids whatever is likeliest, challenges when that is the better chance
static int honest(G*g,int*c,int*f){double b=-1;for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){double p=pat(g->A[S3+1],C-own(g,F));if(p>b){b=p;*c=C;*f=F;}}
  if(g->V2==0)return 0;double q=pat(g->A[S3+1],(int)g->V5-own(g,(int)g->V6));return b<0||1-q>b;}
// 1b. challenges only when the bid is under evens; otherwise bids the highest bid that is still at evens or better, else the likeliest
static int honest2(G*g,int*c,int*f){double b=-1;int hc=0,hf=0;for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){double p=pat(g->A[S3+1],C-own(g,F));if(p>b){b=p;*c=C;*f=F;}if(p>=.5){hc=C;hf=F;}}
  if(hc){*c=hc;*f=hf;}if(g->V2==0)return 0;double q=pat(g->A[S3+1],(int)g->V5-own(g,(int)g->V6));return b<0||q<.5;}
// 2/3. liar's-dice player with parameters
static int liar(G*g,int*c,int*f){int n=g->A[S3+1];double q=g->V2?bel(g,(int)g->V6,(int)g->V5-own(g,(int)g->V6),Bw):1;double best=-9;int any=0;
  for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){any=1;double p=bel(g,F,C-own(g,F),Bw);int d=C*6+F-((int)g->V5*6+(int)g->V6);
    // value: chance it is true, plus a taste for pressing upward (Bstep per rank), for faces the dealer has not named (Bnam), a random bluff nudge
    int dn=0;for(int i=0;i<g->hn;i++)dn|=g->hw[i]==1&&g->hf[i]==F;
    double v=p+Bstep*d*(p>=Bsafe)+(own(g,F)?0:-Blead)+(dn?Bnam:0)+Bbl*U();if(v>best){best=v;*c=C;*f=F;}}
  if(g->V2==0)return 0;if(!any)return 1;double p=bel(g,*f,*c-own(g,*f),Bw);return 1-q>Bch+(1-Bch)*0&&1-q>p*(1)-Bstep;}
static int simple(G*g,int*c,int*f){int n=g->A[S3+1];int nm[7]={0},k=0;for(int i=0;i<g->hn;i++)if(g->hw[i]==1&&!nm[g->hf[i]]&&k<n){nm[g->hf[i]]=1;k++;}
  double b=-1;for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){double p=pat(n-k,C-own(g,F)-nm[F]);if(p>b){b=p;*c=C;*f=F;}}
  if(g->V2==0)return 0;double q=pat(n-k,(int)g->V5-own(g,(int)g->V6)-nm[(int)g->V6]);return b<0||1-q>b;}
// 4. knows the dealer's program: deals him hands that fit his bids, plays each choice out against the real routine
static PL base;static int NS=60;
static int inroll=0;
static int consistent(G*g,G*o){ // replay the dealer's bids with a sampled hand is costly; weight by one replay
  G r=*o;for(int i=0;i<g->hn;i++){if(g->hw[i]==2)pbid(&r,g->hc[i],g->hf[i]);else{if(dealer(&r))return 0;r.V3=1;r.VB=0;if((int)r.V5!=g->hc[i]||(int)r.V6!=g->hf[i])return 0;hist(&r,1);}}return 1;}
static G start0;
static int oracle(G*g,int*c,int*f){ // rollouts
  int cc[64],ff[64],m=0;for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)&&m<14){double p=pat(g->A[S3+1],C-own(g,F));if(p>.02||g->V2==0){if(g->V2==0&&C>4)continue;cc[m]=C;ff[m++]=F;}}
  double w[64]={0},wc=0;int tot=0;
  for(int s=0,tries=0;s<NS&&tries<NS*400;tries++){G o=start0;for(int J=0;J<g->A[S3+1];J++)o.A[S2+J*2+1]=INT(U()*6+1);
    for(int J=0;J<5;J++)o.A[S2+J*2+2]=g->A[S2+J*2+2];
    if(!consistent(g,&o))continue;s++;tot++;
    G t=*g;for(int J=0;J<5;J++)t.A[S2+J*2+1]=o.A[S2+J*2+1];
    if(g->V2)wc+=cnt(&t,(int)t.V6)<t.V5;
    for(int a=0;a<m;a++){G r=t;pbid(&r,cc[a],ff[a]);w[a]+=playfrom(&r,1,base)==1;}}
  if(!tot)return base(g,c,f);int b=-1;for(int a=0;a<m;a++)if(b<0||w[a]>w[b])b=a;if(b<0)return 1;*c=cc[b];*f=ff[b];return g->V2&&wc>=w[b];}
static void run(const char*nm,PL p,int M){rounds=rwon=pch=pchw=dch=dchw=bidsP=0;int w=0;double st=0;
  // sittings of 10 matches from a fresh entry (dealer's nerve back at 50), you start the first; intelligence from 15, 25, 35, 45, 55 taken per match
  double di[7]={0};int SM0[7]={9,15,25,35,45,55,65};int fw=0,fn=0;
  for(int m=0;m<M;m+=10){G g;init910(&g);int V1=0;for(int k=0;k<10;k++){int won=match(&g,&V1,p);w+=won;if(!k){fn++;fw+=won;}for(int q=0;q<7;q++){int S=SM0[q];di[q]+=won?(S<60)+(S<30)+(S<15):-((S>9)+(S>39)+(S>49));}}st+=g.ST33;}
  double P=(double)w/M;printf("%-34s matches won %.1f%% (first of a sitting %.1f%%) rounds won %.1f%%; your challenges right %.0f%% of %.2f a round, his %.0f%% of %.2f; IQ/match from 9,15,25,35,45,55,65:",nm,100*P,100.*fw/fn,100.*rwon/rounds,100.*pchw/(pch+1e-9),(double)pch/rounds,100.*dchw/dch,(double)dch/rounds);for(int q=0;q<7;q++)printf(" %+.2f",di[q]/M);printf("; dealer's nerve at end %.0f\n",st/(M/10));fflush(stdout);}
static double quick(PL p,int M){int w=0;for(int m=0;m<M;m+=5){G g;init910(&g);int V1=0;for(int k=0;k<5;k++)w+=match(&g,&V1,p);}return (double)w/M;}
int main(int ac,char**av){initp();int M=40000;
 run("reckons, likeliest bid",honest,M);run("reckons, highest bid at evens+",honest2,M);
 run("reckons, credits named faces",simple,M);Bw=1;Bch=.5;Bbl=.15;Bsafe=.5;Blead=.0;Bstep=.01;Bnam=0;run("liar's-dice player, my design",liar,M);
 // random search then local refinement
 double b[7]={1,.5,.15,.5,0,.01,0},bs=quick(liar,3000);
 #define SET(v) {Bw=v[0];Bch=v[1];Bbl=v[2];Bsafe=v[3];Blead=v[4];Bstep=v[5];Bnam=v[6];}
 for(int it=0;it<420;it++){double t[7];if(it<200){t[0]=U()*4;t[1]=.2+U()*.7;t[2]=U()*.6;t[3]=.1+U()*.8;t[4]=U()*.6-.3;t[5]=U()*.08-.01;t[6]=U()*.6-.3;}else{memcpy(t,b,sizeof t);for(int q=0;q<7;q++)if(U()<.4)t[q]+=(U()-.5)*(q==0?1:q==5?.02:.15);if(t[0]<0)t[0]=0;}
  SET(t);double s=quick(liar,3000);if(s>bs-.0){SET(t);double s2=quick(liar,16000);SET(b);double b2=quick(liar,16000);if(s2>b2){memcpy(b,t,sizeof b);bs=s2;}}}
 SET(b);printf("tuned: belief %.2f, challenge over %.2f, bluff %.2f, safe %.2f, unheld %.2f, press %.3f, follow %.2f\n",b[0],b[1],b[2],b[3],b[4],b[5],b[6]);run("tuned by search",liar,M);
 base=liar;{double k=0;} 
 fflush(stdout);if(ac>1){base=liar;}
 CBM=1;run("tuned, Commodore's own RND",liar,M);run("reckons (likeliest), own RND",honest,M);
}
