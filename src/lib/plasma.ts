/**
 * The slow, marbled wash behind three sections of the About page.
 *
 * One small WebGL fragment shader, no library. It is decoration, so it is built
 * to stay out of the way: drawn at a fraction of the screen's resolution, at
 * 24 frames a second, only while its section is on screen and the tab is visible.
 * With reduced motion it draws a single still frame. Without WebGL the canvas
 * stays empty and the CSS wash underneath it is what people see.
 */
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
uniform vec2 uFocus;   // selected star, CSS px
uniform float uPull;   // 0..1, how strongly the selection draws the wash
uniform float uTime;
uniform float uMode;   // 0 opening, 1 akasha, 2 constellation
uniform vec3 uWarm;
uniform vec3 uCool;
uniform vec2 uGain;    // strength of warm, cool

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s/.9375; }

void main(){
  vec2 px=vec2(gl_FragCoord.x, uSize.y*uScale-gl_FragCoord.y)/uScale;
  vec2 d=(px-uCentre)/uRadius;
  vec2 p=px/330.;
  float t=uTime*.035;

  // Stretch the field along the monogram's orbit in the opening.
  if(uMode<.5){ float c=cos(-.471),s=sin(-.471); p=mat2(c,-s,s,c)*p; p.x*=.55; }

  vec2 w=vec2(fbm(p+vec2(t,-t*.6)), fbm(p+vec2(5.2-t*.7,1.3+t)));
  float n=fbm(p+2.1*w+vec2(-t*.4,t*.3));
  float cloud=smoothstep(.36,.72,n);
  float vein=pow(1.-abs(2.*n-1.),14.);        // thin marbled lines
  float cool=smoothstep(.4,.75,fbm(p*.7-w*1.4+9.));

  float r=length(d), shape, rest=-1.;
  if(uMode<.5)      shape=.45+.75*exp(-r*r*.10);
  else if(uMode<1.5) shape=.18+.95*exp(-pow((r-.95)/.55,2.));
  else {
    shape=.22+.85*exp(-r*r*1.1);
    // The selection draws a warm current from "Why?" out to the star.
    vec2 f=(uFocus-uCentre)/uRadius; float h=clamp(dot(d,f)/max(dot(f,f),1e-3),0.,1.);
    float s=length(d-f*h);
    rest=shape*(1.-.45*uPull);
    shape=mix(shape, shape*.6+1.5*exp(-s*s*9.), uPull);
  }

  float edge=smoothstep(0.,190.,px.y)*smoothstep(0.,190.,uSize.y-px.y);
  if(uMode<.5) edge=smoothstep(0.,260.,uSize.y-px.y);
  float a1=(cloud*.55+vein*.6)*shape*uGain.x*edge;
  float a2=cool*(.4+.6*(rest<0.?shape:rest))*uGain.y*edge;
  a1=min(a1,uGain.x); a2=min(a2,uGain.y);
  float dither=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  float a=a1+a2;
  gl_FragColor=vec4(uWarm*a1+uCool*a2+dither, a);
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
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const loc = { focus: u('uFocus'), pull: u('uPull'), time: u('uTime') };
  gl.uniform1f(u('uMode'), MODES[mode]);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const focus = { x: 0, y: 0, tx: 0, ty: 0, pull: 0, target: 0 };
  let time = 40, last = 0, raf = 0, visible = false;

  const draw = () => {
    gl.uniform2f(loc.focus, focus.x, focus.y);
    gl.uniform1f(loc.pull, focus.pull);
    gl.uniform1f(loc.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const paint = () => {
    const css = getComputedStyle(canvas);
    gl.uniform3f(u('uWarm'), ...rgb(css.getPropertyValue('--accent')));
    gl.uniform3f(u('uCool'), ...rgb(css.getPropertyValue('--plasma-cool')));
    gl.uniform2f(u('uGain'), Number(css.getPropertyValue('--plasma-warm-gain')), Number(css.getPropertyValue('--plasma-cool-gain')));
    draw();
  };

  const size = () => {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.min(0.4, Math.sqrt(260000 / (box.width * box.height)));
    canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const on = host.querySelector(canvas.dataset.around!)?.getBoundingClientRect() ?? box;
    const cx = on.left - box.left + on.width / 2, cy = on.top - box.top + on.height / 2;
    gl.uniform2f(u('uSize'), box.width, box.height);
    gl.uniform1f(u('uScale'), scale);
    gl.uniform2f(u('uCentre'), cx, cy);
    gl.uniform1f(u('uRadius'), Math.max(on.width, on.height) / 2);
    if (!focus.target) { focus.x = focus.tx = cx; focus.y = focus.ty = cy; }
    paint();
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / 24) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    time += dt;
    const k = 1 - Math.exp(-dt * 4);
    focus.x += (focus.tx - focus.x) * k; focus.y += (focus.ty - focus.y) * k; focus.pull += (focus.target - focus.pull) * k;
    draw();
  };
  const run = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (visible && !document.hidden && !still.matches) raf = requestAnimationFrame(loop);
  };

  const onSelect = (e: Event) => {
    const star = (e as CustomEvent<HTMLElement>).detail.getBoundingClientRect();
    const box = host.getBoundingClientRect();
    focus.tx = star.left - box.left; focus.ty = star.top - box.top; focus.target = 1;
    if (still.matches) { focus.x = focus.tx; focus.y = focus.ty; focus.pull = 1; draw(); }
  };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  const ro = new ResizeObserver(size);
  const mo = new MutationObserver(paint);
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
