import type { Look } from "../types";
import type { Precision } from "./renderer";

/**
 * Original GLSL for Shader Palette (© MBD Studio). Every look is a function
 * `vec4 look(vec2 p)` that returns a color and its coverage (used as alpha when
 * the output is transparent). `p` is centered, aspect-correct, rotated and
 * scaled, so changing the aspect ratio reframes the effect instead of stretching it.
 *
 * Motion is built from A, the loop angle (2π × loop progress). Anything that moves
 * does so along circles or by whole pattern repeats, so with Seamless loop on the
 * last frame flows straight into the first.
 */

export const VERTEX = `#version 300 es
in vec2 a_pos;
void main(){gl_Position=vec4(a_pos,0.,1.);}`;

const COMMON = `
uniform vec2 u_res;
uniform float u_phase,u_loop;
uniform vec3 u_c[6];
uniform vec3 u_L[6];
uniform float u_n;
uniform sampler2D u_mask;
uniform sampler2D u_img;
uniform float u_maskOn,u_imgOn,u_blend,u_imgMix,u_edge;
uniform vec3 u_bg,u_ink;
uniform vec4 u_imgRect;
uniform float u_scale,u_intensity,u_distortion,u_complexity,u_grain,u_opacity,u_rotation,u_brightness,u_contrast,u_reflect,u_refract,u_seed,u_variant,u_transparent,u_motion,u_orbit,u_zoom,u_mouseOn,u_octaves,u_warp,u_fresnel;
uniform vec2 u_dir,u_flow,u_mouse;
out vec4 fragColor;
#define TAU 6.28318530718
#define PI 3.14159265359
float A; vec2 S; vec2 MOUSE; vec2 UV;

vec2 rot2(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*p;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n*19.19));}
vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453123);}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);
  vec3 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(dot(h33(i),f),dot(h33(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),
                 mix(dot(h33(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h33(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
             mix(mix(dot(h33(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h33(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),
                 mix(dot(h33(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h33(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<8;i++){if(float(i)>=u_octaves)break;s+=a*noise(p);p=p*2.03+vec3(17.1,9.2,3.7);a*=.5;}return s;}

// The same noise with a fourth axis, w. At w=0 it equals noise(p) exactly.
float W4=0.;
float slice4(vec3 i,vec3 f,vec3 u,float iw,float fw){
  vec4 n[2];
  for(int z=0;z<2;z++){
    vec4 r;
    for(int k=0;k<4;k++){
      vec3 o=vec3(float(k&1),float(k>>1),float(z));
      vec3 c=i+o+iw*vec3(31.7,57.3,83.9);
      vec3 g=h33(c);
      r[k]=dot(g,f-o)+(2.*fract((g.x+g.y+g.z)*13.7)-1.)*fw;
    }
    n[z]=r;
  }
  vec4 m=mix(n[0],n[1],u.z);
  return mix(mix(m.x,m.y,u.x),mix(m.z,m.w,u.x),u.y);
}
float noise4(vec3 p,float w){
  if(w<=0.)return noise(p);
  vec3 i=floor(p),f=fract(p);
  vec3 u=f*f*f*(f*(f*6.-15.)+10.);
  float iw=floor(w),fw=w-iw;
  return mix(slice4(i,f,u,iw,fw),slice4(i,f,u,iw+1.,fw-1.),fw*fw*fw*(fw*(fw*6.-15.)+10.));
}
// Noise that moves with mo(): use these wherever the motion is added in.
float noiseL(vec3 p){return noise4(p,W4);}
// Only the two largest layers pay for the fourth axis; the fine detail rides on them.
float fbmL(vec3 p){float a=.5,s=0.;for(int i=0;i<8;i++){if(float(i)>=u_octaves)break;s+=a*(i<2?noise4(p,W4*(i<1?1.:2.03)):noise(p));p=p*2.03+vec3(17.1,9.2,3.7);a*=.5;}return s;}

// Travel through the noise field. Seamless: the drift swings out and back, while
// the shapes evolve around a circle in z and w. A circle has one constant speed,
// so they never stall before the loop restarts.
vec3 mo(float r){
  float k=r*u_motion*2.;
  vec2 flow=u_flow*(1.-u_orbit);
  if(u_loop>.5){
    W4=k*.65*(1.-cos(A));
    return vec3(flow*k*sin(A)+u_orbit*k*.6*vec2(cos(A)-1.,sin(A)),k*.65*sin(A));
  }
  float t=u_phase*TAU;
  return vec3(flow*k*t*.4+u_orbit*k*.6*vec2(cos(t)-1.,sin(t)),k*t*.25);
}

vec3 toS(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 fromLab(vec3 L){
  float l=L.x+.3963377774*L.y+.2158037573*L.z,m=L.x-.1055613458*L.y-.0638541728*L.z,s=L.x-.0894841775*L.y-1.291485548*L.z;
  l=l*l*l;m=m*m*m;s=s*s*s;
  return toS(vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s));
}
// Palette ramp through the four colors (blended in OKLab), and a cyclic version that wraps.
vec3 pal(float t){float n=u_n-1.;t=clamp(t,0.,1.)*n;float i=min(floor(t),n-1.);float f=t-i;f=f*f*(3.-2.*f);int k=int(i);return fromLab(mix(u_L[k],u_L[k+1],f));}
vec3 palc(float t){t=fract(t)*u_n;float i=min(floor(t),u_n-1.);float f=t-i;f=f*f*(3.-2.*f);int k=int(i);int j=int(mod(i+1.,u_n));return fromLab(mix(u_L[k],u_L[j],f));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Uploaded image. P2UV turns shader space back into screen space; IMG samples the
// image as fitted (transparent outside it).
bool HASIMG(){return u_imgOn>.5;}
vec2 P2UV(vec2 p){vec2 fc=rot2(p*u_scale,-u_rotation)*min(u_res.x,u_res.y)*.5+.5*u_res;return fc/u_res;}
vec4 IMG(vec2 uv){vec2 iu=(uv-u_imgRect.xy)/u_imgRect.zw;
  // Past the photo: reflect it (mirror) or carry its edge colors outward (stretch).
  if(u_edge>1.5)return texture(u_img,clamp(iu,vec2(0),vec2(1)));
  if(u_edge>.5)return texture(u_img,1.-abs(mod(iu,2.)-1.));
  // Open: warps that reach just past the edge reuse the edge pixels; further out is empty.
  if(any(lessThan(iu,vec2(-.04)))||any(greaterThan(iu,vec2(1.04))))return vec4(0);
  vec2 cu=clamp(iu,vec2(0),vec2(1));
  float inside=step(0.,iu.x)*step(0.,iu.y)*step(iu.x,1.)*step(iu.y,1.);
  float nearEdge=step(.999,u_imgRect.z)*step(.999,u_imgRect.w);
  return texture(u_img,cu)*max(inside,nearEdge);}
vec4 IMGP(vec2 p){return IMG(P2UV(p));}
vec3 blendOver(vec3 b,vec3 s){
  if(u_blend<.5)return s;
  if(u_blend<1.5)return 1.-(1.-b)*(1.-s);
  if(u_blend<2.5)return b*s;
  return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b));
}
`;

const MAIN = `
void main(){
  A=TAU*u_phase;
  float mn=min(u_res.x,u_res.y);
  UV=gl_FragCoord.xy/u_res;
  vec2 p=(gl_FragCoord.xy-.5*u_res)/mn*2.;
  p=rot2(p,u_rotation)/u_scale;
  MOUSE=rot2(u_mouse,u_rotation)/u_scale;
  S=vec2(h21(vec2(u_seed*.013,.37)),h21(vec2(.71,u_seed*.017)))*40.;
  vec4 c;
  if(abs(u_zoom)>.5&&u_motion>.001){
    // Zoom from the middle: the look at two scales a step apart, both growing
    // (or shrinking) and crossfaded, so the end of each loop matches its start.
    float t=fract(u_phase);
    if(u_zoom<0.)t=1.-t;
    float K=1.5+u_motion*2.5;
    c=mix(look(p*pow(K,-t)),look(p*pow(K,1.-t)),smoothstep(0.,1.,t));
  }else c=look(p);
#ifndef HANDLES_IMAGE
  if(HASIMG()){
    vec4 im=IMG(UV);
    vec3 fx=blendOver(im.rgb,c.rgb);
    c=vec4(mix(im.rgb,fx,u_imgMix*clamp(c.a,0.,1.)),im.a);
  }
#endif
  vec3 col=(c.rgb-.5)*u_contrast+.5;
  col*=u_brightness;
  vec2 gc=floor(UV*vec2(u_res.x/u_res.y,1.)*720.);
  float fr=u_loop>.5?floor(fract(u_phase)*48.):floor(u_phase*48.);
  col+=(h21(gc+fr*vec2(37.,17.))-.5)*u_grain*.3;
  float a=u_transparent>.5||HASIMG()?clamp(c.a,0.,1.):1.;
  if(u_maskOn>.5){
    float mk=texture(u_mask,UV).a;
    if(u_maskOn<1.5){
      // Inside: the shader shows through the letters or shape.
      if(u_transparent>.5)a*=mk;else{col=mix(u_bg,col,mk);a=1.;}
    }else{
      // Behind: the shader fills the canvas, solid text on top.
      col=mix(col,u_ink,mk);a=max(a,mk);
    }
  }
  a*=u_opacity;
  fragColor=vec4(clamp(col,0.,1.)*a,a);
}`;

export const LOOKS: Record<Look, string> = {
  mesh: `
vec4 look(vec2 p){
  vec3 m=mo(.5);
  float w=(.25+u_warp)*u_distortion;
  vec2 q=p+w*vec2(noiseL(vec3(p*1.1+S,m.z)),noiseL(vec3(p*1.1+S+5.2,m.z+3.)));
  vec3 acc=vec3(0);float ws=0.;
  float soft=u_variant>.5?.09:.03;
  for(int i=0;i<6;i++){
    float fi=float(i);if(fi>=u_n)break;
    vec2 c=.62*vec2(cos(fi*1.7+S.x),sin(fi*2.3+S.y));
    c+=.32*u_motion*vec2(cos(A+fi*1.57),sin(A+fi*2.1))+m.xy*.3;
    if(i==0&&u_mouseOn>.5)c=MOUSE;
    float d=length(q-c);
    float wt=1./pow(d*d+soft,1.+u_intensity*1.6);
    acc+=u_L[i]*wt;ws+=wt;
  }
  return vec4(fromLab(acc/ws),1.);
}`,

  aurora: `
vec4 look(vec2 p){
  vec3 m=mo(.5);
  vec3 sky=mix(u_c[0]*.55,u_c[0],smoothstep(-1.2,1.2,p.y));
  vec3 glow=vec3(0);float cov=0.;
  float n=clamp(floor(u_complexity*.5)+1.,1.,5.);
  for(int i=0;i<5;i++){
    float fi=float(i);if(fi>=n)break;
    float x=p.x*(.7+fi*.18)+S.x+fi*2.3;
    if(u_mouseOn>.5)x+=.4*exp(-length(p-MOUSE)*2.);
    float wave=-.15+fi*.14+.32*noiseL(vec3(x*.7,fi*1.3,m.z))*(.6+u_distortion*1.6)+.12*sin(x*1.4+A+fi*1.9);
    float d=p.y-wave;
    float curtain=smoothstep(-.02,.03,d)*exp(-max(d,0.)*(4.5-u_intensity*2.5));
    float streak=.55+.45*noiseL(vec3(x*9.,fi*3.1,m.z*1.5));
    float a=clamp(curtain*streak*(.8+u_intensity*.6),0.,1.);
    glow+=pal(.34+.66*fi/max(n-1.,1.))*a*.85;cov=max(cov,a);
  }
  float st=step(.996,h21(floor(p*90.)+S))*smoothstep(0.,.4,p.y+.3);
  if(u_transparent>.5)return vec4(glow/max(cov,.001),cov);
  return vec4(sky+glow+st*.6,1.);
}`,

  sweep: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float w=(.3+u_warp)*u_distortion*1.6;
  vec2 q=p+w*vec2(noiseL(vec3(p*.9+S,m.z)),noiseL(vec3(p*.9+S+3.3,m.z)));
  if(u_variant>.5)q+=w*vec2(noiseL(vec3(q*1.8+S,m.z+1.)),noiseL(vec3(q*1.8+S+7.,m.z+1.)));
  float t=dot(q,u_dir)*(.12+u_complexity*.035)+u_phase*step(.001,u_motion);
  if(HASIMG()){
    vec4 im=IMGP(q);
    if(u_variant>.5)return vec4(mix(IMGP(p).rgb,im.rgb,u_imgMix),im.a);
    vec3 gm=pal(clamp(luma(im.rgb)*.9+.05+.15*sin(t*TAU),0.,1.));
    return vec4(mix(im.rgb,gm,u_imgMix),im.a);
  }
  vec3 col=palc(t);
  col*=.9+.2*u_intensity*smoothstep(-.5,.5,sin(t*TAU*4.));
  return vec4(col,1.);
}`,

  chrome: `
float H(vec2 p,vec3 m){vec3 q=vec3(p*.55+S,0.)+m;return noiseL(q)+.5*noiseL(q*2.03+3.1)+.22*noiseL(q*4.1+7.7)*min(u_octaves/4.,1.)+.5*u_distortion*noiseL(vec3(p*.3+S,m.z*.5));}
vec4 look(vec2 p){
  vec3 m=mo(.5);
  float e=.01;float h=H(p,m);
  vec2 g=vec2(H(p+vec2(e,0),m)-h,H(p+vec2(0,e),m)-h)/e;
  vec3 n=normalize(vec3(-g*(.25+u_intensity*.9),1.));
  vec3 r=reflect(vec3(0,0,-1),n);
  float env=r.y*1.6+r.x*.6+h*1.2;
  float band=sin(env*PI*(.45+u_complexity*.12));
  vec3 col=palc(env*.25+.1);
  col=mix(col*.3,col,smoothstep(-.6,.6,band));
  float fres=pow(1.-clamp(n.z,0.,1.),u_fresnel);
  col=mix(col,vec3(1),clamp(fres*u_reflect*1.4,0.,1.));
  vec2 lp=u_mouseOn>.5?MOUSE:vec2(-.6,.7)+.3*u_motion*vec2(cos(A),sin(A));
  vec3 l=normalize(vec3(lp-p*.3,1.2));
  col+=pow(max(dot(r,l),0.),40.+u_reflect*80.)*u_reflect*1.2;
  return vec4(col,1.);
}`,

  iridescent: `
float F(vec2 p,vec3 m){vec3 q=vec3(p*.6+S,0.)+m;return (noiseL(q)+.5*noiseL(q*2.03+5.))*(.8+u_distortion*1.4);}
vec4 look(vec2 p){
  vec3 m=mo(.5);
  float e=.01;float h=F(p,m);
  vec2 g=vec2(F(p+vec2(e,0),m)-h,F(p+vec2(0,e),m)-h)/e;
  vec3 n=normalize(vec3(-g*.35,1.));
  vec2 lp=u_mouseOn>.5?MOUSE:vec2(.4,.5);
  float view=dot(n,normalize(vec3(p*.5-lp*.3,1.)));
  float film=h*1.6+view*2.*(.3+u_refract)+dot(p,u_dir)*.25;
  vec3 col;float cov=1.;
  if(u_variant<.5){
    col=palc(film*(.3+u_intensity*.5));
  }else if(u_variant<1.5){
    float stripes=dot(p,vec2(.8,.6))*(2.+u_complexity*.4)+h*2.;
    col=mix(palc(film*(.5+u_intensity)),palc(stripes+view),.55);
    vec2 sc=floor(p*140.);
    float tw=sin(A*3.+h21(sc+S)*TAU)*.5+.5;
    col+=step(.992,h21(sc+S+7.))*tw*1.2;
  }else{
    float r=length(p-(u_mouseOn>.5?MOUSE:vec2(0)));
    float k=r*(1.5+u_complexity*.4)-u_phase*step(.001,u_motion)+h*.3*u_distortion;
    float sp=.03*(.3+u_refract*1.5);
    col=vec3(palc(k-sp).r,palc(k).g,palc(k+sp).b);
    cov=.35+.6*pow(abs(sin(k*TAU*2.)),3.);
  }
  vec3 l=normalize(vec3(lp-p*.3,1.));
  col+=pow(max(dot(reflect(vec3(0,0,-1),n),l),0.),30.)*u_reflect*.8;
  return vec4(col,cov);
}`,

  brushed: `
vec4 look(vec2 p){
  float ang=atan(u_dir.y,u_dir.x);
  vec2 q=rot2(p,-ang);
  float fine=noise(vec3(q.x*1.2,q.y*(90.+u_complexity*25.),S.x))*.6+noise(vec3(q.x*3.,q.y*380.,S.y))*.4;
  float base=q.y*.35+fbm(vec3(q*vec2(.4,2.5)+S,0.))*(.3+u_distortion);
  vec3 col=pal(clamp(base*.6+.5+fine*.22*(.4+u_intensity),0.,1.));
  float sx=q.x*.8-(u_mouseOn>.5?rot2(MOUSE,-ang).x*.8:.6*sin(A)*step(.001,u_motion));
  float sheen=exp(-sx*sx*5.)*u_reflect;
  col=mix(col,max(col,u_c[2]),sheen*.8);
  col+=sheen*.12;
  return vec4(col,1.);
}`,

  frosted: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec3 m=mo(.4);
  vec2 j=(h22(floor(p*260.)+S)-.5)*u_refract*.12;
  j+=vec2(noiseL(vec3(p*5.,m.z)),noiseL(vec3(p*5.+3.,m.z)))*u_distortion*.12;
  vec2 q=p+j;
  vec3 acc=vec3(0);float ws=0.;
  for(int i=0;i<6;i++){
    float fi=float(i);if(fi>=u_n)break;
    vec2 c=.7*vec2(cos(fi*1.9+S.x),sin(fi*2.4+S.y))+.25*u_motion*vec2(cos(A+fi*1.3),sin(A+fi*2.));
    float d=length(q-c);float wt=1./pow(d*d+.12,1.4);acc+=u_L[i]*wt;ws+=wt;
  }
  vec3 col=fromLab(acc/ws);
  float ia=1.;
  if(HASIMG()){
    vec2 b=vec2(.018,0)*(.3+u_refract);
    vec4 im=(IMGP(q)+IMGP(q+b)+IMGP(q-b)+IMGP(q+b.yx)+IMGP(q-b.yx))*.2;
    col=mix(IMGP(p).rgb,im.rgb,u_imgMix);ia=im.a;
  }
  if(u_variant>.5){
    float x=q.x*(1.2+u_complexity*.3)+.15*sin(q.y*2.);
    float edge=abs(fract(x)-.5);
    col+=smoothstep(.46,.5,edge)*.3;
    col*=.94+.12*fract(x);
  }
  col=mix(col,vec3(1),(.12+.2*(1.-u_intensity))*(HASIMG()?u_imgMix:1.));
  return vec4(col,HASIMG()?ia:.5+.45*u_intensity);
}`,

  ripple: `
#define HANDLES_IMAGE
float RH(vec2 p){
  float h=0.;
  float n=clamp(floor(u_complexity*.6)+1.,1.,6.);
  for(int i=0;i<6;i++){
    float fi=float(i);if(fi>=n)break;
    vec2 c=(h22(vec2(fi*7.1,S.x))-.5)*1.8;
    if(i==0&&u_mouseOn>.5)c=MOUSE;
    float d=length(p-c);
    h+=sin(d*(10.+u_intensity*16.)-A*2.*step(.001,u_motion)-fi*1.7)*exp(-d*(1.8-u_distortion))/(1.+d*3.);
  }
  return h;
}
vec4 look(vec2 p){
  if(u_variant>.5){
    float n=clamp(floor(u_complexity*.5)+2.,2.,6.);
    vec3 col=u_c[0];
    for(int i=0;i<6;i++){
      float fi=float(i);if(fi>=n)break;
      float y=.8-(fi+1.)*(1.8/n)+.12*(1.+u_distortion)*sin(p.x*(1.6+fi*.35)+A*float(i%3+1)*step(.001,u_motion)+fi*2.)+.06*noise(vec3(p.x*2.+S.x,fi,0.));
      float aa=fwidth(p.y)*1.5;
      float edge=smoothstep(y+aa,y-aa,p.y);
      vec3 lc=pal(.25+.75*fi/max(n-1.,1.));
      lc*=.85+.3*smoothstep(y-.25,y,p.y);
      col=mix(col,lc,edge);
    }
    if(HASIMG()){vec4 im=IMG(UV);return vec4(mix(im.rgb,blendOver(im.rgb,col),u_imgMix),im.a);}
    return vec4(col,1.);
  }
  float e=.01;float h=RH(p);
  vec2 g=vec2(RH(p+vec2(e,0))-h,RH(p+vec2(0,e))-h)/e;
  vec3 n=normalize(vec3(-g*.08*(.5+u_refract),1.));
  vec3 base=pal(clamp(.35+p.y*.25+h*.15,0.,1.));
  if(HASIMG()){
    vec4 im=IMGP(p+n.xy*.25*(.3+u_refract)*u_imgMix);
    vec3 l2=normalize(vec3(.4,.6,1.));
    float sp=pow(max(dot(reflect(vec3(0,0,-1),n),l2),0.),24.);
    return vec4(im.rgb*(.85+.25*n.z)+sp*u_c[3]*.8*u_imgMix,im.a);
  }
  vec3 l=normalize(vec3(.4,.6,1.));
  float spec=pow(max(dot(reflect(vec3(0,0,-1),n),l),0.),24.);
  vec3 col=base*(.75+.35*n.z)+spec*u_c[3]*.8;
  return vec4(col,clamp(.25+abs(h)*1.5+spec,0.,1.));
}`,

  marble: `
vec4 look(vec2 p){
  vec3 m=mo(.25);
  vec2 q=p*(.9+u_complexity*.08)+S;
  float w=fbmL(vec3(q,0.)+m);
  float w2=fbmL(vec3(q*1.8+w*2.5*(.4+u_distortion),1.7)+m);
  float v=abs(sin((q.x*.8+q.y*.5)*2.+w2*7.*(.35+u_intensity*.8)));
  float vein=pow(1.-v,8.+(1.-u_intensity)*16.);
  float fine=pow(1.-abs(sin(q.x*3.+w*14.)),30.)*.5;
  vec3 col=mix(u_c[0],u_c[1],smoothstep(-.2,.5,w2)*.55);
  col=mix(col,u_c[2],clamp(vein+fine*.4,0.,1.));
  col=mix(col,u_c[3],smoothstep(.3,.6,w)*.35);
  col+=pow(max(1.-length(p-vec2(-.5,.6))*.6,0.),3.)*u_reflect*.15;
  return vec4(col,1.);
}`,

  smoke: `
vec4 look(vec2 p){
  vec3 m=mo(.6);
  vec2 q=p*(.7+u_complexity*.08)+S;
  float k=2.5*(.4+u_distortion);
  vec2 a=vec2(fbmL(vec3(q,0.)+m),fbmL(vec3(q+vec2(5.2,1.3),0.)+m));
  vec2 b=vec2(fbmL(vec3(q+k*a+vec2(1.7,9.2),.5)+m),fbmL(vec3(q+k*a+vec2(8.3,2.8),.5)+m));
  float f=fbmL(vec3(q+k*b,1.)+m)*1.5+.5;
  float dens=clamp(smoothstep(.2,.95,f)*(.55+u_intensity*.8),0.,1.);
  vec3 ink=pal(.34+.66*clamp(length(b)*1.8,0.,1.));
  if(u_variant<.5)ink=mix(ink,u_c[3],smoothstep(.6,1.,dens)*.45);
  if(u_transparent>.5)return vec4(ink,dens);
  return vec4(mix(u_c[0],ink,dens),1.);
}`,

  noise: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  if(HASIMG()){
    vec4 im=IMGP(p);
    float fr0=u_loop>.5?floor(fract(u_phase)*24.):floor(u_phase*24.);
    float gr=h21(floor(UV*vec2(u_res.x/u_res.y,1.)*(u_variant>2.5?480.:300.+u_complexity*40.))+(u_variant>.5&&u_variant<1.5||u_variant>2.5?fr0*vec2(9.1,3.7):vec2(0)))-.5;
    vec3 col=im.rgb+gr*(.1+u_intensity*.3)*u_imgMix;
    if(u_variant>2.5){col*=1.-.7*dot(UV-.5,UV-.5)*u_imgMix;col=mix(col,col*vec3(1.06,.99,.88),u_imgMix);}
    if(u_variant>1.5&&u_variant<2.5)col=mix(col,col*pal(.2+fbm(vec3(p*6.+S,0.))*.3),u_imgMix*.6);
    return vec4(col,im.a);
  }
  vec3 m=mo(.3);
  float fr=u_loop>.5?floor(fract(u_phase)*24.):floor(u_phase*24.);
  if(u_variant<.5){
    float tone=fbm(vec3(p*1.5+S,0.))*.5;
    float gr=h21(floor(p*(300.+u_complexity*40.))+S)-.5;
    vec3 col=pal(clamp(.15+tone+gr*u_intensity*.5,0.,1.));
    return vec4(col,clamp(abs(gr)*2.*u_intensity+.1,0.,1.));
  }
  if(u_variant<1.5){
    vec2 c=floor(p*(120.+u_complexity*30.));
    float s=h21(c+S+fr*vec2(13.7,71.3));
    vec3 col=pal(s*(.5+u_intensity*.5));
    col=mix(col,u_c[3],step(.985-u_intensity*.02,h21(c*.5+fr*3.1+S)));
    return vec4(col,clamp(s*1.2,0.,1.));
  }
  if(u_variant<2.5){
    float tooth=fbm(vec3(p*6.+S,0.))+.5*fbm(vec3(p*18.+S,1.));
    float fib=pow(abs(noise(vec3(rot2(p,.6)*vec2(3.,40.)+S,2.))),.5)*.3+pow(abs(noise(vec3(rot2(p,-.9)*vec2(2.,55.)+S,3.))),.5)*.25;
    float t2=fbm(vec3((p+vec2(.01))*6.+S,0.));
    vec3 col=pal(clamp(.1+tooth*.35+fib*.4,0.,1.))+(tooth-t2)*2.*u_intensity;
    return vec4(col,1.);
  }
  vec3 col=pal(clamp(UV.y*.9+.05+fbmL(vec3(p*.8+S,0.)+m)*.3,0.,1.));
  col+=(h21(floor(UV*vec2(u_res.x/u_res.y,1.)*480.)+fr*vec2(9.1,3.7))-.5)*(.15+u_intensity*.25);
  col*=1.-.7*dot(UV-.5,UV-.5);
  col*=vec3(1.04,.99,.92);
  return vec4(col,1.);
}`,

  halftone: `
#define HANDLES_IMAGE
float tone(vec2 p,vec3 m){
  if(HASIMG()){vec4 im=IMGP(p);return clamp((1.-luma(im.rgb))*im.a,0.,1.);}
  return clamp(fbmL(vec3(p*.8+S,0.)+m)*1.1+.5+dot(p,u_dir)*.22,0.,1.);
}
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float cells=8.+u_complexity*5.;
  if(u_variant<.5){
    vec2 g=rot2(p,.785)*cells;vec2 id=floor(g);vec2 f=fract(g)-.5;
    float t=tone(rot2((id+.5)/cells,-.785),m);
    float r=sqrt(t)*.6*(.55+u_intensity*.6);
    float d=length(f);float aa=fwidth(d)*1.2;
    float ink=1.-smoothstep(r-aa,r+aa,d);
    vec3 ic=t>.62?u_c[2]:u_c[1];
    vec2 g2=rot2(p,.26)*cells*.5;vec2 f2=fract(g2)-.5;
    float t2=clamp(noiseL(vec3(floor(g2)*.15+S+4.,m.z))+.2,0.,1.);
    float d2=length(f2);float aa2=fwidth(d2);
    float ink2=(1.-smoothstep(t2*.4-aa2,t2*.4+aa2,d2))*step(.55,t2);
    if(HASIMG()){
      vec4 im=IMGP(p);
      vec3 hc=mix(u_c[0],ic,ink);
      return vec4(mix(im.rgb,hc,u_imgMix),max(im.a,ink*u_imgMix));
    }
    vec3 col=mix(u_c[0],u_c[3],ink2*.9);
    col=mix(col,ic,ink);
    return vec4(col,max(ink,ink2));
  }
  float cs=cells*1.3;vec2 g=p*cs;vec2 id=floor(g);
  float cov=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 cid=id+vec2(x,y);
    vec2 jit=h22(cid+S);
    float dark=HASIMG()?tone(cid/cs,m):1.-tone(cid/cs,m);
    float keep=step(h21(cid*1.3+S),dark*(.4+u_intensity*.8));
    float d=length(g-cid-jit);float r=.22+.12*h21(cid+7.);float aa=fwidth(d);
    cov=max(cov,keep*(1.-smoothstep(r-aa,r+aa,d)));
  }
  vec3 col=mix(u_c[0],mix(u_c[1],u_c[2],step(.5,h21(id+3.))*.35),cov);
  if(HASIMG()){vec4 im=IMGP(p);return vec4(mix(im.rgb,col,u_imgMix),max(im.a,cov*u_imgMix));}
  return vec4(col,cov);
}`,

  riso: `
#define HANDLES_IMAGE
float screen(vec2 p,float ang,float t,float cells){vec2 g=rot2(p,ang)*cells;vec2 f=fract(g)-.5;float d=length(f);float r=sqrt(t)*.62;float aa=fwidth(d);return 1.-smoothstep(r-aa,r+aa,d);}
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float cells=10.+u_complexity*5.;
  float tA=clamp(fbmL(vec3(p*.7+S,0.)+m)*1.2+.45+dot(p,u_dir)*.2,0.,1.)*(.4+u_intensity*.7);
  float tB=clamp(fbmL(vec3(p*.7+S+11.,2.)+m)*1.2+.45-dot(p,u_dir)*.2,0.,1.)*(.4+u_intensity*.7);
  vec4 im=vec4(0);
  if(HASIMG()){im=IMGP(p);tA=clamp(1.-im.g,0.,1.)*(.5+u_intensity*.6);tB=clamp(1.-im.r,0.,1.)*(.5+u_intensity*.6);}
  vec2 mis=vec2(.012,-.008)*(.3+u_distortion*2.);
  float a=screen(p,.26,tA,cells)*step(.12,h21(floor(p*400.)+S));
  float b=screen(p+mis,1.31,tB,cells)*step(.12,h21(floor(p*400.)+S+3.));
  vec3 col=u_c[0];
  col*=mix(vec3(1),u_c[1],a*.92);
  col*=mix(vec3(1),u_c[2],b*.92);
  if(HASIMG())return vec4(mix(im.rgb,col,u_imgMix),im.a);
  return vec4(col,max(a,b));
}`,

  dither: `
#define HANDLES_IMAGE
float bayer2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}
float bayer4(vec2 a){return bayer2(.5*a)*.25+bayer2(a);}
float bayer8(vec2 a){return bayer4(.5*a)*.25+bayer2(a);}
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float unit=u_res.y/720.;
  float px=2.+(10.-u_complexity)*.8;
  vec2 cell=floor(gl_FragCoord.xy/unit/px);
  vec2 pc=((cell+.5)*px*unit-.5*u_res)/min(u_res.x,u_res.y)*2.;
  pc=rot2(pc,u_rotation)/u_scale;
  float t=clamp(fbmL(vec3(pc*.9+S,0.)+m)*1.3*(.5+u_intensity)+.5+dot(pc,u_dir)*.3,0.,1.);
  vec4 im=vec4(1);
  if(HASIMG()){im=IMGP(pc);t=clamp((luma(im.rgb)-.5)*(.6+u_intensity*.8)+.5,0.,1.);}
  float lv=clamp(floor(t*(u_n-1.)+bayer8(cell)*.999),0.,u_n-1.);
  vec3 col=u_c[0];
  for(int i=0;i<6;i++){
    if(float(i)>=u_n)break;
    float rank=0.;
    for(int j=0;j<6;j++){if(float(j)>=u_n)break;float li=u_L[i].x,lj=u_L[j].x;rank+=(lj<li||(lj==li&&j<i))?1.:0.;}
    if(rank==lv)col=u_c[i];
  }
  if(HASIMG())return vec4(mix(IMG(UV).rgb,col,u_imgMix),im.a);
  return vec4(col,1.);
}`,

  grid: `
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float n=2.+u_complexity*.6;
  vec2 q=p+u_distortion*.25*vec2(noiseL(vec3(p*1.2+S,m.z)),noiseL(vec3(p*1.2+S+4.,m.z)));
  q+=mix(u_flow,vec2(.7071),u_orbit)*u_phase*floor(u_motion*3.+.5)/n;
  vec2 g=q*n;vec2 gm=g*5.;
  vec2 fM=abs(fract(g-.5)-.5)/fwidth(g);
  float lM=1.-clamp(min(fM.x,fM.y)-.5*(.5+u_intensity),0.,1.);
  vec2 fm=abs(fract(gm-.5)-.5)/fwidth(gm);
  float lm=(1.-clamp(min(fm.x,fm.y),0.,1.))*.5;
  float dt=1.-smoothstep(.05,.07,length(fract(g+.5)-.5));
  vec3 col=u_c[0];col=mix(col,u_c[3],lm);col=mix(col,u_c[1],lM);col=mix(col,u_c[2],dt);
  return vec4(col,max(max(lm,lM),dt));
}`,

  moire: `
vec4 look(vec2 p){
  float f=18.+u_complexity*6.;
  vec2 c1=vec2(-.25,0);
  vec2 c2=u_mouseOn>.5?MOUSE:vec2(.25,0)+.35*u_motion*vec2(cos(A)-1.,sin(A));
  float a=sin(length(p-c1)*f+u_distortion*3.*noise(vec3(p*2.+S,0.)));
  float b=sin(length(p-c2)*f);
  float w=.2+(1.-u_intensity)*.6;
  vec3 col=mix(u_c[0],u_c[1],smoothstep(-w,w,a*b));
  col=mix(col,mix(u_c[2],u_c[3],.5+.5*sin(length(p)*3.-A)),smoothstep(.6,1.,abs(a+b)*.5)*.35);
  return vec4(col,1.);
}`,

  kaleido: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float N=floor(3.+u_complexity);
  float seg=TAU/N;
  float ang=atan(p.y,p.x)+seg*u_phase*floor(u_motion*2.+.5);
  float r=length(p);
  ang=mod(ang,seg);ang=abs(ang-seg*.5);
  vec2 q=r*vec2(cos(ang),sin(ang));
  if(u_variant>.5){
    vec2 g=q*(3.+u_intensity*4.)+vec2(-2.*u_phase*step(.001,u_motion),0.);
    float k=sin(g.x*PI)*sin(g.y*PI+u_distortion*2.*sin(r*4.));
    float aa=fwidth(k)*1.5;
    vec3 col=mix(u_c[1],u_c[0],smoothstep(-aa,aa,k));
    float ring=abs(fract(r*2.-u_phase*step(.001,u_motion))-.5);
    col=mix(col,u_c[2],smoothstep(.455,.48,ring));
    col=mix(col,u_c[3],smoothstep(.12,.0,r)*.9);
    return vec4(col,1.);
  }
  if(HASIMG()){vec4 im=IMGP(q*.8);vec4 o=IMGP(p);return vec4(mix(o.rgb,im.rgb,u_imgMix),max(o.a,im.a*u_imgMix));}
  float f=fbmL(vec3(q*1.8+S,0.)+m*.5);
  vec3 col=palc(f*1.5+r*.7-u_phase*step(.001,u_motion));
  col*=.75+.35*smoothstep(0.,.3,abs(sin(r*6.+f*4.)));
  return vec4(col,1.);
}`,

  glitch: `
#define HANDLES_IMAGE
vec3 gbase(vec2 p){if(HASIMG())return IMGP(p).rgb;float b=p.y*(1.2+u_complexity*.15)+.4*noise(vec3(p*1.5+S,0.));return pal(clamp(fract(b*.5)*1.1,0.,1.));}
vec4 look(vec2 p){
  float st=u_loop>.5?floor(fract(u_phase)*16.):floor(u_phase*16.);
  float rows=10.+u_complexity*4.;
  float row=floor(UV.y*rows);
  float h=h21(vec2(row,st)+S);
  float on=step(1.-u_intensity*.6,h);
  float shift=(h21(vec2(row*3.1,st+7.))-.5)*.6*on*(.3+u_distortion);
  vec2 q=p+vec2(shift,0.);
  float blk=step(.92,h21(floor(UV*vec2(8.,rows))+st*1.7))*on;
  float split=(.01+.04*u_distortion)*(.3+on);
  vec3 col=vec3(gbase(q+vec2(split,0)).r,gbase(q).g,gbase(q-vec2(split,0)).b);
  col=mix(col,u_c[2],blk*.8);
  col*=.92+.08*sin(UV.y*720.*PI);
  if(HASIMG()){vec4 o=IMG(UV);return vec4(mix(o.rgb,col,u_imgMix),max(o.a,on*u_imgMix));}
  return vec4(col,1.);
}`,

  pixel: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec3 m=mo(.4);
  float n=(6.+u_complexity*3.)*.5;
  vec2 id=floor(p*n);vec2 c=(id+.5)/n;
  float t=clamp(fbmL(vec3(c*.8+S,0.)+m)*1.4*(.5+u_intensity)+.5+dot(c,u_dir)*.25,0.,1.);
  vec3 col=pal(mix(t,floor(t*4.)/3.,.6));
  vec4 im=vec4(1);
  if(HASIMG()){im=IMGP(c);col=mix(im.rgb,floor(im.rgb*(3.+u_intensity*6.)+.5)/(3.+u_intensity*6.),.5);}
  vec2 f=fract(p*n);
  col*=.9+.1*step(.06,min(min(f.x,f.y),min(1.-f.x,1.-f.y)));
  if(HASIMG())return vec4(mix(IMG(UV).rgb,col,u_imgMix),im.a);
  return vec4(col,1.);
}`,

  glow: `
vec4 look(vec2 p){
  vec2 c=u_mouseOn>.5?MOUSE:vec2(0);
  vec2 q=p-c;float r=length(q);float a=atan(q.y,q.x);
  float lobes=floor(2.+u_complexity*.5);
  float R=.55+.08*u_distortion*sin(a*lobes+A)+.08*u_distortion*noise(vec3(cos(a)*1.5+cos(A)*.5,sin(a)*1.5+sin(A)*.5,S.x));
  float d=abs(r-R);
  float core=smoothstep(.012,0.,d);
  float halo=(.012+u_intensity*.03)/(d+.01);
  float inner=exp(-r*r*3.)*.25*u_intensity;
  vec3 lc=pal(.34+.66*(.5+.5*sin(a+A)));
  vec3 glow=lc*halo+vec3(1)*core*.8+u_c[2]*inner;
  float cov=clamp(halo*.8+core+inner,0.,1.);
  if(u_transparent>.5)return vec4(glow/max(cov,.001),cov);
  return vec4(u_c[0]+glow,1.);
}`,

  rays: `
vec4 look(vec2 p){
  vec3 m=mo(.4);
  vec2 src=u_mouseOn>.5?MOUSE:vec2(-.3,1.25);
  vec2 v=p-src;float r=length(v);float a=atan(v.x,-v.y);
  float k=4.+u_complexity*2.;
  float beams=fbmL(vec3(a*k+S.x,m.z*.6,S.y))+.5*noiseL(vec3(a*k*3.,m.z,1.));
  beams=smoothstep(0.,.7,beams+.2)*(.5+u_intensity);
  float fall=exp(-r*(1.1-u_intensity*.5));
  float haze=fbmL(vec3(p*1.5+S,1.)+m)*.3+.3;
  float light=clamp(beams*fall*1.4+fall*.25+haze*fall*.4*u_distortion,0.,1.5);
  vec3 lc=pal(.34+.66*clamp(light*.7,0.,1.));
  if(u_transparent>.5)return vec4(lc,clamp(light,0.,1.));
  return vec4(u_c[0]+lc*light,1.);
}`,

  caustics: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec2 q=p*(1.4+u_complexity*.25)*1.6+S*.05-vec2(250.);
  vec2 i=q;float c=1.;float inten=.005+.01*(1.-u_intensity);
  float mv=step(.001,u_motion);
  for(int n=0;n<5;n++){
    float t=A*float(n%3+1)*mv+float(n)*1.7;
    i=q+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x))*(1.+u_distortion*.6);
    c+=1./length(vec2(q.x/(sin(i.x+t)/inten),q.y/(cos(i.y+t)/inten)));
  }
  c/=5.;c=1.17-pow(c,1.4);
  float v=clamp(pow(abs(c),8.),0.,1.);
  vec3 base=mix(u_c[0],u_c[1],clamp(UV.y*.8+.1,0.,1.));
  if(HASIMG()){vec4 im=IMGP(p+vec2(v*.02*u_distortion));return vec4(im.rgb+(u_c[2]*v*.9+u_c[3]*pow(v,3.)*.6)*u_imgMix,im.a);}
  vec3 col=base+u_c[2]*v*.9+u_c[3]*pow(v,3.)*.6;
  return vec4(col,clamp(v*1.2,0.,1.));
}`,

  scanlines: `
#define HANDLES_IMAGE
vec3 screenContent(vec2 uv){
  if(HASIMG()){vec4 im=IMG(uv);return mix(u_c[0],im.rgb,im.a);}
  float sh=floor(u_motion*2.+.5);
  if(u_variant<.5){
    float rows=18.+u_complexity*2.;
    float y=uv.y*rows+u_phase*rows*sh;
    float ri=mod(floor(y),rows);
    float cols=60.;float ci=floor(uv.x*cols);
    float len=h21(vec2(ri,S.x))*cols*.85;
    float glyph=step(.35,h21(vec2(ci,ri)+S))*step(ci,len)*step(2.,ci);
    vec2 cf=fract(vec2(uv.x*cols,y));
    glyph*=step(.15,cf.x)*step(cf.x,.85)*step(.2,cf.y)*step(cf.y,.8);
    return mix(u_c[0],u_c[1],glyph*(.6+u_intensity*.4))+u_c[2]*.08;
  }
  float hz=.36;
  if(uv.y>hz){
    vec3 col=pal(clamp((1.-uv.y)/(1.-hz)*.95,0.,1.));
    vec2 sc=vec2((uv.x-.5)*u_res.x/u_res.y,uv.y-.56);
    float sd=length(sc);
    if(sd<.24){
      float gap=step(fract(uv.y*16.-u_phase*sh),smoothstep(.6,.36,uv.y)*.55);
      col=mix(col,mix(u_c[1],u_c[3],smoothstep(.36,.78,uv.y)),1.-gap);
    }
    return col;
  }
  float z=hz/(hz-uv.y+.002);
  float x=(uv.x-.5)*z*(u_res.x/u_res.y);
  float gz=abs(fract(z*.5-u_phase*sh)-.5)/fwidth(z*.5);
  float gx=abs(fract(x*2.)-.5)/fwidth(x*2.);
  float line=1.-clamp(min(gz,gx),0.,1.);
  return mix(u_c[0]*.6,u_c[1],line*(.5+.5*smoothstep(0.,.3,uv.y)));
}
vec4 look(vec2 p){
  vec2 uv=UV-.5;uv*=1.+dot(uv,uv)*(.12+u_distortion*.35);uv+=.5;
  if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return vec4(0,0,0,1);
  vec3 col=screenContent(uv);
  col*=1.-(.25+u_intensity*.35)*(.5+.5*sin(uv.y*(240.+u_complexity*30.)*PI));
  float mk=mod(floor(gl_FragCoord.x/max(1.,u_res.y/540.)),3.);
  vec3 mask=vec3(mk==0.?1.:.8,mk==1.?1.:.8,mk==2.?1.:.8);
  col*=mix(vec3(1),mask,u_intensity*.6);
  col*=1.-.6*pow(length(UV-.5)*1.25,2.5);
  col*=1.+.04*sin(A*8.);
  col+=pow(max(col-.6,0.),vec3(2.))*.5;
  if(HASIMG())col=mix(IMG(UV).rgb,col,u_imgMix);
  return vec4(col,1.);
}`,

  vhs: `
#define HANDLES_IMAGE
vec3 tape(vec2 uv){
  if(HASIMG()){vec4 im=IMG(uv);return mix(u_c[0],im.rgb,im.a);}
  if(u_variant>.5){
    float b=floor(clamp(uv.x,0.,.999)*7.);
    vec3 bars[7];
    bars[0]=vec3(.85);bars[1]=u_c[1];bars[2]=u_c[2];bars[3]=mix(u_c[1],u_c[2],.5);bars[4]=u_c[3];bars[5]=mix(u_c[3],u_c[1],.5);bars[6]=u_c[0]*1.6;
    vec3 col=bars[int(b)];
    if(uv.y<.24)col=mod(b,2.)==0.?u_c[0]*.7:vec3(.12);
    return col;
  }
  float f=fbmL(vec3(uv*2.+S,0.)+mo(.4));
  return pal(clamp(uv.y*.6+f*.8+.25,0.,1.));
}
vec4 look(vec2 p){
  vec2 uv=UV;
  float fr=u_loop>.5?floor(fract(u_phase)*30.):floor(u_phase*30.);
  float line=floor(uv.y*240.);
  float jitter=(h21(vec2(line,fr)+S)-.5)*.004*(.5+u_distortion);
  float bandY=1.-fract(u_phase*floor(1.+u_motion*2.));
  float inBand=smoothstep(.06,0.,abs(uv.y-bandY));
  uv.x+=jitter+sin(uv.y*30.+A*2.)*.002*(.5+u_distortion*2.)+inBand*(h21(vec2(line,fr*1.3))-.5)*.06*(.4+u_intensity);
  float ch=.004+.01*u_intensity;
  vec3 col=vec3(tape(uv+vec2(ch,0)).r,tape(uv).g,tape(uv-vec2(ch,0)).b);
  float snow=h21(floor(gl_FragCoord.xy/max(1.,u_res.y/360.))+fr*vec2(3.1,7.7));
  col=mix(col,vec3(snow),inBand*.5+.06*u_intensity);
  col*=.9+.1*sin(uv.y*720.*PI);
  col=mix(col,vec3(luma(col)),.15);
  if(HASIMG())col=mix(IMG(UV).rgb,col,u_imgMix);
  return vec4(col,1.);
}`,

  conic: `
vec4 look(vec2 p){
  vec3 m=mo(.4);
  vec2 c=u_mouseOn>.5?MOUSE:vec2(0);
  vec2 q=p-c;
  q+=u_distortion*.45*vec2(noiseL(vec3(p*1.2+S,m.z)),noiseL(vec3(p*1.2+S+4.,m.z)));
  float r=length(q);
  float a=atan(q.y,q.x)/TAU+.5;
  float twist=r*u_intensity*(.15+u_complexity*.05)*(u_variant>.5?-1.:1.);
  vec3 col=palc(a+twist+u_phase*step(.001,u_motion));
  col*=1.-.22*u_intensity*smoothstep(.3,1.8,r);
  return vec4(col,1.);
}`,

  foil: `
vec3 vor(vec2 p){
  vec2 i=floor(p),f=fract(p);float d=8.;vec2 id=vec2(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+h22(i+g+S)-f;float dd=dot(r,r);if(dd<d){d=dd;id=i+g;}}
  return vec3(sqrt(d),id);
}
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float k=2.+u_complexity*.8;
  vec2 q=p*k+u_distortion*.7*vec2(noiseL(vec3(p*2.+S,m.z)),noiseL(vec3(p*2.+S+3.,m.z)));
  vec3 v=vor(q);
  vec2 tilt=(h22(v.yz+7.)-.5)*2.;
  vec3 n=normalize(vec3(tilt*(.35+u_intensity*.6),1.));
  vec2 lp=u_mouseOn>.5?MOUSE:vec2(-.3,.4)+.8*u_motion*vec2(cos(A),sin(A));
  vec3 l=normalize(vec3(lp-p*.4,1.));
  float diff=dot(n,l);
  vec3 col=palc(diff*.6+h21(v.yz)*.15+.1);
  col=mix(col*.5,col,smoothstep(.2,1.,diff));
  vec3 r=reflect(vec3(0,0,-1),n);
  col+=pow(max(dot(r,l),0.),60.+u_reflect*80.)*u_reflect*.6;
  return vec4(min(col,vec3(1.)),1.);
}`,

  cells: `
#define HANDLES_IMAGE
vec3 V(vec2 p){
  vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;vec2 id=vec2(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);vec2 o=h22(i+g+S);
    o=mix(o,.5+.42*sin(TAU*o+A),u_motion);
    vec2 r=g+o-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;
  }
  return vec3(sqrt(d2)-sqrt(d1),id);
}
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float k=1.5+u_complexity*.6;
  vec3 v=V(p*k);
  vec2 off=(h22(v.yz)-.5)*u_refract*.3;
  float lead=1.-smoothstep(.02,.05+.05*u_intensity,v.x);
  vec3 col;float a;
  if(HASIMG()){vec4 im=IMGP(p+off);col=mix(IMGP(p).rgb,im.rgb,u_imgMix);a=im.a;}
  else{col=palc(h21(v.yz+3.)+.12*noiseL(vec3(p*2.+S,m.z)));a=.6+.35*u_intensity;}
  col+=.2*u_distortion*noiseL(vec3(p*7.,m.z))+.14*(1.-smoothstep(0.,.3,v.x));
  col=mix(col,u_c[0]*.35,lead*(.5+.5*u_intensity));
  return vec4(col,max(a,lead*.9));
}`,

  contour: `
vec4 look(vec2 p){
  vec3 m=mo(.4);
  vec2 q=p+u_distortion*.4*vec2(noiseL(vec3(p+S,m.z)),noiseL(vec3(p+S+9.,m.z)));
  float h=clamp(fbmL(vec3(q*.7+S,0.)+m)*1.6+.5,0.,1.);
  float x=h*(4.+u_complexity*2.);
  float f=fract(x);float w=fwidth(x);
  float line=1.-smoothstep(w*.5,w*(1.5+u_intensity*2.5),min(f,1.-f));
  float maj=1.-step(.5,mod(floor(x+.5),5.));
  float L=line*(.5+.5*maj);
  vec3 bg=u_variant>.5?pal(h):u_c[0];
  vec3 lc=u_variant>.5?u_c[0]:pal(.34+.66*h);
  if(u_transparent>.5)return vec4(lc,L);
  return vec4(mix(bg,lc,L),1.);
}`,

  weave: `
vec4 look(vec2 p){
  vec3 m=mo(.2);
  float k=6.+u_complexity*3.;
  vec2 g=p*k;vec2 id=floor(g);vec2 f=fract(g);
  float over=mod(id.x+id.y,2.);
  float wx=sin(f.y*PI)*(.6+.4*noise(vec3(id.x*.37,g.y*.05,S.x)));
  float wy=sin(f.x*PI)*(.6+.4*noise(vec3(id.y*.37,g.x*.05,S.y)));
  float th=mix(wy,wx,over);
  float slub=noiseL(vec3(p*vec2(3.,12.)+S,m.z))*u_distortion;
  float t=clamp(.5+fbmL(vec3(p*.6+S,0.)+m)*.9*u_intensity+slub*.3,0.,1.);
  vec3 col=mix(u_c[0],pal(t),.45+.55*th);
  col*=.55+.55*pow(th,.7);
  return vec4(col,u_transparent>.5?.2+.8*th:1.);
}`,

  engrave: `
#define HANDLES_IMAGE
float tone(vec2 p,vec3 m){
  if(HASIMG()){vec4 im=IMGP(p);return clamp((1.-luma(im.rgb))*im.a,0.,1.);}
  return clamp(fbmL(vec3(p*.8+S,0.)+m)*1.2+.5+dot(p,u_dir)*.25,0.,1.);
}
float lines(vec2 q,float n,float w){float x=q.y*n;float d=abs(fract(x)-.5);float aa=fwidth(x);return 1.-smoothstep(w-aa,w+aa,d);}
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float n=10.+u_complexity*4.;
  float t=tone(p,m);
  vec2 q=rot2(p,.5);
  q.y+=.03*u_distortion*sin(q.x*5.+S.x)+.015*t;
  float ink=lines(q,n,.5*pow(t,.8)*(.6+.5*u_intensity));
  if(u_variant>.5)ink=max(ink,lines(rot2(p,-.6),n,.5*clamp(t*1.6-.7,0.,1.)));
  vec3 c=mix(u_c[0],u_c[1],ink);
  if(HASIMG()){vec4 im=IMGP(p);return vec4(mix(IMG(UV).rgb,c,u_imgMix),im.a);}
  if(u_transparent>.5)return vec4(u_c[1],ink);
  return vec4(c,1.);
}`,

  truchet: `
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float k=1.6+u_complexity*.7;
  vec2 g=p*k+S;vec2 id=floor(g);vec2 f=fract(g)-.5;
  float flip=step(.5,h21(id));
  if(flip>.5)f.x=-f.x;
  vec2 c1=f-.5,c2=f+.5;
  float d1=abs(length(c1)-.5),d2=abs(length(c2)-.5);
  float d=min(d1,d2);
  float w=.05+.15*u_intensity;
  float aa=fwidth(d)*1.5;
  float band=1.-smoothstep(w-aa,w+aa,d);
  vec2 cc=d1<d2?c1:c2;
  float ang=atan(abs(cc.y),abs(cc.x))/(PI*.5);
  float sgn=(d1<d2?1.:-1.)*(flip>.5?-1.:1.)*(mod(id.x+id.y,2.)*2.-1.);
  vec3 lc=palc(ang*sgn*.5+u_phase*step(.001,u_motion));
  lc*=.8+.2*smoothstep(w,0.,d);
  vec3 bg=u_c[0]*(.3+.25*u_distortion*noiseL(vec3(p*3.+S,m.z)));
  if(u_transparent>.5)return vec4(lc,band);
  return vec4(mix(bg,lc,band),1.);
}`,

  twirl: `
#define HANDLES_IMAGE
vec4 look(vec2 p){
  vec3 m=mo(.3);
  vec2 c=u_mouseOn>.5?MOUSE:vec2(0);
  vec2 q=p-c;float r=length(q);
  float amt=(1.+u_distortion*5.)*exp(-r*r*(1.3-u_intensity*.9));
  q=rot2(q,amt*(1.+.35*sin(A)*u_motion))+c;
  if(HASIMG()){vec4 im=IMGP(q);return vec4(mix(IMGP(p).rgb,im.rgb,u_imgMix),im.a);}
  float t=dot(q,u_dir)*(.2+u_complexity*.05)+fbmL(vec3(q*.8+S,0.)+m)*.5;
  vec3 col=palc(t+.5);
  col*=.92+.08*sin(t*TAU*6.);
  return vec4(col,1.);
}`,

  bokeh: `
vec4 look(vec2 p){
  vec3 bg=mix(u_c[0]*.55,u_c[0],smoothstep(-1.5,1.5,p.y));
  vec3 acc=vec3(0);float cov=0.;
  float n=8.+u_complexity*4.;
  for(int i=0;i<48;i++){
    float fi=float(i);if(fi>=n)break;
    vec2 c=(h22(vec2(fi,S.x))-.5)*vec2(3.8,2.5);
    c+=.18*u_motion*vec2(cos(A+fi*1.3),sin(A+fi*.7));
    if(u_mouseOn>.5)c+=(MOUSE-c)*.12*h21(vec2(fi,5.));
    float depth=h21(vec2(fi,S.y+3.));
    float R=.07+.24*depth*(.5+u_intensity*.8);
    float soft=.008+.06*depth*(.4+u_distortion);
    float d=length(p-c);
    float disk=1.-smoothstep(R-soft,R+soft,d);
    float ring=disk*(.65+.35*smoothstep(R*.55,R,d));
    float a=ring*(.22+.4*h21(vec2(fi,13.)))*(.6+.6*u_intensity);
    acc+=pal(.34+.66*h21(vec2(fi,11.)))*a;cov+=a;
  }
  if(u_transparent>.5)return vec4(acc/max(cov,.001),clamp(cov,0.,1.));
  return vec4(bg+acc,1.);
}`,

  synthgrid: `
vec4 look(vec2 p){
  float hz=.02;
  vec3 col=mix(u_c[1],u_c[0],clamp(p.y*.9,0.,1.));
  if(p.y>=hz){
    vec2 sc=vec2(0.,.42);float sr=.4+.1*u_intensity;
    float sd=length(p-sc);
    float sun=1.-smoothstep(sr-.006,sr+.006,sd);
    float yy=(sc.y-p.y)/sr;
    sun*=1.-step(0.,yy)*step(fract(p.y*(10.+u_complexity*2.)),.65*yy);
    vec3 sunc=mix(u_c[3],u_c[2],clamp((p.y-sc.y+sr)/(2.*sr),0.,1.));
    col=mix(col,sunc,sun)+u_c[2]*exp(-max(sd-sr,0.)*5.)*.3*u_intensity;
    col+=u_c[2]*exp(-(p.y-hz)*25.)*.35;
  }else{
    float dz=hz-p.y;
    float z=.35/dz;
    float k=1.+u_complexity*.25;
    vec2 g=vec2(p.x*z*k*.5,z*k*.25+u_phase*floor(2.+u_motion*6.)*step(.001,u_motion));
    g.x+=u_distortion*.5*sin(g.y*1.3)*step(.001,u_distortion);
    vec2 f=.5-abs(fract(g)-.5);vec2 w=fwidth(g);
    float lx=1.-smoothstep(w.x*(1.+2.*u_intensity),w.x*(2.+3.*u_intensity),f.x);
    float lz=1.-smoothstep(w.y*(1.+2.*u_intensity),w.y*(2.+3.*u_intensity),f.y);
    float ln=max(lx,lz)*smoothstep(0.,.06,dz);
    col=mix(u_c[0]*.45,u_c[2],ln)+u_c[2]*exp(-dz*14.)*.45;
  }
  return vec4(col,1.);
}`,

  ribbons: `
// Motion intensity sets how far the ribbons sway each loop: low is a slow drift.
float M;
float rwave(float x,float fi){
  return .42*sin(x*(.75+.08*fi)+fi*1.3+S.x+M*sin(A+fi))*(1.+.35*u_distortion)+.12*u_distortion*sin(x*1.7-M*cos(A)+fi*2.3)+.3*x*.4;
}
vec4 look(vec2 p){
  M=u_motion*u_motion*2.6;
  vec3 col=mix(u_c[1],u_c[0],smoothstep(-1.3,1.1,p.x*.5-p.y*.75));
  col=mix(col,u_c[2],.55*exp(-dot(p-vec2(-1.5,.35),p-vec2(-1.5,.35))*.7));
  float n=clamp(floor(1.+u_complexity*.45),2.,6.);
  for(int i=0;i<6;i++){
    float fi=float(i);if(fi>=n)break;
    float x=p.x+fi*.45;
    float y0=-.75+fi*(1.2/n)+rwave(x,fi);
    float tw=sin(x*.55+fi*1.7+M*cos(A+fi*.7));
    // Smooth twist: abs() would put a sharp corner in the edge where the twist flips.
    float w=(.3+.7*u_intensity)*(.35+.65*sqrt(tw*tw+.08));
    float dy=p.y-y0;
    float t=dy/w;
    float aa=fwidth(t)*1.5;
    float inside=smoothstep(0.,aa,t)*(1.-smoothstep(1.-aa,1.,t));
    float px=fwidth(p.y);
    float e1=exp(-abs(dy)/(px*2.5)),e2=exp(-abs(dy-w)/(px*2.5));
    vec3 rc=pal(clamp(.4+.6*(.5+.5*sin(x*.6+fi*1.1+M*sin(A))),0.,1.));
    float body=inside*(.3+.35*u_intensity)*(.5+.5*smoothstep(1.,0.,t));
    col=mix(col,rc,body);
    col+=rc*inside*exp(-t*2.5)*.3*(.5+u_intensity);
    col+=mix(rc,vec3(1),.4)*(e1*.35+e2*.2)*(.5+.5*u_intensity);
    col+=rc*inside*pow(abs(sin(t*PI*3.)),40.)*.12*u_distortion;
  }
  col*=1.-.04*dot(p,p);
  return vec4(col,1.);
}`,

  folds: `
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float n=clamp(floor(1.+u_complexity*.5),2.,6.);
  float sh=0.;float hi=0.;
  float soft=.025+.12*(1.-u_intensity);
  for(int i=0;i<6;i++){
    float fi=float(i);if(fi>=n)break;
    float side=u_variant>.5?1.:(mod(fi,2.)<.5?1.:-1.);
    float ang=side*(.5+.12*sin(fi*2.1+S.x))+.06*u_distortion*sin(A+fi);
    vec2 dir=vec2(cos(ang),sin(ang));
    float d=dot(p,dir)*(.32+.1*fi)+fi*1.37+S.y+.2*u_motion*sin(A+fi*1.9);
    float f=fract(d);
    // a slow rise, then a soft crease back down
    float s=smoothstep(0.,1.,f)*(1.-smoothstep(1.-soft,1.,f));
    sh+=(s-.45)/sqrt(n);
    hi+=exp(-(1.-f)*10.)*(1.-smoothstep(1.-soft*.5,1.,f));
  }
  float blot=fbmL(vec3(p*.4+S,0.)+m);
  float shade=.5+sh*(.35+.4*u_intensity)+blot*.45;
  vec3 col=pal(clamp(shade,0.,1.));
  if(u_variant>.5){
    vec2 q=rot2(p,1.07);
    float fib=noiseL(vec3(q*vec2(1.,22.)+S,m.z))*.5+noiseL(vec3(q*vec2(.7,50.)+S+4.,m.z))*.3;
    col+=fib*.04*(.5+u_distortion)+hi*.16;
  }
  return vec4(col,1.);
}`,

  bubbles: `
vec4 look(vec2 p){
  vec3 col=mix(u_c[1],u_c[2],smoothstep(-1.2,1.,-p.y*.8+p.x*.2));
  float n=clamp(floor(3.+u_complexity*.5),3.,8.);
  for(int i=0;i<8;i++){
    float fi=float(i);if(fi>=n)break;
    vec2 c=(h22(vec2(fi,S.x))-.5)*vec2(3.4,2.2)+.22*u_motion*vec2(cos(A+fi*2.1),sin(A+fi*1.3));
    if(i==0&&u_mouseOn>.5)c=MOUSE;
    float R=.75+.6*h21(vec2(fi,S.y))*(.6+u_intensity*.8);
    float d=length(p-c);
    float aa=fwidth(d)*1.2;
    float inside=1.-smoothstep(R-aa,R+aa,d);
    float rim=smoothstep(.0,1.,d/R);
    vec3 tint=mix(u_c[3],u_c[0],pow(rim,1.6)*(.7+.3*u_distortion));
    col=mix(col*(1.-.07*inside),tint,inside*(.3+.15*u_intensity));
  }
  return vec4(col,1.);
}`,

  shift: `
vec4 look(vec2 p){
  vec3 m=mo(.25);
  vec2 w=u_distortion*.5*vec2(noiseL(vec3(p*.4+S,m.z)),noiseL(vec3(p*.4+S+5.,m.z)));
  vec3 L=mix(u_L[2],u_L[0],smoothstep(-.4,1.4,-p.x*.45-p.y*.8+w.x));
  float spread=.25+.45*(1.-u_intensity);
  vec2 l1=vec2(-1.8,1.1)+.45*u_motion*vec2(cos(A),sin(A))+w;
  vec2 l2=vec2(1.8,-1.1)+.45*u_motion*vec2(sin(A),-cos(A))-w;
  L=mix(L,u_L[1],exp(-dot(p-l1,p-l1)*spread));
  L=mix(L,u_L[3],exp(-dot(p-l2,p-l2)*spread));
  return vec4(fromLab(L),1.);
}`,

  trimesh: `
float tline(float d,float w){float f=abs(fract(d+.5)-.5);float aa=fwidth(d)*1.2;return 1.-smoothstep(w-aa,w+aa,f);}
vec4 look(vec2 p){
  vec3 m=mo(.3);
  float sw=u_motion*1.6;
  float wv=sin(p.x*1.2+S.x+sw*sin(A))+.6*sin(p.x*2.3-p.y*.6+S.y+sw*cos(A));
  vec2 q=p;
  q.x+=.22*u_distortion*wv*(1.+.35*p.y);
  q.y*=1.+.12*p.x*u_distortion;
  vec2 g=q*(1.2+u_complexity*.35);
  float d1=g.x,d2=dot(g,vec2(.5,.8660254)),d3=dot(g,vec2(.5,-.8660254));
  float lw=.012+.02*u_intensity;
  float ln=max(tline(d1,lw),max(tline(d2,lw),tline(d3,lw)));
  float face=h21(vec2(floor(d1),floor(d2)+floor(d3)*7.)+S);
  float shade=clamp(.5+.32*wv+.25*fbmL(vec3(p*.5+S,0.)+m)+(face-.5)*.06,0.,1.);
  vec3 col=pal(shade);
  col=mix(col,pal(max(shade-.25,0.))*.9,ln*.45);
  col*=1.-.4*smoothstep(.7,2.,length(p*vec2(.62,1.)));
  return vec4(col,1.);
}`,

  starfield: `
vec4 look(vec2 p){
  vec2 q=p-(u_mouseOn>.5?MOUSE*.3:vec2(0));
  float r=length(q*vec2(.85,1.));
  vec3 col=mix(u_c[1],u_c[0],smoothstep(.05,1.5+.4*u_intensity,r));
  float Lc=clamp(floor(3.+u_complexity*.5),3.,8.);
  float spd=step(.001,u_motion)*(u_motion>.7?2.:1.);
  vec3 acc=vec3(0);
  for(int i=0;i<8;i++){
    float fi=float(i);if(fi>=Lc)break;
    float z=fract(fi/Lc-u_phase*spd);
    vec2 g=q*mix(.6,7.,z)*(2.2+u_distortion)+vec2(fi*17.3,fi*9.1)+S;
    vec2 id=floor(g);vec2 f=fract(g)-.5;
    float h=h21(id+fi*3.7);
    vec2 sp=(h22(id+fi)-.5)*.7;
    float d=length(f-sp);
    float sz=.02+.035*pow(h21(id+11.),3.)*3.;
    float star=exp(-d*d/(sz*sz))+.25*exp(-d*d/(sz*sz*9.));
    float fade=smoothstep(1.,.7,z)*smoothstep(0.,.12,z);
    acc+=pal(.4+.6*h21(id+5.))*star*step(.84,h)*fade*(.7+.9*u_intensity);
  }
  col+=acc;
  if(u_transparent>.5){float a=clamp(max(acc.r,max(acc.g,acc.b)),0.,1.);return vec4(acc/max(a,.001),a);}
  return vec4(col,1.);
}`,

  bars: `
vec4 look(vec2 p){
  vec3 m=mo(.2);
  float b=.3;
  float across=p.x*cos(b)-p.y*sin(b);
  vec3 col=fromLab(mix(u_L[0],u_L[1],smoothstep(-1.6,1.2,p.x*.35+p.y*.6+.3*noiseL(vec3(p*.5+S,m.z)))));
  col=mix(col,u_c[3],.6*smoothstep(.4,2.,p.x*.7-p.y*.6));
  col=mix(col,u_c[2],.35*exp(-dot(p-vec2(-.3,.1),p-vec2(-.3,.1))*.8));
  float n=clamp(floor(2.+u_complexity*.4),2.,6.);
  for(int j=0;j<6;j++){
    float fj=float(j);if(fj>=n)break;
    float k=1.1+fj*.9;
    float xx=across*k+fj*3.1+S.x+u_motion*.7*sin(A+fj*1.3);
    float id=floor(xx);float f=fract(xx);
    float h=h21(vec2(id,fj+S.y));
    float w=.15+.6*h21(vec2(id,fj+5.));
    float aa=fwidth(xx)*1.2;
    float on=step(.5,h)*smoothstep(0.,aa,f)*(1.-smoothstep(w-aa,w,f));
    float lift=h21(vec2(id,fj+9.));
    float sh=.6+.4*sin(A*2.+lift*TAU);
    float a=on*(.12+.22*u_intensity)*sh;
    col=lift>.5?mix(col,col*1.35+.02,a):mix(col,col*.62,a);
  }
  return vec4(col,1.);
}`,

  glitter: `
vec4 look(vec2 p){
  vec2 c=vec2(0.,.12);
  float r=length((p-c)*vec2(.75,1.));
  vec3 col=fromLab(mix(mix(u_L[3],u_L[2],smoothstep(0.,.7,r)),u_L[1],smoothstep(.5,1.5,r)));
  col=mix(col,u_c[0],smoothstep(-.1,.95,-p.y)*.85);
  vec2 q=rot2(p-c,u_motion*.12*sin(A))+c;
  float sp=0.;
  for(int i=0;i<3;i++){
    float fi=float(i);
    float k=(90.-fi*28.)*(.7+u_complexity*.06);
    vec2 g=q*k+fi*13.7+S;
    vec2 id=floor(g);vec2 f=fract(g)-.5;
    float h=h21(id+fi);
    float dens=(.35+.5*u_intensity)*(1.-.5*smoothstep(.3,1.4,r));
    vec2 o=(h22(id+3.)-.5)*.6;
    float d=length(f-o);
    float sz=.06+.1*fi*.5;
    float tw=.55+.45*sin(A*floor(1.+h*3.)+h*TAU);
    sp+=step(1.-dens,h)*exp(-d*d/(sz*sz))*tw*(1.-fi*.2);
  }
  vec2 gb=q*3.2+S;vec2 ib=floor(gb);vec2 fb=fract(gb)-.5;
  vec2 ob=(h22(ib+7.)-.5)*.5+.08*u_motion*vec2(cos(A+ib.x),sin(A+ib.y));
  float br=.08+.16*h21(ib+4.);
  float bk=(1.-smoothstep(br*.5,br,length(fb-ob)))*step(.7,h21(ib+2.))*.14*(.4+u_distortion);
  col+=vec3(1.)*(sp*.9+bk);
  return vec4(min(col,vec3(1.)),1.);
}`,

  neonrings: `
vec4 look(vec2 p){
  vec2 q=p-(u_mouseOn>.5?MOUSE*.2:vec2(0));
  float r=length(q);
  float a=atan(q.y,q.x);
  vec3 acc=vec3(0);
  float n=clamp(floor(4.+u_complexity*.6),4.,10.);
  float px=fwidth(r);
  for(int i=0;i<10;i++){
    float fi=float(i);if(fi>=n)break;
    float R=.55+.47*fi/max(n-1.,1.);
    float dir=mod(fi,2.)<.5?1.:-1.;
    float turns=floor(1.+h21(vec2(fi,S.x))*1.99);
    float rot=dir*turns*A*step(.001,u_motion)+u_distortion*.4*sin(A+fi);
    float a0=h21(vec2(fi,S.y))*TAU;
    float len=(.4+.55*h21(vec2(fi,7.)))*TAU;
    // Distance to the arc itself, with round caps at both ends.
    float half_=len*.5;
    float dd=abs(mod(a-a0-rot-half_+PI,TAU)-PI);
    float along=max(dd-half_,0.)*R;
    float d=length(vec2(along,r-R));
    float core=1.-smoothstep(px*.7,px*2.,d);
    float glow=exp(-d*(18.-10.*u_intensity))*.5+exp(-d*70.)*.5;
    vec3 lc=palc(fi/4.+.01);
    acc+=lc*glow+mix(lc,vec3(1.),.75)*core;
  }
  if(u_transparent>.5){float al=clamp(max(acc.r,max(acc.g,acc.b)),0.,1.);return vec4(acc/max(al,.001),al);}
  return vec4(acc,1.);
}`,

  cornerglow: `
// A soft diagonal sweep of light from one corner; the far side stays dark for copy.
// variant: 0 bottom right, 1 bottom left, 2 top right, 3 top left.
vec4 look(vec2 p){
  float v=floor(u_variant+.5);
  vec2 q=p*vec2(mod(v,2.)<.5?1.:-1.,v<1.5?1.:-1.);
  vec2 lp=vec2(cos(A),sin(A))*.6*u_motion;
  // Distance across the diagonal, bowed into a gentle curve.
  vec2 n=normalize(vec2(1.,-1.35));
  float along=dot(q,vec2(-n.y,n.x));
  float s=dot(q,n)+.06*along*along;
  // Slow swells travel along the edge.
  s+=(noise(vec3(along*.32+S.x,lp*.7+S.y))-.5)*(.1+.4*u_distortion);
  s+=.07*u_motion*sin(along*.6+A);
  float edge=-.85-1.2*(u_intensity-.5);
  // Each loop the light eases back into the corner, then flows out again.
  edge+=(.5-.5*cos(A))*1.9*u_motion;
  float t=clamp((s-edge)/2.5,0.,1.);
  t=smoothstep(0.,1.,pow(t,.85));
  vec3 col=t<.66?pal(t):mix(pal(.66),u_c[3],smoothstep(.66,1.,t));
  col=mix(col,mix(u_c[2],vec3(.93,.38,.95),.7),.55*exp(-pow((t-.7)/.09,2.)));
  // Triangular dither of about one 8-bit step, so the long dark blends never show bands.
  vec2 fc=gl_FragCoord.xy+fract(u_phase*7.)*91.;
  col+=(h21(fc)+h21(fc+17.3)-1.)*(1.5/255.);
  if(u_transparent>.5)return vec4(col,smoothstep(0.,.3,t));
  return vec4(col,1.);
}`,
};

export const fragmentSource = (look: Look, precision: Precision) =>
  `#version 300 es\nprecision ${precision} float;\n${COMMON}\n${LOOKS[look]}\n${MAIN}`;
