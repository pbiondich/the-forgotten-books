#define main main2
#include "st.c"
#undef main

static FILE*o;
static int hon(G*g,int*c,int*f){double b=-1;for(int C=1;C<=9;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){double p=pat(g->A[S3+1],C-own(g,F));if(p>b+1e-12){b=p;*c=C;*f=F;}}
  int r=0;if(g->V2){double q=pat(g->A[S3+1],(int)g->V5-own(g,(int)g->V6));r=b<0||1-q>b+1e-12;}
  return r;}
static int wild(G*g,int*c,int*f){int T=g->A[S3+1]+g->A[S3+2];if(T>9)T=9;long o=0,p=1;for(int J=0;J<g->A[S3+2];J++){o+=g->A[S2+J*2+2]*p;p*=7;}long h=o*31+(int)g->V5*101+(int)g->V6*17+g->V2*7;int bc[64],bf[64],n=0;
 for(int C=1;C<=T;C++)for(int F=1;F<=6;F++)if(legal(g,C,F)){bc[n]=C;bf[n++]=F;}if(!n)return 1;int l=g->V2>0?9:14;if(n<l)l=n;*c=bc[h%l];*f=bf[h%l];return g->V2>0&&h%5==0;}
int main(int ac,char**av){initp();int want=atoi(av[1]);lc=ac>3?strtoull(av[3],0,10):166813256859645ULL;o=fopen(av[2],"w");CBM=2;extern double nx();G g;init910(&g);int V1=17,w=0,IQ=15;
 for(int k=0;k<want;k++){g.A[S3+1]=g.A[S3+2]=5;r8100(&g);for(;;){r1110(&g);int turn=V1==1?1:2,L;
   for(;;){if(turn==1){if(dealer(&g)){L=settle(&g,cnt(&g,(int)g.V6));break;}g.V3=1;g.VB=0;fprintf(o,"1 %d %d\n",(int)g.V5,(int)g.V6);turn=2;}
     else{int c,f,ch=(ac>4?wild:hon)(&g,&c,&f);if(ch){fprintf(o,"2 0 0\n");L=settle(&g,cnt(&g,(int)g.V6));break;}fprintf(o,"2 %d %d\n",c,f);pbid(&g,c,f);turn=1;}}
   g.A[S3+L]--;V1=L;if(g.A[S3+L]<=0){w+=L==1;IQ+=L==1?(IQ<60)+(IQ<30)+(IQ<15):-((IQ>9)+(IQ>39)+(IQ>49));break;}r8100(&g);}}
 printf("C: matches %d player won %d SM %d nerve %d\n",want,w,IQ,g.ST33);}
