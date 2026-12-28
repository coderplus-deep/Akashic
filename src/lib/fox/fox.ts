/**
 * The Akashic fox. One drawing, posed by numbers.
 *
 * Every limb is a soft ribbon drawn through a few joints, and the head is a
 * small set of points turned in three dimensions, so any two poses can blend
 * into each other. Units: the ground is y = 0, up is negative, and the fox
 * looks to the right. GSAP (or anything else) moves the numbers in `fox.p`.
 */
type Point = [number, number];
type Joint = [x: number, y: number, radius: number];
/** One slice of a ribbon: where it is, how thick, which way it runs, and how far along (0 to 1). */
interface Slice { x: number; y: number; r: number; tx: number; ty: number; s: number }
/** [where, side, size, length] */
type Tuft = [number, number, number, number?];

const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const f = (n: number) => (Math.round(n * 100) / 100).toString();
const xy = (p: Point) => `${f(p[0])} ${f(p[1])}`;
const mix = <T extends number[]>(A: T[], B: T[], t: number): T[] => A.map((p, i) => p.map((v, k) => lerp(v, B[i][k], t)) as T);

/* ── Ribbons ─────────────────────────────────────────────────────────── */
/** Samples a smooth line through [x, y, radius] joints. */
function sample(joints: Joint[], per = 9): Slice[] {
  const out: Slice[] = [];
  const n = joints.length;
  const g = (i: number) => joints[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let k = 0; k < per + (i === n - 2 ? 1 : 0); k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const c = (a: 0 | 1 | 2) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3);
      const d = (a: 0 | 1 | 2) => 0.5 * (p2[a] - p0[a] + 2 * (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t + 3 * (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t2);
      const dx = d(0) || 1e-4, dy = d(1), l = Math.hypot(dx, dy) || 1;
      out.push({ x: c(0), y: c(1), r: Math.max(0.2, c(2)), tx: dx / l, ty: dy / l, s: 0 });
    }
  }
  out.forEach((o, i) => { o.s = i / (out.length - 1); });
  return out;
}
/** A point on a sampled ribbon: `side` runs from -1 (one edge) to 1 (the other). */
const across = (o: Slice, side: number, along = 0): Point => [o.x - o.ty * o.r * side + o.tx * along, o.y + o.tx * o.r * side + o.ty * along];
const poly = (pts: Point[]) => 'M' + pts.map(xy).join('L') + 'Z';
/** A smooth closed line through points. */
function smooth(pts: Point[], k = 6) {
  const n = pts.length, at = (i: number) => pts[(i + n) % n];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / k)} ${f(b[1] + (c[1] - a[1]) / k)} ${f(c[0] - (e[0] - b[0]) / k)} ${f(c[1] - (e[1] - b[1]) / k)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}
/** A sliver along one edge that thins to nothing at both ends. `inner` is how far in it reaches. */
function rim(sm: Slice[], side: number, inner: number) {
  const n = sm.length - 1;
  return poly([...sm.map((o, i) => across(o, side * lerp(1.02, inner, Math.sin((i / n) * Math.PI) ** 0.6))), ...sm.map((o) => across(o, side * 1.5)).reverse()]);
}
function cap(o: Slice, dir: number, steps = 5): Point[] {
  const a0 = Math.atan2(o.ty, o.tx) + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  return Array.from({ length: steps }, (_, i) => {
    const a = a0 - (Math.PI * (i + 1)) / (steps + 1);
    return [o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r];
  });
}
function outline(sm: Slice[]) {
  const a = sm.map((o) => across(o, 1)), b = sm.map((o) => across(o, -1)).reverse();
  return smooth([...a, ...cap(sm.at(-1)!, 1), ...b, ...cap(sm[0], -1)].filter((_, i) => i % 2 === 0));
}
/** Outline with fur: `tufts` = [[where, side, size], …]. Each tuft lifts slowly and falls back sharply. */
function furry(sm: Slice[], tufts: Tuft[], from = 0): [Point[], Point[]] {
  const edge = (side: number) => sm.filter((o) => o.s >= from).flatMap((o) => {
    let lift = 0;
    for (const [at, sd, size, len = 0.13] of tufts) if (sd === side) {
      const u = (o.s - (at - len)) / len;
      if (u > 0 && u <= 1) lift = Math.max(lift, size * u * u);
    }
    return [across({ ...o, r: o.r + lift }, side, lift * 0.7)];
  });
  return [edge(1), edge(-1).reverse()];
}
/** A limb filled joint by joint, so tight bends never leave holes. */
function limb(sm: Slice[], grow = 0) {
  const quad = (p: Point[]) => {
    let area = 0;
    p.forEach(([x, y], i) => { const [X, Y] = p[(i + 1) % 4]; area += x * Y - X * y; });
    return poly(area > 0 ? p : [...p].reverse());
  };
  return sm.map((o, i) => {
    const r = o.r + grow, dot = `M${f(o.x - r)} ${f(o.y)}a${f(r)} ${f(r)} 0 1 1 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-r * 2)} 0Z`;
    const n = sm[i + 1];
    if (!n) return dot;
    const A = { ...o, r }, B = { ...n, r: n.r + grow };
    return dot + quad([across(A, 1), across(B, 1), across(B, -1), across(A, -1)]);
  }).join('');
}
/** Two-bone reach. `bend` picks which way the joint folds. */
function reach(a: Point, b: Point, l1: number, l2: number, bend: number): Point {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.1, l1 + l2 - 0.1);
  const h = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = Math.atan2(dy, dx) + h * bend;
  return [a[0] + Math.cos(ang) * l1, a[1] + Math.sin(ang) * l1];
}

/* ── Poses ───────────────────────────────────────────────────────────── */
const SPINE: Record<'stand' | 'sit', Joint[]> = {
  stand: [[-62, -64, 18], [-42, -66, 24.5], [-6, -64, 24.5], [30, -68, 27], [50, -90, 19], [58, -108, 15]],
  sit: [[-34, -19, 19], [-31, -34, 29.5], [-16, -64, 29], [6, -88, 27], [17, -110, 21], [21, -122, 17]],
};
const HEAD = { stand: [70, -124], sit: [26, -143] };
const TAIL_R = [9, 16, 23.5, 25.5, 17.5, 0.4];
const TAIL: Record<'stand' | 'sit' | 'cover' | 'peek' | 'joy', Point[]> = {
  stand: [[-68, -68], [-100, -61], [-134, -53], [-167, -57], [-194, -78], [-208, -110]],
  sit: [[-44, -17], [-76, -14], [-110, -16], [-142, -27], [-163, -52], [-164, -88]],
  cover: [[-46, -17], [-70, -50], [-62, -92], [-30, -119], [20, -133], [76, -124]],
  peek: [[-46, -17], [-70, -42], [-60, -76], [-30, -97], [14, -109], [68, -99]],
  joy: [[-46, -22], [-80, -34], [-110, -59], [-122, -96], [-110, -132], [-82, -158]],
};

/** Every number the fox can be posed with, at rest: sitting, calm, looking a little to the right. */
export const REST = {
  sit: 1, gait: 0, phase: 0, air: 0, tuck: 0, squash: 0, lean: 0,
  yaw: 0.34, pitch: 0, roll: 0, hx: 0, hy: 0,
  earL: 0, earR: 0, flopL: 0, flopR: 0,
  open: 1, wink: 0, happy: 0, lookX: 0.2, lookY: 0, browL: 0, browR: 0, worry: 0,
  smile: 0.6, mouth: 0, skew: 0,
  cover: 0, peek: 0, joy: 0, sway: 1, glow: 0,
};

export type Pose = typeof REST;
/** How much of a fox to keep. */
export type Part = 'bust' | 'head';

export class Fox {
  p: Pose = { ...REST };
  /** Seconds until the next blink. */
  nextBlink = 2.4;
  blink = 0;
  private t = 0;
  private breath = 0;
  private earLag = 0;
  private earVel = 0;
  private lastHead: number | null = null;
  private front: boolean | null = null;
  private tail: { x: number; y: number; vx: number; vy: number }[] = [];
  private el: Record<string, Element> = {};
  private stars: Element[] = [];

  /** `ids` must be unique on the page. `make` creates elements: the browser's own, unless told otherwise. */
  constructor(private svg: Element, private ids = 'fox', private make = (tag: string): Element => document.createElementNS(NS, tag)) {
    this.build();
    this.settle();
  }

  /* ── The drawing ─────────────────────────────────────────────────── */
  build() {
    const mk = (tag: string, attrs: Record<string, string>, parent: Element) => {
      const e = this.make(tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e);
      return e;
    };
    this.svg.replaceChildren();
    const el = this.el;
    const defs = mk('defs', {}, this.svg);
    const clip = (name: string) => { const c = mk('clipPath', { id: `${this.ids}-${name}` }, defs); return mk('path', {}, c); };
    el.cBody = clip('body'); el.cHead = clip('head'); el.cTail = clip('tail');
    const self = mk('clipPath', { id: `${this.ids}-self` }, defs);
    el.cSelfBody = mk('path', {}, self); el.cSelfHead = mk('path', {}, self);
    el.cThigh = clip('thigh'); el.cEarL = clip('earl'); el.cEarR = clip('earr');
    const path = (name: string, cls: string, parent: Element, extra: Record<string, string> = {}) => (el[name] = mk('path', { class: cls, ...extra }, parent));
    const inside = (name: string, parent: Element) => mk('g', { 'clip-path': `url(#${this.ids}-${name})` }, parent);

    el.shadow = mk('ellipse', { class: 'fx-shadow' }, this.svg);
    const root = (el.root = mk('g', {}, this.svg));

    const leg = (n: string, far: boolean) => {
      path(n, far ? 'fx-fur-lo' : 'fx-fur', root);
      path(`${n}Sock`, far ? 'fx-sock-lo' : 'fx-sock', root);
      if (!far) path(`${n}Hi`, 'fx-sock-hi', root);
    };
    leg('hindFar', true); leg('foreFar', true);

    path('body', 'fx-fur', root);
    const b = inside('body', root);
    path('bodyLo', 'fx-fur-lo', b); path('bodyHi', 'fx-fur-hi', b);
    path('bodyFur', 'fx-hair', b);

    leg('fore', false);
    path('bibLo', 'fx-cream-lo', root); path('bib', 'fx-cream', root); path('bibFur', 'fx-hair fx-hair--cream', root);
    path('hind', 'fx-fur', root);
    path('thigh', 'fx-fur-lo', root);
    const th = inside('thigh', root);
    path('thighHi', 'fx-fur', th); path('thighFur', 'fx-hair', th);
    path('thighLine', 'fx-line', root);
    path('hindSock', 'fx-sock', root); path('hindHi', 'fx-sock-hi', root);
    const stars = mk('g', { class: 'fx-stars' }, root);
    path('starLine', 'fx-starline', stars);
    this.stars = [0, 1, 2].map(() => mk('path', { class: 'fx-star' }, stars));

    const h = (el.head = mk('g', {}, root));
    for (const s of ['L', 'R']) {
      const g = (el[`ear${s}`] = mk('g', {}, h));
      path(`earShape${s}`, 'fx-fur', g);
      const c = inside(`ear${s.toLowerCase()}`, g);
      path(`earTip${s}`, 'fx-sock', c); path(`earIn${s}`, 'fx-ear', c); path(`earFluff${s}`, 'fx-cream', c);
    }
    path('face', 'fx-fur', h);
    const hc = inside('head', h);
    path('faceLo', 'fx-fur-lo', hc); path('faceHi', 'fx-fur-hi', hc);
    path('mask', 'fx-cream fx-edge', h); const hd = inside('head', h);
    path('maskLo', 'fx-cream-lo', hd);
    el.blushL = mk('ellipse', { class: 'fx-blush' }, hd); el.blushR = mk('ellipse', { class: 'fx-blush' }, hd);
    path('faceFur', 'fx-hair', hd); path('maskFur', 'fx-hair fx-hair--cream', hd);
    for (const s of ['L', 'R']) {
      path(`eye${s}`, 'fx-eye', h); path(`iris${s}`, 'fx-iris', h);
      el[`glint${s}`] = mk('circle', { class: 'fx-glint' }, h); el[`spark${s}`] = mk('circle', { class: 'fx-glint' }, h);
      path(`brow${s}`, 'fx-brow', h);
    }
    path('tongue', 'fx-tongue', h); path('mouth', 'fx-mouth', h);
    path('nose', 'fx-ink', h); path('noseHi', 'fx-nosehi', h);

    const tw = (el.tailWrap = mk('g', {}, root));
    path('tailShade', 'fx-cast', inside('self', tw), { transform: 'translate(1.5 6)' });
    path('tail', 'fx-fur', tw);
    const tl = inside('tail', tw);
    path('tailLo', 'fx-fur-lo', tl); path('tailHi', 'fx-fur-hi', tl); path('tailFur', 'fx-hair', tl);
    path('tipLo', 'fx-cream-lo', tl); path('tip', 'fx-cream fx-edge', tw); path('tipFur', 'fx-hair fx-hair--cream', tw);
  }

  private set(name: string, d: string) { this.el[name].setAttribute('d', d); }

  /* ── Time ────────────────────────────────────────────────────────── */
  private tailTarget(): Point[] {
    const p = this.p, t = this.t;
    let T = mix(TAIL.stand, TAIL.sit, clamp(p.sit));
    T = mix(T, TAIL.joy, clamp(p.joy));
    T = mix(T, TAIL.cover, clamp(p.cover));
    T = mix(T, TAIL.peek, clamp(p.peek));
    const calm = 1 - Math.max(clamp(p.cover), clamp(p.peek)) * 0.86;
    return T.map(([x, y], i) => {
      const k = (i / 5) ** 1.6;
      const slow = Math.sin(t * 1.15 - i * 0.55), quick = Math.sin(t * 7.5 - i * 0.5);
      const stride = Math.sin(p.phase * TAU * 2 - i * 0.7) * p.gait;
      return [x + (slow * 9 * p.sway + quick * 9 * p.joy) * k * calm, y + (slow * 5 * p.sway * calm + quick * 4 * p.joy + stride * 7) * k];
    });
  }
  /** Jumps straight to the current pose. */
  settle() {
    this.tail = this.tailTarget().map(([x, y]) => ({ x, y, vx: 0, vy: 0 }));
    this.render();
  }
  /** Keeps only the head, neck and chest, or the head alone, for a fox whose rest is out of sight. */
  only(part: Part) {
    const rest = ['shadow', 'tailWrap', 'thigh', 'thighFur', 'thighLine', 'starLine', ...['hindFar', 'foreFar', 'fore', 'hind'].flatMap((n) => [n, `${n}Sock`, `${n}Hi`])];
    for (const name of rest) this.el[name]?.remove();
    for (const name of ['cThigh', 'cTail', 'cSelfBody']) this.el[name].parentElement?.remove();
    this.el.thighHi.parentElement?.remove();
    this.stars[0].parentElement?.remove();
    if (part === 'head') {
      for (const name of ['body', 'bibLo', 'bib', 'bibFur']) this.el[name].remove();
      this.el.bodyLo.parentElement?.remove();
      this.el.cBody.parentElement?.remove();
    }
  }
  /** Moves time on by `dt` seconds. */
  step(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.breath = Math.sin(this.t * 1.7);
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink += dt / 0.17;
      if (this.blink >= 1) { this.blink = 0; this.nextBlink = Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 3.6; }
    }
    // The tail and ears trail behind whatever the body does.
    const T = this.tailTarget();
    const steps = Math.max(1, Math.round(dt * 120)), h = dt / steps;
    for (let s = 0; s < steps; s++) this.tail.forEach((n, i) => {
      const k = lerp(260, 62, i / 5), c = 2 * Math.sqrt(k) * 0.72;
      n.vx += ((T[i][0] - n.x) * k - n.vx * c) * h; n.vy += ((T[i][1] - n.y) * k - n.vy * c) * h;
      n.x += n.vx * h; n.y += n.vy * h;
    });
    const hy = this.headAt()[1] + this.p.air;
    if (this.lastHead != null) {
      const v = (hy - this.lastHead) / Math.max(dt, 1e-3);
      this.earVel += (clamp(v * 0.0016, -0.5, 0.5) - this.earLag) * 180 * dt - this.earVel * 15 * dt;
      this.earLag += this.earVel * dt;
    }
    this.lastHead = hy;
    this.render();
  }
  private headAt(): Point {
    const p = this.p, s = clamp(p.sit), w = p.phase * TAU;
    return [
      lerp(HEAD.stand[0], HEAD.sit[0], s) + p.hx + p.gait * Math.sin(w * 2 + 0.9) * 1.6,
      lerp(HEAD.stand[1], HEAD.sit[1], s) + p.hy + p.gait * Math.sin(w * 2 + 0.4) * 2.4 - this.breath * 0.9 * (1 - p.gait) + p.squash * 16,
    ];
  }

  /* ── One frame ───────────────────────────────────────────────────── */
  private render() {
    const p = this.p, el = this.el, sit = clamp(p.sit), w = p.phase;
    const bob = p.gait * Math.sin(w * TAU * 2) * 1.8;
    const breath = this.breath * (1 - p.gait * 0.6);

    // Spine
    const J = mix(SPINE.stand, SPINE.sit, sit).map(([x, y, r], i): Joint => {
      const chest = i === 2 || i === 3 ? breath * 0.7 : 0;
      return [x, y + (i < 5 ? bob : 0) * (i < 2 ? 1 : -0.6) + p.squash * (4 + i * 2.6), r + chest + p.squash * 1.5];
    });
    const [hx, hy] = this.headAt();
    J[5] = [lerp(J[5][0], hx - 4, 0.6), lerp(J[5][1], hy + 20, 0.6), J[5][2]];
    const S = sample(J);
    el.root.setAttribute('transform', `translate(0 ${f(p.air)}) rotate(${f(p.lean)})`);
    const high = clamp(-p.air / 70);
    el.shadow.setAttribute('cx', f(lerp(-8, -22, sit))); el.shadow.setAttribute('cy', '1');
    el.shadow.setAttribute('rx', f(lerp(84, 78, sit) * (1 - high * 0.28))); el.shadow.setAttribute('ry', f(8 * (1 - high * 0.35)));
    el.shadow.setAttribute('opacity', f(1 - high * 0.45));

    const body = outline(S);
    this.set('body', body); this.set('cBody', body); this.set('cSelfBody', body);
    const under = S.map((o) => ({ ...o }));
    this.set('bodyLo', rim(under, 1, 0.42));
    this.set('bodyHi', rim(S.slice(2, -6), -1, 0.6));

    // Cream bib, from under the chin down the chest
    const bib = mix<Joint>(
      [[66, -112, 16], [64, -94, 18], [56, -78, 16], [47, -64, 11], [39, -53, 5.5], [33, -45, 0.6]],
      [[28, -124, 17], [29, -108, 20], [28, -92, 19], [25, -77, 14.5], [22, -64, 8.5], [20, -51, 0.6]], sit,
    ).map(([x, y, r], i): Joint => [x + (hx - lerp(HEAD.stand[0], HEAD.sit[0], sit)) * (1 - i / 5) * 0.6, y + p.squash * 8 + bob * -0.5 + breath * -0.4, r]);
    const B = sample(bib, 7);
    const jag = (sm: Slice[], tufts: Tuft[]) => { const [a, b] = furry(sm, tufts); return poly([...a, ...b]); };
    const BT: Tuft[] = [[0.36, 1, 4.5], [0.54, 1, 5], [0.7, 1, 4.5], [0.86, 1, 3], [0.42, -1, 3.5], [0.6, -1, 4.2], [0.78, -1, 3.6]];
    this.set('bib', jag(B, BT));
    this.set('bibLo', jag(B.map((o) => ({ ...o, x: o.x - 3, y: o.y + 3.4 })), BT));
    this.set('bibFur', this.hairs(B, [[0.34, 0.1], [0.42, -0.35], [0.5, 0.3], [0.58, -0.05], [0.66, 0.25], [0.74, 0]], 5));
    this.set('bodyFur', this.hairs(S, [[0.14, -0.3], [0.2, 0.05], [0.27, -0.45], [0.33, -0.1], [0.4, 0.2], [0.45, -0.5], [0.52, -0.2], [0.58, 0.12], [0.63, -0.55], [0.72, -0.3], [0.8, -0.55]], -6));

    // Legs
    const stepAt = (off: number): Point => {
      const u = (((w + off) % 1) + 1) % 1, stance = 0.62;
      if (u < stance) return [lerp(17, -17, u / stance), 0];
      const v = (u - stance) / (1 - stance), e = v * v * (3 - 2 * v);
      return [lerp(-17, 17, e), -Math.sin(v * Math.PI) * 13];
    };
    const g = p.gait, up = p.tuck;
    const foreLeg = (name: string, sh: Record<'stand' | 'sit', Point>, foot: Record<'stand' | 'sit', number>, off: number, far: boolean) => {
      const [dx, dy] = stepAt(off);
      const s0: Point = [lerp(sh.stand[0], sh.sit[0], sit), lerp(sh.stand[1], sh.sit[1], sit) + bob * -0.6 + p.squash * 12];
      let F: Point = [lerp(foot.stand, foot.sit, sit) + dx * g, dy * g - (far ? 2.5 : 0)];
      F = [lerp(F[0], s0[0] + 20, up), lerp(F[1], s0[1] + 30, up)];
      const L = lerp(30.5, 35, sit * (1 - up)), K = reach(s0, [F[0], F[1] - 7], L, L - 2, 1);
      const sm = sample([[s0[0], s0[1], 12.5], [K[0], K[1], 8.6], [F[0] - 0.5, F[1] - 9, 6.6], [F[0] + 1.5, F[1] - 5.6, 6.2]]);
      this.paw(name, sm, F, 0.42, far);
    };
    foreLeg('foreFar', { stand: [43, -60], sit: [32, -74] }, { stand: 46, sit: 41 }, 0.25, true);
    foreLeg('fore', { stand: [30, -59], sit: [18, -72] }, { stand: 31, sit: 25 }, 0.75, false);

    const hindLeg = (off: number, far: boolean): Record<'hip' | 'knee' | 'hock' | 'F', Point> => {
      const [dx, dy] = stepAt(off);
      const o = far ? 9 : 0;
      const hip: Point = [lerp(-44 + o, -30 + o, sit), lerp(-58, -34, sit) + bob + p.squash * 5];
      let F: Point = [lerp(-47 + o * 1.2, 2 + o, sit) + dx * g * (1 - sit), dy * g * (1 - sit) - (far ? 2.5 : 0)];
      F = [lerp(F[0], hip[0] + 4, up), lerp(F[1], hip[1] + 34, up)];
      const lift = clamp(-dy / 13) * g;
      const hockS: Point = [F[0] - 11 - lift * 5, F[1] - 22 - lift * 2], kneeS = reach(hip, hockS, 25, 22, -1);
      const hock: Point = [lerp(hockS[0], -28 + o, sit * (1 - up)), lerp(hockS[1], -7, sit * (1 - up))];
      const knee: Point = [lerp(kneeS[0], -6 + o, sit * (1 - up * 0.6)), lerp(kneeS[1], -25 + p.squash * 4, sit * (1 - up * 0.6))];
      return { hip, knee, hock, F };
    };
    const far = hindLeg(0.5, true);
    this.paw('hindFar', sample([[far.hip[0], far.hip[1], 17], [far.knee[0], far.knee[1], lerp(12, 14, sit)], [far.hock[0], far.hock[1], 6.4], [far.F[0], far.F[1] - 5.6, 6]]), far.F, 0.62, true);
    const near = hindLeg(0, false);
    // The thigh is its own soft shape, the shank and paw come out from under it.
    const { hip, knee, hock, F } = near;
    const ta = Math.atan2(knee[1] - hip[1], knee[0] - hip[0]), tl = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]) / 2;
    const tc = [lerp(hip[0], knee[0], 0.48), lerp(hip[1], knee[1], 0.48) + lerp(0, 2, sit)], A = tl + lerp(13, 16, sit), Bw = lerp(15, 23, sit);
    const oval = (dx: number, dy: number) => smooth(Array.from({ length: 10 }, (_, k): Point => {
      const q = (k / 10) * TAU, ex = Math.cos(q) * A, ey = Math.sin(q) * Bw * (1 - 0.14 * Math.cos(q));
      return [tc[0] + dx + ex * Math.cos(ta) - ey * Math.sin(ta), tc[1] + dy + ex * Math.sin(ta) + ey * Math.cos(ta)];
    }));
    const thigh = oval(0, 0);
    this.set('thigh', thigh); this.set('cThigh', thigh);
    this.set('thighHi', oval(1.5, -5));
    const TH = [0, 0.25, 0.5, 0.75, 1].map((u): Slice => ({ s: u, x: lerp(hip[0], knee[0], u), y: lerp(hip[1], knee[1], u), r: Bw, tx: Math.cos(ta), ty: Math.sin(ta) }));
    this.set('thighFur', this.hairs(TH, [[0, -0.5], [0.25, 0.62], [0.75, -0.55], [1, 0.4]], 5));
    this.set('thighLine', 'M' + Array.from({ length: 9 }, (_, k) => {
      const q = lerp(-2.2, 0.35, k / 8), ex = Math.cos(q) * A, ey = Math.sin(q) * Bw * (1 - 0.14 * Math.cos(q));
      return f(tc[0] + ex * Math.cos(ta) - ey * Math.sin(ta)) + ' ' + f(tc[1] + ex * Math.sin(ta) + ey * Math.cos(ta));
    }).join('L'));
    el.thighLine.setAttribute('opacity', f(lerp(0.3, 0.62, sit)));
    const shank = sample([[lerp(knee[0], hock[0], 0.5), lerp(knee[1], hock[1], lerp(0.5, 0.8, sit)), lerp(8.4, 7, sit)], [hock[0], hock[1], 6.6], [lerp(hock[0], F[0], 0.6), lerp(hock[1], F[1] - 6, 0.6), 6], [F[0], F[1] - 5.8, 6.2]]);
    this.paw('hind', shank, F, lerp(0.34, 0.3, sit), false);

    // Three star freckles, the corners of the Akashic A
    const [cx, cy] = [tc[0], tc[1] - 1];
    const st = ([[-8, 6], [0, -9], [8, 6]] as Point[]).map(([x, y]): Point => [cx + x, cy + y]);
    st.forEach(([x, y], i) => {
      const r = 2.3 + p.glow * 1.6, q = r * 0.34;
      this.stars[i].setAttribute('d', `M${f(x)} ${f(y - r)}L${f(x + q)} ${f(y - q)}L${f(x + r)} ${f(y)}L${f(x + q)} ${f(y + q)}L${f(x)} ${f(y + r)}L${f(x - q)} ${f(y + q)}L${f(x - r)} ${f(y)}L${f(x - q)} ${f(y - q)}Z`);
    });
    const m = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    const [c1, c2] = [m(st[0], st[1], 0.38), m(st[2], st[1], 0.38)];
    this.set('starLine', `M${xy(st[0])}L${xy(st[1])}L${xy(st[2])}M${xy(c1)}L${xy(c2)}`);
    el.starLine.setAttribute('opacity', f(p.glow));

    this.renderHead(hx, hy);
    this.renderTail();
  }

  /** Short brush strokes that follow the fur. `spots` = [[where, side], …]. */
  private hairs(sm: Slice[], spots: Point[], len: number) {
    return spots.map(([s, side], i) => {
      const o = sm[Math.round(s * (sm.length - 1))], [x, y] = across(o, side), l = len * (0.8 + ((i * 7) % 5) / 9);
      return `M${f(x)} ${f(y)}q${f(o.tx * l * 0.5 - o.ty * 1.1)} ${f(o.ty * l * 0.5 + o.tx * 1.1)} ${f(o.tx * l)} ${f(o.ty * l)}`;
    }).join('');
  }

  private paw(name: string, sm: Slice[], F: Point, cut: number, far: boolean) {
    this.set(name, limb(sm.filter((o) => o.s <= cut + 0.2)));
    // Dark socks with a ragged top
    const low = sm.filter((o) => o.s >= cut), top = low[0], [x, y] = F;
    const jag = [1.02, 0.6, 0.2, -0.2, -0.6, -1.02].map((s, i) => across({ ...top, r: top.r + 0.35 }, s, i % 2 ? 1 : -6.5));
    const base = [across({ ...low[1], r: low[1].r + 0.35 }, -1.02), across({ ...low[1], r: low[1].r + 0.35 }, 1.02)];
    const toe: Point[] = [[x - 6, y - 0.4], [x - 5, y - 8], [x + 4, y - 10], [x + 9.4, y - 8.6], [x + 12.6, y - 4.4], [x + 10.4, y - 0.6], [x + 3, y]];
    const cw = (p: Point[]) => { let a = 0; p.forEach(([X, Y], i) => { const [U, V] = p[(i + 1) % p.length]; a += X * V - U * Y; }); return a > 0 ? p : [...p].reverse(); };
    this.set(`${name}Sock`, limb(low.slice(1), 0.35) + poly(cw([...jag, ...base])) + smooth(cw(toe)));
    if (!far) this.set(`${name}Hi`, `M${f(x + 5.2)} ${f(y - 1.6)}q-.7 -2.4 .2 -4.2M${f(x + 8.8)} ${f(y - 1.8)}q-.5 -2 .1 -3.6`);
  }

  /* ── Head ────────────────────────────────────────────────────────── */
  private renderHead(hx: number, hy: number) {
    const p = this.p, el = this.el;
    const th = p.yaw * 0.95, ph = p.pitch * 0.6;
    const [ct, st, cp, sp] = [Math.cos(th), Math.sin(th), Math.cos(ph), Math.sin(ph)];
    const at = (x: number, y: number, z: number): Point => { const x1 = x * ct + z * st, z1 = z * ct - x * st; return [x1, y * cp + z1 * sp]; };
    const P = (x: number, y: number, z: number) => xy(at(x, y, z));
    el.head.setAttribute('transform', `translate(${f(hx)} ${f(hy)}) rotate(${f(p.roll + Math.sin(this.t * 0.9) * 0.5)})`);

    type Curve = [Joint, Joint, Joint];
    const half = (s: number) => ([
      [[14, -41, 0], [30, -35, -2], [40, -21, -4]],
      [[48, -9, -4], [51, 0, -2], [52, 7, 0]],
      [[55, 13, 0], [59, 17, 0], [64, 20, -2]],
      [[57, 22, 0], [52, 22, 2], [48, 21, 4]],
      [[50, 26, 3], [52, 30, 3], [54, 33, 2]],
      [[45, 34, 6], [37, 33, 12], [31, 29.5, 18]],
      [[25, 35, 26], [14, 41, 34], [0, 41.5, 38]],
    ] as Curve[]).map((c) => c.map(([x, y, z]) => [x * s, y, z]) as Curve);
    const start: Joint = [0, -37, 0], R = half(1), L = half(-1);
    const back = (segs: Curve[], from: Joint) => {
      const nodes = [from, ...segs.map((c) => c[2])];
      return segs.map((c, i): Curve => [c[1], c[0], nodes[i]]).reverse();
    };
    const C = (segs: Curve[]) => segs.map((c) => 'C' + c.map((q) => P(...q)).join(' ')).join('');
    const face = `M${P(...start)}${C(R)}${C(back(L, start))}Z`;
    this.set('face', face); this.set('cHead', face); this.set('cSelfHead', face); el.cSelfHead.setAttribute('transform', el.head.getAttribute('transform')!);

    const mask = (s: number) => {
      const seg = half(s);
      const lower = seg.slice(2);
      return `M${P(52 * s, 7, 0)}${C(lower)}L${P(0, 28, 47)}C${P(5 * s, 22, 47)} ${P(7 * s, 13, 42)} ${P(9 * s, 7, 38)}C${P(12 * s, 1, 34)} ${P(16 * s, 1, 32)} ${P(20 * s, 6, 30)}C${P(28 * s, 12, 24)} ${P(37 * s, 8, 14)} ${P(42 * s, 0, 6)}C${P(47 * s, -3, 2)} ${P(51 * s, 2, 0)} ${P(52 * s, 7, 0)}Z`;
    };
    this.set('mask', mask(1) + mask(-1));
    this.set('maskLo', `M${P(-31, 30, 18)}C${P(-22, 33, 28)} ${P(-10, 37, 35)} ${P(0, 37, 38)}C${P(10, 37, 35)} ${P(22, 33, 28)} ${P(31, 30, 18)}L${P(26, 48, 20)}L${P(-26, 48, 20)}Z`);
    this.set('faceHi', `M${P(-15, -34, 12)}C${P(-8, -26, 22)} ${P(8, -26, 22)} ${P(15, -34, 12)}C${P(9, -16, 30)} ${P(5, -2, 38)} ${P(3, 14, 46)}L${P(-3, 14, 46)}C${P(-5, -2, 38)} ${P(-9, -16, 30)} ${P(-15, -34, 12)}Z`);
    this.set('faceLo', `M${P(-60, -34, 0)}C${P(-38, -30, 4)} ${P(-37, -4, 8)} ${P(-46, 12, 2)}L${P(-70, 14, 0)}Z`);
    this.set('faceFur', [[-26, -20, 20, 5], [-19, -25, 20, 4], [24, -22, 20, -5], [17, -26, 20, -4], [-38, -8, 8, 4], [39, -8, 8, -4], [-1, -29, 18, 0]].map(([x, y, z, k]) => `M${P(x, y, z)}Q${P(x - k * 0.2, y + 3, z)} ${P(x - k, y + 6, z)}`).join(''));
    this.set('maskFur', [[-40, 17, 8, -5], [-35, 23, 12, -5], [40, 17, 8, 5], [35, 23, 12, 5]].map(([x, y, z, k]) => `M${P(x, y, z)}Q${P(x + k * 0.5, y + 1, z)} ${P(x + k, y + 3.4, z)}`).join(''));
    for (const [s, n] of [[-1, 'blushL'], [1, 'blushR']] as const) {
      const [x, y] = at(35 * s, 14, 18);
      el[n].setAttribute('cx', f(x)); el[n].setAttribute('cy', f(y)); el[n].setAttribute('rx', f(8 * Math.max(0.5, Math.cos(th + s * 0.5)))); el[n].setAttribute('ry', '4.6');
    }

    // Ears
    for (const [s, n, lift, flop] of [[-1, 'L', p.earL, p.flopL], [1, 'R', p.earR, p.flopR]] as const) {
      const twitch = Math.max(0, Math.sin(this.t * 0.83 + s * 1.3) - 0.985) * 60 * Math.sin(this.t * 30);
      const ang = (-lift * 7 + this.earLag * 26 + twitch * 1.5) * s * (Math.PI / 180);
      const len = 1 + lift * 0.09 - Math.abs(Math.min(0, lift)) * 0.05;
      const bx = 27 * s, by = -26, turn = (x: number, y: number): Point => {
        const dx = (x * s - bx) * 1, dy = (y - by) * len;
        return [bx + dx * Math.cos(ang) - dy * Math.sin(ang), by + dx * Math.sin(ang) + dy * Math.cos(ang)];
      };
      const bend = (x: number, y: number, k: number): Point => { const [X, Y] = turn(x, y); return [X + s * flop * k * 24, Y + flop * k * k * 44]; };
      const E = (x: number, y: number, z: number, k = 0) => P(...bend(x, y, k), z);
      const shape = `M${E(8, -32, 2)}C${E(12, -52, -2, 0.3)} ${E(24, -72, -4, 0.7)} ${E(36, -84, -6, 1)}C${E(39, -87, -6, 1)} ${E(42, -86, -6, 1)} ${E(43, -82, -6, 1)}C${E(48, -62, -8, 0.6)} ${E(50, -36, -8, 0.15)} ${E(46, -10, -8)}C${E(36, 0, 0)} ${E(14, -10, 4)} ${E(8, -32, 2)}Z`;
      this.set(`earShape${n}`, shape); this.set(`cEar${n}`, shape);
      this.set(`earTip${n}`, `M${E(20, -70, -4, 0.7)}L${E(27, -66, -4, 0.62)}L${E(32, -71, -4, 0.7)}L${E(38, -64, -6, 0.62)}L${E(42, -69, -6, 0.7)}L${E(52, -62, -8, 0.6)}L${E(48, -96, -6, 1.1)}L${E(26, -96, -6, 1.1)}Z`);
      this.set(`earIn${n}`, `M${E(16, -30, 0)}C${E(20, -46, -2, 0.25)} ${E(28, -62, -4, 0.55)} ${E(36.5, -73, -6, 0.86)}C${E(41, -58, -7, 0.5)} ${E(42, -38, -7, 0.15)} ${E(40, -14, -6)}Z`);
      this.set(`earFluff${n}`, `M${E(12, -26, 2)}L${E(17, -38, 0, 0.12)}L${E(20, -31, 0)}L${E(25, -46, -2, 0.22)}L${E(28, -35, 0)}L${E(34, -44, -3, 0.2)}L${E(35, -31, 0)}L${E(41, -33, -4)}L${E(42, -8, 0)}L${E(16, -14, 2)}Z`);
    }

    // Eyes
    const blink = this.blink ? Math.sin(this.blink * Math.PI) : 0;
    for (const [s, n, brow] of [[-1, 'L', p.browL], [1, 'R', p.browR]] as const) {
      const [ex, ey] = at(20.5 * s, 1, 25);
      const k = clamp(Math.cos(th + s * 0.42) / Math.cos(0.42), 0.55, 1.08);
      const op = clamp(p.open * (1 - blink) * (s > 0 ? 1 - p.wink : 1)) * (1 - p.happy);
      const x = ex + p.lookX * 2.4, y = ey + p.lookY * 2.2, a = 6.3 * k, b = 8.2;
      const shut = lerp(3.4, -6.4, p.happy), upY = -b * 1.33 * op + shut * (1 - op), loY = b * 1.33 * op * (1 - p.worry * 0.12) + shut * (1 - op);
      this.set(`eye${n}`, `M${f(x - a)} ${f(y)}C${f(x - a * 0.72)} ${f(y + upY)} ${f(x + a * 0.72)} ${f(y + upY)} ${f(x + a)} ${f(y)}C${f(x + a * 0.72)} ${f(y + loY)} ${f(x - a * 0.72)} ${f(y + loY)} ${f(x - a)} ${f(y)}Z`);
      this.set(`iris${n}`, `M${f(x - a * 0.62)} ${f(y + b * 0.42 * op)}Q${f(x)} ${f(y + b * 1.35 * op)} ${f(x + a * 0.62)} ${f(y + b * 0.42 * op)}`);
      el[`iris${n}`].setAttribute('opacity', op > 0.6 ? '1' : '0');
      const gl = el[`glint${n}`], sp2 = el[`spark${n}`], show = op > 0.45;
      gl.setAttribute('cx', f(x + (1.8 + p.lookX * 1.1) * k)); gl.setAttribute('cy', f(y - 3.1 * op + p.lookY)); gl.setAttribute('r', f(2.35 * Math.min(1, op))); gl.setAttribute('opacity', show ? '1' : '0');
      sp2.setAttribute('cx', f(x - 2.3 * k)); sp2.setAttribute('cy', f(y + 2.4 * op)); sp2.setAttribute('r', f(1.05)); sp2.setAttribute('opacity', show ? '.8' : '0');
      const by = -14 - brow * 4.5;
      this.set(`brow${n}`, `M${P(15 * s, by + p.worry * -2.5 + 1, 30)}Q${P(21 * s, by - 3 - brow, 29)} ${P(27 * s, by + p.worry * 2 + 1.4, 25)}`);
    }

    // Nose and mouth
    const [nx, ny] = at(0, 21, 52);
    this.set('nose', `M${f(nx - 7)} ${f(ny - 2.4)}C${f(nx - 6)} ${f(ny - 5.6)} ${f(nx + 6)} ${f(ny - 5.6)} ${f(nx + 7)} ${f(ny - 2.4)}C${f(nx + 7.4)} ${f(ny + 1.2)} ${f(nx + 2.6)} ${f(ny + 5)} ${f(nx)} ${f(ny + 5)}C${f(nx - 2.6)} ${f(ny + 5)} ${f(nx - 7.4)} ${f(ny + 1.2)} ${f(nx - 7)} ${f(ny - 2.4)}Z`);
    this.set('noseHi', `M${f(nx - 1.5)} ${f(ny - 3.3)}q2.6 -.9 4.6 .3`);
    const o = clamp(p.mouth), sm = p.smile, sk = p.skew;
    const ends = (s: number) => at(11 * s + sk * 2, 31 - sm * 2.6 + sk * s * 1.6, 41), mid = at(0 + sk * 2.4, 30.4 + sk * 0.6, 48);
    const [l, r] = [ends(-1), ends(1)], top: Point = [nx, ny + 5];
    const dip = 3.2 + sm * 1.6;
    this.set('mouth', `M${xy(top)}L${xy(mid)}M${xy(l)}Q${f(lerp(l[0], mid[0], 0.45))} ${f(mid[1] + dip)} ${xy(mid)}Q${f(lerp(r[0], mid[0], 0.45))} ${f(mid[1] + dip)} ${xy(r)}`);
    this.set('tongue', o > 0.02 ? `M${f(lerp(l[0], mid[0], 0.35))} ${f(mid[1] + 1.6)}Q${xy(mid)} ${f(lerp(r[0], mid[0], 0.35))} ${f(mid[1] + 1.6)}C${f(mid[0] + 6)} ${f(mid[1] + 3 + 9 * o)} ${f(mid[0] - 6)} ${f(mid[1] + 3 + 9 * o)} ${f(lerp(l[0], mid[0], 0.35))} ${f(mid[1] + 1.6)}Z` : 'M0 0');
  }

  /* ── Tail ────────────────────────────────────────────────────────── */
  private renderTail() {
    // Behind the body, except when the fox hides its eyes with it.
    const front = this.p.cover + this.p.peek > 0.3;
    if (front !== this.front) { this.front = front; this.el.root.insertBefore(this.el.tailWrap, front ? null : this.el.root.firstChild); }
    const T = sample(this.tail.map((n, i): Joint => [n.x, n.y, TAIL_R[i]]), 9);
    const tufts: Tuft[] = [[0.38, 1, 4.5], [0.54, 1, 5.5, 0.15], [0.72, 1, 6, 0.16], [0.46, -1, 4.5], [0.63, -1, 5.5, 0.15], [0.82, -1, 4.5, 0.15]];
    const [a, b] = furry(T, tufts);
    const d = poly([...a, ...b]);
    this.set('tail', d); this.set('cTail', d);
    // Which edge faces the ground changes as the tail turns, so shade by the tail's middle.
    const m = T[Math.round(T.length * 0.45)], dn = m.tx > 0 ? 1 : -1;
    this.set('tailLo', rim(T, dn, 0.3));
    this.set('tailHi', rim(T.slice(4, 34), -dn, 0.55));
    this.set('tailFur', this.hairs(T, [[0.18, 0.1], [0.24, -0.3], [0.3, 0.35], [0.36, -0.1], [0.42, 0.3], [0.45, -0.5], [0.5, 0.05], [0.54, 0.5], [0.57, -0.3]], 9));
    const cut = 0.62, z = T.find((o) => o.s >= cut)!, [ta, tb] = furry(T, tufts, cut);
    const zig = (back: number) => [0.92, 0.55, 0.2, -0.16, -0.5, -0.88].map((s, i) => across(z, s, (i % 2 ? 4 : -9) - back)).reverse();
    this.set('tip', poly([...ta, ...tb, ...zig(0)]));
    this.set('tipLo', poly([...ta.slice(0, 4), ...tb.slice(-4), ...zig(3.4)]));
    // Its shade on the face and chest while it hides them
    this.set('tailShade', front ? d : 'M0 0');
    this.set('tipFur', this.hairs(T, [[0.72, 0.2], [0.76, -0.3], [0.8, 0.1], [0.84, -0.25], [0.87, 0.3]], 8));
  }
}

/** Expressions: only what differs from REST. */
export const MOODS = {
  idle: {},
  name: { earL: 1.5, earR: 1.5, yaw: 0.42, pitch: -0.12, hy: -5, browL: 0.8, browR: 0.8, smile: 0.8, lookX: 0.6 },
  email: { roll: 15, yaw: 0.46, hx: 5, hy: 1, earL: 0.4, earR: 1.1, browR: 0.9, lookX: 0.8, lookY: 0.25, smile: 0.7 },
  password: { cover: 1, open: 0, hx: -5, hy: 15, yaw: 0.12, pitch: 0.16, roll: -3, earL: -1.2, earR: -1.2, smile: 0.9, sway: 0.4 },
  reveal: { peek: 1, hx: 1, hy: 3, yaw: 0.44, pitch: 0.04, roll: 4, earL: 0.4, earR: 1.4, browL: 0.3, browR: 1.1, lookX: 0.9, smile: 0.9, sway: 0.4 },
  error: { roll: -12, yaw: 0.2, hx: -3, hy: 4, flopL: 0.62, earR: 0.3, worry: 1, browL: 0.1, browR: 1, lookX: -0.5, lookY: -0.25, smile: -0.5, skew: 1.2, sway: 0.5 },
  loading: { yaw: 0.46, pitch: -0.3, hy: -2, earL: 0.6, earR: 0.6, lookX: 0.5, lookY: -1, smile: 0.5 },
  success: { happy: 1, mouth: 1, smile: 1.3, joy: 1, earL: 0.6, earR: 0.6, yaw: 0.3, glow: 1 },
  // Leaning out from behind the header buttons: watching, then found out and delighted.
  sneak: { lean: 62, roll: -52, yaw: 0.12, lookX: 0.7, lookY: 0.1, earL: 0.4, earR: 0.8, browL: 0.5, browR: 0.9, smile: 0.5, sway: 0 },
  beam: { lean: 62, roll: -50, yaw: 0.06, happy: 1, mouth: 1, smile: 1.4, earL: 0.9, earR: 0.9, browL: 0.6, browR: 0.6, sway: 0 },
  // Reading along in the corner of an essay: eyes on the page, then up at whoever spoke.
  read: { yaw: -0.32, pitch: 0.1, roll: -4, lookX: -0.9, lookY: 0.5, earL: 0.3, earR: 0.2, smile: 0.6 },
  hush: { yaw: 0, pitch: -0.04, roll: 5, lookX: 0, lookY: -0.1, earL: 1.3, earR: 1.3, browL: 1.1, browR: 1.1, smile: 1, wink: 1 },
  // Beside the feedback form: an ear toward whoever is writing, then leaning in as they type.
  listen: { yaw: 0.44, roll: 9, hx: 3, earL: 0.5, earR: 1.2, browR: 0.6, lookX: 0.7, smile: 0.7, sway: 0.7 },
  attend: { yaw: 0.5, pitch: 0.06, roll: 17, hx: 8, hy: 3, earL: 1.1, earR: 1.6, browL: 0.7, browR: 1, lookX: 0.9, lookY: 0.15, smile: 1.1 },
  // Inside a "Meet RORY" link: waiting below its edge, then up and delighted.
  meet: { yaw: 0, lookX: 0, earL: 0.3, earR: 0.3 },
  cheer: { yaw: 0, happy: 1, mouth: 1, smile: 1.4, earL: 0.7, earR: 0.7, browL: 0.6, browR: 0.6 },
} satisfies Record<string, Partial<Pose>>;
export type Mood = keyof typeof MOODS;
