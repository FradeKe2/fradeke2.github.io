/* Féodalis — affichage. Tout le monde vit sur une même grille de pixels, fixée au terrain (TX pixels par case) :
   1. villes, champs et routes sont posés dans une première image, le décor ;
   2. la carte (relief, territoires, mer, saisons) absorbe ce décor : même lumière, même neige, même teinte de royaume ;
   3. soldats, chariots, navires et bannières s'y ajoutent, pixel pour pixel ;
   4. l'ensemble est agrandi à l'écran sans flou, et la brume se lève quand on prend de la hauteur.
   Un canevas 2D par-dessus porte les noms, les flèches et les écussons. */
(function (root) {
'use strict';
const { R } = root.Feodalis, PX = root.FeodalisPixel, { TX } = PX, { K, U, shore, moat } = root.FeodalisVillages, { tr, nom, bas, capitales, lang, police, traits, place } = root.FeodalisLangue, TITRE = police(1), TEXTE = police();
/* Laines teintes : garance, guède, gaude, noix… une couleur bien distincte par royaume */
const DYES = [[178,52,42],[45,92,140],[214,160,44],[92,126,62],[122,62,112],[214,112,52],[58,138,134],[158,120,72],[84,74,140],[196,88,110],[134,150,58],[40,70,92],[190,136,150],[106,60,40],[108,156,190],[150,40,70],[60,104,66],[226,190,110],[120,110,150],[176,96,60],[74,122,160],[150,160,120],[92,40,60],[200,150,80],[48,112,104],[164,76,140],[110,130,100],[136,86,50]];
/* Petits noms de la carte : Almendra SC n'a ni ğ, ni ł, ni č, et le gras d'Almendra non plus. Un nom qui en porte (et tout le polonais et le turc, pour l'unité) prend une police qui les a. */
const RARE = /[^\x00-\xffœŒ’–]/, PLEIN = /pl|tr|ar|hi|zh|ja/.test(lang), petit = m => PLEIN || RARE.test(m) ? TEXTE : '"Almendra SC", ', plaque = m => PLEIN || RARE.test(m) ? 'Caudex, ' + TEXTE : '"Almendra SC", ';
/* Fondu : 0 sous a, 1 au-dessus de b. Rien n'entre en scène d'un coup quand on change de hauteur. */
const fondu = (z, a, b) => { const t = Math.max(0, Math.min(1, (z - a) / (b - a))); return t * t * (3 - 2 * t); }, PETITS = /^(gens|fumee|mouton|cogue|s\d)/;
const css = (c, k = 1, a = 1) => `rgba(${c.map(v => Math.min(255, v * k) | 0).join(',')},${a})`;

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uOwn,uTer;uniform sampler2D uElev,uShade,uRiv,uCoast,uPal,uCity,uDec,uVas;
uniform vec2 uOrg,uMap;uniform float uPx,uLow,uTX,uZ,uT,uC;uniform vec4 uSea;uniform vec2 uFroid;uniform int uHov,uSel;uniform ivec2 uDe;
out vec4 o;
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 RO=mat2(.8,.6,-.6,.8);float fb(vec2 p){float a=ns(p);p=RO*p*2.07+3.1;a+=.5*ns(p);p=RO*p*2.03+1.7;a+=.25*ns(p);return a/1.75;}
// le chef d'un domaine : le suzerain pour un vassal, soi-même sinon
int chef(int i){if(i<1)return i;float s=texelFetch(uVas,ivec2(i,1),0).r;return s>.5?int(s+.5):i;}
// hachures d'une terre coupée, sur la grille des pixels ; leur pas double quand on recule, en fondu
float raie(vec2 p){vec2 q=mix(p,floor(p*uTX)/uTX,uLow);float e=max(0.,log2(16./uC)-1.),n=floor(e),v=0.;for(int k=0;k<2;k++){float P=2.*exp2(n+float(k)),a=abs(fract((q.x+q.y)/P)-.5)*2.,b=step(.58,a);v+=mix(smoothstep(.5,.66,a),b,uLow)*(k==0?1.-smoothstep(.6,1.,e-n):smoothstep(.6,1.,e-n));}return v;}
vec3 ground(int t){
  vec3 pl=mix(mix(vec3(.70,.73,.44),vec3(.79,.74,.44),uSea.y),vec3(.78,.71,.47),uSea.z);
  vec3 fo=mix(mix(vec3(.40,.54,.31),vec3(.37,.50,.30),uSea.y),vec3(.64,.50,.29),uSea.z*.8);
  if(t==2)return pl;if(t==3)return mix(fo,pl,.18);if(t==4)return vec3(.70,.62,.42);if(t==5)return vec3(.74,.70,.64);if(t==6)return vec3(.88,.77,.55);return vec3(.45,.62,.62);}
void main(){
  vec2 p=uOrg+gl_FragCoord.xy*uPx,uv=p/uMap;float px=uPx;
  // le décor s'estompe quand on prend de la hauteur
  vec4 dc=texelFetch(uDec,ivec2(gl_FragCoord.xy)-uDe,0)*mix(1.,.64,smoothstep(6.,1.6,uC));
  vec2 pw=p+(vec2(ns(p*.9),ns(p*.9+17.3))-.5)*.7;
  vec2 c=floor(pw),f=pw-c;vec3 wx=vec3(.5*(1.-f.x)*(1.-f.x),.75-(f.x-.5)*(f.x-.5),.5*f.x*f.x),wy=vec3(.5*(1.-f.y)*(1.-f.y),.75-(f.y-.5)*(f.y-.5),.5*f.y*f.y);
  ivec2 M=ivec2(uMap)-1;int id[9];float w[9];float land=0.,lake=0.,forest=0.;vec3 g=vec3(0);float fresh=0.,coupe=0.;
  for(int k=0;k<9;k++){ivec2 q=clamp(ivec2(c)+ivec2(k%3-1,k/3-1),ivec2(0),M);float ww=wx[k%3]*wy[k/3];int t=int(texelFetch(uTer,q,0).r);uvec2 ow=texelFetch(uOwn,q,0).rg;
    if(t>=2){land+=ww;g+=ground(t)*ww;id[k]=int(ow.r);w[k]=ww;fresh+=ww*float(ow.g>>1)/127.;coupe+=ww*float(ow.g&1u);if(t==3)forest+=ww;}else{id[k]=-1;w[k]=0.;if(t==1)lake+=ww;}}
  bool out_=any(lessThan(p,vec2(0)))||any(greaterThan(p,uMap));
  float elev=texture(uElev,uv).r,shade=texture(uShade,uv).r*2.;
  vec3 col;
  if(land+lake*.0<.5||out_){
    float d=texture(uCoast,uv).r*16./max(1.,2.3/uC);   // distance au rivage, en cases, resserrée quand on recule
    float deep=clamp(1.-elev/.376,0.,1.);
    vec3 A=vec3(.33,.55,.58),B=vec3(.11,.29,.40),C=vec3(.05,.145,.245);
    col=mix(A,B,smoothstep(0.,7.5,d+ns(p*.25)*2.));col=mix(col,C,smoothstep(.0,.9,deep)*.88);
    if(lake>.3)col=vec3(.24,.45,.52);
    // houle : reflets fins et lents, plus nets de près
    float z=smoothstep(2.,9.,uZ);vec2 q=p*vec2(1.,2.3)+vec2(uT*.05,0.);float w1=ns(q*1.7+vec2(uT*.16,uT*.05)),w2=ns(q*3.1-vec2(uT*.12,-uT*.08));col+=(smoothstep(.62,.80,w1*.6+w2*.4))*z*.085*vec3(.75,.95,1.);col*=1.+(ns(p*.33+uT*.015)-.5)*.12;
    // liserés du rivage, à la manière des vieilles cartes, et écume
    float a=abs(fract(d*.42-uT*.03)-.5);col+=smoothstep(.09+px*.2,.02,a)*smoothstep(7.,1.,d)*.075*step(.2,d)*(1.-step(.3,lake));col=mix(col,vec3(.80,.88,.86),smoothstep(.75,.1,d+ns(p*2.3+uT*.12)*.6)*.38*smoothstep(1.5,6.,uZ));
    if(out_){float e=max(max(-p.x,p.x-uMap.x),max(-p.y,p.y-uMap.y));col=mix(vec3(.045,.115,.185),vec3(.03,.065,.105),smoothstep(0.,40.,e));}
    col=mix(col,floor(col*44.+.5)/44.,uLow);o=vec4(col*(1.-dc.a)+dc.rgb,1);return;}
  g/=land;float city=texture(uCity,uv).r;g=mix(g,mix(vec3(.72,.71,.44),vec3(.74,.67,.46),uSea.z),smoothstep(.15,.7,city)*.8);
  // arbres au plus près
  float bois=0.;
  if(uZ>5.){float sh=0.,tr=0.;vec3 tc=vec3(0);vec2 b=floor(p*1.25);
    for(int k=0;k<9;k++){vec2 q=b+vec2(k%3-1,k/3-1);vec2 ce=(q+.25+.5*vec2(h1(q),h1(q+9.)))/1.25;float r=.30+.16*h1(q+4.);vec2 v=p-ce;
      // trop loin de cet arbre pour en voir l'ombre, le tronc ou le feuillage
      float R=(r+px)*1.17;if(v.x<-R||v.x>max(R,r+.27)||v.y<-max(R,r*1.76)||v.y>max(R,r+max(.31,2.4/uTX)))continue;int tt=int(texelFetch(uTer,clamp(ivec2(ce),ivec2(0),M),0).r);if(tt!=3&&!((tt==2||tt==4)&&h1(q+31.)>.972)||tt==3&&ns(ce*.42+7.)<.20||texture(uCity,ce/uMap).r>.3||texture(uRiv,ce/uMap).r>.15)continue;
      float so=length(v-vec2(.16,.2));sh=max(sh,mix(smoothstep(r+.1,r-.1,so),step(so,r),uLow));float al2=clamp((texture(uElev,ce/uMap).r-.376)/.624,0.,1.);bool pin=h1(q+17.)<smoothstep(.10,.30,al2)*.95;if(uLow>0.&&abs(v.x)<1.05/uTX&&v.y>r*.6&&v.y<r+2.4/uTX){vec3 fu=vec3(.42,.29,.20)*(v.x<0.?1.1:.7);tc=tr>0.?mix(tc,fu,uLow):fu;tr=max(tr,uLow);}float dd;if(!pin)dd=length(v)*(.86+.34*ns(normalize(v+1e-4)*1.7+q*3.7));else{float y=(v.y+r*1.75)/(r*2.7),wd=r*(.18+.82*y)*(.72+.28*fract(y*3.01));dd=y<0.||y>1.?9.:abs(v.x)<=wd?r*min(.98,abs(v.x)/wd):9.;}float m=mix(smoothstep(r+px,r-px,dd),step(dd,r),uLow);if(m>0.){float li=.72+.55*clamp(dot(v,vec2(-.6,-.7))/r*.7+.4,0.,1.);if(uLow>0.){float l2=floor((li+(h1(floor(p*uTX))-.5)*.26)*6.)/6.;if(dd>r-1.15/uTX)l2*=dot(v,vec2(.6,.7))>0.?.58:.78;li=mix(li,l2,uLow);}vec3 base=mix(mix(vec3(.30,.46,.25),vec3(.27,.41,.24),uSea.y),mix(vec3(.72,.40,.16),vec3(.62,.50,.18),h1(q+2.)),uSea.z*.85);if(pin)base=vec3(.21,.37,.28);base*=(.84+.3*h1(q+13.))*(.86+.3*ns(ce*.16+3.));base=mix(base,vec3(.42,.42,.38),uSea.w*.55);base*=mix(.9+.25*smoothstep(.0,.6,ns(v*13.+q*3.)),1.,uLow);tc=mix(tc,base*li,m);tr=max(tr,m);}}
    float zf=smoothstep(5.,8.,uZ);g=mix(g,g*.72,sh*zf);g=mix(g,tc,tr*zf);bois=tr*zf;}
  // neige : altitude + hiver
  float alt=clamp((elev-.376)/.624,0.,1.);alt*=alt;float lat=uFroid.x+uFroid.y*(1.-uv.y);
  float snow=smoothstep(.60,.80,alt+ns(p*.6)*.10);float wi=uSea.w>0.?uSea.w*smoothstep(.15,.62,alt*1.4+lat*.62+fb(p*.10)*.40-.145):0.;snow=max(snow,wi*.82);if(uLow>0.)snow=mix(snow,clamp(floor(snow*7.+h1(floor(p*uTX)+11.)*.9)/7.,0.,1.),uLow);
  vec3 cover=mix(g,vec3(.93,.94,.93),snow*(1.-.6*bois));
  float relief=mix(1.,shade,.95-.33*smoothstep(8.,16.,uC));if(uLow>0.)relief=mix(relief,(floor(relief*15.+h1(floor(p*uTX)+5.)*.8)+.1)/15.,uLow);vec3 light=mix(vec3(.62,.66,.78),vec3(1.06,1.04,.98),clamp(relief*.62-.05,0.,1.)*1.)*(.42+.62*relief);col=cover*light;
  float gr=fb(p*1.9);if(uLow>0.)gr=mix(gr,(floor(gr*7.+h1(floor(p*uTX)+3.)*.8)+.2)/7.,uLow);col*=1.+(gr-.5)*.15*smoothstep(.7,2.6,uZ);
  // de près : touffes d'herbe, fleurs et cailloux, dessinés au pixel
  if(uLow>0.&&snow<.4){vec2 T=floor(p*uTX),b=floor(T/9.),l=T-b*9.-floor(vec2(h1(b+5.),h1(b+8.))*6.);float hh=h1(b),k=smoothstep(8.,14.,uC)*uLow;
    if(hh>.76){bool a=(l.y==1.&&(l.x==0.||l.x==2.))||(l.y==2.&&l.x==1.);if(a)col*=mix(1.,.76,k);else if(l.y==0.&&(l.x==0.||l.x==2.)&&hh>.88)col*=mix(1.,1.14,k);}
    else if(hh<.035&&l.x>=0.&&l.y>=0.&&l.x<3.&&l.y<2.)col=mix(col,vec3(.62,.60,.57)*(l.y<1.&&l.x<2.?1.12:.72),k*.9);}
  // territoires
  int best=0;float bw=-1.;for(int k=0;k<9;k++){if(id[k]<0)continue;float a=0.;for(int j=0;j<9;j++)if(id[j]==id[k])a+=w[j];if(a>bw+1e-5){bw=a;best=id[k];}}
  int mien=chef(best);float parent=0.;for(int k=0;k<9;k++)if(id[k]>0&&id[k]!=best&&chef(id[k])==mien)parent+=w[k]; // le voisin est du même domaine
  float sec=(land-bw-parent*.55)/land;bw/=land;                   // part du voisin : 0,5 pile sur la frontière
  float fe=0.;if(uC<3.4)for(int k=0;k<4;k++){vec2 dr=k<2?vec2(k*2-1,0):vec2(0,k*2-5);ivec2 q=clamp(ivec2(p+dr*max(.6,.75/uC)),ivec2(0),M);if(int(texelFetch(uTer,q,0).r)>=2){int v=int(texelFetch(uOwn,q,0).r);if(v!=best)fe=max(fe,chef(v)==mien?.45:1.);}}
  vec3 dk=dc.rgb*mix(vec3(1.),light,.8);
  if(best>0){vec4 P=texelFetch(uPal,ivec2(best,0),0);bool minor=P.a<.75;
    vec2 pn=p+(vec2(fb(p*1.3),fb(p*1.3+31.))-.5)*3.2;float near=0.,rr=max(1.,1.9/uC);for(int k=0;k<8;k++){float a=float(k)*.7854;ivec2 q=clamp(ivec2(pn+vec2(cos(a),sin(a))*(k%2==0?2.2:3.4)*rr),ivec2(0),M);if(int(texelFetch(uTer,q,0).r)>=2){int v=int(texelFetch(uOwn,q,0).r);if(v!=best)near+=chef(v)==mien?.35:1.;}}
    float band=near/8.;
    // un vassal prend peu à peu les couleurs de son maître : du côté de celui-ci et le long des frontières
    if(mien!=best){vec4 v=texelFetch(uVas,ivec2(best,0),0);float ma=texelFetch(uVas,ivec2(best,1),0).g,s=smoothstep(-1.,1.,dot(p-v.xy,v.zw)+(fb(p*.09+7.)-.5)*.5);P.rgb=mix(P.rgb,texelFetch(uPal,ivec2(mien,0),0).rgb,clamp(mix(.16,.86,s)+ma*.12+band*.35,0.,.95));minor=false;}
    float zm=smoothstep(4.5,15.,uC);float k=minor?mix(.36,.12,zm)+mix(.26,.34,zm)*band:mix(.52,.20,zm)+mix(.30,.46,zm)*band;vec3 t=P.rgb;
    // lavis : la teinte se dépose un peu inégalement, comme l'encre sur le vélin
    t*=.93+.14*fb(p*.22+3.);
    vec3 tint=t*(.50+.56*relief);col=mix(col,tint,k);dk=mix(dk,tint*dc.a,k*.42);
    if(best==uHov){col=mix(col,vec3(1.,.97,.88),.13);dk=mix(dk,vec3(1.,.97,.88)*dc.a,.08);}if(best==uSel)col=mix(col,vec3(1.,.97,.88),.10+.06*sin(uT*4.));
    float ln=(sec)*1.;float edge=max(smoothstep(.5-clamp(px*(minor?1.0:1.7),.02,.5)-.10,.5-.03,ln),fe*smoothstep(3.4,2.,uC)*(minor?.6:.85));col=mix(col,P.rgb*(minor?mix(.40,.22,zm):.26),edge*(minor?mix(.55,.85,zm):.9));
  }else{float ln=sec;col=mix(col,col*.72,smoothstep(.40,.5,ln)*.5);}
  if(coupe>.01){float r=raie(p)*smoothstep(.35,.6,coupe/land);float gris=dot(col,vec3(.3,.59,.11));col=mix(col,vec3(gris)*vec3(1.02,.97,.92),.30*min(1.,coupe/land));col=mix(col,vec3(.17,.09,.09),r*.36);dk=mix(dk,vec3(.17,.09,.09)*dc.a,r*.22);}
  col=mix(col,vec3(1.,.93,.74),fresh*.55);
  float cl=smoothstep(.5+clamp(px*1.6,.03,.42),.5,land);col=mix(col,vec3(.10,.17,.17),cl*.75);
  float rv=texture(uRiv,uv).r;if(rv>.02){float far=smoothstep(1.8,.8,uC);float bk=smoothstep(.06,.26,rv);col=mix(col,vec3(.16,.20,.14),bk*.62);
    vec3 wa=mix(vec3(.17,.40,.48),vec3(.72,.82,.84),uSea.w*.6*clamp(lat,0.,1.));float zz=smoothstep(4.,11.,uZ);wa*=1.+zz*(.22*(ns(p*vec2(2.1,2.1)+vec2(uT*.35,uT*.21))-.5)+.12*(ns(p*5.3-vec2(uT*.4,uT*.15))-.5));wa=mix(wa,vec3(.80,.90,.90),zz*.30*smoothstep(.66,.84,ns(p*3.1+vec2(-uT*.5,uT*.33))));
    col=mix(col,wa,smoothstep(mix(.26,.12,far),mix(.44,.40,far),rv)*.97);}
  col=mix(col,floor(col*32.+.5)/32.,uLow);
  col=col*(1.-dc.a)+dk;
  o=vec4(pow(clamp(col,0.,1.),vec3(.97)),1);}`;

/* ---------- Tuiles : une ville, un château ---------- */
/* Filet : une image absente ou incomplète se lit noire et opaque, alors que le coin d'une vraie tuile est toujours vide. Coin plein, rien n'est dessiné. */
const VT = `#version 300 es
uniform vec4 uBox;uniform vec2 uRes;uniform sampler2D uTex;out vec2 q;
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=textureLod(uTex,vec2(0),0.).a>.5?vec4(2,2,2,1):vec4((uBox.xy+q*uBox.zw)/uRes*2.-1.,0,1);}`;
const FT = `#version 300 es
precision highp float;uniform sampler2D uTex;uniform float uA;in vec2 q;out vec4 o;void main(){o=texture(uTex,q)*uA;}`;
/* ---------- Routes et ponts : chaque pixel de terrain sait s'il est sur la chaussée ---------- */
const VR = `#version 300 es
layout(location=0)in vec3 A;layout(location=1)in vec3 B;uniform vec2 uOrg,uRes;uniform float uPx,uW;out vec2 a,b;out float l0;
void main(){a=A.xy;b=B.xy;l0=A.z;vec2 d=b-a;float n=max(length(d),1e-4);d/=n;float m=uW*.5+uPx*2.+.3;vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec2 p=(c.x<0.?a:b)+d*c.x*m+vec2(-d.y,d.x)*c.y*m;gl_Position=vec4((p-uOrg)/uPx/uRes*2.-1.,0,1);}`;
const FR = `#version 300 es
precision highp float;uniform vec2 uOrg;uniform float uPx,uTX,uW,uLow,uSn,uA;uniform int uKind,uPass;in vec2 a,b;in float l0;out vec4 o;
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec2 p=uOrg+gl_FragCoord.xy*uPx,d=b-a;float n=max(length(d),1e-4);d/=n;float u=dot(p-a,d),t=clamp(u,0.,n);vec2 q=p-a-d*t;float e=length(q),v=dot(p-a,vec2(-d.y,d.x)),s=(l0+u)*uTX,hw=uW*.5;vec2 T=floor(p*uTX);float r=h1(T),al=1.;vec3 c;
  if(uKind>=5){ // ponts : bois ou pierre, tabliers, parapets et ombre sur l'eau
    if(u<0.||u>n)discard;bool st=uKind==6;if(uPass==0){vec2 z=p-vec2(0.,2.5/uTX)-a;float vz=dot(z,vec2(-d.y,d.x)),uz=dot(z,d);if(abs(vz)>hw||uz<0.||uz>n)discard;o=vec4(vec3(.05,.05,.12)*.45,.45)*uA;return;}
    if(abs(v)>hw)discard;float ed=step(hw-1.4/uTX,abs(v));c=st?vec3(.80,.75,.66):vec3(.68,.50,.31);c*=st?(mod(floor(s)+2.*floor((v+4.)*uTX/2.),5.)<1.?.80:.96+.1*r):(mod(floor(s),2.)<1.?.80:1.);if(ed>.5)c=(st?vec3(.90,.86,.78):vec3(.50,.34,.21))*(v*sign(d.x+1e-5)<0.?1.08:.72);c=mix(c,vec3(.90,.92,.95),uSn*(1.-ed)*.5);o=vec4(c,1)*uA;return;}
  float jit=(r-.5)/uTX*1.1*uLow;if(uPass==0){hw+=1./uTX;al=uLow;}al*=mix(smoothstep(hw+uPx*.6,hw-uPx*.6,e),step(e,hw+jit),uLow);if(al<=0.)discard;
  if(uKind==1){if(uPass==0)discard;if(h1(floor(T/3.))<.22||r<.12)al*=1.-uLow;if(al<=0.)discard;c=vec3(.58,.44,.28)*(r>.8?1.12:1.);al*=.86;}
  else if(uKind==2){c=uPass==0?vec3(.46,.34,.21):vec3(.71,.56,.36)*(abs(abs(v)-.09)<.05?.84:1.)*(r>.85?1.1:r<.1?.88:1.);if(uPass==0)al*=.55;}
  else if(uKind==3){c=uPass==0?vec3(.48,.36,.22):vec3(.85,.73,.52)*(abs(abs(v)-.11)<.045?.88:1.)*(r>.88?1.08:r<.08?.86:1.);if(uPass==0)al*=.8;}
  else{c=uPass==0?vec3(.33,.28,.27):vec3(.72,.68,.61)*(mod(T.x+mod(floor(T.y/2.),2.)*2.,4.)<1.||mod(T.y,2.)<1.&&r<.3?.88:r>.88?1.07:1.);}
  c=mix(c,vec3(.90,.92,.95),uSn*(uPass==0?.12:.3));al*=uA;o=vec4(c*al,al);}`;
/* ---------- Figurines ---------- */
const VP = `#version 300 es
layout(location=0)in vec4 D;layout(location=1)in vec4 S;layout(location=2)in vec4 C;uniform vec2 uRes,uAt;out vec2 q;out vec4 c;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);q=(S.xy+k*S.zw)/uAt;c=C;gl_Position=vec4((D.xy+k*D.zw)/uRes*2.-1.,0,1);}`;
const FP = `#version 300 es
precision highp float;uniform sampler2D uBase,uMask;in vec2 q;in vec4 c;out vec4 o;void main(){vec4 b=texture(uBase,q);float m=texture(uMask,q).r*1.594;b.rgb+=min(c.rgb*m,vec3(b.a));o=b*c.a;}`;
/* ---------- Mise à l'écran : agrandissement net, nuages et brume de distance ---------- */
const FC = `#version 300 es
precision highp float;uniform sampler2D uSrc;uniform vec2 uOut,uOff,uSize,uWo,uNs;uniform float uTs,uZd,uC,uT,uK;uniform sampler2D uNu;out vec4 o;
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 RO=mat2(.8,.6,-.6,.8);float cl(vec2 p){p=p*vec2(.0105,.0148)+vec2(uT*.0065,uT*.0021);float a=ns(p);p=RO*p*2.1+vec2(3.1,uT*.004);a+=.55*ns(p);p=RO*p*2.2+1.7;a+=.3*ns(p);p=RO*p*2.3;a+=.16*ns(p);return smoothstep(.52,.82,a/2.01);}
void main(){if(uK<0.){vec2 p=uWo-gl_FragCoord.xy*uK/uZd;o=vec4(cl(p),cl(p-vec2(9.,13.)),0,1);return;}
  vec2 s=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y),t=uOff+s/uTs-.5,i=floor(t),f=clamp((t-i-.5)*(uTs+.5*clamp(2.-uTs,0.,1.))+.5,0.,1.);vec3 c=texture(uSrc,(i+.5+f)/uSize).rgb;
  float A=smoothstep(4.6,1.5,uC);if(A>.003){vec2 nu=texture(uNu,s/uK/uNs).rg;float n=nu.r,h=nu.g;c*=1.-.17*A*h*(1.-n);c=mix(c,vec3(.94,.955,.96),n*.36*A);vec2 d=s/uOut-.5;c=mix(c,vec3(.80,.85,.88),A*(.07+.34*smoothstep(.30,.80,length(d*vec2(1.,.92)))*(.55+.45*n)));}
  o=vec4(c,1);}`;

/* L'image gardée du terrain, étirée à une autre hauteur */
const FE = `#version 300 es
precision highp float;uniform sampler2D uSrc;uniform vec2 uA,uSize;uniform float uB;out vec4 o;void main(){o=texture(uSrc,(uA+gl_FragCoord.xy*uB)/uSize);}`;

class Renderer {
  constructor(gl, over) {
    this.cv = gl; this.ov = over; this.ctx = over.getContext('2d'); const G = this.gl = gl.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!G) throw new Error('webgl2'); this.cam = { x: 300, y: 250, z: 2 }; this.goal = null; this.scale = 1; this.season = [1, 0, 0, 0]; this.fx = []; this.labels = []; this.hover = -1; this.sel = -1; this.fresh = []; this.vil = new root.FeodalisVillages.Villages(); this.army = new root.FeodalisArmees.Armies(); this.sp = []; this.plafond = 64e6; this.tranches = matchMedia('(pointer:coarse)').matches ? 6 : 3; this.repos = this.loin = this.balai = 0;
    const sh = (t, s) => { const o = G.createShader(t); G.shaderSource(o, s); G.compileShader(o); if (!G.getShaderParameter(o, G.COMPILE_STATUS) && !G.isContextLost()) throw new Error(G.getShaderInfoLog(o)); return o; };
    const prog = (v, f, units = {}) => { const P = G.createProgram(); G.attachShader(P, sh(G.VERTEX_SHADER, v)); G.attachShader(P, sh(G.FRAGMENT_SHADER, f)); G.linkProgram(P); G.useProgram(P); const u = { P }, n = G.getProgramParameter(P, G.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = G.getActiveUniform(P, i).name; u[a] = G.getUniformLocation(P, a); } for (const k in units) G.uniform1i(u[k], units[k]); return u; };
    this.init = () => {
      this.gen = (this.gen || 0) + 1; this.u = prog(VS, FS, { uOwn: 0, uTer: 1, uElev: 2, uShade: 3, uRiv: 4, uCoast: 5, uPal: 6, uCity: 7, uDec: 8, uVas: 13 }); this.uT = prog(VT, FT, { uTex: 11 }); this.uR = prog(VR, FR); this.uP = prog(VP, FP, { uBase: 9, uMask: 10 }); this.uF = prog(VS, FC, { uSrc: 12, uNu: 14 }); this.tx = []; this.fb = this.sol = this.bat = this.reste = this.nu = null; this.uE = prog(VS, FE, { uSrc: 11 }); for (const e of this.tiles2 || []) e.tex = null; this.tiles2 = new Set(); this.voies = new Set(); this.poids = 0;
      this.vao = G.createVertexArray(); this.vaoR = G.createVertexArray(); this.vaoP = G.createVertexArray(); this.vbo = G.createBuffer(); this.inst = new Float32Array(12 * 512); G.bindVertexArray(this.vaoP); G.bindBuffer(G.ARRAY_BUFFER, this.vbo); for (let i = 0; i < 3; i++) { G.enableVertexAttribArray(i); G.vertexAttribPointer(i, 4, G.FLOAT, false, 48, i * 16); G.vertexAttribDivisor(i, 1); } G.bindVertexArray(this.vaoR); for (let i = 0; i < 2; i++) { G.enableVertexAttribArray(i); G.vertexAttribDivisor(i, 1); } G.bindVertexArray(this.vao);
      const A = PX.atlas; G.pixelStorei(G.UNPACK_ALIGNMENT, 1); for (const [i, f, m, d] of [[9, G.RGBA8, G.RGBA, A.base], [10, G.R8, G.RED, A.mask]]) { const t = G.createTexture(); G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, t); G.texImage2D(G.TEXTURE_2D, 0, f, A.w, A.h, 0, m, G.UNSIGNED_BYTE, d); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAX_LEVEL, 3); G.generateMipmap(G.TEXTURE_2D); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.LINEAR_MIPMAP_LINEAR); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, G.NEAREST); this.tx[i] = t; }
    };
    this.init(); gl.addEventListener('webglcontextlost', e => e.preventDefault()); gl.addEventListener('webglcontextrestored', () => { this.init(); if (this.g) { const a = this.arms; this.setGame(this.g, this.colors, this.imgs); this.arms = a; } });
    this.resize();
  }
  /* Changer la taille d'un canevas l'efface : on attend l'image suivante, qui le repeint aussitôt. Sinon, un éclair noir. */
  resize() { this.W = innerWidth; this.H = innerHeight; this.dpr = Math.min(2, devicePixelRatio || 1); this.taille = false; }
  fit() { this.taille = true; const d = this.dpr, s = d * this.scale; this.cv.width = Math.round(this.W * s); this.cv.height = Math.round(this.H * s); this.ov.width = Math.round(this.W * d); this.ov.height = Math.round(this.H * d); }
  tex(i, W, H, ifmt, fmt, data, lin) { const G = this.gl; if (this.tx[i]) G.deleteTexture(this.tx[i]); const t = this.tx[i] = G.createTexture(); G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, t); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); if (data instanceof Uint8Array) G.texImage2D(G.TEXTURE_2D, 0, ifmt, W, H, 0, fmt, G.UNSIGNED_BYTE, data); else G.texImage2D(G.TEXTURE_2D, 0, ifmt, fmt, G.UNSIGNED_BYTE, data); const f = lin ? G.LINEAR : G.NEAREST; G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, f); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, f); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.CLAMP_TO_EDGE); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.CLAMP_TO_EDGE); }
  static async images(m) { if (m.imgs) return m.imgs; const ld = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; }); return m.imgs = await Promise.all([ld(m.elev), ld(m.shade), ld(m.river)]); }
  setGame(g, colors, imgs) {
    const G = this.gl, { w, h, n } = g; this.g = g; this.plume = null; this.colors = colors; this.imgs = imgs; this.crest(-1); this.fx = []; this.lab = {}; this.fresh = []; for (const q of this.voies) this.rompt(q); this.herite(g);
    this.own2 = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { this.own2[i * 2] = g.owner[i]; this.own2[i * 2 + 1] = g.cut[i]; }
    // seules les tuiles de 64 cases qui changent repartent vers la carte graphique
    const tw = this.tw = Math.ceil(w / 64), tiles = this.tiles = new Uint8Array(tw * Math.ceil(h / 64)); this.touchT = i => { tiles[((i / w | 0) >> 6) * tw + (i % w >> 6)] = 1; }; this.army.clear();
    g.onTake = (i, water) => { this.own2[i * 2] = g.owner[i]; if (!water) { this.own2[i * 2 + 1] = 254 | g.cut[i]; this.fresh.push(i, g.tick); } this.touchT(i); };
    g.onCut = i => { this.own2[i * 2 + 1] = this.own2[i * 2 + 1] & 254 | g.cut[i]; this.touchT(i); }; this.vas = null;
    this.tex(0, w, h, G.RG8UI, G.RG_INTEGER, this.own2); this.tex(1, w, h, G.R8UI, G.RED_INTEGER, g.look);
    this.tex(2, 0, 0, G.R8, G.RED, imgs[0], 1); this.tex(3, 0, 0, G.R8, G.RED, imgs[1], 1); this.tex(4, 0, 0, G.R8, G.RED, imgs[2], 1);
    // distance au rivage
    const D = new Uint8Array(n).fill(255), Q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) if (g.look[i] !== 0) { D[i] = 0; Q[b++] = i; }
    while (a < b) { const i = Q[a++], v = D[i] + 16; if (v > 250) continue; const x = i % w; for (const d of [1, -1, w, -w]) { const j = i + d; if (j < 0 || j >= n || (d === 1 && x === w - 1) || (d === -1 && !x) || D[j] !== 255) continue; D[j] = v; Q[b++] = j; } }
    const S = Uint8Array.from(D); for (let i = w + 1; i < n - w - 1; i++) if (D[i]) S[i] = (D[i] * 2 + D[i + 1] + D[i - 1] + D[i + w] + D[i - w] + D[i + w + 1] + D[i - w - 1] + D[i + w - 1] + D[i - w + 1]) / 10;
    this.deep = S; shore(g); this.tex(5, w, h, G.R8, G.RED, S, 1); this.cityMask(true); this.palette(); this.relabel(true);
  }
  /* Les images des villes. Chaque texture sait quel lieu elle peint (tex.lieu) : lâchée ou reprise par un autre, elle n'est plus jamais dessinée. */
  tient(e, b) { return !!(e && e.tex && e.tex.lieu === b); }
  lache(e) { const t = e.tex; if (t) { t.lieu = null; this.gl.deleteTexture(t); this.poids -= e.o; } e.tex = null; e.key = ''; this.tiles2.delete(e); }
  rompt(q) { const G = this.gl; if (q.gen === this.gen && q.a) { G.deleteBuffer(q.a); if (q.b) G.deleteBuffer(q.b); } q.a = q.b = null; this.voies.delete(q); }
  /* Nouvelle partie sur la même carte (on choisit encore son départ) : les mêmes villes gardent leur image, le temps d'être repeintes */
  herite(g) {
    const L = new Map(); for (const e of this.tiles2) L.set(e.tex.lieu.i, e); if (this.carte === g.map) for (const b of g.blds) { const e = b && L.get(b.i), o = e && e.tex.lieu; if (!o || o.type !== b.type || o.seed !== b.seed || o.cul !== b.cul) continue; L.delete(b.i); if (o !== b) { o._px = null; b._px = e; e.tex.lieu = b; e.key = ''; } }
    for (const e of L.values()) this.lache(e); this.carte = g.map;
  }
  /* Une image peinte part vers la carte graphique, couleurs prémultipliées, coin vide */
  pose(e, b, now) {
    const G = this.gl, P = e.P, d = P.d; e.P = null; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 255) { d[i] = d[i] * a / 255; d[i + 1] = d[i + 1] * a / 255; d[i + 2] = d[i + 2] * a / 255; } } d[0] = d[1] = d[2] = d[3] = 0; G.activeTexture(G.TEXTURE11);
    if (this.tient(e, b)) { G.bindTexture(G.TEXTURE_2D, e.tex); this.poids -= e.o; } else { const t = e.tex = G.createTexture(); t.lieu = b; e.ne = now; G.bindTexture(G.TEXTURE_2D, t); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.CLAMP_TO_EDGE); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.CLAMP_TO_EDGE); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.LINEAR_MIPMAP_LINEAR); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, G.NEAREST); }
    G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.texImage2D(G.TEXTURE_2D, 0, G.RGBA8, P.w, P.h, 0, G.RGBA, G.UNSIGNED_BYTE, new Uint8Array(d.buffer)); G.generateMipmap(G.TEXTURE_2D); e.w = P.w; e.h = P.h; e.ox = P.ox; e.oy = P.oy; this.poids += e.o = P.w * P.h * 16 / 3; this.tiles2.add(e);
  }
  /* L'atelier : d'abord ce qui manque à l'écran, du centre vers les bords ; puis ce qui a vieilli (croissance, chantier, saison), l'ancienne image restant en place ;
     enfin, sans se presser, les alentours, pour qu'une ville soit déjà peinte quand on y arrive. Plus la machine peine à peindre, plus elle se repose entre deux villes. */
  atelier(L, now) {
    const g = this.g, vil = this.vil, c = this.cam, t0 = performance.now(), far = b => Math.hypot(b.x - c.x, b.y - c.y), vide = [], vieux = []; let O = this.oeuvre; if (O && (O.g !== g || !(O.b.type === 'seat' ? (g.players[O.b.owner] || 0)._seat === O.b : g.blds[g.bAt[O.b.i]] === O.b))) O = this.oeuvre = null;
    // une ville se peint par petits bouts, sans jamais figer l'image : plus vite s'il en manque une à l'écran
    const peins = (b, m) => { O = this.oeuvre = { g, b, m, q: vil.tuile(g, b, now, m), d: 0 }; }, avance = ms => { const t = performance.now(); let k; do k = O.q.next(); while (!k.done && performance.now() - t < ms); if (k.done) { this.pose(k.value, O.b, now); if (O.m === 2) O.b._px.t = now; } O.d += performance.now() - t; if (k.done) { this.repos = now + 30 + O.d * 2; this.loin = now + 120 + O.d * 6; O = this.oeuvre = null; } };
    if (c.z > 0.7) for (const [b] of L) { const e = vil.tile(g, b, now); e.t = now; if (!this.tient(e, b)) vide.push(b); else if (e.key !== e.veut) { if (!e.du) e.du = now; vieux.push(b); } else e.du = 0; }
    if (vide.length) { vide.sort((a, b) => far(a) - far(b)); if (O && !vide.includes(O.b)) O = null; do { const b = O ? O.b : vide.find(b => !this.tient(b._px, b)); if (!b) break; if (!O) peins(b, 1); avance(8 - performance.now() + t0); } while (performance.now() - t0 < 7); return; }
    if (O) { avance(3); return; }
    if (vieux.length) { if (now >= this.repos) { const b = vieux.reduce((a, b) => a._px.du < b._px.du ? a : b); b._px.du = 0; peins(b, 1); avance(3); } return; }
    if (now < this.loin) return; this.loin = now + 400; if (this.poids > this.plafond * 0.8) return; let q = null, n = 1e9; for (const b of g.blds) if (b && !(this.tient(b._px, b) && b._px.se === vil.here(g, b))) { const d = far(b); if (d < n) { n = d; q = b; } } if (q) { peins(q, 2); avance(3); }
  }
  /* Le ménage : les lieux rasés, puis les images vues il y a le plus longtemps si la mémoire se remplit. Jamais une ville à l'écran. */
  menage(now) {
    if (now < this.balai) return; this.balai = now + 3000; const g = this.g, old = [...this.tiles2].filter(e => now - e.t > 1500).sort((a, b) => a.t - b.t); for (const e of old) { const b = e.tex.lieu; if ((b.type === 'seat' ? (g.players[b.owner] || 0)._seat !== b : g.blds[g.bAt[b.i]] !== b) || this.poids > this.plafond) this.lache(e); }
  }
  crest(id, own) { const B = root.FeodalisBlason; this.arms = this.g.players.map((p, i) => p && B ? B.armsOf(p, this.colors[i], i === id ? own : null) : null); }
  palette() { const G = this.gl, p = new Uint8Array(256 * 4); this.g.players.forEach((q, i) => { if (q) { const c = this.colors[i]; p.set([c[0], c[1], c[2], q.kind === 'minor' ? 128 : 255], i * 4); } }); this.tex(6, 256, 1, G.RGBA8, G.RGBA, p); }
  /* Les vassaux, pour la carte : de quel maître, par quel lien, et de quel côté il se trouve. Le dégradé glisse sans à-coup quand les terres bougent. */
  liens(now) {
    const G = this.gl, g = this.g; if (this.vas && now < this.vasT) return; this.vasT = now + 250; const V = this.vas, D = V || (this.vas = new Float32Array(256 * 8)); let on = !V;
    for (const p of g.players) { if (!p) continue; const i = p.id * 4, j = (256 + p.id) * 4, s = p.alive && p.suz ? g.players[p.suz] : null, k = V && D[j] === (s ? p.suz : 0) ? 0.25 : 1; if (!s) { if (D[j]) { D[j] = D[j + 1] = 0; on = true; } continue; }
      const dx = s.cx - p.cx, dy = s.cy - p.cy, l = Math.hypot(dx, dy) || 1, r = Math.max(6, Math.sqrt(p.cells) * 0.75), T = [p.cx, p.cy, dx / l / r, dy / l / r]; for (let q = 0; q < 4; q++) { const v = D[i + q] + (T[q] - D[i + q]) * k; if (Math.abs(v - D[i + q]) > 1e-4) { D[i + q] = v; on = true; } } const m = p.lien === 'marche' ? 1 : 0; if (D[j] !== p.suz || D[j + 1] !== m) { D[j] = p.suz; D[j + 1] = m; on = true; } }
    if (on) { if (this.tx[13]) G.deleteTexture(this.tx[13]); const t = this.tx[13] = G.createTexture(); G.activeTexture(G.TEXTURE13); G.bindTexture(G.TEXTURE_2D, t); G.pixelStorei(G.UNPACK_ALIGNMENT, 4); G.texImage2D(G.TEXTURE_2D, 0, G.RGBA32F, 256, 2, 0, G.RGBA, G.FLOAT, D); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.NEAREST); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, G.NEAREST); }
  }
  sync() {
    const g = this.g, G = this.gl, w = g.w, h = g.h, F = this.fresh, T = this.tiles, tw = this.tw; if (F.length) { let k = 0; for (; k < F.length && g.tick - F[k + 1] > 12; k += 2) { this.own2[F[k] * 2 + 1] &= 1; this.touchT(F[k]); } if (k) F.splice(0, k); }
    let on = 0; for (let t = 0; t < T.length; t++) { if (!T[t]) continue; T[t] = 0; if (!on) { on = 1; G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, this.tx[0]); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.pixelStorei(G.UNPACK_ROW_LENGTH, w); } const x = t % tw * 64, y = (t / tw | 0) * 64; G.pixelStorei(G.UNPACK_SKIP_PIXELS, x); G.pixelStorei(G.UNPACK_SKIP_ROWS, y); G.texSubImage2D(G.TEXTURE_2D, 0, x, y, Math.min(64, w - x), Math.min(64, h - y), G.RG_INTEGER, G.UNSIGNED_BYTE, this.own2); }
    if (on) for (const k of ['UNPACK_ROW_LENGTH', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS']) G.pixelStorei(G[k], 0);
  }
  toMap(sx, sy) { return [(sx - this.W / 2) / this.cam.z + this.cam.x, (sy - this.H / 2) / this.cam.z + this.cam.y]; }
  toScr(x, y) { return [(x - this.cam.x) * this.cam.z + this.W / 2, (y - this.cam.y) * this.cam.z + this.H / 2]; }
  minZ() { return this.g ? Math.max(0.2, Math.min(this.W / this.g.w, this.H / this.g.h) * 0.92) : 1; }
  clamp() { const c = this.cam, g = this.g; c.z = Math.max(this.minZ(), Math.min(46, c.z)); c.x = Math.max(0, Math.min(g.w, c.x)); c.y = Math.max(0, Math.min(g.h, c.y)); }
  zoomAt(sx, sy, k) { const [mx, my] = this.toMap(sx, sy), c = this.cam; this.goal = null; c.z *= k; this.clamp(); c.x = mx - (sx - this.W / 2) / c.z; c.y = my - (sy - this.H / 2) / c.z; this.clamp(); }
  fly(x, y, z) { this.goal = { x, y, z: z || this.cam.z }; }

  /* Terrain défriché autour des villes */
  cityMask(tout) {
    const g = this.g, X = root.FeodalisVillages, { w, h } = g, G = this.gl, L = new Map(); for (const b of g.blds) if (b) { const r = (b.type === 'fort' ? 1.7 : X.extent(b, X.plan(g, b)) * 0.92) * K; L.set(b, [b.x + 0.5, b.y + 0.5, r, Math.round(r * 10)]); }
    const vieux = tout ? new Map() : this.cl, C = [], M = tout ? this.clM = new Uint8Array(w * h) : this.clM; this.cl = L; for (const [b, q] of L) { const o = vieux.get(b); if (!o || o[3] !== q[3]) C.push([q[0], q[1], Math.max(q[2], o ? o[2] : 0)]); else L.set(b, o); } for (const [b, o] of vieux) if (!L.has(b)) C.push(o);
    // on ne repeint que les abords des lieux qui ont changé
    const peins = (x0, y0, x1, y1) => { for (const [cx, cy, r] of L.values()) { if (cx + r + 3 < x0 || cx - r - 3 > x1 || cy + r + 3 < y0 || cy - r - 3 > y1) continue; for (let y = Math.max(y0, cy - r - 3 | 0); y < Math.min(y1, cy + r + 3); y++) for (let x = Math.max(x0, cx - r - 3 | 0); x < Math.min(x1, cx + r + 3); x++) { const v = 255 * Math.max(0, Math.min(1, (r + 1.6 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)) / 2)); if (v > M[y * w + x]) M[y * w + x] = v; } } };
    if (tout) { peins(0, 0, w, h); this.tex(7, w, h, G.R8, G.RED, M, 1); return; } if (!C.length) return; G.activeTexture(G.TEXTURE7); G.bindTexture(G.TEXTURE_2D, this.tx[7]); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.pixelStorei(G.UNPACK_ROW_LENGTH, w);
    for (const [cx, cy, r] of C) { const x0 = Math.max(0, cx - r - 4 | 0), y0 = Math.max(0, cy - r - 4 | 0), x1 = Math.min(w, Math.ceil(cx + r + 4)), y1 = Math.min(h, Math.ceil(cy + r + 4)); for (let y = y0; y < y1; y++) M.fill(0, y * w + x0, y * w + x1); peins(x0, y0, x1, y1); G.pixelStorei(G.UNPACK_SKIP_PIXELS, x0); G.pixelStorei(G.UNPACK_SKIP_ROWS, y0); G.texSubImage2D(G.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, G.RED, G.UNSIGNED_BYTE, M); }
    for (const k of ['UNPACK_ROW_LENGTH', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS']) G.pixelStorei(G[k], 0);
  }
  /* Noms : le long de l'axe de chaque royaume, en suivant sa courbure */
  relabel(now) { if (now) { this.plume = null; const q = this.noms(true); while (!q.next().done); } else if (!this.plume) this.plume = this.noms(false); }
  /* Par petits bouts, d'une image à l'autre : jamais plus de deux ou trois millisecondes d'affilée */
  ecris() { const t = performance.now(); while (this.plume && performance.now() - t < 2.5) if (this.plume.next().done) this.plume = null; }
  *noms(now) {
    if (!now) { this.cityMask(); yield; } const g = this.g, K = Math.max(3, Math.round(g.w / 230)), W = (g.w / K) | 0, H = (g.h / K) | 0, n = W * H, o = new Uint8Array(n), C = new Int32Array(n), S = new Int32Array(n), best = {}; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = g.owner[(y * K + 1) * g.w + x * K + 1]; yield;
    let cc = 0; for (let s = 0; s < n; s++) { if (!o[s] || C[s]) continue; const id = o[s]; let a = 0, b = 0; S[b++] = s; C[s] = ++cc; let sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; while (a < b) { const i = S[a++], x = i % W, y = (i / W) | 0; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; if (x && o[i - 1] === id && !C[i - 1]) { C[i - 1] = cc; S[b++] = i - 1; } if (x < W - 1 && o[i + 1] === id && !C[i + 1]) { C[i + 1] = cc; S[b++] = i + 1; } if (y && o[i - W] === id && !C[i - W]) { C[i - W] = cc; S[b++] = i - W; } if (y < H - 1 && o[i + W] === id && !C[i + W]) { C[i + W] = cc; S[b++] = i + W; } } if (!best[id] || b > best[id].n) best[id] = { n: b, sx, sy, xx, yy, xy, cells: S.slice(0, b) }; if (b > 60) yield; }
    const old = this.lab, neuf = {};
    for (const id in best) { yield; const B = best[id], p = g.players[id], q = old[id], N = B.n; if (N < 4) continue; let mx = B.sx / N, my = B.sy / N; const cxx = B.xx / N - mx * mx + 0.08, cyy = B.yy / N - my * my + 0.08, cxy = B.xy / N - mx * my; let th = 0.5 * Math.atan2(2 * cxy, cxx - cyy); const ratio = Math.sqrt(Math.max(cxx, cyy) / Math.min(cxx, cyy)); if (N < 40 || Math.abs(cxx - cyy) + Math.abs(cxy) * 2 < (cxx + cyy) * 0.24) th *= 0.35; th = Math.max(-1.2, Math.min(1.2, th)); const co = Math.cos(th), si = Math.sin(th);
      const U = new Float32Array(N), V = new Float32Array(N); let s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0; for (let k = 0; k < N; k++) { const x = B.cells[k] % W - mx, y = ((B.cells[k] / W) | 0) - my, u = x * co + y * si, v = -x * si + y * co; U[k] = u; V[k] = v; s2 += u * u; s3 += u * u * u; s4 += u * u * u * u; t0 += v; t1 += u * v; t2 += u * u * v; } s2 /= N; s3 /= N; s4 /= N; t0 /= N; t1 /= N; t2 /= N;
      const L = Math.sqrt(s2) * 3.1, thick = N / Math.max(1, Math.sqrt(s2) * 3.46), len = place(nom(p.name)), mi = p.kind === 'minor', lim = 0.5 / Math.max(1, L); let cur = Math.max(-lim, Math.min(lim, (t2 - s2 * t0) / Math.max(0.01, s4 - s2 * s2) * 0.8)), off = t0 - cur * s2, sz = 0, span = 0, bs = -1; const th0 = th;
      const CW = mi ? 0.56 : 0.74, sM = Math.min(thick * (mi ? 0.42 : 0.46), L * 0.88 / (CW * len + 0.3)); for (const [ka, kc] of [[1, 1], [0.5, 0.4], [0, 0]]) for (const f of [0, 0.8, -0.8]) for (const k of [1, 0.8, 0.62, 0.48]) { const a = th0 * ka, C0 = Math.cos(a), S0 = Math.sin(a), z0 = sM * k, sp = Math.max(z0 * CW * len, Math.min(L * 0.72 * (0.6 + 0.4 * k), z0 * (mi ? 0.9 : 1.25) * len)), c0 = cur * kc, of = (kc ? off : t0) + f * z0; let ins = 0; for (let i = 0; i <= 10; i++) { const u = (i / 10 - 0.5) * sp, v = of + c0 * u * u, x = Math.round(mx + u * C0 - v * S0), y = Math.round(my + u * S0 + v * C0); if (x >= 0 && y >= 0 && x < W && y < H && o[y * W + x] === +id) ins++; } ins /= 11; let hit = 0; for (const b of g.blds) if (b && (b.owner === 1 || b.old || b.pop > 1500)) { const dx = b.x / K - mx, dy = b.y / K - my; if (dx * dx + dy * dy > 4 * L * L) continue; const u = dx * C0 + dy * S0, v = -dx * S0 + dy * C0 - of - c0 * u * u; if (Math.abs(u) < sp / 2 && Math.abs(v) < z0 * 0.6 + 0.8) hit++; } const sc = z0 * Math.pow(ins, 4) * (1 - Math.min(0.6, hit * 0.14)) * (ka === 1 ? 1.12 : 1); if (sc > bs) { bs = sc; sz = z0; span = sp; th = a; this._c = [c0, of]; } }
      cur = this._c[0]; off = this._c[1]; const co2 = Math.cos(th), si2 = Math.sin(th);
      const t = { x: (mx - si2 * off + 0.5) * K, y: (my + co2 * off + 0.5) * K, s: sz * K, th, cur: cur / K, span: span * K }; if (q && !now && Math.hypot(q.x - t.x, q.y - t.y) < t.s * 0.7 && Math.abs(q.s / t.s - 1) < 0.13 && Math.abs(q.th - t.th) < 0.14) { neuf[id] = q; q.a = Math.min(1, q.a || 1); continue; } t.a = q && !now ? 0.15 : 1; neuf[id] = t; }
    this.lab = neuf;
  }
  drawLabel(l, p, z, ui, now, dt) {
    const c = this.ctx, mi = p.kind === 'minor', size = l.s * z, me = p.id === ui.me; l.a = Math.min(1, l.a + dt * 2.2); if (size < (me ? 5.5 : 7.5)) return; const [x, y] = this.toScr(l.x, l.y), R0 = l.span * z / 2 + size; if (x < -R0 || y < -R0 || x > this.W + R0 || y > this.H + R0) return;
    const bk = Math.min(150, Math.pow(1.3, Math.ceil(Math.log(size * this.dpr) / Math.log(1.3)))), col = this.colors[p.id], mot = nom(p.name), key = mot + bk.toFixed(1) + col + (document.fonts && document.fonts.status); if (l.key !== key) { l.key = key; const k = bk / l.s, pad = bk * 1.1, sag = Math.abs(l.cur) * (l.span / 2) ** 2 * k, w = l.span * k + pad * 2, h = bk * 2.2 + sag * 2, cv = l.cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); const q = cv.getContext('2d'); q.translate(w / 2, h / 2); const txt = mi ? mot : capitales(mot), lum = col[0] * 0.3 + col[1] * 0.6 + col[2] * 0.1, light = !mi && lum < 112; q.font = mi ? `400 ${bk}px ${petit(mot)}Almendra, Caudex, Georgia, serif` : `400 ${bk * 0.86}px Metamorphous, ${TITRE}Almendra, Georgia, serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; const S = traits(txt), W = S.map(ch => q.measureText(ch).width), tot = W.reduce((a, b) => a + b, 0), gap = Math.min((l.span * k - tot) / Math.max(1, W.length - 1), S.length < txt.length ? bk * 0.5 : /[\u3040-\u9fff]/.test(txt) ? bk * 0.8 : Infinity); let u = -(tot + gap * (W.length - 1)) / 2;
        for (const pass of [0, 1]) { let v = u; S.forEach((ch, i) => { const m = v + W[i] / 2, mc = m / k; q.save(); q.translate(m, l.cur * mc * mc * k); q.rotate(Math.atan(2 * l.cur * mc)); if (pass) { q.fillStyle = light ? '#f7ecd2' : '#1f130b'; q.fillText(ch, 0, 0); } else { q.lineWidth = bk * 0.13; q.lineJoin = 'round'; q.strokeStyle = light ? 'rgba(20,10,6,.5)' : 'rgba(255,240,206,.38)'; q.strokeText(ch, 0, 0); } q.restore(); v += W[i] + gap; }); } l.k = k; }
    const fade = z > 3.6 ? Math.max(0.1, 1 - (z - 3.6) / 4.6) : 1; c.globalAlpha = (mi ? 0.78 : 0.9) * fade * l.a; c.save(); c.translate(x, y); c.rotate(l.th); const f = z / l.k; c.scale(f, f); c.drawImage(l.cv, -l.cv.width / 2, -l.cv.height / 2); c.restore(); if (size > (mi ? 14 : 11) && z > 0.4) { const lum = col[0] * 0.3 + col[1] * 0.6 + col[2] * 0.1, light = !mi && lum < 112, fs = Math.max(11, Math.min(22, size * 0.36)), dy = size * 0.46 + fs * 0.5 + Math.abs(Math.sin(l.th)) * fs * (p.suz ? 2.4 : 1.3); const t = ui.fmt(this.g.power(p)) + (p.suz ? ' · ' + bas(R.liens[p.lien].name) : ''), tx = x - Math.sin(l.th) * dy, ty = y + Math.cos(l.th) * dy, enc = light ? '#f7ecd2' : '#1f130b', halo = light ? 'rgba(20,10,6,.5)' : 'rgba(255,240,206,.4)', e = fs * 0.36; this.text(t, tx + e * 1.4, ty, fs, enc, halo, 700); const ex = tx - c.measureText(t).width / 2 - e * 0.9; this.swords(ex, ty, e, halo, fs * 0.3); this.swords(ex, ty, e, enc, Math.max(1.3, fs * 0.11)); /* ses soldats, pas ses habitants */; } c.globalAlpha = 1;
  }
  pop(x, y, txt, col) { this.fx.push({ x, y, txt, col, t: performance.now() }); if (this.fx.length > 30) this.fx.shift(); }

  frame(now, dt, ui) {
    const g = this.g; if (!g) return; if (!this.taille) this.fit(); const c = this.cam;
    if (this.goal) { const k = 1 - Math.exp(-dt * 5), q = this.goal; c.x += (q.x - c.x) * k; c.y += (q.y - c.y) * k; c.z *= Math.pow(q.z / c.z, k); if (Math.hypot(q.x - c.x, q.y - c.y) < 0.2 && Math.abs(q.z / c.z - 1) < 0.01) this.goal = null; this.clamp(); }
    const si = ((g.tick / R.season) | 0) % 4, fr = (g.tick % R.season) / R.season, tgt = [0, 0, 0, 0]; const bl = Math.max(0, (fr - 0.8) / 0.2) * 0.5; tgt[si] = 1 - bl; tgt[(si + 1) % 4] = bl; const e = Math.max(0, (0.2 - fr) / 0.2) * 0.5; if (e && g.tick > R.season) { tgt[si] = 1 - e; tgt[(si + 3) % 4] = e; } this.season = tgt;
    if (this.gl.isContextLost()) return; // la carte graphique a tout oublié : tout sera refait quand elle reviendra
    this.ecris(); this.sync(); this.liens(now); this.view(); const L = this.towns(now); this.atelier(L, now); this.menage(now); this.sp.length = 0; this.stage(L, now, dt, ui); this.scenery(L, now, ui); this.ground(now, ui, tgt); this.figures(); this.toScreen(now, ui); this.overlay(now, dt, ui, L);
  }
  /* La grille : de près, un pixel de terrain = un pixel de l'image de travail ; de loin, l'image suit l'écran */
  view() {
    const G = this.gl, c = this.cam, s = this.dpr * this.scale, W = this.cv.width, H = this.cv.height, V = this.V = this.V || {}; V.zd = c.z * s; V.ts = V.zd / TX; V.low = V.ts >= 1; V.grain = fondu(V.ts, 0.6, 1); const net = V.z === c.z ? Math.round : v => v, x0 = net(c.x * V.zd - W / 2) / V.zd, y0 = net(c.y * V.zd - H / 2) / V.zd; V.bouge = V.z !== c.z; V.z = c.z; V.x0 = x0; V.y0 = y0; // à hauteur constante, la carte glisse par pixels d'écran entiers : rien ne tremble quand on la déplace
    if (V.low) { V.px = 1 / TX; V.ox = Math.floor(x0 * TX) / TX; V.oy = Math.floor(y0 * TX) / TX; V.w = Math.min(W + 2, Math.ceil(W / V.ts) + 2); V.h = Math.min(H + 2, Math.ceil(H / V.ts) + 2); } else { V.px = 1 / V.zd; V.ox = x0; V.oy = y0; V.w = W; V.h = H; V.ts = 1; }
    if (!this.fb || this.fb.w !== W + 2 || this.fb.h !== H + 2) { this.lacheSol(); if (this.fb) for (const f of [this.fb.a, this.fb.b]) { G.deleteFramebuffer(f.f); G.deleteTexture(f.t); } const mk = (i, fl) => { const t = G.createTexture(); G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, t); G.texImage2D(G.TEXTURE_2D, 0, G.RGBA8, W + 2, H + 2, 0, G.RGBA, G.UNSIGNED_BYTE, null); for (const k of [G.TEXTURE_MIN_FILTER, G.TEXTURE_MAG_FILTER]) G.texParameteri(G.TEXTURE_2D, k, fl); for (const k of [G.TEXTURE_WRAP_S, G.TEXTURE_WRAP_T]) G.texParameteri(G.TEXTURE_2D, k, G.CLAMP_TO_EDGE); const f = G.createFramebuffer(); G.bindFramebuffer(G.FRAMEBUFFER, f); G.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, t, 0); return { t, f }; }; this.fb = { w: W + 2, h: H + 2, a: mk(8, G.NEAREST), b: mk(12, G.LINEAR) }; this.tx[12] = this.fb.b.t; }
  }
  /* Villes, châteaux et manoirs visibles, du fond vers l'avant */
  towns(now) {
    const g = this.g, z = this.cam.z, m = 13 * z + 20, L = []; for (const b of g.blds) if (b) { let [x, y] = this.toScr(b.x + 0.5, b.y + 0.5); if (x > -m && y > -m && x < this.W + m && y < this.H + m) { if (b.type === 'fort') { const o = this.vil.perch(g, b); x += o[0] * z; y += o[1] * z; } L.push([b, x, y]); } }
    if (z > 1.6) for (const q of g.players) if (q && q.kind === 'minor' && q.alive && q.home) { const [hx, hy] = this.toScr(...q.home), k = m + 14 * z; if (hx < -k || hy < -k || hx > this.W + k || hy > this.H + k) continue; const s = this.seat(q, now); if (!s) continue; const [x, y] = this.toScr(s.x + 0.5, s.y + 0.5); if (x > -m && y > -m && x < this.W + m && y < this.H + m) L.push([s, x, y]); }
    return L.sort((a, b) => a[2] - b[2]);
  }
  /* Le manoir d'un petit seigneur : sur sa terre, au sec, à l'écart des villes et des frontières. Celui qui tient une ville y habite. S'il perd le lieu, il se replie. */
  seat(q, now) {
    if (q._seatT && now - q._seatT < 900) return q._seat; q._seatT = now; const g = this.g, w = g.w, W = shore(g), [hx, hy] = q.home, own = (x, y) => x > 2 && y > 2 && x < w - 3 && y < g.h - 3 && g.owner[y * w + x] === q.id && g.ter[y * w + x] >= 2, far = (x, y) => g.blds.every(b => !b || Math.hypot(b.x - x, b.y - y) > (b.type === 'ville' ? 11 : 6)); let s = q._seat;
    if (g.blds.some(b => b && b.type === 'ville' && b.owner === q.id && Math.hypot(b.x - hx, b.y - hy) < 17)) return q._seat = null; if (s && own(s.x, s.y) && far(s.x, s.y)) return s;
    let best = null, bc = 1e9; for (let v = -13; v <= 13; v++) for (let u = -13; u <= 13; u++) { const x = hx + u, y = hy + v, d = Math.hypot(u, v); if (d >= bc || d > 13 || !own(x, y) || !far(x, y)) continue; let c = d; for (let a = 0; a < 8; a++) if (!own(Math.round(x + Math.cos(a * 0.785) * 3), Math.round(y + Math.sin(a * 0.785) * 3))) c += 4; if (c >= bc || moat((a, b) => W.at(x * TX + 6 + Math.round(a), y * TX + 6 + Math.round(b)), 0, 0)) continue; bc = c; best = [x, y]; }
    if (!best) return q._seat = null; const [x, y] = best, i = y * w + x; return q._seat = { type: 'seat', i, x, y, name: q.name, lvl: 1, cul: g.culture(i), seed: i, owner: q.id, pop: 0, bld: {} };
  }
  /* Première image : routes, puis villes */
  scenery(L, now, ui) {
    const G = this.gl, V = this.V, z = this.cam.z; G.bindFramebuffer(G.FRAMEBUFFER, this.fb.a.f); G.viewport(0, 0, V.w, V.h); G.clearColor(0, 0, 0, 0); G.clear(G.COLOR_BUFFER_BIT); G.enable(G.BLEND); G.blendFunc(G.ONE, G.ONE_MINUS_SRC_ALPHA);
    if (z > 0.7) this.roads();
    if (z > 0.75) { const u = this.uT, k = 1 / TX / V.px, F = fondu(z, 0.75, 1.2); G.useProgram(u.P); G.bindVertexArray(this.vao); G.uniform2f(u.uRes, V.w, V.h); G.activeTexture(G.TEXTURE11);
      for (const [b] of L) { const e = b._px, A = F * (b.type === 'fort' && !b.lvl ? 0.45 : b.type === 'seat' ? fondu(z, 1.6, 2.2) : 1); if (!A || !this.tient(e, b)) continue; const x = ((b.x + 0.5) - V.ox) / V.px - e.ox * k, y = ((b.y + 0.5) - V.oy) / V.px - e.oy * k;
        G.bindTexture(G.TEXTURE_2D, e.tex); G.uniform4f(u.uBox, V.low ? Math.round(x) : x, V.low ? Math.round(y) : y, e.w * k, e.h * k); G.uniform1f(u.uA, ui.still ? A : A * Math.min(1, 0.15 + (now - e.ne) / 260)); G.drawArrays(G.TRIANGLE_STRIP, 0, 4); } }
  }
  /* Quatre âges d'une route : sentier, chemin de terre, grande route, voie pavée. Les plus humbles d'abord. */
  roads() {
    const G = this.gl, g = this.g, c = this.cam, V = this.V, u = this.uR, vil = this.vil, hx = this.W / 2 / c.z + 4, hy = this.H / 2 / c.z + 4, L = [], css = this.dpr * this.scale, F = fondu(c.z, 0.7, 1.05); vil.ways = 1; // un tracé fin par image
    for (const r of g.roads) { if (!r._bx) { let a = 1e9, b = 1e9, e = -1, f = -1; for (const i of r.path) { const x = i % g.w, y = (i / g.w) | 0; if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } r._bx = [a - 6, b - 6, e + 6, f + 6]; /* l'entrée en ville s'écarte un peu du chemin */ } const b = r._bx; if (b[2] < c.x - hx || b[0] > c.x + hx || b[3] < c.y - hy || b[1] > c.y + hy || !r.lv && !(r.p >= 1)) continue;
      const s = vil.way(g, r), dk = vil.decks(g, r); if (!r._gl || r._gl.gen !== this.gen || r._gl.s !== s || r._gl.dk !== dk || !r._gl.a) { if (r._gl) this.rompt(r._gl); const A = new Float32Array(s.length * 3); let l = 0; s.forEach((q, i) => { if (i) l += Math.hypot(q[0] - s[i - 1][0], q[1] - s[i - 1][1]); A[i * 3] = q[0]; A[i * 3 + 1] = q[1]; A[i * 3 + 2] = l; }); const S = vil.spans(g, r), B = new Float32Array(S.length * 6); S.forEach((q, i) => { const h = q.l / 2, x = Math.cos(q.a) * h, y = Math.sin(q.a) * h; B.set([q.x - x, q.y - y, 0, q.x + x, q.y + y, q.l], i * 6); }); const mk = d => { const b = G.createBuffer(); G.bindBuffer(G.ARRAY_BUFFER, b); G.bufferData(G.ARRAY_BUFFER, d, G.STATIC_DRAW); return b; }; this.voies.add(r._gl = { gen: this.gen, s, dk, n: s.length, a: mk(A), b: S.length ? mk(B) : null, m: S.length, k: S.map(q => q.k) }); } L.push(r); }
    G.useProgram(u.P); G.bindVertexArray(this.vaoR); G.uniform2f(u.uOrg, V.ox, V.oy); G.uniform2f(u.uRes, V.w, V.h); G.uniform1f(u.uPx, V.px); G.uniform1f(u.uTX, TX); G.uniform1f(u.uLow, V.grain); G.uniform1f(u.uSn, this.season[3]);
    const lay = (r, n) => { G.bindBuffer(G.ARRAY_BUFFER, r._gl.a); G.vertexAttribPointer(0, 3, G.FLOAT, false, 12, 0); G.vertexAttribPointer(1, 3, G.FLOAT, false, 12, 12); G.drawArraysInstanced(G.TRIANGLE_STRIP, 0, 4, Math.min(n, r._gl.n - 1)); };
    G.blendEquation(G.MAX); // deux tronçons qui se recouvrent ne foncent pas : pas de perles le long d'un chemin
    for (let lv = 1; lv <= 4; lv++) { G.uniform1i(u.uKind, lv); G.uniform1f(u.uW, Math.max([0, 2, 3, 4.2, 5.4][lv] / TX, [0, 1, 1.3, 1.7, 2][lv] * css / V.zd)); G.uniform1f(u.uA, F * (1 - (1 - V.grain) * [0, 0.3, 0.15, 0.05, 0][lv])); for (const ps of V.grain ? [0, 1] : [1]) { if (lv === 1 && !ps) continue; G.uniform1i(u.uPass, ps); for (const r of L) { if (r.lv === lv) lay(r, 1e9); if (r.p >= 1 && r.lv + 1 === lv) lay(r, r.p | 0); } } }
    G.blendEquation(G.FUNC_ADD); if (c.z > 2.4) { G.uniform1f(u.uA, fondu(c.z, 2.4, 3.4)); for (const ps of [0, 1]) for (const r of L) { const e = r._gl; if (!e.m) continue; let n = e.m; if (!r.lv) { n = 0; while (n < e.m && e.k[n] <= r.p) n++; } if (!n) continue; const st = r.lv >= 3; G.uniform1i(u.uKind, st ? 6 : 5); G.uniform1f(u.uW, (st ? 9 : 7) / TX); G.uniform1i(u.uPass, ps); G.bindBuffer(G.ARRAY_BUFFER, e.b); G.vertexAttribPointer(0, 3, G.FLOAT, false, 24, 0); G.vertexAttribPointer(1, 3, G.FLOAT, false, 24, 12); G.drawArraysInstanced(G.TRIANGLE_STRIP, 0, 4, n); } }
  }
  /* Une image de travail, à part : texture et cadre */
  toile(e, w, h, fmt, fl, bord = this.gl.CLAMP_TO_EDGE) {
    const G = this.gl; if (e && e.w === w && e.h === h) return e; if (e) { G.deleteFramebuffer(e.f); G.deleteTexture(e.t); } const t = G.createTexture(), f = G.createFramebuffer(); G.activeTexture(G.TEXTURE11); G.bindTexture(G.TEXTURE_2D, t); G.texStorage2D(G.TEXTURE_2D, 1, fmt, w, h);
    for (const k of [G.TEXTURE_MIN_FILTER, G.TEXTURE_MAG_FILTER]) G.texParameteri(G.TEXTURE_2D, k, fl); for (const k of [G.TEXTURE_WRAP_S, G.TEXTURE_WRAP_T]) G.texParameteri(G.TEXTURE_2D, k, bord); G.bindFramebuffer(G.FRAMEBUFFER, f); G.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, t, 0); return { w, h, f, t };
  }
  /* Deuxième image : la carte elle-même, de loin la plus coûteuse à peindre. Le terrain déjà peint est gardé (this.sol).
     - En glissant : on n'ajoute que les bords découverts et, à chaque image, une tranche de la carte, pour l'eau qui bouge et les frontières.
     - En changeant de hauteur : l'image gardée est étirée, ses bords complétés, pendant que la nouvelle se peint par tranches à côté (this.bat) puis la remplace. */
  ground(now, ui, tgt) {
    const G = this.gl, V = this.V, u = this.u, g = this.g, w = V.w, h = V.h, F = this.fb, n = this.tranches, sel = this.hover + ':' + this.sel; G.disable(G.BLEND);
    const vue = () => ({ g, sel, w, h, z: V.zd, c: this.cam.z, gr: V.grain, px: V.px, ox: V.ox, oy: V.oy, rx: 0, ry: 0, k: 0 }), I = vue(), dec = F.a;
    for (let i = 0; i < 8; i++) { G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, this.tx[i]); } G.bindVertexArray(this.vao); G.useProgram(u.P); G.uniform1f(u.uTX, TX); G.uniform2f(u.uMap, g.w, g.h); G.uniform1f(u.uT, ui.still ? 0 : (now / 1000) % 1000); G.uniform4f(u.uSea, ...tgt); G.uniform2f(u.uFroid, ...(g.map.froid || [0, 1])); G.uniform1i(u.uHov, this.hover); G.uniform1i(u.uSel, this.sel);
    const cadre = (f, P, d) => { G.bindFramebuffer(G.FRAMEBUFFER, f); G.viewport(0, 0, F.w, F.h); G.useProgram(u.P); G.activeTexture(G.TEXTURE8); G.bindTexture(G.TEXTURE_2D, d.t); G.uniform1f(u.uPx, P.px); G.uniform1f(u.uLow, P.gr); G.uniform1f(u.uZ, P.z); G.uniform1f(u.uC, P.c); };
    if (n < 2) { cadre(F.b.f, I, dec); G.uniform2f(u.uOrg, V.ox, V.oy); G.uniform2i(u.uDe, 0, 0); G.drawArrays(G.TRIANGLES, 0, 3); this.sol = this.bat = this.lacheSol(); return; }
    // la toile s'enroule sur elle-même : glisser ne déplace aucun pixel déjà peint
    const mod = (a, b) => ((a % b) + b) % b, pans = (P, x, y, l, m, f) => { for (const i of [0, F.w]) for (const j of [0, F.h]) { const a = Math.max(0, x + P.rx - i), b = Math.max(0, y + P.ry - j), e = Math.min(F.w, x + l + P.rx - i), k = Math.min(F.h, y + m + P.ry - j); if (e > a && k > b) f(a, b, e, k, P.rx - i, P.ry - j); } };
    const peins = (P, x, y, l, m) => { if (l > 0 && m > 0) pans(P, x, y, l, m, (a, b, e, k, rx, ry) => { G.scissor(a, b, e - a, k - b); G.uniform2f(u.uOrg, P.ox - rx * P.px, P.oy - ry * P.px); G.uniform2i(u.uDe, rx, ry); G.drawArrays(G.TRIANGLES, 0, 3); }); }, neuve = o => o || this.toile(null, F.w, F.h, G.RGBA8, G.LINEAR, G.REPEAT);
    let S = this.sol, B = this.bat; if (S && S.g !== g) { S.g = null; if (B) B.g = null; } if (B && B.g !== g) { F.c = B.dec; this.reste = B; B = this.bat = null; }
    const q = S && S.g, X = q ? (V.ox - S.ox) / V.px : 0, Y = q ? (V.oy - S.oy) / V.px : 0, dx = Math.round(X), dy = Math.round(Y), suit = q && S.z === V.zd && Math.abs(X - dx) + Math.abs(Y - dy) < 0.05 && Math.abs(dx) * h + Math.abs(dy) * w < w * h * 0.5;
    // ce que couvre encore l'image gardée, étirée à la hauteur du moment
    const e = q ? S.px / V.px : 1, x0 = Math.max(0, Math.ceil(e - X)), y0 = Math.max(0, Math.ceil(e - Y)), x1 = Math.min(w, Math.floor(S && S.w * e - X - e)), y1 = Math.min(h, Math.floor(S && S.h * e - Y - e)), tire = q && !suit && x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) > w * h * 0.5 && e < 1.9 && e > 0.5;
    G.enable(G.SCISSOR_TEST);
    if (!suit && !tire) { S = this.sol = Object.assign(neuve(S), I); cadre(S.f, S, dec); peins(S, 0, 0, w, h); if (B) { F.c = B.dec; this.reste = B; B = this.bat = null; } }
    else {
      if (suit) { S.rx = mod(S.rx + dx, F.w); S.ry = mod(S.ry + dy, F.h); S.ox = V.ox; S.oy = V.oy; cadre(S.f, S, dec); peins(S, dx > 0 ? w - dx : 0, 0, Math.abs(dx), h); peins(S, 0, dy > 0 ? h - dy : 0, w, Math.abs(dy)); }
      if (!B && (!suit || S.sel !== sel)) { B = this.bat = Object.assign(neuve(this.reste), I); this.reste = null; B.dec = dec; F.a = F.c || this.toile(null, F.w, F.h, G.RGBA8, G.NEAREST); F.c = null; } // le décor de cette vue reste avec elle
      if (B) { cadre(B.f, B, B.dec); for (let i = V.bouge ? 1 : 2; i && B.k < n; i--, B.k++) { const a = B.h * B.k / n | 0; peins(B, 0, a, B.w, (B.h * (B.k + 1) / n | 0) - a); } }
      else { const k = S.k = (S.k + 1) % n, a = h * k / n | 0; peins(S, 0, a, w, (h * (k + 1) / n | 0) - a); }
      if (tire) { cadre(F.b.f, I, dec); peins(I, 0, 0, w, y0); peins(I, 0, y1, w, h - y1); peins(I, 0, y0, x0, y1 - y0); peins(I, x1, y0, w - x1, y1 - y0);
        const t = this.uE; G.useProgram(t.P); G.activeTexture(G.TEXTURE11); G.bindTexture(G.TEXTURE_2D, S.t); G.uniform2f(t.uA, S.rx + X / e, S.ry + Y / e); G.uniform1f(t.uB, 1 / e); G.uniform2f(t.uSize, F.w, F.h); G.scissor(x0, y0, x1 - x0, y1 - y0); G.drawArrays(G.TRIANGLES, 0, 3); }
    }
    G.disable(G.SCISSOR_TEST);
    if (!tire) { G.bindFramebuffer(G.READ_FRAMEBUFFER, S.f); G.bindFramebuffer(G.DRAW_FRAMEBUFFER, F.b.f); pans(S, 0, 0, w, h, (a, b, e, k, rx, ry) => G.blitFramebuffer(a, b, e, k, a - rx, b - ry, e - rx, k - ry, G.COLOR_BUFFER_BIT, G.NEAREST)); }
    if (B && B.k >= n) { if (F.a !== B.dec) F.c = B.dec; B.dec = null; this.reste = S; this.sol = B; this.bat = null; }
    G.bindFramebuffer(G.FRAMEBUFFER, F.b.f); G.viewport(0, 0, w, h);
  }
  lacheSol() { const G = this.gl; for (const e of [this.sol, this.bat, this.reste, this.bat && this.bat.dec, this.fb && this.fb.c]) if (e) { G.deleteFramebuffer(e.f); G.deleteTexture(e.t); } this.sol = this.bat = this.reste = null; if (this.fb) this.fb.c = null; return null; }
  /* Poser une figurine. x, y : cases ; o.flip, o.col (drap), o.a (opacité), o.big (reste lisible de loin), o.s (taille) */
  put(n, x, y, o) { const k = this.fine < 1 && PETITS.test(n) ? this.voile * this.fine : this.voile; if (k > 0.01) this.sp.push([n, x, y, o || 0, k]); }
  /* Troisième couche : les figurines, triées du fond vers l'avant */
  figures() {
    const G = this.gl, V = this.V, S = this.sp, A = PX.atlas.at, W = V.w, H = V.h; if (!S.length) return; S.sort((a, b) => a[2] - b[2]); const k = 1 / TX / V.px, far = V.low ? 1 : Math.pow(1 / (V.zd / TX), 0.62); if (this.inst.length < S.length * 12) this.inst = new Float32Array(S.length * 18); const I = this.inst; let n = 0;
    for (const [name, x, y, o, a] of S) { const r = A[name]; if (!r) continue; const q = k * (o.big ? far : 1) * (o.s || 1), w = r[2] * q, h = r[3] * q; let u = (Math.round(x * TX) / TX - V.ox) / V.px, v = (Math.round(y * TX) / TX - V.oy) / V.px; if (V.low) { u = Math.round(u); v = Math.round(v); } u -= (o.flip ? r[2] - r[4] - 1 : r[4]) * q; v -= r[5] * q; if (u > W || v > H || u + w < 0 || v + h < 0) continue; const c = o.col, i = n++ * 12; I[i] = u; I[i + 1] = v; I[i + 2] = w; I[i + 3] = h; I[i + 4] = o.flip ? r[0] + r[2] : r[0]; I[i + 5] = r[1]; I[i + 6] = o.flip ? -r[2] : r[2]; I[i + 7] = r[3]; I[i + 8] = c ? c[0] / 255 : 0.6; I[i + 9] = c ? c[1] / 255 : 0.55; I[i + 10] = c ? c[2] / 255 : 0.5; I[i + 11] = (o.a ?? 1) * a; }
    if (!n) return; const u = this.uP; G.enable(G.BLEND); G.blendFunc(G.ONE, G.ONE_MINUS_SRC_ALPHA); G.useProgram(u.P); G.bindVertexArray(this.vaoP); G.bindBuffer(G.ARRAY_BUFFER, this.vbo); G.bufferData(G.ARRAY_BUFFER, I.subarray(0, n * 12), G.STREAM_DRAW); G.uniform2f(u.uRes, V.w, V.h); G.uniform2f(u.uAt, PX.atlas.w, PX.atlas.h); G.activeTexture(G.TEXTURE9); G.bindTexture(G.TEXTURE_2D, this.tx[9]); G.activeTexture(G.TEXTURE10); G.bindTexture(G.TEXTURE_2D, this.tx[10]); G.drawArraysInstanced(G.TRIANGLE_STRIP, 0, 4, n); G.disable(G.BLEND);
  }
  toScreen(now, ui) {
    const G = this.gl, V = this.V, u = this.uF, W = this.cv.width, H = this.cv.height, k = V.zd < 1.6 ? 2 : V.zd < 3.2 ? 3 : 4, nu = this.cam.z < 4.6; G.disable(G.BLEND); G.useProgram(u.P); G.bindVertexArray(this.vao); G.uniform2f(u.uWo, V.x0, V.y0); G.uniform1f(u.uZd, V.zd); G.uniform1f(u.uT, ui.still ? 40 : now / 1000 % 4000); G.uniform2f(u.uSize, W + 2, H + 2);
    // les nuages sont flous par nature : on les calcule sur une petite image, étirée ensuite
    const N = this.nu = this.toile(this.nu, (W + 2 >> 1) + 1, (H + 2 >> 1) + 1, G.RG8, G.LINEAR); if (nu) { const w = Math.min(N.w, Math.ceil(W / k) + 1), h = Math.min(N.h, Math.ceil(H / k) + 1); G.activeTexture(G.TEXTURE14); G.bindTexture(G.TEXTURE_2D, null); G.bindFramebuffer(G.FRAMEBUFFER, N.f); G.viewport(0, 0, w, h); G.uniform1f(u.uK, -k); G.drawArrays(G.TRIANGLES, 0, 3); }
    G.bindFramebuffer(G.FRAMEBUFFER, null); G.viewport(0, 0, W, H); G.activeTexture(G.TEXTURE14); G.bindTexture(G.TEXTURE_2D, N.t); G.activeTexture(G.TEXTURE12); G.bindTexture(G.TEXTURE_2D, this.fb.b.t);
    G.uniform2f(u.uOut, W, H); G.uniform2f(u.uOff, V.low ? (V.x0 - V.ox) * TX : 0, V.low ? (V.y0 - V.oy) * TX : 0); G.uniform2f(u.uNs, N.w, N.h); G.uniform1f(u.uTs, V.ts); G.uniform1f(u.uC, this.cam.z); G.uniform1f(u.uK, k); G.drawArrays(G.TRIANGLES, 0, 3);
  }
  /* Ce qui vit sur la carte : gens, caravanes, terrassiers, armées, navires */
  stage(L, now, dt, ui) {
    const g = this.g, z = this.cam.z, vil = this.vil, still = ui.still, T = now / 1000,
      // en ville, chariots et terrassiers disparaissent entre les maisons
      town = (k, x, y) => { const b = g.blds[k]; if (!b) return 1; const d = Math.hypot(x - b.x - 0.5, y - b.y - 0.5); return d > 11 ? 1 : Math.max(0, Math.min(1, (d / (vil.radius(g, b) * K) - 0.72) * 4)); }, vis = (x, y, m = 40) => { const [u, v] = this.toScr(x, y); return u > -m && v > -m && u < this.W + m && v < this.H + m; };
    // de loin : la fumée des villes qui brûlent, les camps de siège (js/feu.js)
    this.voile = this.fine = 1; const feu = root.FeodalisFeu; if (feu && z > 0.8) { this.voile = fondu(z, 0.8, 1.3); for (const [b] of L) if (b.ruin || b.sg) feu.signes(g, this, b, now, ui); this.voile = 1; }
    if (z > 3.4) { this.voile = fondu(z, 3.4, 4.4); this.fine = fondu(z, 7, 8.6); for (const [b] of L) vil.life(g, this, b, now, ui); this.fine = 1; }
    this.voile = fondu(z, 2, 2.7); if (z > 2) for (const q of g.caras) { const r = g.roads[q.r], s = vil.way(g, r), t = Math.min(s.length - 1.001, q.p), u = q.back ? s.length - 1 - t : t, i = u | 0, f = u - i, a = s[i], b = s[Math.min(s.length - 1, i + 1)], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; if (!vis(x, y)) continue; const o = Math.min(town(r.a, x, y), town(r.b, x, y)); if (o) this.put('cart' + (still || !ui.speed ? 1 : (T * 7 + q.r) % 3 | 0), x, y + 0.15, { a: o, flip: (b[0] - a[0]) * (q.back ? -1 : 1) < 0, col: this.colors[g.blds[q.a] ? g.blds[q.a].owner : 0] || [150, 140, 120], big: 1 }); }
    this.voile = fondu(z, 3, 3.8); if (z > 3) for (const r of g.roads) if (r.p >= 1 && r.ok) { const s = vil.way(g, r), k = Math.min(s.length - 2, r.p | 0), f = Math.min(1, r.p - k), x = s[k][0] + (s[k + 1][0] - s[k][0]) * f, y = s[k][1] + (s[k + 1][1] - s[k][1]) * f, dir = Math.sign(s[k + 1][0] - s[k][0]) || 1; if (!vis(x, y) || Math.min(town(r.a, x, y), town(r.b, x, y)) < 0.5) continue; for (let i = 0; i < 3 + (r.lv > 1 ? 1 : 0); i++) this.put('pioche' + (still ? 1 : [0, 1, 2, 2][(T * 3.4 + i * 1.7) % 4 | 0]), x + dir * (0.5 - i * 0.75), y + (i % 2 ? 0.45 : -0.25), { flip: dir < 0, big: 1 }); }
    this.voile = fondu(z, 1.1, 1.5); this.army.stage(g, this, ui, now, dt, ui.speed || 0);
    this.voile = fondu(z, 0.8, 1.2); if (z > 0.8) for (const s of g.traders) { const [x, y, a] = this.sail(s); if (vis(x, y)) this.put('cogue' + this.gree(s.a) + (still ? 0 : (T * 1.6 + s.a) % 2 | 0), x, y, { flip: Math.cos(a) < 0, col: this.colors[s.a], big: 1 }); }
    // les têtes de pont, et le navire qui fait la navette avec le royaume
    this.voile = fondu(z, 0.8, 1.2); if (z > 0.8) for (const h of g.heads) { if (vis(h.x, h.y)) this.put('tete' + (still ? 0 : (T * 2.2 + h.i) % 2 | 0), h.x + 0.5, h.y + 0.5, { col: this.colors[h.id], big: 1, s: 1.6 }); if (!h.path || !h.ok || h.path.length < 6) continue; const n = h.path.length - 1, u = (g.tick * 0.3 + (h.i % 97) * 9) % (2 * n), [x, y, a] = this.sail({ path: h.path, p: u < n ? u : 2 * n - u }); if (vis(x, y)) this.put('cogue' + this.gree(h.id) + (still ? 0 : (T * 1.6 + h.i) % 2 | 0), x, y, { flip: (Math.cos(a) < 0) === (u < n), col: this.colors[h.id], big: 1 }); }
    this.voile = 1; for (const s of g.ships) { const [x, y, a] = this.sail(s); if (vis(x, y)) this.put('nef' + this.gree(s.from) + (still ? 0 : (T * 1.8) % 2 | 0), x, y, { flip: Math.cos(a) < 0, col: this.colors[s.from], big: 1 }); }
  }
  /* La route d'un navire, arrondie et tenue au large : la coque ne racle ni caps ni plages. Les deux bouts, au port ou à la grève, restent en place. */
  lane(P) {
    if (P._s && P._s.d === this.deep) return P._s; const { w, h } = this.g, D = this.deep, n = P.length, L = new Float32Array(n * 2), F = 34, at = (x, y) => D[Math.max(0, Math.min(h - 1, y | 0)) * w + Math.max(0, Math.min(w - 1, x | 0))]; P.forEach((i, k) => { L[k * 2] = i % w + 0.5; L[k * 2 + 1] = ((i / w) | 0) + 0.5; });
    for (let t = 0; t < 14; t++) for (let k = 1; k < n - 1; k++) { let x = (L[k * 2 - 2] + L[k * 2] * 2 + L[k * 2 + 2]) / 4, y = (L[k * 2 - 1] + L[k * 2 + 1] * 2 + L[k * 2 + 3]) / 4; const e = Math.min(1, Math.min(k, n - 1 - k) / 5), d = at(x, y); if (d < F) { let u = 0, v = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = Math.min(F * 2, at(x + i, y + j)); u += i * q; v += j * q; } const l = Math.hypot(u, v); if (l) { x += u / l * 0.3 * e; y += v / l * 0.3 * e; } } if (d || at(L[k * 2], L[k * 2 + 1]) === 0) { L[k * 2] = x; L[k * 2 + 1] = y; } }
    L.d = D; return P._s = L;
  }
  /* Jonque, boutre, pirogue ou nef : le navire du pays */
  gree(id) { const p = this.g.players[id]; if (!p || !p.home) return ''; const b = this.g.blds[p.capital], st = PX.STYLE[b ? b.cul : this.g.culture(p.home[1] * this.g.w + p.home[0])]; return st && st.nef || ''; }
  sail(s) { const n = s.path.length, q = Math.min(n - 1, s.p), i = q | 0, j = Math.min(n - 1, i + 1), f = q - i, L = this.lane(s.path), x = L[i * 2] + (L[j * 2] - L[i * 2]) * f, y = L[i * 2 + 1] + (L[j * 2 + 1] - L[i * 2 + 1]) * f, k = Math.min(n - 1, i + 6), o = k === i ? Math.max(0, i - 6) : i; return [x, y, Math.atan2(L[k * 2 + 1] - L[o * 2 + 1], L[k * 2] - L[o * 2])]; }
  text(t, x, y, size, fill, halo, weight = 600, sp = 0) { const c = this.ctx; c.font = `${weight} ${size}px Caudex, ${TEXTE}Almendra, Georgia, serif`; if ('letterSpacing' in c) c.letterSpacing = sp + 'px'; if (halo) { c.strokeStyle = halo; c.lineWidth = Math.max(2, size * 0.16); c.lineJoin = 'round'; c.strokeText(t, x, y); } c.fillStyle = fill; c.fillText(t, x, y); if ('letterSpacing' in c) c.letterSpacing = '0px'; }
  overlay(now, dt, ui, T) {
    const g = this.g, c = this.ctx, d = this.dpr, z = this.cam.z, W = this.W, H = this.H; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
    const vis = (x, y, m) => x > -m && y > -m && x < W + m && y < H + m, fmt = ui.fmt;
    // cadre de carte ancienne : filets et graduations
    const [ax, ay] = this.toScr(0, 0), [bx, by] = this.toScr(g.w, g.h), fw = bx - ax, fh = by - ay; c.strokeStyle = '#1a0f08'; c.lineWidth = 13; c.strokeRect(ax - 6, ay - 6, fw + 12, fh + 12); c.strokeStyle = '#c89b4c'; c.lineWidth = 1.6; c.strokeRect(ax - 0.5, ay - 0.5, fw + 1, fh + 1); c.strokeRect(ax - 12, ay - 12, fw + 24, fh + 24); c.strokeStyle = '#d9c08a'; c.lineWidth = 4.5; c.setLineDash([26, 26]); c.strokeRect(ax - 6, ay - 6, fw + 12, fh + 12); c.setLineDash([]);
    const names = () => { for (const k of [1, 0]) for (const id in this.lab) { const p = g.players[id]; if (p.alive && (p.kind === 'minor') === !!k) this.drawLabel(this.lab[id], p, z, ui, now, dt); } }; if (z >= 5) names();
    // villes, routes, forteresses
    if (z > 2 && ui.me > 0) for (const f of g.forts) if (f.owner === ui.me || this.sel === f.owner) { const [x, y] = this.toScr(f.x + 0.5, f.y + 0.5); if (!vis(x, y, f.r * z)) continue; c.beginPath(); c.arc(x, y, f.r * z, 0, 7); c.strokeStyle = 'rgba(44,26,14,.42)'; c.setLineDash([2, 7]); c.lineCap = 'round'; c.lineWidth = 2.4; c.stroke(); c.setLineDash([]); c.lineCap = 'butt'; }
    if (ui.trade) this.negoce(ui, now);
    const S = this.vil.scale(z); for (const [b, x, y] of T) { if (ui.sel === b) { c.beginPath(); const r = this.vil.radius(g, b) * S + 8; c.ellipse(x, y, r, r * 0.95, 0, 0, 7); c.setLineDash([7, 6]); c.lineDashOffset = -now / 60; c.lineWidth = 2.4; c.strokeStyle = 'rgba(30,18,10,.6)'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#f0d79a'; c.stroke(); c.setLineDash([]); } if (b.work && z > 4 && (b.owner === ui.me || z > 9)) this.bar(x, y, b, S); if (b.sg && !b.ruin && root.FeodalisFeu && z > 1.8 && (b.owner === ui.me || b.sg.by === ui.me || b === ui.sel || z > 6)) root.FeodalisFeu.jauge(this, b, x, y, this.vil.radius(g, b) * S * 0.95 + 8); }
    if (z < 5) names(); if (z < 3) this.crests(z, ui); this.plates(T, S, z, ui);
    // les armées : flèches en cours, puis les hommes
    for (const a of g.attacks) if (a.path && !a.end && (a.from === ui.me || a.to === ui.me)) { const P = this.rest(a); if (P.length > 1) this.arrow(P, this.colors[a.from], { march: 1 }); }
    // ravitaillement des têtes de pont : le nôtre toujours, celui des autres si l'on ouvre la leur
    for (const h of g.heads) { const mien = h.id === ui.me, vu = ui.tete === h; if (!mien && !vu && h.id !== this.sel) continue; if (h.path && h.ok) this.sillage(h.path, vu ? '#f0c14e' : 'rgba(240,205,120,.62)', vu ? 2.6 : 1.7, [7, 7], ui.still ? 0 : -now / 60 % 14); const [x, y] = this.toScr(h.x + 0.5, h.y + 0.5); if (z < 1.6 && vis(x, y, 20)) this.ancre(x, y, 11, mien ? '#3b2a1c' : '#5c1210'); if (vu) { c.beginPath(); c.arc(x, y, Math.max(20, R.tete.r * z), 0, 7); c.strokeStyle = '#f0d596'; c.lineWidth = 2; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]); } }
    // l'expédition en préparation : sa route, et la grève visée
    if (ui.expe) { this.sillage(ui.expe.path, '#fff1c4', 2.8, [10, 7], ui.still ? 0 : -now / 40 % 17); const [x, y] = this.toScr(ui.expe.land % g.w + 0.5, (ui.expe.land / g.w | 0) + 0.5), r = 15 + (ui.still ? 0 : Math.sin(now / 260) * 2.5); c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.strokeStyle = '#1c1008'; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#f0c14e'; c.lineWidth = 2; c.stroke(); this.ancre(x, y, 13, '#8f251d'); }
    // cap des flottes et effectifs
    for (const s of g.ships) { const [mx, my] = this.sail(s), [x, y] = this.toScr(mx, my); if (s.from === ui.me) { c.beginPath(); const Q = this.lane(s.path); for (let k = s.p | 0; k < s.path.length; k += 2) { const [u, v] = this.toScr(Q[k * 2], Q[k * 2 + 1]); k === (s.p | 0) ? c.moveTo(u, v) : c.lineTo(u, v); } c.strokeStyle = 'rgba(243,234,212,.8)'; c.lineWidth = 2; c.setLineDash([3, 6]); c.stroke(); c.setLineDash([]); } if (vis(x, y, 30) && (s.from === ui.me || g.owner[s.land] === ui.me)) this.text(fmt(s.troops), x, y - 14 - Math.max(12, z * 2.4), 14, '#f7e6bd', '#22130a', 700); }
    // écusson de bataille au-dessus des fronts qui concernent le joueur ; ailleurs, deux épées suffisent
    const poses = []; for (const a of g.attacks) { const mine = a.from === ui.me, me = a.to === ui.me, [x, y0] = this.toScr(a.cx, a.cy); if (!vis(x, y0, 60)) continue; if (!mine && !me) { if (a.to && a.troops > 60) { c.globalAlpha = 0.85; c.beginPath(); c.arc(x, y0 - 16, 9, 0, 7); c.fillStyle = 'rgba(40,24,14,.82)'; c.fill(); this.swords(x, y0 - 16, 4.4); if (z > 1.1 && a.troops > 150) this.text(fmt(a.troops), x, y0 - 34, 13, '#f7e6bd', '#22130a', 700); c.globalAlpha = 1; } continue; } let y = y0 - (z > 1.1 ? 34 : 0); const t = fmt(a.troops); c.font = `700 16px Caudex, ${TEXTE}Almendra, Georgia, serif`; const w = 40 + c.measureText(t).width; for (let k = 0; k < 4 && poses.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 30); k++) y -= 31; /* deux armées aux prises : leurs plaques se posent l'une au-dessus de l'autre */ poses.push([x, y, w]); a.py = y0 - y; this.plate(x - w / 2, y - 14, w, 28, me ? ['#8f251d', '#5c1210'] : ['#3b2a1c', '#22150c']); if (a.cut) this.skull(x - w / 2 + 17, y, 2); else this.swords(x - w / 2 + 17, y, 6.5); this.text(t, x + 11, y + 1, 16, '#f7e6bd', null, 700); }
    // troupes coupées de leurs terres : un crâne et ce qu'il en reste
    if (z > 1.1) for (const q of g.pokes) { if (q.men < 1) continue; const mine = q.id === ui.me || q.by === ui.me, [x, y0] = this.toScr(q.x, q.y); if (!vis(x, y0, 60)) continue; const y = y0 - 26; if (!mine) { c.globalAlpha = 0.9; this.skull(x, y, 2); c.globalAlpha = 1; continue; } const t = fmt(q.men); c.font = `700 15px Caudex, ${TEXTE}Almendra, Georgia, serif`; const w = 40 + c.measureText(t).width; this.plate(x - w / 2, y - 14, w, 28, q.id === ui.me ? ['#6d2a4a', '#3d1230'] : ['#3b2a1c', '#22150c']); this.skull(x - w / 2 + 17, y, 2); this.text(t, x + 11, y + 1, 15, '#f7e6bd', null, 700); }
    // offensive en préparation
    if (ui.drag && ui.drag.pts.length > 1) this.arrow(ui.drag.pts, ui.drag.ok ? this.colors[ui.me] : [104, 96, 84], { bad: !ui.drag.ok, reach: ui.drag.reach, tag: ui.drag.ok ? ui.drag.tag : '' });
    if (ui.ghost) { const [x, y] = this.toScr(ui.ghost.x + 0.5, ui.ghost.y + 0.5), F = ui.ghost.type === 'fort'; if (!ui.ghost.cv) ui.ghost.cv = this.vil.ghost(ui.ghost.type, g.culture(ui.ghost.y * g.w + ui.ghost.x)); c.beginPath(); c.ellipse(x, y, (F ? 26 : 5) * (F ? z : S), (F ? 26 : 4.8) * (F ? z : S), 0, 0, 7); c.fillStyle = 'rgba(247,230,189,.2)'; c.fill(); c.strokeStyle = '#f0d596'; c.setLineDash([7, 6]); c.lineWidth = 2; c.stroke(); c.setLineDash([]); const k = Math.max(1.4, z / TX), G = ui.ghost.cv; c.imageSmoothingEnabled = k < 1; c.globalAlpha = 0.9; c.drawImage(G.cv, x - G.ox * k, y - G.oy * k, G.cv.width * k, G.cv.height * k); c.globalAlpha = 1; c.imageSmoothingEnabled = true; }
    this.fx = this.fx.filter(f => { const t = (now - f.t) / 1500; if (t > 1) return false; const [x, y] = this.toScr(f.x, f.y); c.globalAlpha = 1 - t * t; this.text(f.txt, x, y - 14 - t * 30, 17, f.col || '#f7e6bd', '#22130a', 700); c.globalAlpha = 1; return true; });
  }
  /* Le commerce mis en valeur, tant que son panneau est ouvert : un fil d'or par-dessus chaque route et chaque ligne de mer, rouge et haché quand la guerre la ferme, un anneau autour des villes.
     ui.trade : { roads: [{ r, why, w, fort }], lines: [{ path, … }], marks: Map(ville → { id, why, fort }), vu : une ligne choisie, les autres pâlissent }. Rien de la carte n'est changé. */
  negoce(ui, now) {
    const g = this.g, c = this.ctx, z = this.cam.z, W = this.W, H = this.H, N = ui.trade, vil = this.vil, S = vil.scale(z), ring = b => Math.max(7, vil.radius(g, b) * S * 0.95 + 6), E = [...N.marks.keys()].map(b => [...this.toScr(b.x + 0.5, b.y + 0.5), ring(b)]).filter(e => e[0] > -e[2] && e[1] > -e[2] && e[0] < W + e[2] && e[1] < H + e[2]); let neuf = 1; c.save(); c.lineJoin = c.lineCap = 'round';
    // un tracé, de n points donnés par at(k), sans entrer dans les villes ; rend son milieu à l'écran
    const trace = (n, at) => { const pas = Math.max(1, Math.floor(2.6 / z)); let on = false, mid = null; c.beginPath(); for (let k = 0; ; k += pas) { const last = k >= n - 1, [x, y] = this.toScr(...at(last ? n - 1 : k)); if (E.some(e => Math.hypot(e[0] - x, e[1] - y) < e[2])) on = false; else { on ? c.lineTo(x, y) : c.moveTo(x, y); on = true; if (!mid && k >= n / 2) mid = [x, y]; } if (last) break; } return mid; };
    const fil = (l, n, at, mer) => {
      const a = N.vu ? l.fort ? 1 : 0.38 : 0.86, w = l.w * (l.fort ? 1.35 : 1), mid = trace(n, at), trait = (s, q, d = [], o = 0) => { c.strokeStyle = s; c.lineWidth = q; c.setLineDash(d); c.lineDashOffset = o; c.stroke(); };
      if (l.why === 'guerre' || l.why === 'ruine') { const s = l.why === 'guerre' ? '#e2523c' : '#c9ab86'; c.globalAlpha = a * 0.6; trait('#1d0f07', 4.4, [6, 8]); c.globalAlpha = a; trait(s, 2.2, [6, 8]); if (mid) { const [x, y] = mid; c.beginPath(); c.arc(x, y, 7.5, 0, 7); c.fillStyle = '#24140b'; c.fill(); trait(s, 1.6); c.beginPath(); c.moveTo(x - 3, y - 3); c.lineTo(x + 3, y + 3); c.moveTo(x + 3, y - 3); c.lineTo(x - 3, y + 3); trait(s, 2.2); } }
      else if (l.why) { c.globalAlpha = a * 0.6; trait('#1d0f07', 3.6, [1, 7]); c.globalAlpha = a; trait('#f3dca0', 1.8, [1, 7]); }
      else { const d = mer ? [9, 7] : []; c.globalAlpha = a * 0.5; trait('#1d0f07', w + 2.4, d); c.globalAlpha = a * 0.9; trait('#f0c14e', w, d); if (!ui.still && !mer && a > 0.5) { c.globalAlpha = a * 0.9; trait('#fff6cd', Math.max(1.2, w * 0.6), [1, 21], -now / 45 % 22); } }
    };
    const seen = (x0, y0, x1, y1) => { const [a, b] = this.toScr(x0, y0), [u, v] = this.toScr(x1, y1); return u > -9 && v > -9 && a < W + 9 && b < H + 9; }, box = (o, P) => { if (!o._cb) { let a = 1e9, b = 1e9, e = -1, f = -1; for (const i of P) { const x = i % g.w, y = (i / g.w) | 0; a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } o._cb = [a, b, e + 1, f + 1]; } return seen(...o._cb); }, brut = P => k => [P[k] % g.w + 0.5, (P[k] / g.w | 0) + 0.5];
    // celles qui paient par-dessus les autres ; un tracé fin de plus par image, les autres suivent en attendant leur chemin de cases
    for (const l of N.lines) { if (!box(l.path, l.path)) continue; const P = l.path, L = P._s && P._s.d === this.deep ? P._s : neuf-- > 0 ? this.lane(P) : null; fil(l, P.length, L ? k => [L[k * 2], L[k * 2 + 1]] : brut(P), true); }
    for (const l of N.roads) { const r = l.r; if (!box(r, r.path)) continue; const s = r.sm || z > 1.2 && neuf-- > 0 ? vil.way(g, r) : null; fil(l, s ? s.length : r.path.length, s ? k => s[k] : brut(r.path)); }
    c.setLineDash([]); for (const [b, m] of N.marks) { const [x, y] = this.toScr(b.x + 0.5, b.y + 0.5), r = ring(b); if (x < -r || y < -r || x > W + r || y > H + r) continue; const s = m.why === 'guerre' ? '#e2523c' : m.why ? '#c9ab86' : '#f0c14e', col = this.colors[m.id] || [150, 140, 120]; c.globalAlpha = N.vu && !m.fort ? 0.45 : 0.95; c.beginPath(); c.ellipse(x, y, r, r * 0.95, 0, 0, 7); c.lineWidth = m.fort ? 5 : 4; c.strokeStyle = 'rgba(29,15,7,.55)'; c.stroke(); c.lineWidth = m.fort ? 2.6 : 1.7; c.strokeStyle = s; c.stroke(); if (z < 1.3) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fillStyle = css(col); c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#1d0f07'; c.stroke(); } }
    c.restore();
  }
  /* Avancement d'un chantier, au pied de l'ouvrage */
  bar(x, y, b, S) { const g = this.g, at = this.vil.yard(g, b), p = Math.min(1, (g.tick - b.work.t0) / (b.work.t1 - b.work.t0)), c = this.ctx, w = 34, X = Math.round(x + at[0] * S - w / 2), Y = Math.round(y + at[1] * S + 5); c.fillStyle = '#1a0f0a'; c.fillRect(X - 2, Y - 2, w + 4, 8); c.fillStyle = '#8a6a3c'; c.fillRect(X - 1, Y - 1, w + 2, 6); c.fillStyle = '#2a1a12'; c.fillRect(X, Y, w, 4); c.fillStyle = '#e2b24a'; c.fillRect(X, Y, Math.round(w * p), 4); c.fillStyle = '#f7dc92'; c.fillRect(X, Y, Math.round(w * p), 1); }
  /* Ce qu'il reste à parcourir d'une flèche, à l'écran */
  rest(a) { const P = a.path, L = []; for (let k = 0; k < P.length; k++) { if (P[k][2] < a.u) continue; if (!L.length && k) { const p = P[k - 1], q = P[k], t = (a.u - p[2]) / Math.max(1e-6, q[2] - p[2]); L.push(this.toScr(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)); } L.push(this.toScr(P[k][0], P[k][1])); } return L; }
  /* Flèche de campagne : un pennon de drap aux couleurs du royaume, cerné d'encre et de fil d'or, comme cousu sur la carte.
     pts : tracé à l'écran. o.reach : part du trajet que les hommes peuvent couvrir ; au-delà, le tracé n'est qu'un pointillé. */
  arrow(pts, col, o = {}) {
    const c = this.ctx, S = [[...pts[0], 0]]; let L = 0; for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], l = Math.hypot(x1 - x0, y1 - y0); if (l < 0.01) continue; const n = Math.max(1, Math.round(l / 5)); for (let j = 1; j <= n; j++) S.push([x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, L + l * j / n]); L += l; } if (L < 16) return;
    for (let r = 0, e = Math.min(26, S.length / 3); r < e; r++) for (let k = 1; k < S.length - 1; k++) { S[k][0] = (S[k - 1][0] + 2 * S[k][0] + S[k + 1][0]) / 4; S[k][1] = (S[k - 1][1] + 2 * S[k][1] + S[k + 1][1]) / 4; }
    const full = L, cut = Math.max(Math.min(L, 30), L * Math.min(1, o.reach ?? 1)), T = S.filter(q => q[2] <= cut + 0.01); if (T.length < 3) return; L = T[T.length - 1][2];
    c.save(); c.lineJoin = c.lineCap = 'round';
    if (cut < full - 6) { const R = S.filter(q => q[2] >= cut + 8), e = S[S.length - 1]; for (const [w, s] of [[4.6, 'rgba(26,15,8,.75)'], [2.2, '#e8cd8e']]) { c.beginPath(); R.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.setLineDash([1, 9]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(e[0] - 6, e[1] - 6); c.lineTo(e[0] + 6, e[1] + 6); c.moveTo(e[0] + 6, e[1] - 6); c.lineTo(e[0] - 6, e[1] + 6); c.stroke(); } }
    const hl = Math.max(18, Math.min(60, L * 0.3)), body = L - hl * 0.82, A = [], B = [], dir = k => { const p = T[Math.max(0, k - 2)], q = T[Math.min(T.length - 1, k + 2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    let m = null; T.forEach((q, k) => { if (q[2] > body) return; const [ux, uy] = dir(k), t = q[2] / Math.max(1, body), w = hl * (0.13 + 0.12 * t + 0.035 * Math.sin(t * 3.1416)); A.push([q[0] - uy * w, q[1] + ux * w]); B.push([q[0] + uy * w, q[1] - ux * w]); m = [q[0], q[1]]; }); if (!m || A.length < 2) { c.restore(); return; }
    const tip = T[T.length - 1], ha = Math.atan2(tip[1] - m[1], tip[0] - m[0]), ux = Math.cos(ha), uy = Math.sin(ha), at = (u, v) => [tip[0] + ux * u - uy * v, tip[1] + uy * u + ux * v], [t0, t1] = dir(0), w0 = hl * 0.13, tail = [T[0][0] + t0 * hl * 0.2, T[0][1] + t1 * hl * 0.2], ear = s => [T[0][0] - t0 * hl * 0.22 - t1 * w0 * 1.5 * s, T[0][1] - t1 * hl * 0.22 + t0 * w0 * 1.5 * s];
    const shape = () => { c.beginPath(); c.moveTo(...tail); c.lineTo(...ear(1)); for (const p of A) c.lineTo(...p); c.quadraticCurveTo(...at(-hl * 0.84, hl * 0.30), ...at(-hl * 1.06, hl * 0.56)); c.quadraticCurveTo(...at(-hl * 0.42, hl * 0.30), ...at(0, 0)); c.quadraticCurveTo(...at(-hl * 0.42, -hl * 0.30), ...at(-hl * 1.06, -hl * 0.56)); c.quadraticCurveTo(...at(-hl * 0.84, -hl * 0.30), ...B[B.length - 1]); for (let k = B.length - 1; k >= 0; k--) c.lineTo(...B[k]); c.lineTo(...ear(-1)); c.closePath(); };
    c.globalAlpha = o.march ? 0.62 : 1; if (!o.march) { c.save(); c.translate(3, 5); shape(); c.fillStyle = 'rgba(20,10,4,.34)'; c.fill(); c.restore(); }
    shape(); c.lineWidth = 4.4; c.strokeStyle = '#1c1008'; c.stroke(); const G = c.createLinearGradient(T[0][0], T[0][1], tip[0], tip[1]); G.addColorStop(0, css(col, o.bad ? 0.75 : 0.5)); G.addColorStop(0.55, css(col, 0.86)); G.addColorStop(1, css(col, 1.12)); c.fillStyle = G; if (o.bad) c.globalAlpha *= 0.55; c.fill();
    c.save(); shape(); c.clip(); c.lineWidth = 1; c.strokeStyle = 'rgba(20,10,4,.26)'; c.beginPath(); for (let k = 1; k < A.length; k += 1) { const p = A[k], q = B[k]; c.moveTo(p[0], p[1]); c.lineTo(p[0] + (q[0] - p[0]) * 0.36 - t0, p[1] + (q[1] - p[1]) * 0.36 - t1); } c.stroke(); // hachures de graveur
    shape(); c.lineWidth = 4.6; c.strokeStyle = o.bad ? 'rgba(220,206,176,.6)' : '#e3bd69'; c.stroke(); c.restore(); shape(); c.lineWidth = 1.5; c.strokeStyle = '#1c1008'; c.stroke();
    c.beginPath(); c.moveTo(...at(-hl * 0.16, 0)); c.lineTo(...at(-hl * 0.66, 0)); c.lineWidth = Math.max(1.6, hl * 0.055); c.strokeStyle = o.bad ? 'rgba(220,206,176,.6)' : '#f1d694'; c.stroke(); c.beginPath(); c.arc(...at(-hl * 0.72, 0), hl * 0.075, 0, 7); c.fillStyle = c.strokeStyle; c.fill(); c.lineWidth = 1; c.strokeStyle = '#1c1008'; c.stroke(); c.restore();
    if (o.tag && L > 70) { const q = T[Math.floor(T.length * 0.4)]; c.font = `700 15px Caudex, ${TEXTE}Almendra, Georgia, serif`; const w = 38 + c.measureText(o.tag).width; this.plate(q[0] - w / 2, q[1] - 13, w, 26, ['#4a3220', '#26170d']); this.swords(q[0] - w / 2 + 16, q[1], 5.8); this.text(o.tag, q[0] + 11, q[1] + 1, 15, '#f7e6bd', null, 700); }
  }
  /* De loin, un petit royaume se reconnaît à son écu */
  crests(z, ui) {
    const g = this.g, B = root.FeodalisBlason, c = this.ctx; for (const p of g.players) { if (!p || !p.alive || !p.home || (p.kind === 'minor' && !(ui.placing && z > 1.5)) || !this.arms[p.id]) continue; const l = this.lab[p.id]; if (l && l.s * z >= (p.id === ui.me ? 5.5 : 7.5)) continue; const [x, y] = this.toScr(p.home[0] + 0.5, p.home[1] + 0.5); if (x < -40 || y < -40 || x > this.W + 40 || y > this.H + 40) continue;
      const me = p.id === ui.me, mi = p.kind === 'minor', s = me ? 30 : mi ? 15 : 22; c.drawImage(B.sprite(this.arms[p.id], 60), x - s / 2, y - s * 1.15, s, s * 1.18); if (!mi) this.text(nom(p.name), x, y + 9, me ? 15 : 13, '#f9ecca', 'rgba(24,12,6,.82)', 700); }
  }
  /* Cartouche aux angles rentrants */
  plate(x, y, w, h, f, r = 5) { const c = this.ctx; c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w, y, r, Math.PI, Math.PI / 2, true); c.lineTo(x + w, y + h - r); c.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true); c.lineTo(x + r, y + h); c.arc(x, y + h, r, 0, -Math.PI / 2, true); c.lineTo(x, y + r); c.arc(x, y, r, Math.PI / 2, 0, true); c.closePath(); const G = c.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, f[0]); G.addColorStop(1, f[1]); c.fillStyle = G; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#1a0f08'; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#cfa153'; c.stroke(); }
  plates(T, S, z, ui) {
    const c = this.ctx, g = this.g, B = root.FeodalisBlason, box = [], tags = this.tags = new Map(); if (z < 0.8) return; const L = T.filter(([b]) => b.type === 'seat' ? z > 5 : b.type === 'ville' && (z > 4.5 || b === ui.sel || ui.trade && z > 1.3 && ui.trade.marks.has(b) || (z > 1.8 ? b.old || b.owner === ui.me || b.pop > 1500 : b.old > 1 || b.owner === ui.me && b.pop > 900))).sort((a, b) => (b[0] === ui.sel) - (a[0] === ui.sel) || (b[0].owner === ui.me) - (a[0].owner === ui.me) || b[0].pop - a[0].pop);
    for (const [b, x, y] of L) { const f = b.type === 'seat' ? 14 : z > 6 ? 16 : z > 3 ? 14 : 12.5; const mot = nom(b.name); c.font = `700 ${f}px ${plaque(mot)}Almendra, Georgia, serif`; const nw = c.measureText(mot).width, sub = z > 3.2 && b.pop ? tr`${ui.fmt(b.pop)} hab.` : '', sh = b.owner ? f * 1.25 : 0, w = Math.max(nw, sub ? place(sub) * f * 0.42 : 0) + sh + 20, h = sub ? f * 2.15 : f * 1.45, X = x - w / 2, r = this.vil.radius(g, b) * S * 0.95 + 5, over = Y => box.some(q => X < q[0] + q[2] && X + w > q[0] && Y < q[1] + q[3] && Y + h > q[1]) || T.some(([o, u, v]) => { const k = o === b ? 0 : this.vil.radius(g, o) * S * 0.8; if (k && u + k > X && u - k < X + w && v + k > Y && v - k < Y + h) return true; const q = z > 6 && this.vil.camp(g, o); return q && Math.abs(u + q[0] * S - x) < w / 2 + S * 1.2 && v + q[1] * S + S * 0.4 > Y && v + q[1] * S - S < Y + h; }); let Y = y + r; if (z > 4 && over(Y) && !over(y - r - h - (b.type === 'ville' ? 0 : S))) Y = y - r - h - (b.type === 'ville' ? 0 : S); if (X > this.W || X + w < 0 || Y > this.H || Y + h < 0 || box.some(q => X < q[0] + q[2] && X + w > q[0] && Y < q[1] + q[3] && Y + h > q[1])) continue; box.push([X, Y, w, h]); tags.set(b, [X, Y, w, h]); c.globalAlpha = 0.94; this.plate(X, Y, w, h, b.owner === ui.me ? ['#5a3a22', '#2c1a0f'] : ['#3a281b', '#1f130b'], 4); c.globalAlpha = 1; if (b.owner && B) { const A = this.arms[b.owner]; if (A) { const s = B.sprite(A, 34); c.drawImage(s, X + 5, Y + h / 2 - sh * 0.62, sh * 1.06, sh * 1.25); } } const tx = X + sh + (w - sh) / 2 + 1; c.textBaseline = 'middle'; c.fillStyle = b.siege > 1 ? '#ff9d86' : '#f4deac'; c.fillText(mot, tx, Y + f * 0.78); if (sub) { c.font = `700 ${f * 0.8}px Caudex, ${TEXTE}Almendra, Georgia, serif`; c.fillStyle = '#c9ae7e'; c.fillText(sub, tx, Y + f * 1.6); } }
  }
  /* Le crâne des troupes coupées de leurs terres : une petite planche de pixels, agrandie sans flou */
  skull(x, y, k = 2) { const c = this.ctx, S = PX.atlas.art.crane; if (!this._cr) { const cv = this._cr = document.createElement('canvas'); cv.width = S.w; cv.height = S.h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(S.d), S.w, S.h), 0, 0); } const s = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.drawImage(this._cr, Math.round(x - S.w * k / 2), Math.round(y - S.h * k / 2), S.w * k, S.h * k); c.imageSmoothingEnabled = s; }
  /* La route d'un navire à l'écran, en pointillés cernés d'encre */
  sillage(P, col, w, dash, o) { const c = this.ctx, Q = this.lane(P), n = P.length, pas = Math.max(1, 3 / this.cam.z | 0); c.beginPath(); for (let k = 0; ; k += pas) { const e = Math.min(k, n - 1), [u, v] = this.toScr(Q[e * 2], Q[e * 2 + 1]); k ? c.lineTo(u, v) : c.moveTo(u, v); if (k >= n - 1) break; } c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash); c.lineDashOffset = o; c.strokeStyle = 'rgba(29,15,7,.5)'; c.lineWidth = w + 2.2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.restore(); }
  /* Une ancre d'or sur un sceau */
  ancre(x, y, r, fond) { const c = this.ctx, k = r * 0.52; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fond; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#1a0f08'; c.stroke(); c.lineWidth = 1.3; c.strokeStyle = '#cfa153'; c.stroke(); c.beginPath(); c.arc(x, y - k * 0.95, k * 0.3, 0, 7); c.moveTo(x, y - k * 0.65); c.lineTo(x, y + k); c.moveTo(x - k * 0.5, y - k * 0.3); c.lineTo(x + k * 0.5, y - k * 0.3); c.moveTo(x - k * 0.95, y + k * 0.15); c.quadraticCurveTo(x - k * 0.8, y + k, x, y + k); c.quadraticCurveTo(x + k * 0.8, y + k, x + k * 0.95, y + k * 0.15); c.lineCap = 'round'; c.lineWidth = Math.max(1.4, r * 0.14); c.strokeStyle = '#f0d596'; c.stroke(); }
  swords(x, y, r, col = '#f0d596', lw = 2) { const c = this.ctx; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.moveTo(x - r, y + r * 0.2); c.lineTo(x - r * 0.2, y + r); c.moveTo(x + r, y + r * 0.2); c.lineTo(x + r * 0.2, y + r); c.stroke(); }
}
root.FeodalisRender = { Renderer, DYES, css };
})(self);
