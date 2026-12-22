/**
 * The slow plasma behind three sections of the About page: a dim nebula in the
 * dark theme, and in the light one gold stippling, as on an old star chart.
 *
 * One small WebGL fragment shader, no library. It is decoration, so it is built
 * to stay out of the way: 24 frames a second, only the part on screen, only
 * while its section is in view and the tab is visible. The nebula is drawn at a
 * fraction of the screen's resolution; stippling needs sharper points than that.
 * With reduced motion it draws a single still frame. Without WebGL the canvas
 * stays empty and the CSS wash underneath it is what people see.
 */
/** Sent by the constellation: the chosen star, and how far its light has travelled (0 to 1). */
export interface StarLight { star: HTMLElement; run: { t: number } }

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;    // section size, CSS px
uniform float uScale;  // canvas px per CSS px
uniform vec2 uCentre;  // what the wash gathers around, CSS px from top left
uniform float uRadius; // size of that thing, CSS px
uniform vec2 uStar[2]; // the star the light is going to, and the one before it
uniform vec2 uLight[2];// for each: how far the light has got, and how strong it is
uniform float uTime;
uniform float uMode;   // 0 opening, 1 akasha, 2 constellation
uniform float uGilt;   // 0 dark: soft nebula. 1 light: gold stippling on paper
uniform vec3 uWarm;
uniform vec3 uCool;
uniform vec3 uThread;
uniform vec3 uGain;    // strength of warm, cool, thread

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s/.9375; }
float fbm2(vec2 p){ return (noise(p)*.66+noise(mat2(1.6,1.2,-1.2,1.6)*p)*.34); }

// One layer of points on a jittered grid; a point shows once the field is dense enough.
float stipple(vec2 px, float cell, float dense, float size, float soft){
  float c0=cos(cell),s0=sin(cell); px=mat2(c0,-s0,s0,c0)*px; // turn each grid so it never shows
  vec2 c=floor(px/cell); float seed=hash(c+cell);
  vec2 at=(c+.14+.72*vec2(hash(c+7.3),hash(c+13.1)))*cell;
  float shown=smoothstep(seed-.04,seed+.12,dense)*step(.03,dense);
  float twinkle=.75+.25*sin(uTime*.6+seed*300.);
  return shown*twinkle*smoothstep(size+soft,size-soft*.4,length(px-at));
}

// Light on its way from the centre to a star: a tapering current with a bright tip.
float current(vec2 d, vec2 star, vec2 light){
  vec2 f=(star-uCentre)/uRadius;
  float h=clamp(dot(d,f)/max(dot(f,f),1e-3),0.,light.x);
  float s=length(d-f*h), tip=length(d-f*light.x);
  return light.y*(.62*exp(-s*s*34.)+.3*exp(-s*s*7.)+.55*exp(-tip*tip*42.));
}

void main(){
  vec2 px=vec2(gl_FragCoord.x, uSize.y*uScale-gl_FragCoord.y)/uScale;
  vec2 d=(px-uCentre)/uRadius;
  vec2 p=px/330.;
  float t=uTime*.035;

  // Stretch the field along the monogram's orbit in the opening.
  if(uMode<.5){ float c=cos(-.471),s=sin(-.471); p=mat2(c,-s,s,c)*p; p.x*=.55; }

  float r=length(d), shape, lit=0.;
  if(uMode<.5)      shape=.45+.75*exp(-r*r*.10);
  else if(uMode<1.5) shape=.18+.95*exp(-pow((r-.95)/.55,2.));
  else {
    shape=.22+.85*exp(-r*r*1.1);
    lit=current(d,uStar[0],uLight[0])+current(d,uStar[1],uLight[1]);
    shape*=1.-.35*max(uLight[0].y,uLight[1].y);
  }
  float edge=smoothstep(0.,190.,px.y)*smoothstep(0.,190.,uSize.y-px.y);
  if(uMode<.5) edge=smoothstep(0.,260.,uSize.y-px.y);

  float aw, ac=0., at=0.;
  if(uGilt<.5){
    vec2 w=vec2(fbm(p+vec2(t,-t*.6)), fbm(p+vec2(5.2-t*.7,1.3+t)));
    float n=fbm(p+2.1*w+vec2(-t*.4,t*.3));
    float cloud=smoothstep(.36,.72,n);
    float vein=pow(1.-abs(2.*n-1.),14.);
    float cool=smoothstep(.4,.75,fbm(p*.7-w*1.4+9.));
    aw=min((cloud*.55+vein*.6)*shape,1.)+lit*(.8+.5*cloud);
    ac=min(cool*(.4+.6*shape),1.)*(1.-.5*min(lit,1.));
  } else {
    // On paper, clouds read as stains. So here the plasma is stippled, the way
    // astronomers once drew nebulae: points of gold, crowded where it is dense,
    // over a clear wash with no edges to it.
    vec2 w=vec2(fbm(p+vec2(t,-t*.6)), fbm(p+vec2(5.2-t*.7,1.3+t)));
    float n=fbm(p+2.1*w+vec2(-t*.4,t*.3));
    float cloud=smoothstep(.4,.8,n), vein=pow(1.-abs(2.*n-1.),18.);
    float dense=(.10+.55*cloud*cloud+.62*vein)*shape;
    float glow=smoothstep(.3,.85,fbm2(p*.55-w*.5+vec2(4.,t)));
    at=stipple(px,4.6,dense*.5+lit*.75,.62,1.)*.8
      +stipple(px+40.,13.,dense*.55+lit*.6,1.15,.8)
      +stipple(px+90.,47.,dense*.42+lit*.3,1.9,.45);
    aw=glow*glow*shape*.7+vein*shape*.22+lit*.85;
    if(uMode>.5&&uMode<1.5) at*=1.-.8*smoothstep(.75,1.05,d.y); // clear of the paragraphs below the word
    at=min(at,1.); aw=min(aw,1.3);
  }
  float a1=aw*uGain.x*edge, a2=ac*uGain.y*edge, a3=at*uGain.z*edge;
  float dither=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  vec3 col=uWarm*a1+uCool*a2;
  float a=min(a1+a2,1.);
  col=mix(col,uThread,a3); a=a+(1.-a)*a3;
  gl_FragColor=vec4(col+dither, a);
}`;

const MODES = { opening: 0, akasha: 1, constellation: 2 } as const;
type Mode = keyof typeof MODES;

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.trim().replace('#', ''), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

function mount(canvas: HTMLCanvasElement): (() => void) | undefined {
  const host = canvas.parentElement!.parentElement!;
  const mode = canvas.dataset.plasma as Mode;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.enable(gl.SCISSOR_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const loc = { star: u('uStar'), light: u('uLight'), time: u('uTime') };
  gl.uniform1f(u('uMode'), MODES[mode]);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // The star the light is going to, and the last one, whose light is dying away.
  const now = { light: null as StarLight | null, x: 0, y: 0, reach: 0, power: 0 };
  const past = { x: 0, y: 0, reach: 0, power: 0 };
  let time = 40, last = 0, raf = 0, visible = false;
  // If frames come slowly, draw fewer pixels; if that is not enough, hold still.
  let quality = 1, resting = false, frames = 0, since = 0, before = 0;

  const dark = () => document.documentElement.dataset.theme === 'dark';

  const draw = (whole = false) => {
    // Skip what is well outside the window; the margin covers fast scrolling.
    const box = canvas.getBoundingClientRect(), k = canvas.height / box.height;
    const top = whole ? 0 : Math.max(0, -box.top - 500), end = whole ? box.height : Math.min(box.height, innerHeight - box.top + 500);
    if (end <= top) return;
    gl.scissor(0, Math.floor((box.height - end) * k), canvas.width, Math.ceil((end - top) * k));
    gl.uniform2fv(loc.star, [now.x, now.y, past.x, past.y]);
    gl.uniform2fv(loc.light, [now.reach, now.power, past.reach, past.power]);
    gl.uniform1f(loc.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const paint = () => {
    const css = getComputedStyle(canvas);
    const value = (name: string) => css.getPropertyValue(`--plasma-${name}`);
    gl.uniform3f(u('uWarm'), ...rgb(value('warm')));
    gl.uniform3f(u('uCool'), ...rgb(value('cool')));
    gl.uniform3f(u('uThread'), ...rgb(value('thread')));
    gl.uniform3f(u('uGain'), Number(value('warm-gain')), Number(value('cool-gain')), Number(value('thread-gain')));
    gl.uniform1f(u('uGilt'), dark() ? 0 : 1);
    draw(true);
  };

  const place = (el: HTMLElement, box: DOMRect) => {
    const star = el.getBoundingClientRect();
    now.x = star.left - box.left; now.y = star.top - box.top;
  };

  const size = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const [most, budget] = dark() ? [0.4, 260000] : [1, 1700000];
    const scale = Math.min(most, Math.sqrt((budget * quality) / (box.width * box.height)));
    canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const on = host.querySelector(canvas.dataset.around!)?.getBoundingClientRect() ?? box;
    const cx = on.left - box.left + on.width / 2, cy = on.top - box.top + on.height / 2;
    gl.uniform2f(u('uSize'), box.width, box.height);
    gl.uniform1f(u('uScale'), scale);
    gl.uniform2f(u('uCentre'), cx, cy);
    gl.uniform1f(u('uRadius'), Math.max(on.width, on.height) / 2);
    if (now.light) place(now.light.star, box);
    paint();
  };

  const loop = (at: number) => {
    raf = requestAnimationFrame(loop);
    if (at - before > 250) { since = at; frames = 0; } // just started, or back from another tab
    before = at; frames++;
    if (at - since > 1200) {
      const slow = (at - since) / frames > 40;
      since = at; frames = 0;
      if (slow && quality === 1) { quality = 0.35; size(); }
      else if (slow) { resting = true; settle(); run(); return; }
    }
    // While light is travelling, keep up with the beam drawn over it.
    const fps = now.light && now.reach < 1 ? 60 : 24;
    if (at - last < 1000 / fps - 2) return;
    const dt = Math.min(0.1, (at - last) / 1000); last = at;
    time += dt;
    if (now.light) {
      now.reach = now.light.run.t;
      now.power += (1 - now.power) * (1 - Math.exp(-dt * 9));
    }
    past.power *= Math.exp(-dt * 6);
    draw();
  };
  const settle = () => { if (now.light) now.reach = now.power = 1; past.power = 0; draw(true); };
  const run = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (visible && !document.hidden && !still.matches && !resting) raf = requestAnimationFrame(loop);
  };

  const onSelect = (e: Event) => {
    if (now.light) Object.assign(past, { x: now.x, y: now.y, reach: now.reach, power: now.power });
    now.light = (e as CustomEvent<StarLight>).detail;
    place(now.light.star, host.getBoundingClientRect());
    now.reach = 0; now.power = 0;
    if (still.matches || resting) settle();
  };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  const ro = new ResizeObserver(size);
  const mo = new MutationObserver(size);
  size();
  io.observe(canvas); ro.observe(host);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  host.addEventListener('constellation:select', onSelect);

  return () => {
    cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect();
    document.removeEventListener('visibilitychange', run);
    still.removeEventListener('change', run);
    host.removeEventListener('constellation:select', onSelect);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

let cleanups: (() => void)[] = [];
export function destroyPlasma() { cleanups.forEach((f) => f()); cleanups = []; }
export function initPlasma() {
  destroyPlasma();
  document.querySelectorAll<HTMLCanvasElement>('[data-plasma]').forEach((c) => { const f = mount(c); if (f) cleanups.push(f); });
}
