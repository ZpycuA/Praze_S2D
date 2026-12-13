// Offline symmetric patch matching in midpoint coordinates.
// stdin: two RGB images, initial (dx,dy) float32 pairs. stdout: refined pairs.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define W 724
#define S 4
#define N (W/S)
typedef struct {float x,y;} Vec;
typedef unsigned char Pixel[3];
static Pixel a[W*W],b[W*W];
static Vec seed[N*N],flow[N*N],temp[N*N];
static int clamp(int x,int n){return x<0?0:x>=n?n-1:x;}
static float sq(float x){return x*x;}
static float distance(Vec a,Vec b){return sq(a.x-b.x)+sq(a.y-b.y);}
static Vec mean(int i,int j){
  Vec v={0};
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    Vec p=flow[clamp(j+y,N)*N+clamp(i+x,N)];
    v.x+=p.x; v.y+=p.y;
  }
  return (Vec){v.x/9,v.y/9};
}
static float cost(int x,int y,Vec d,int stride){
  int dx=lroundf(d.x*.5f),dy=lroundf(d.y*.5f),sum=0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    int u=x+i*stride,v=y+j*stride;
    int p=clamp(v-dy,W)*W+clamp(u-dx,W);
    int q=clamp(v+dy,W)*W+clamp(u+dx,W);
    int diff=abs(a[p][0]-b[q][0])+abs(a[p][1]-b[q][1])+abs(a[p][2]-b[q][2]);
    sum+=diff>300?300:diff;
  }
  return sum/27.f;
}
int main(void){
  if(fread(a,1,sizeof a,stdin)!=sizeof a || fread(b,1,sizeof b,stdin)!=sizeof b ||
     fread(seed,1,sizeof seed,stdin)!=sizeof seed)return 1;
  for(int k=0;k<N*N;k++)flow[k]=seed[k];
  for(int step=12;step>=2;step=step==12?6:step==6?4:step-2){
    for(int pass=0;pass<2;pass++){
      for(int j=0;j<N;j++)for(int i=0;i<N;i++){
        int k=j*N+i;
        Vec m=mean(i,j),best=m;
        float score=1e9f;
        for(int r=-1;r<=1;r++)for(int s=-1;s<=1;s++){
          Vec v={m.x+s*step,m.y+r*step};
          float c=cost(i*S+2,j*S+2,v,step/2)+.009f*distance(v,seed[k])
             +.04f*sq(v.y)+(.09f+.6f/step)*distance(v,m);
          if(c<score){score=c;best=v;}
        }
        temp[k]=(Vec){.56f*m.x+.44f*best.x,.56f*m.y+.44f*best.y};
      }
      for(int k=0;k<N*N;k++)flow[k]=temp[k];
    }
  }
  for(int j=0;j<N;j++)for(int i=0;i<N;i++)temp[j*N+i]=mean(i,j);
  return fwrite(temp,1,sizeof temp,stdout)!=sizeof temp;
}
