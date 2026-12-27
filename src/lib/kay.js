/* Kay, the Okayd mascot. Real-time 3D (WebGL), no libraries.
   const kay = new Kay(canvas, { state: 'idle', tone: 'white' });
   kay.set('unlocked');  kay.tone('black');  kay.destroy();
   Tones: white (for dark screens), black (for light screens).
   All instances share one WebGL context, so many can be on a page. */
(() => {
const FRAG = `precision highp float;
uniform vec2 R; uniform float px, tone, green, T;
uniform vec4 body;   // x, y, squash, breath
uniform vec3 rot;    // yaw, pitch, roll
uniform vec4 eye;    // half width, half height, bend, spacing
uniform vec2 look;
uniform vec4 aL, aR; // x, y, z, turn
uniform vec2 arm;    // half height, radius
uniform vec3 lock;   // height, swing, thickness
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
vec3 loc(vec3 p){p-=vec3(body.xy,0.);p.xy=r2(-rot.z)*p.xy;p.yz=r2(-rot.y)*p.yz;p.xz=r2(rot.x)*p.xz;return p;}
vec3 sq(vec3 p){float s=body.z*body.w,i=1./sqrt(s);return p/vec3(i,s,i);}
float dBody(vec3 p){vec3 q=sq(p);
  float d=smin(ell(q-vec3(0.,-.13,0.),vec3(.80,.60,.62)),ell(q-vec3(0.,.17,0.),vec3(.64,.60,.56)),.34);
  d+=.008*sin(q.x*3.+T*1.1)*sin(q.y*3.4-T*.9);
  return d*.86;}
float hand(vec3 p,vec4 a){p-=a.xyz;p.xy=r2(-a.w)*p.xy;return cap(p,vec3(0.,-arm.x,0.),vec3(0.,arm.x,0.),arm.y+.016*p.y/max(arm.x,.05));}
float loop(vec3 p){p.y-=lock.x;p.x+=.27;p.xy=r2(-lock.y)*p.xy;p.x-=.27;       // lock loop, swings open on one leg
  vec3 q=vec3(p.x,p.y,p.z);float d=length(vec2(length(q.xy)-.27,q.z));
  if(q.y<0.)d=length(vec3(abs(q.x)-.27,min(q.y+(q.x<0.?.4:.13),0.),q.z));
  return d-.078*lock.z;}
float dArm(vec3 p){return min(hand(p,aL),hand(p,aR));}
float map(vec3 p){vec3 q=loc(p);float b=dBody(q);if(lock.z>.02)b=smin(b,loop(q),.09);return min(b,dArm(q));}
vec3 nrm(vec3 p){vec2 e=vec2(1.,-1.)*.0018;return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float box(vec3 d,vec3 c,vec3 u,vec3 v,vec2 s,float f){float k=dot(d,c);if(k<=0.)return 0.;
  vec2 q=abs(vec2(dot(d,u),dot(d,v))/k)-s;return smoothstep(f,-f,max(q.x,q.y));}
vec3 env(vec3 d){
  vec3 c=mix(vec3(.10,.10,.115),vec3(.62,.64,.68),smoothstep(-.5,1.,d.y));
  vec3 k=normalize(vec3(-.55,.75,.6)),u=normalize(cross(vec3(0.,1.,0.),k)),v=cross(k,u);
  c+=2.3*box(d,k,u,v,vec2(.62,.34),.22);
  vec3 k2=normalize(vec3(.95,.15,.1)),u2=normalize(cross(vec3(0.,1.,0.),k2)),v2=cross(k2,u2);
  c+=1.1*box(d,k2,u2,v2,vec2(.22,.9),.2);
  return c;}
float eyeD(vec2 p){p.x=abs(p.x)-eye.w;p.y+=eye.z*p.x*p.x;
  float r=min(eye.x,eye.y);vec2 q=abs(p)-(eye.xy-r);return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 shade(vec3 p,vec3 rd){
  vec3 n=nrm(p),q=loc(p),v=-rd;bool isArm=dArm(q)<dBody(q);
  float ao=0.,s=1.;for(int i=1;i<5;i++){float h=.07*float(i);ao+=(h-map(p+n*h))*s;s*=.62;}ao=clamp(1.-1.25*ao,0.,1.);
  vec3 L=normalize(vec3(-.55,.8,.62));
  float sh=1.,t=.06;for(int i=0;i<12;i++){float h=map(p+L*t);sh=min(sh,7.*h/t);t+=clamp(h,.03,.16);}sh=smoothstep(0.,1.,clamp(sh,0.,1.));
  float df=pow(clamp(dot(n,L)*.62+.38,0.,1.),1.35)*mix(.68,1.,sh);
  vec3 alb=mix(vec3(.018,.018,.021),vec3(.86,.865,.88),tone);
  alb=mix(alb,vec3(.035,.52,.20),green);
  vec3 amb=mix(vec3(.17,.17,.2),vec3(.42,.44,.48),n.y*.5+.5);
  float eg=0.;
  if(!isArm&&q.z>0.){vec2 e=sq(q).xy-vec2(look.x,.10+look.y);eg=smoothstep(px*1.4,-px*1.4,eyeD(e));}
  vec3 ink=mix(vec3(1.),vec3(.008),max(tone,green));
  vec3 col=alb*(df*1.02+amb*ao);
  col=mix(col,ink,eg);
  float f=pow(1.-clamp(dot(n,v),0.,1.),5.);
  float gloss=mix(.075,.055,tone);
  col+=env(reflect(rd,n))*(gloss+.42*f)*mix(.35,1.,ao)*mix(1.,.3,eg);
  return col;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y*3.1;
  vec3 ro=vec3(0.,.12,9.),rd=normalize(vec3(uv.x,uv.y-.12,-9.));
  float t=7.2,md=1e3,mt=0.;bool hit=false;
  for(int i=0;i<72;i++){float d=map(ro+rd*t);if(d<md){md=d;mt=t;}if(d<.0012){hit=true;mt=t;break;}t+=d;if(t>11.)break;}
  float a=hit?1.:clamp(1.-md/(px*1.2),0.,1.);
  vec3 c=vec3(0.);
  if(a>0.){c=shade(ro+rd*mt,rd);c=c/(1.+.22*c)*1.12;c=pow(clamp(c,0.,1.),vec3(1./2.2));}
  float lift=clamp(body.y+.1,0.,1.);
  vec2 g=(uv-vec2(body.x,-1.13))/vec2(.62-.16*lift,.075);
  float sd=.34*(1.-.6*lift)*exp(-dot(g,g));
  gl_FragColor=vec4(c*a,a+sd*(1.-a));
}`;

// Pose for each state. ex/ey = eye size, bend: + happy, - asleep.
const REST = { x:0,y:0,squash:1,yaw:0,pitch:0,roll:0, ex:.07,ey:.145,bend:0,gap:.225,lx:0,ly:0,
  Lx:-.99,Ly:-.12,Lz:.1,Lr:-.16, Rx:.99,Ry:-.12,Rz:.1,Rr:.16, h:.1,rad:.135, up:.3,swing:0,loop:0, green:0 };
const POSE = {
  idle:{},
  wave:{ roll:-.09, Ry:.46, Rx:1.06, Rr:-.35, ey:.155 },
  thinking:{ roll:.13, lx:.10, ly:.13, yaw:.22, Ry:-.34, Rx:.44, Rz:.62, Rr:.7, ey:.12 },
  uploading:{ ly:.11, pitch:-.14, ey:.135 },
  waiting:{ squash:.95, Ly:-.24, Ry:-.24, ey:.115 },
  attention:{ squash:1.07, ey:.18, ex:.08, Ly:.2, Ry:.2, Lr:.3, Rr:-.3 },
  celebrate:{ ex:.125, ey:.036, bend:7.5, Ly:.52, Ry:.52, Lr:.5, Rr:-.5 },
  private:{ Lx:-.235, Rx:.235, Ly:.12, Ry:.12, Lz:.68, Rz:.68, Lr:-.12, Rr:.12, h:.1, rad:.175, ey:.03, ex:.1, pitch:.08 },
  locked:{ y:-.14, up:.74, loop:1, Lx:-.84, Rx:.84, Ly:-.2, Ry:-.2, Lz:.3, Rz:.3, ey:.115 },
  unlocked:{ y:-.16, up:.86, loop:1, swing:-.6, green:1, ex:.125, ey:.036, bend:7.5, Lx:-1.08, Rx:1.08, Ly:.3, Ry:.3, Lr:.5, Rr:-.5 },
  error:{ squash:.86, y:-.1, roll:-.1, ex:.105, ey:.034, bend:-3.5, ly:-.05, pitch:.12, Ly:-.3, Ry:-.3, Lx:-1.02, Rx:1.02 },
  sleeping:{ squash:.84, y:-.13, roll:.1, ex:.11, ey:.026, bend:-5.5, ly:-.07, pitch:.14, Ly:-.26, Ry:-.26, Lx:-.88, Rx:.88, Lz:.3, Rz:.3 }
};
const KEYS = Object.keys(REST), sin = Math.sin, still = matchMedia('(prefers-reduced-motion:reduce)');

// Movement layered on top of a pose. s = seconds since the state began.
function act(state, p, s, t, me) {
  const hop = (a, d, h) => { const k = (s - a) / d; return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0; };
  p.y += .022 * sin(t * 1.7);
  if (state === 'idle') { p.lx += me.mx * .11; p.ly += me.my * .07; p.yaw += me.mx * .24; p.pitch -= me.my * .1; p.Ly += .03 * sin(t * 1.7 - .7); p.Ry += .03 * sin(t * 1.7 - .7); }
  if (state === 'wave') { p.Rr += .34 * sin(s * 8.5) * Math.max(.0, 1 - s / 2.6); }
  if (state === 'thinking') { p.lx += .035 * sin(t * 1.3); p.roll += .03 * sin(t * .9); p.Rr += .1 * sin(t * 3.2); }
  if (state === 'uploading') { p.Ly += .24 * sin(t * 4.4); p.Ry -= .24 * sin(t * 4.4); p.squash += .025 * sin(t * 8.8); }
  if (state === 'waiting') { const l = sin(t * 1.15); p.lx += .12 * Math.tanh(l * 3); p.yaw += .22 * Math.tanh(l * 3); p.Rr += .1 * Math.max(0, sin(t * 6)); }
  if (state === 'attention') { p.y += hop(.05, .34, .3) + hop(.42, .28, .15); }
  if (state === 'celebrate') { p.y += hop(.08, .5, .34) + hop(.62, .36, .14); p.roll += .16 * sin(s * 11) * Math.exp(-s * 1.7); p.Lr += .07 * sin(t * 5); p.Rr -= .07 * sin(t * 5); }
  if (state === 'locked') { p.lx += .05 * sin(t * .8); }
  if (state === 'unlocked') { p.y += hop(.1, .5, .12); }
  if (state === 'error') { p.x += .1 * sin(s * 26) * Math.exp(-s * 5); }
  if (state === 'sleeping') { p.squash += .032 * sin(t * 1.25); }
}

let gl, glc, loc, list = [], raf = 0, last = 0;
function init() {
  glc = document.createElement('canvas'); glc.width = glc.height = 16;
  gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return false;
  const pr = gl.createProgram();
  for (const [ty, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); gl = null; return false; }
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  loc = new Proxy({}, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(pr, k) });
  return true;
}
function frame(now) {
  raf = 0;
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  let live = false;
  for (const k of list) if (k.visible) { live = live || !still.matches || k.dirty; k.step(dt); k.draw(); }
  if (live) wake();
}
const wake = () => { if (!raf && !Kay.paused) raf = requestAnimationFrame(frame); };

class Kay {
  constructor(canvas, { state = 'idle', tone = 'white', follow = true } = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.ok = !!gl || init();
    this.t = Math.random() * 6; this.mx = this.my = 0; this.visible = true;
    this.v = {}; this.p = {}; this.toneV = this.toneT = tone === 'white' ? 1 : 0;
    this.blink = 0; this.next = 2; this.dirty = true;
    this.state = state; this.s = 9;
    for (const k of KEYS) { this.p[k] = { ...REST, ...POSE[state] }[k]; this.v[k] = 0; }
    if (!this.ok) return;
    this.io = new IntersectionObserver(e => { this.visible = e[e.length - 1].isIntersecting; this.dirty = true; wake(); }); this.io.observe(canvas);
    this.ro = new ResizeObserver(() => { this.dirty = true; wake(); }); this.ro.observe(canvas);
    this.move = e => { const r = canvas.getBoundingClientRect(), z = Math.max(260, r.width);
      this.mx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / z)); this.my = Math.max(-1, Math.min(1, -(e.clientY - r.top - r.height / 2) / z)); };
    if (follow) addEventListener('pointermove', this.move, { passive: true });
    list.push(this); wake();
  }
  set(state) { if (!POSE[state]) return; this.state = state; this.s = 0; this.dirty = true; wake(); }
  tone(t) { this.toneT = t === 'white' ? 1 : 0; this.dirty = true; wake(); }
  destroy() { list = list.filter(k => k !== this); this.io?.disconnect(); this.ro?.disconnect(); removeEventListener('pointermove', this.move); }
  step(dt) {
    this.t += dt; this.s += dt;
    const goal = { ...REST, ...POSE[this.state] };
    if (still.matches) { Object.assign(this.p, goal); this.toneV = this.toneT; this.dirty = false; this.blink = 0; return; }
    act(this.state, goal, this.s, this.t, this);
    for (let n = 0; n < 4; n++) for (const k of KEYS) {       // springs: soft, slightly bouncy
      const h = dt / 4, stiff = k === 'green' ? 60 : 190, damp = k === 'green' ? 15 : k[0] === 'e' || k === 'bend' ? 24 : 17;
      this.v[k] += ((goal[k] - this.p[k]) * stiff - this.v[k] * damp) * h; this.p[k] += this.v[k] * h;
    }
    this.toneV += (this.toneT - this.toneV) * Math.min(1, dt * 9);
    if ((this.next -= dt) < 0) { this.blink = 1; this.next = 2.2 + Math.random() * 3.2; }
    this.blink = Math.max(0, this.blink - dt / .17); this.dirty = false;
  }
  draw() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.min(760, Math.round(this.c.clientWidth * dpr)), h = Math.round(w * this.c.clientHeight / (this.c.clientWidth || 1));
    if (!w || !h) return;
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    const p = this.p, lid = p.ey > .05 ? 1 - .88 * sin(Math.PI * this.blink) : 1, g = Math.max(0, Math.min(1, p.green));
    gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
    gl.uniform2f(loc.R, w, h); gl.uniform1f(loc.px, 3.1 / h); gl.uniform1f(loc.tone, this.toneV); gl.uniform1f(loc.green, g); gl.uniform1f(loc.T, still.matches ? 0 : this.t);
    gl.uniform4f(loc.body, p.x, p.y, p.squash, still.matches ? 1 : 1 + .012 * sin(this.t * 1.7));
    gl.uniform3f(loc.rot, p.yaw, p.pitch, p.roll);
    gl.uniform4f(loc.eye, Math.max(.02, p.ex), Math.max(.014, p.ey * lid), p.bend, p.gap); gl.uniform2f(loc.look, p.lx, p.ly);
    gl.uniform4f(loc.aL, p.Lx, p.Ly, p.Lz, p.Lr); gl.uniform4f(loc.aR, p.Rx, p.Ry, p.Rz, p.Rr); gl.uniform2f(loc.arm, Math.max(.05, p.h), Math.max(.05, p.rad)); gl.uniform3f(loc.lock, p.up, p.swing, Math.max(0, p.loop));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.ctx.clearRect(0, 0, w, h); this.ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
  }
}
Kay.states = Object.keys(POSE);
document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
still.addEventListener?.('change', () => { list.forEach(k => k.dirty = true); wake(); });
window.Kay = Kay;
})();
