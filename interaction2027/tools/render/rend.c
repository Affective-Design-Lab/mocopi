// 使い方は render.sh を参照。黒マネキンのソフトウェアレンダラー（motion-eval の avatar.js と同じカメラ・光・縁取り）。 rend in.bin W H SS theme fade [frame] > rgb24
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
static float lin(float c){c/=255;return c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);}
static float srgb(float c){c=c<0?0:c>1?1:c;return 255*(c<=.0031308f?c*12.92f:1.055f*powf(c,1/2.4f)-.055f);}
#define RD(p,n) do{p=malloc(4*(size_t)(n));if(fread(p,4,n,fp)!=(size_t)(n))return 2;}while(0)
int main(int c,char**v){
 FILE*fp=fopen(v[1],"rb");unsigned h[4];float q[3];if(!fp||fread(h,4,4,fp)!=4||fread(q,4,3,fp)!=3)return 1;
 int V=h[0],T=h[1],B=h[2],N=h[3],OW=atoi(v[2]),OH=atoi(v[3]),S=atoi(v[4]),pr=!strcmp(v[5],"print"),fade=atoi(v[6]),only=c>7?atoi(v[7]):-1,W=OW*S,H=OH*S;
 float*P,*NN,*JW,*M;unsigned*JI,*I;RD(P,V*3);RD(NN,V*3);RD(JI,V*4);RD(JW,V*4);RD(I,T*3);RD(M,(size_t)N*B*12);
 float ht=q[0],d=ht*6,vh=ht/.8f,vw=vh*W/H,cy=vh*.42f,pi=3.14159265f,p=14*pi/180,cp=cosf(p),sp=sinf(p),sc=H/vh;
 float*vp=malloc(12*V),*vn=malloc(12*V),*z=malloc(4*W*(size_t)H);unsigned char*im=malloc(3*(size_t)W*H),*o=malloc(3*OW*OH);
 float col[3]={pr?83:38,pr?86:39,pr?95:44},bg[3]={pr?255:34,pr?255:34,pr?255:36},sh=pr?.14f:.38f,dif[3];for(int k=0;k<3;k++)dif[k]=lin(col[k])/pi;
 float ld[3]={.5f,1.5f,2},ln=sqrtf(6.5f);for(int k=0;k<3;k++)ld[k]/=ln;
 float L[3]={ld[0],ld[1]*cp-ld[2]*sp,ld[1]*sp+ld[2]*cp},U[3]={0,cp,sp},g=lin(85);
 for(int f=0;f<N;f++){ if(only>=0&&f!=only)continue;
  float*A=M+(size_t)f*B*12;
  for(int i=0;i<V;i++){float a[3]={0},n[3]={0};for(int e=0;e<4;e++){float w=JW[i*4+e];if(w==0)continue;float*m=A+JI[i*4+e]*12;for(int r=0;r<3;r++){a[r]+=w*(m[r*4]*P[i*3]+m[r*4+1]*P[i*3+1]+m[r*4+2]*P[i*3+2]+m[r*4+3]);n[r]+=w*(m[r*4]*NN[i*3]+m[r*4+1]*NN[i*3+1]+m[r*4+2]*NN[i*3+2]);}}
   float y=a[1]-cy;vp[i*3]=a[0];vp[i*3+1]=y*cp-a[2]*sp;vp[i*3+2]=y*sp+a[2]*cp-d;vn[i*3]=n[0];vn[i*3+1]=n[1]*cp-n[2]*sp;vn[i*3+2]=n[1]*sp+n[2]*cp;}
  for(size_t i=0;i<(size_t)W*H;i++){z[i]=-1e9f;im[i*3]=bg[0];im[i*3+1]=bg[1];im[i*3+2]=bg[2];}
  for(int t=0;t<T;t++){int a=I[t*3],b=I[t*3+1],e=I[t*3+2];
   #define SX(i) (W/2.f+vp[(i)*3]*sc)
   #define SY(i) (H/2.f-vp[(i)*3+1]*sc)
   float ax=SX(a),ay=SY(a),bx=SX(b),by=SY(b),ex=SX(e),ey=SY(e),ar=(bx-ax)*(ey-ay)-(by-ay)*(ex-ax);if(ar>=0)continue;
   int x0=fmaxf(0,floorf(fminf(ax,fminf(bx,ex)))),x1=fminf(W-1,ceilf(fmaxf(ax,fmaxf(bx,ex)))),y0=fmaxf(0,floorf(fminf(ay,fminf(by,ey)))),y1=fminf(H-1,ceilf(fmaxf(ay,fmaxf(by,ey))));
   for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float X=x+.5f,Y=y+.5f,w1=((X-ax)*(ey-ay)-(Y-ay)*(ex-ax))/ar,w2=((bx-ax)*(Y-ay)-(by-ay)*(X-ax))/ar,w0=1-w1-w2;if(w0<0||w1<0||w2<0)continue;
    float zz=w0*vp[a*3+2]+w1*vp[b*3+2]+w2*vp[e*3+2];size_t k=(size_t)y*W+x;if(zz<=z[k])continue;z[k]=zz;
    float n[3],q2[3];for(int r=0;r<3;r++){n[r]=w0*vn[a*3+r]+w1*vn[b*3+r]+w2*vn[e*3+r];q2[r]=-(w0*vp[a*3+r]+w1*vp[b*3+r]+w2*vp[e*3+r]);}
    float l=1/sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]),s=1/sqrtf(q2[0]*q2[0]+q2[1]*q2[1]+q2[2]*q2[2]);for(int r=0;r<3;r++)n[r]*=l;
    float nv=(n[0]*q2[0]+n[1]*q2[1]+n[2]*q2[2])*s;nv=nv<0?0:nv>1?1:nv;float hw=.5f*(n[1]*U[1]+n[2]*U[2])+.5f,ndl=n[0]*L[0]+n[1]*L[1]+n[2]*L[2];if(ndl<0)ndl=0;
    float ir=(g+(1-g)*hw)*.9f+.7f*ndl,rim=pr?0:powf(1-nv,2.2f),band=.82f+.18f*sinf(nv*75),e2=pr?0:(band-.82f)*(1-rim),r1=rim*band*.95f;
    static const float E1[3]={.60f,.63f,.74f},E2[3]={.10f,.105f,.12f};for(int r=0;r<3;r++)im[k*3+r]=srgb(dif[r]*ir+E1[r]*r1+E2[r]*e2)+.5f;}}
  // 足元の影（床 y=0.3 の楕円）。体より奥の画素だけ暗くする
  float R=ht*.19f;for(int y=H/2;y<H;y++)for(int x=0;x<W;x++){float vx=(x+.5f-W/2.f)/sc,vy=(H/2.f-y-.5f)/sc,Y=.3f-cy,Z=(Y*cp-vy)/sp,zz=Y*sp+Z*cp-d;if(vx*vx+Z*Z/.64f>R*R)continue;size_t k=(size_t)y*W+x;if(z[k]>zz)continue;for(int r=0;r<3;r++)im[k*3+r]=im[k*3+r]*(1-sh);}
  float ph=f/q[2],ed=fminf(ph,q[1]-ph),al=fade&&ed<.25f?1-ed/.25f:0;static const float FC[3]={34,34,36};
  for(int y=0;y<OH;y++)for(int x=0;x<OW;x++)for(int r=0;r<3;r++){int s=0;for(int j=0;j<S;j++)for(int i=0;i<S;i++)s+=im[((size_t)(y*S+j)*W+x*S+i)*3+r];o[(y*OW+x)*3+r]=(float)s/(S*S)*(1-al)+FC[r]*al+.5f;}
  fwrite(o,3,OW*OH,stdout);}
 return 0;}
