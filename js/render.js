/* Féodalis — affichage. WebGL2 pour la carte (relief, territoires, mer, saisons),
   canvas 2D par-dessus pour les noms, bâtiments, navires et fronts. */
(function (root) {
'use strict';
const { R } = root.Feodalis;
/* Laines teintes : garance, guède, gaude, noix… une couleur bien distincte par royaume */
const DYES = [[178,52,42],[45,92,140],[214,160,44],[92,126,62],[122,62,112],[214,112,52],[58,138,134],[158,120,72],[84,74,140],[196,88,110],[134,150,58],[40,70,92],[190,136,150],[106,60,40],[108,156,190],[150,40,70],[60,104,66],[226,190,110],[120,110,150],[176,96,60],[74,122,160],[150,160,120],[92,40,60],[200,150,80],[48,112,104],[164,76,140],[110,130,100],[136,86,50]];
const css = (c, k = 1, a = 1) => `rgba(${c.map(v => Math.min(255, v * k) | 0).join(',')},${a})`;

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform usampler2D uOwn,uTer;uniform sampler2D uElev,uShade,uRiv,uCoast,uPal,uCity;
uniform vec2 uCam,uRes,uMap;uniform float uZ,uT,uC;uniform vec4 uSea;uniform int uHov,uSel;
out vec4 o;
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 RO=mat2(.8,.6,-.6,.8);float fb(vec2 p){float a=ns(p);p=RO*p*2.07+3.1;a+=.5*ns(p);p=RO*p*2.03+1.7;a+=.25*ns(p);return a/1.75;}
vec3 ground(int t){
  vec3 pl=mix(mix(vec3(.70,.73,.44),vec3(.79,.74,.44),uSea.y),vec3(.78,.71,.47),uSea.z);
  vec3 fo=mix(mix(vec3(.40,.54,.31),vec3(.37,.50,.30),uSea.y),vec3(.64,.50,.29),uSea.z*.8);
  if(t==2)return pl;if(t==3)return mix(fo,pl,.18);if(t==4)return vec3(.70,.62,.42);if(t==5)return vec3(.74,.70,.64);if(t==6)return vec3(.88,.77,.55);return vec3(.45,.62,.62);}
void main(){
  vec2 s=gl_FragCoord.xy;s.y=uRes.y-s.y;vec2 p=(s-uRes*.5)/uZ+uCam,uv=p/uMap;
  float px=1./uZ;
  vec2 pw=p+(vec2(ns(p*.9),ns(p*.9+17.3))-.5)*.7;
  vec2 c=floor(pw),f=pw-c;vec3 wx=vec3(.5*(1.-f.x)*(1.-f.x),.75-(f.x-.5)*(f.x-.5),.5*f.x*f.x),wy=vec3(.5*(1.-f.y)*(1.-f.y),.75-(f.y-.5)*(f.y-.5),.5*f.y*f.y);
  ivec2 M=ivec2(uMap)-1;int id[9];float w[9];float land=0.,lake=0.,forest=0.;vec3 g=vec3(0);float fresh=0.;
  for(int k=0;k<9;k++){ivec2 q=clamp(ivec2(c)+ivec2(k%3-1,k/3-1),ivec2(0),M);float ww=wx[k%3]*wy[k/3];int t=int(texelFetch(uTer,q,0).r);uvec2 ow=texelFetch(uOwn,q,0).rg;
    if(t>=2){land+=ww;g+=ground(t)*ww;id[k]=int(ow.r);w[k]=ww;fresh+=ww*float(ow.g)/255.;if(t==3)forest+=ww;}else{id[k]=-1;w[k]=0.;if(t==1)lake+=ww;}}
  bool out_=any(lessThan(p,vec2(0)))||any(greaterThan(p,uMap));
  float elev=texture(uElev,uv).r,shade=texture(uShade,uv).r*2.;
  vec3 col;
  if(land+lake*.0<.5||out_){
    float d=texture(uCoast,uv).r*16.;                 // distance au rivage, en cases
    float deep=clamp(1.-elev/.376,0.,1.);
    vec3 A=vec3(.33,.55,.58),B=vec3(.11,.29,.40),C=vec3(.05,.145,.245);
    col=mix(A,B,smoothstep(0.,7.5,d+ns(p*.25)*2.));col=mix(col,C,smoothstep(.0,.9,deep)*.88);
    if(lake>.3)col=vec3(.24,.45,.52);
    // houle : reflets fins et lents, plus nets de près
    float z=smoothstep(2.,9.,uZ);vec2 q=p*vec2(1.,2.3)+vec2(uT*.05,0.);float w1=ns(q*1.7+vec2(uT*.16,uT*.05)),w2=ns(q*3.1-vec2(uT*.12,-uT*.08));col+=(smoothstep(.62,.80,w1*.6+w2*.4))*z*.085*vec3(.75,.95,1.);col*=1.+(ns(p*.33+uT*.015)-.5)*.12;
    // liserés du rivage, à la manière des vieilles cartes, et écume
    float a=abs(fract(d*.42-uT*.03)-.5);col+=smoothstep(.09+px*.2,.02,a)*smoothstep(7.,1.,d)*.075*step(.2,d)*(1.-step(.3,lake));col=mix(col,vec3(.80,.88,.86),smoothstep(.75,.1,d+ns(p*2.3+uT*.12)*.6)*.38*smoothstep(1.5,6.,uZ));
    if(out_){float e=max(max(-p.x,p.x-uMap.x),max(-p.y,p.y-uMap.y));col=mix(vec3(.045,.115,.185),vec3(.03,.065,.105),smoothstep(0.,40.,e));}
    o=vec4(col,1);return;}
  g/=land;float city=texture(uCity,uv).r;g=mix(g,mix(vec3(.72,.71,.44),vec3(.74,.67,.46),uSea.z),smoothstep(.15,.7,city)*.8);
  // arbres au plus près
  if(uZ>5.){float sh=0.,tr=0.;vec3 tc=vec3(0);vec2 b=floor(p*1.25);
    for(int k=0;k<9;k++){vec2 q=b+vec2(k%3-1,k/3-1);vec2 ce=(q+.25+.5*vec2(h1(q),h1(q+9.)))/1.25;int tt=int(texelFetch(uTer,clamp(ivec2(ce),ivec2(0),M),0).r);if(tt!=3&&!((tt==2||tt==4)&&h1(q+31.)>.972)||tt==3&&ns(ce*.42+7.)<.20||texture(uCity,ce/uMap).r>.3||texture(uRiv,ce/uMap).r>.15)continue;float r=.30+.16*h1(q+4.);vec2 v=p-ce;
      sh=max(sh,smoothstep(r+.1,r-.1,length(v-vec2(.16,.2))));float m=smoothstep(r+px,r-px,length(v)*(.86+.34*ns(normalize(v+1e-4)*1.7+q*3.7)));if(m>0.){float li=.72+.55*clamp(dot(v,vec2(-.6,-.7))/r*.7+.4,0.,1.);vec3 base=mix(mix(vec3(.30,.46,.25),vec3(.27,.41,.24),uSea.y),mix(vec3(.72,.40,.16),vec3(.62,.50,.18),h1(q+2.)),uSea.z*.85);base*=(.84+.3*h1(q+13.))*(.86+.3*ns(ce*.16+3.));base=mix(base,vec3(.42,.42,.38),uSea.w*.55);base*=.9+.25*smoothstep(.0,.6,ns(v*13.+q*3.));tc=mix(tc,base*li,m);tr=max(tr,m);}}
    float zf=smoothstep(5.,8.,uZ);g=mix(g,g*.72,sh*zf);g=mix(g,tc,tr*zf);}
  // neige : altitude + hiver
  float alt=clamp((elev-.376)/.624,0.,1.);alt*=alt;float lat=1.-uv.y;
  float snow=smoothstep(.60,.80,alt+ns(p*.6)*.10);float wi=uSea.w*smoothstep(.15,.62,alt*1.4+lat*.62+ns(p*.12)*.35-.12);snow=max(snow,wi*.82);
  vec3 cover=mix(g,vec3(.93,.94,.93),snow);
  float relief=mix(1.,shade,.95);col=cover*mix(vec3(.62,.66,.78),vec3(1.06,1.04,.98),clamp(relief*.62-.05,0.,1.)*1.)*(.42+.62*relief);
  col*=.93+.14*fb(p*1.9);
  // de près : touffes d'herbe et cailloux
  if(uZ>11.&&snow<.4){vec2 tq=RO*p*3.4,ti=floor(tq),tf=fract(tq)-.5;float hh=h1(ti);tf-=(vec2(h1(ti+5.),h1(ti+8.))-.5)*.5;tf=tf*RO;if(hh>.74){float bl=smoothstep(.055,.0,abs(abs(tf.x)-.10*(tf.y+.32)-.02))*step(abs(tf.y),.19);col*=1.-.20*bl*smoothstep(11.,20.,uZ);}else if(hh<.02){float st=smoothstep(.16,.12,length(tf*vec2(1.,1.4)));col=mix(col,vec3(.58,.55,.50)*(1.+.5*(-tf.x-tf.y)),st*.9);}}
  // territoires
  int best=0;float bw=-1.;for(int k=0;k<9;k++){if(id[k]<0)continue;float a=0.;for(int j=0;j<9;j++)if(id[j]==id[k])a+=w[j];if(a>bw+1e-5){bw=a;best=id[k];}}
  float sec=(land-bw)/land;bw/=land;                   // part du voisin : 0,5 pile sur la frontière
  vec2 pn=p+(vec2(fb(p*1.3),fb(p*1.3+31.))-.5)*3.2;float near=0.;for(int k=0;k<8;k++){float a=float(k)*.7854;ivec2 q=clamp(ivec2(pn+vec2(cos(a),sin(a))*(k%2==0?2.2:3.4)),ivec2(0),M);if(int(texelFetch(uTer,q,0).r)>=2&&int(texelFetch(uOwn,q,0).r)!=best)near+=1.;}
  if(best>0){vec4 P=texelFetch(uPal,ivec2(best,0),0);bool minor=P.a<.75;float band=near/8.;
    float zm=smoothstep(4.5,15.,uC);float k=minor?mix(.36,.12,zm)+mix(.26,.34,zm)*band:mix(.52,.20,zm)+mix(.30,.46,zm)*band;vec3 t=P.rgb;
    // lavis : la teinte se dépose un peu inégalement, comme l'encre sur le vélin
    t*=.93+.14*fb(p*.45+3.);
    vec3 tint=t*(.50+.56*relief);col=mix(col,tint,k);
    if(best==uHov)col=mix(col,vec3(1.,.97,.88),.13);if(best==uSel)col=mix(col,vec3(1.,.97,.88),.10+.06*sin(uT*4.));
    float ln=(sec)*1.;float edge=smoothstep(.5-clamp(px*(minor?1.0:1.7),.02,.5)-.10,.5-.03,ln);col=mix(col,P.rgb*(minor?mix(.40,.22,zm):.26),edge*(minor?mix(.55,.85,zm):.9));
  }else{float ln=sec;col=mix(col,col*.72,smoothstep(.40,.5,ln)*.5);}
  col=mix(col,vec3(1.,.93,.74),fresh*.55);
  float cl=smoothstep(.5+clamp(px*1.6,.03,.42),.5,land);col=mix(col,vec3(.10,.17,.17),cl*.75);
  float rv=texture(uRiv,uv).r;col=mix(col,mix(vec3(.20,.43,.50),vec3(.72,.82,.84),uSea.w*.6*lat),smoothstep(.12,.55,rv)*.9);
  o=vec4(pow(clamp(col,0.,1.),vec3(.97)),1);}`;

class Renderer {
  constructor(gl, over) {
    this.cv = gl; this.ov = over; this.ctx = over.getContext('2d'); const G = this.gl = gl.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!G) throw new Error('webgl2'); this.cam = { x: 300, y: 250, z: 2 }; this.goal = null; this.scale = 1; this.season = [1, 0, 0, 0]; this.fx = []; this.labels = []; this.hover = -1; this.sel = -1; this.fresh = []; this.vil = new root.FeodalisVillages.Villages();
    const sh = (t, s) => { const o = G.createShader(t); G.shaderSource(o, s); G.compileShader(o); if (!G.getShaderParameter(o, G.COMPILE_STATUS) && !G.isContextLost()) throw new Error(G.getShaderInfoLog(o)); return o; };
    this.init = () => { const P = this.pr = G.createProgram(); G.attachShader(P, sh(G.VERTEX_SHADER, VS)); G.attachShader(P, sh(G.FRAGMENT_SHADER, FS)); G.linkProgram(P); G.useProgram(P); this.u = {}; for (const n of ['uOwn', 'uTer', 'uElev', 'uShade', 'uRiv', 'uCoast', 'uPal', 'uCity', 'uCam', 'uRes', 'uMap', 'uZ', 'uC', 'uT', 'uSea', 'uHov', 'uSel']) this.u[n] = G.getUniformLocation(P, n); ['uOwn', 'uTer', 'uElev', 'uShade', 'uRiv', 'uCoast', 'uPal', 'uCity'].forEach((n, i) => G.uniform1i(this.u[n], i)); G.bindVertexArray(G.createVertexArray()); this.tx = []; };
    this.init(); gl.addEventListener('webglcontextlost', e => e.preventDefault()); gl.addEventListener('webglcontextrestored', () => { this.init(); if (this.g) this.setGame(this.g, this.colors, this.imgs); });
    this.resize();
  }
  resize() { const d = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.dpr = d; const s = d * this.scale; this.cv.width = Math.round(this.W * s); this.cv.height = Math.round(this.H * s); this.ov.width = Math.round(this.W * d); this.ov.height = Math.round(this.H * d); }
  tex(i, W, H, ifmt, fmt, data, lin) { const G = this.gl; if (this.tx[i]) G.deleteTexture(this.tx[i]); const t = this.tx[i] = G.createTexture(); G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, t); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); if (data instanceof Uint8Array) G.texImage2D(G.TEXTURE_2D, 0, ifmt, W, H, 0, fmt, G.UNSIGNED_BYTE, data); else G.texImage2D(G.TEXTURE_2D, 0, ifmt, fmt, G.UNSIGNED_BYTE, data); const f = lin ? G.LINEAR : G.NEAREST; G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, f); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_MAG_FILTER, f); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.CLAMP_TO_EDGE); G.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.CLAMP_TO_EDGE); }
  static async images(m) { if (m.imgs) return m.imgs; const ld = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; }); return m.imgs = await Promise.all([ld(m.elev), ld(m.shade), ld(m.river)]); }
  setGame(g, colors, imgs) {
    const G = this.gl, { w, h, n } = g; this.g = g; this.colors = colors; this.imgs = imgs; this.crest(-1); this.fx = []; this.lab = {}; this.fresh = [];
    this.own2 = new Uint8Array(n * 2); for (let i = 0; i < n; i++) this.own2[i * 2] = g.owner[i];
    g.onTake = i => { this.own2[i * 2] = g.owner[i]; this.own2[i * 2 + 1] = 255; this.fresh.push(i, g.tick); };
    this.tex(0, w, h, G.RG8UI, G.RG_INTEGER, this.own2); this.tex(1, w, h, G.R8UI, G.RED_INTEGER, g.ter);
    this.tex(2, 0, 0, G.R8, G.RED, imgs[0], 1); this.tex(3, 0, 0, G.R8, G.RED, imgs[1], 1); this.tex(4, 0, 0, G.R8, G.RED, imgs[2], 1);
    // distance au rivage
    const D = new Uint8Array(n).fill(255), Q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) if (g.ter[i] !== 0) { D[i] = 0; Q[b++] = i; }
    while (a < b) { const i = Q[a++], v = D[i] + 16; if (v > 250) continue; const x = i % w; for (const d of [1, -1, w, -w]) { const j = i + d; if (j < 0 || j >= n || (d === 1 && x === w - 1) || (d === -1 && !x) || D[j] !== 255) continue; D[j] = v; Q[b++] = j; } }
    const S = Uint8Array.from(D); for (let i = w + 1; i < n - w - 1; i++) if (D[i]) S[i] = (D[i] * 2 + D[i + 1] + D[i - 1] + D[i + w] + D[i - w] + D[i + w + 1] + D[i - w - 1] + D[i + w - 1] + D[i - w + 1]) / 10;
    this.tex(5, w, h, G.R8, G.RED, S, 1); this.cityKey = ''; this.cityMask(); this.palette(); g.dirty = { all: false, x0: 1e9, y0: 1e9, x1: -1, y1: -1 }; this.relabel(true);
  }
  crest(id, own) { const B = root.FeodalisBlason; this.arms = this.g.players.map((p, i) => p && B ? B.armsOf(p, this.colors[i], i === id ? own : null) : null); }
  palette() { const G = this.gl, p = new Uint8Array(256 * 4); this.g.players.forEach((q, i) => { if (q) { const c = this.colors[i]; p.set([c[0], c[1], c[2], q.kind === 'minor' ? 128 : 255], i * 4); } }); this.tex(6, 256, 1, G.RGBA8, G.RGBA, p); }
  sync() {
    const g = this.g, G = this.gl, d = g.dirty, w = g.w; if (this.fresh.length) { let k = 0; const F = this.fresh; for (; k < F.length && (g.tick - F[k + 1] > 12); k += 2) { const i = F[k]; this.own2[i * 2 + 1] = 0; const x = i % w, y = (i / w) | 0; if (x < d.x0) d.x0 = x; if (x > d.x1) d.x1 = x; if (y < d.y0) d.y0 = y; if (y > d.y1) d.y1 = y; } if (k) F.splice(0, k); }
    if (d.y1 < 0) return; G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, this.tx[0]); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.texSubImage2D(G.TEXTURE_2D, 0, 0, d.y0, w, d.y1 - d.y0 + 1, G.RG_INTEGER, G.UNSIGNED_BYTE, this.own2.subarray(d.y0 * w * 2, (d.y1 + 1) * w * 2)); g.dirty = { all: false, x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
  }
  toMap(sx, sy) { return [(sx - this.W / 2) / this.cam.z + this.cam.x, (sy - this.H / 2) / this.cam.z + this.cam.y]; }
  toScr(x, y) { return [(x - this.cam.x) * this.cam.z + this.W / 2, (y - this.cam.y) * this.cam.z + this.H / 2]; }
  minZ() { return this.g ? Math.max(0.55, Math.min(this.W / this.g.w, this.H / this.g.h) * 0.92) : 1; }
  clamp() { const c = this.cam, g = this.g; c.z = Math.max(this.minZ(), Math.min(46, c.z)); c.x = Math.max(0, Math.min(g.w, c.x)); c.y = Math.max(0, Math.min(g.h, c.y)); }
  zoomAt(sx, sy, k) { const [mx, my] = this.toMap(sx, sy), c = this.cam; this.goal = null; c.z *= k; this.clamp(); c.x = mx - (sx - this.W / 2) / c.z; c.y = my - (sy - this.H / 2) / c.z; this.clamp(); }
  fly(x, y, z) { this.goal = { x, y, z: z || this.cam.z }; }

  /* Terrain défriché autour des villes */
  cityMask() {
    const g = this.g, X = root.FeodalisVillages, L = g.blds.filter(Boolean).map(b => [b.x + 0.5, b.y + 0.5, b.type === 'fort' ? 1.7 : X.extent(b, X.plan(g, b))]), key = L.map(l => l.map(v => v.toFixed(1)).join()).join(';'); if (key === this.cityKey) return; this.cityKey = key;
    const { w, h } = g, M = new Uint8Array(w * h); for (const [cx, cy, r] of L) for (let y = Math.max(0, cy - r - 3 | 0); y < Math.min(h, cy + r + 3); y++) for (let x = Math.max(0, cx - r - 3 | 0); x < Math.min(w, cx + r + 3); x++) { const v = 255 * Math.max(0, Math.min(1, (r + 1.6 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)) / 2)); if (v > M[y * w + x]) M[y * w + x] = v; } this.tex(7, w, h, this.gl.R8, this.gl.RED, M, 1);
  }
  /* Noms : le long de l'axe de chaque royaume, en suivant sa courbure */
  relabel(now) {
    this.cityMask(); const g = this.g, K = 3, W = (g.w / K) | 0, H = (g.h / K) | 0, n = W * H, o = new Uint8Array(n), C = new Int32Array(n), S = new Int32Array(n), best = {}; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = g.owner[(y * K + 1) * g.w + x * K + 1];
    let cc = 0; for (let s = 0; s < n; s++) { if (!o[s] || C[s]) continue; const id = o[s]; let a = 0, b = 0; S[b++] = s; C[s] = ++cc; let sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; while (a < b) { const i = S[a++], x = i % W, y = (i / W) | 0; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; if (x && o[i - 1] === id && !C[i - 1]) { C[i - 1] = cc; S[b++] = i - 1; } if (x < W - 1 && o[i + 1] === id && !C[i + 1]) { C[i + 1] = cc; S[b++] = i + 1; } if (y && o[i - W] === id && !C[i - W]) { C[i - W] = cc; S[b++] = i - W; } if (y < H - 1 && o[i + W] === id && !C[i + W]) { C[i + W] = cc; S[b++] = i + W; } } if (!best[id] || b > best[id].n) best[id] = { n: b, sx, sy, xx, yy, xy, cells: S.slice(0, b) }; }
    const old = this.lab; this.lab = {};
    for (const id in best) { const B = best[id], p = g.players[id], q = old[id], N = B.n; if (N < 4) continue; let mx = B.sx / N, my = B.sy / N; const cxx = B.xx / N - mx * mx + 0.08, cyy = B.yy / N - my * my + 0.08, cxy = B.xy / N - mx * my; let th = 0.5 * Math.atan2(2 * cxy, cxx - cyy); const ratio = Math.sqrt(Math.max(cxx, cyy) / Math.min(cxx, cyy)); if (N < 40 || Math.abs(cxx - cyy) + Math.abs(cxy) * 2 < (cxx + cyy) * 0.24) th *= 0.35; th = Math.max(-1.2, Math.min(1.2, th)); const co = Math.cos(th), si = Math.sin(th);
      const U = new Float32Array(N), V = new Float32Array(N); let s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0; for (let k = 0; k < N; k++) { const x = B.cells[k] % W - mx, y = ((B.cells[k] / W) | 0) - my, u = x * co + y * si, v = -x * si + y * co; U[k] = u; V[k] = v; s2 += u * u; s3 += u * u * u; s4 += u * u * u * u; t0 += v; t1 += u * v; t2 += u * u * v; } s2 /= N; s3 /= N; s4 /= N; t0 /= N; t1 /= N; t2 /= N;
      const L = Math.sqrt(s2) * 3.1, thick = N / Math.max(1, Math.sqrt(s2) * 3.46), len = p.name.length, mi = p.kind === 'minor', lim = 0.5 / Math.max(1, L); let cur = Math.max(-lim, Math.min(lim, (t2 - s2 * t0) / Math.max(0.01, s4 - s2 * s2) * 0.8)), off = t0 - cur * s2, sz = 0, span = 0, bs = -1; const th0 = th;
      const CW = mi ? 0.56 : 0.74, sM = Math.min(thick * (mi ? 0.42 : 0.46), L * 0.88 / (CW * len + 0.3)); for (const [ka, kc] of [[1, 1], [0.5, 0.4], [0, 0]]) for (const f of [0, 0.8, -0.8]) for (const k of [1, 0.8, 0.62, 0.48]) { const a = th0 * ka, C0 = Math.cos(a), S0 = Math.sin(a), z0 = sM * k, sp = Math.max(z0 * CW * len, Math.min(L * 0.72 * (0.6 + 0.4 * k), z0 * (mi ? 0.9 : 1.25) * len)), c0 = cur * kc, of = (kc ? off : t0) + f * z0; let ins = 0; for (let i = 0; i <= 10; i++) { const u = (i / 10 - 0.5) * sp, v = of + c0 * u * u, x = Math.round(mx + u * C0 - v * S0), y = Math.round(my + u * S0 + v * C0); if (x >= 0 && y >= 0 && x < W && y < H && o[y * W + x] === +id) ins++; } ins /= 11; let hit = 0; for (const b of g.blds) if (b && (b.owner === 1 || b.old || b.pop > 1500)) { const dx = b.x / K - mx, dy = b.y / K - my; if (dx * dx + dy * dy > 4 * L * L) continue; const u = dx * C0 + dy * S0, v = -dx * S0 + dy * C0 - of - c0 * u * u; if (Math.abs(u) < sp / 2 && Math.abs(v) < z0 * 0.6 + 0.8) hit++; } const sc = z0 * Math.pow(ins, 4) * (1 - Math.min(0.6, hit * 0.14)) * (ka === 1 ? 1.12 : 1); if (sc > bs) { bs = sc; sz = z0; span = sp; th = a; this._c = [c0, of]; } }
      cur = this._c[0]; off = this._c[1]; const co2 = Math.cos(th), si2 = Math.sin(th);
      const t = { x: (mx - si2 * off) * K + 1.5, y: (my + co2 * off) * K + 1.5, s: sz * K, th, cur: cur / K, span: span * K }; if (q && !now && Math.hypot(q.x - t.x, q.y - t.y) < t.s * 0.7 && Math.abs(q.s / t.s - 1) < 0.13 && Math.abs(q.th - t.th) < 0.14) { this.lab[id] = q; q.a = Math.min(1, q.a || 1); continue; } t.a = q && !now ? 0.15 : 1; this.lab[id] = t; }
  }
  drawLabel(l, p, z, ui, now, dt) {
    const c = this.ctx, mi = p.kind === 'minor', size = l.s * z, me = p.id === ui.me; l.a = Math.min(1, l.a + dt * 2.2); if (size < (me ? 5.5 : 7.5)) return; const [x, y] = this.toScr(l.x, l.y), R0 = l.span * z / 2 + size; if (x < -R0 || y < -R0 || x > this.W + R0 || y > this.H + R0) return;
    const bk = Math.min(150, Math.pow(1.3, Math.ceil(Math.log(size * this.dpr) / Math.log(1.3)))), col = this.colors[p.id], key = p.name + bk.toFixed(1) + col + (document.fonts && document.fonts.status); if (l.key !== key) { l.key = key; const k = bk / l.s, pad = bk * 1.1, sag = Math.abs(l.cur) * (l.span / 2) ** 2 * k, w = l.span * k + pad * 2, h = bk * 2.2 + sag * 2, cv = l.cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); const q = cv.getContext('2d'); q.translate(w / 2, h / 2); const txt = mi ? p.name : p.name.toUpperCase(), lum = col[0] * 0.3 + col[1] * 0.6 + col[2] * 0.1, light = !mi && lum < 112; q.font = mi ? `400 ${bk}px "Almendra SC", Almendra, Georgia, serif` : `400 ${bk * 0.86}px Metamorphous, Almendra, Georgia, serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; const W = [...txt].map(ch => q.measureText(ch).width), tot = W.reduce((a, b) => a + b, 0), gap = (l.span * k - tot) / Math.max(1, W.length - 1); let u = -(tot + gap * (W.length - 1)) / 2;
        for (const pass of [0, 1]) { let v = u; [...txt].forEach((ch, i) => { const m = v + W[i] / 2, mc = m / k; q.save(); q.translate(m, l.cur * mc * mc * k); q.rotate(Math.atan(2 * l.cur * mc)); if (pass) { q.fillStyle = light ? '#f7ecd2' : '#1f130b'; q.fillText(ch, 0, 0); } else { q.lineWidth = bk * 0.13; q.lineJoin = 'round'; q.strokeStyle = light ? 'rgba(20,10,6,.5)' : 'rgba(255,240,206,.38)'; q.strokeText(ch, 0, 0); } q.restore(); v += W[i] + gap; }); } l.k = k; }
    const fade = z > 5.5 ? Math.max(0.12, 1 - (z - 5.5) / 5) : 1; c.globalAlpha = (mi ? 0.78 : 0.9) * fade * l.a; c.save(); c.translate(x, y); c.rotate(l.th); const f = z / l.k; c.scale(f, f); c.drawImage(l.cv, -l.cv.width / 2, -l.cv.height / 2); c.restore(); if (size > 14 && z > 1.2) { const lum = col[0] * 0.3 + col[1] * 0.6 + col[2] * 0.1, light = !mi && lum < 112, fs = Math.max(11, Math.min(22, size * 0.36)), dy = size * 0.46 + fs * 0.5 + Math.abs(Math.sin(l.th)) * fs * (p.suz ? 2.4 : 1.3); this.text(ui.fmt(this.g.power(p)) + (p.suz ? ' · vassal' : ''), x - Math.sin(l.th) * dy, y + Math.cos(l.th) * dy, Math.max(11, Math.min(22, size * 0.36)), light ? '#f7ecd2' : '#1f130b', light ? 'rgba(20,10,6,.5)' : 'rgba(255,240,206,.4)', 700); } c.globalAlpha = 1;
  }
  pop(x, y, txt, col) { this.fx.push({ x, y, txt, col, t: performance.now() }); if (this.fx.length > 30) this.fx.shift(); }

  frame(now, dt, ui) {
    const g = this.g; if (!g) return; const G = this.gl, c = this.cam;
    if (this.goal) { const k = 1 - Math.exp(-dt * 5), q = this.goal; c.x += (q.x - c.x) * k; c.y += (q.y - c.y) * k; c.z *= Math.pow(q.z / c.z, k); if (Math.hypot(q.x - c.x, q.y - c.y) < 0.2 && Math.abs(q.z / c.z - 1) < 0.01) this.goal = null; this.clamp(); }
    const si = ((g.tick / R.season) | 0) % 4, fr = (g.tick % R.season) / R.season, tgt = [0, 0, 0, 0]; const bl = Math.max(0, (fr - 0.8) / 0.2) * 0.5; tgt[si] = 1 - bl; tgt[(si + 1) % 4] = bl; const e = Math.max(0, (0.2 - fr) / 0.2) * 0.5; if (e && g.tick > R.season) { tgt[si] = 1 - e; tgt[(si + 3) % 4] = e; } this.season = tgt;
    this.sync(); const u = this.u, s = this.dpr * this.scale; G.viewport(0, 0, this.cv.width, this.cv.height);
    for (let i = 0; i < 8; i++) { G.activeTexture(G.TEXTURE0 + i); G.bindTexture(G.TEXTURE_2D, this.tx[i]); }
    G.uniform2f(u.uCam, c.x, c.y); G.uniform2f(u.uRes, this.cv.width, this.cv.height); G.uniform2f(u.uMap, g.w, g.h); G.uniform1f(u.uZ, c.z * s); G.uniform1f(u.uC, c.z); G.uniform1f(u.uT, ui.still ? 0 : (now / 1000) % 1000); G.uniform4f(u.uSea, ...tgt); G.uniform1i(u.uHov, this.hover); G.uniform1i(u.uSel, this.sel); G.drawArrays(G.TRIANGLES, 0, 3);
    this.overlay(now, dt, ui);
  }
  boat(x, y, a, s, col, war) { const c = this.ctx; c.save(); c.translate(x, y); if (Math.cos(a) < 0) c.scale(-1, 1); c.scale(s, s); c.lineWidth = 1.2; c.strokeStyle = '#1b2220'; c.lineJoin = 'round'; c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(-2, 4.6, 10, 1.8, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-9, -2); c.quadraticCurveTo(-7, 4, 0, 4); c.quadraticCurveTo(7, 4, 9.5, -3.5); c.quadraticCurveTo(5, 1, 0, .8); c.quadraticCurveTo(-5, 1, -9, -2); c.fillStyle = '#8a5a34'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, 1); c.lineTo(0, -12); c.stroke(); c.beginPath(); c.moveTo(-5, -11); c.quadraticCurveTo(0, -12.5, 5, -11); c.quadraticCurveTo(8.5, -6, 5.6, -2); c.quadraticCurveTo(0, -3.4, -4.6, -2); c.quadraticCurveTo(-1.5, -6, -5, -11); c.fillStyle = war ? css(col) : '#efe2c0'; c.fill(); c.stroke(); if (war) { c.beginPath(); c.moveTo(-3, -9.4); c.lineTo(6.6, -8.8); c.moveTo(-2.4, -5.6); c.lineTo(7, -5.4); c.strokeStyle = 'rgba(239,230,208,.75)'; c.stroke(); } c.restore(); }
  text(t, x, y, size, fill, halo, weight = 600, sp = 0) { const c = this.ctx; c.font = `${weight} ${size}px Caudex, Almendra, Georgia, serif`; if ('letterSpacing' in c) c.letterSpacing = sp + 'px'; if (halo) { c.strokeStyle = halo; c.lineWidth = Math.max(2, size * 0.16); c.lineJoin = 'round'; c.strokeText(t, x, y); } c.fillStyle = fill; c.fillText(t, x, y); if ('letterSpacing' in c) c.letterSpacing = '0px'; }
  overlay(now, dt, ui) {
    const g = this.g, c = this.ctx, d = this.dpr, z = this.cam.z, W = this.W, H = this.H; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
    const vis = (x, y, m) => x > -m && y > -m && x < W + m && y < H + m, fmt = ui.fmt;
    // cadre de carte ancienne : filets et graduations
    const [ax, ay] = this.toScr(0, 0), [bx, by] = this.toScr(g.w, g.h), fw = bx - ax, fh = by - ay; c.strokeStyle = '#1a0f08'; c.lineWidth = 13; c.strokeRect(ax - 6, ay - 6, fw + 12, fh + 12); c.strokeStyle = '#c89b4c'; c.lineWidth = 1.6; c.strokeRect(ax - 0.5, ay - 0.5, fw + 1, fh + 1); c.strokeRect(ax - 12, ay - 12, fw + 24, fh + 24); c.strokeStyle = '#d9c08a'; c.lineWidth = 4.5; c.setLineDash([26, 26]); c.strokeRect(ax - 6, ay - 6, fw + 12, fh + 12); c.setLineDash([]);
    const names = () => { for (const k of [1, 0]) for (const id in this.lab) { const p = g.players[id]; if (p.alive && (p.kind === 'minor') === !!k) this.drawLabel(this.lab[id], p, z, ui, now, dt); } }; if (z >= 5) names();
    // villes, routes, forteresses
    if (z > 2 && ui.me > 0) for (const f of g.forts) if (f.owner === ui.me || this.sel === f.owner) { const [x, y] = this.toScr(f.x + 0.5, f.y + 0.5); if (!vis(x, y, f.r * z)) continue; c.beginPath(); c.arc(x, y, f.r * z, 0, 7); c.strokeStyle = 'rgba(44,26,14,.42)'; c.setLineDash([2, 7]); c.lineCap = 'round'; c.lineWidth = 2.4; c.stroke(); c.setLineDash([]); c.lineCap = 'butt'; }
    const T = this.vil.draw(g, c, this, ui, now), S = this.vil.scale(z); if (z < 5) names(); this.plates(T, S, z, ui);
    // hommes d'armes sur les terres tout juste prises
    if (z > 2.6) { const F = this.fresh, k = Math.max(0.5, Math.min(1.5, z / 15)); for (let j = Math.max(0, F.length - 900); j < F.length; j += 2) { const i = F[j]; if ((i * 7 + 3) % (z > 8 ? 5 : 11)) continue; const [x, y] = this.toScr(i % g.w + 0.5, ((i / g.w) | 0) + 0.5); if (!vis(x, y, 20) || !g.owner[i]) continue; c.save(); c.translate(x, y); c.scale(26, 26); this.vil.soldier(c, 0, 0, k * 1.5, this.colors[g.owner[i]], 1); c.restore(); } }
    // navires
    const at = s => { const q = Math.min(s.path.length - 1, s.p), i = q | 0, j = Math.min(s.path.length - 1, i + 1), f = q - i, w = g.w, a = s.path[i], b = s.path[j]; const x0 = a % w, y0 = (a / w) | 0, x1 = b % w, y1 = (b / w) | 0; return [x0 + (x1 - x0) * f + 0.5, y0 + (y1 - y0) * f + 0.5, Math.atan2(y1 - y0, x1 - x0)]; };
    if (z > 1.3) for (const s of g.traders) { const [mx, my, a] = at(s), [x, y] = this.toScr(mx, my); if (vis(x, y, 20)) this.boat(x, y, a, Math.min(1, 0.32 + z * 0.09), this.colors[s.a], false); }
    for (const s of g.ships) { const [mx, my, a] = at(s), [x, y] = this.toScr(mx, my); if (s.from === ui.me) { c.beginPath(); for (let k = s.p | 0; k < s.path.length; k += 2) { const [u, v] = this.toScr(s.path[k] % g.w + 0.5, ((s.path[k] / g.w) | 0) + 0.5); k === (s.p | 0) ? c.moveTo(u, v) : c.lineTo(u, v); } c.strokeStyle = 'rgba(243,234,212,.8)'; c.lineWidth = 2; c.setLineDash([3, 6]); c.stroke(); c.setLineDash([]); } if (vis(x, y, 30)) { this.boat(x, y, a, Math.min(1.7, 0.75 + z * 0.12), this.colors[s.from], true); if (s.from === ui.me || g.owner[s.land] === ui.me) this.text(fmt(s.troops), x, y - 28 * Math.min(1.5, 0.7 + z * 0.1), 14, '#f7e6bd', '#22130a', 700); } }
    // fronts qui concernent le joueur : écusson de bataille
    for (const a of g.attacks) { const mine = a.from === ui.me, me = a.to === ui.me; if (!mine && !me) continue; const [x, y] = this.toScr(a.cx, a.cy); if (!vis(x, y, 40)) continue; const t = fmt(a.troops); c.font = '700 16px Caudex, Almendra, Georgia, serif'; const w = 40 + c.measureText(t).width; this.plate(x - w / 2, y - 14, w, 28, me ? ['#8f251d', '#5c1210'] : ['#3b2a1c', '#22150c']); this.swords(x - w / 2 + 17, y, 6.5); this.text(t, x + 11, y + 1, 16, '#f7e6bd', null, 700); }
    // offensive en préparation
    if (ui.drag) { const [x0, y0] = ui.drag.a, [x1, y1] = ui.drag.b, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); if (L > 14) { c.save(); c.translate(x0, y0); c.rotate(a); c.beginPath(); c.moveTo(0, -5); c.lineTo(L - 20, -9); c.lineTo(L - 20, -19); c.lineTo(L, 0); c.lineTo(L - 20, 19); c.lineTo(L - 20, 9); c.lineTo(0, 5); c.closePath(); c.fillStyle = ui.drag.ok ? 'rgba(179,57,47,.88)' : 'rgba(60,70,70,.7)'; c.fill(); c.strokeStyle = '#e2bd70'; c.lineWidth = 2; c.stroke(); c.restore(); } }
    if (ui.ghost) { const [x, y] = this.toScr(ui.ghost.x + 0.5, ui.ghost.y + 0.5), F = ui.ghost.type === 'fort'; if (!ui.ghost.cv) ui.ghost.cv = this.ghostArt(ui.ghost.type, g.culture(ui.ghost.y * g.w + ui.ghost.x)); c.beginPath(); c.ellipse(x, y, (F ? 15 : 5) * (F ? z : S), (F ? 15 : 4.8) * (F ? z : S), 0, 0, 7); c.fillStyle = 'rgba(247,230,189,.2)'; c.fill(); c.strokeStyle = '#f0d596'; c.setLineDash([7, 6]); c.lineWidth = 2; c.stroke(); c.setLineDash([]); const w = Math.max(54, 4.4 * S); c.globalAlpha = 0.9; c.drawImage(ui.ghost.cv, x - w / 2, y - w / 2, w, w); c.globalAlpha = 1; }
    this.fx = this.fx.filter(f => { const t = (now - f.t) / 1500; if (t > 1) return false; const [x, y] = this.toScr(f.x, f.y); c.globalAlpha = 1 - t * t; this.text(f.txt, x, y - 14 - t * 30, 17, f.col || '#f7e6bd', '#22130a', 700); c.globalAlpha = 1; return true; });
  }
  ghostArt(type, cul) { const cv = document.createElement('canvas'); cv.width = cv.height = 260; const c = cv.getContext('2d'), t = this.vil.thumb(type === 'fort' ? 'fort' : 'ville', 1, cul, 130, 130); c.beginPath(); c.arc(130, 130, 118, 0, 7); c.clip(); c.drawImage(t, 0, 0); return cv; }
  /* Cartouche aux angles rentrants */
  plate(x, y, w, h, f, r = 5) { const c = this.ctx; c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w, y, r, Math.PI, Math.PI / 2, true); c.lineTo(x + w, y + h - r); c.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true); c.lineTo(x + r, y + h); c.arc(x, y + h, r, 0, -Math.PI / 2, true); c.lineTo(x, y + r); c.arc(x, y, r, Math.PI / 2, 0, true); c.closePath(); const G = c.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, f[0]); G.addColorStop(1, f[1]); c.fillStyle = G; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#1a0f08'; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#cfa153'; c.stroke(); }
  plates(T, S, z, ui) {
    const c = this.ctx, g = this.g, B = root.FeodalisBlason, box = []; if (z < 2.1) return; const L = T.filter(([b]) => b.type === 'seat' ? z > 5 : b.type === 'ville' && (z > 6.5 || b === ui.sel || (z > 2.6 ? b.old || b.owner === ui.me || b.pop > 1500 : b.old > 1 || b.owner === ui.me && b.pop > 900))).sort((a, b) => (b[0] === ui.sel) - (a[0] === ui.sel) || (b[0].owner === ui.me) - (a[0].owner === ui.me) || b[0].pop - a[0].pop);
    for (const [b, x, y] of L) { const f = b.type === 'seat' ? 14 : z > 6 ? 16 : z > 3 ? 14 : 12.5; c.font = `700 ${f}px "Almendra SC", Almendra, Georgia, serif`; const nw = c.measureText(b.name).width, sub = z > 3.2 && b.pop ? ui.fmt(b.pop) : '', sh = b.owner ? f * 1.25 : 0, w = Math.max(nw, sub ? (sub.length + 5) * f * 0.42 : 0) + sh + 20, h = sub ? f * 2.15 : f * 1.45, X = x - w / 2, Y = y + this.vil.radius(g, b) * S * 0.95 + 5; if (X > this.W || X + w < 0 || Y > this.H || Y + h < 0 || box.some(q => X < q[0] + q[2] && X + w > q[0] && Y < q[1] + q[3] && Y + h > q[1])) continue; box.push([X, Y, w, h]); c.globalAlpha = 0.94; this.plate(X, Y, w, h, b.owner === ui.me ? ['#5a3a22', '#2c1a0f'] : ['#3a281b', '#1f130b'], 4); c.globalAlpha = 1; if (b.owner && B) { const A = this.arms[b.owner]; if (A) { const s = B.sprite(A, 34); c.drawImage(s, X + 5, Y + h / 2 - sh * 0.62, sh * 1.06, sh * 1.25); } } const tx = X + sh + (w - sh) / 2 + 1; c.textBaseline = 'middle'; c.fillStyle = b.siege > 1 ? '#ff9d86' : '#f4deac'; c.fillText(b.name, tx, Y + f * 0.78); if (sub) { c.font = `700 ${f * 0.8}px Caudex, Almendra, Georgia, serif`; c.fillStyle = '#c9ae7e'; c.fillText(sub + ' hab.', tx, Y + f * 1.6); } }
  }
  swords(x, y, r) { const c = this.ctx; c.strokeStyle = '#f0d596'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.moveTo(x - r, y + r * 0.2); c.lineTo(x - r * 0.2, y + r); c.moveTo(x + r, y + r * 0.2); c.lineTo(x + r * 0.2, y + r); c.stroke(); }
}
root.FeodalisRender = { Renderer, DYES, css };
})(self);
