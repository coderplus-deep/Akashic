/** Draws the fox without a browser, so a page can arrive with it already there. */
import { Fox, MOODS, type Mood, type Part } from './fox';

const text = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** The few parts of an SVG element that the fox uses. */
class Node {
  attrs = new Map<string, string>();
  kids: Node[] = [];
  parentElement: Node | null = null;
  constructor(readonly tag: string) {}
  setAttribute(name: string, value: string) { this.attrs.set(name, String(value)); }
  getAttribute(name: string) { return this.attrs.get(name) ?? null; }
  get firstChild() { return this.kids[0] ?? null; }
  replaceChildren() { this.kids = []; }
  appendChild(kid: Node) { kid.parentElement = this; this.kids = [...this.kids.filter((k) => k !== kid), kid]; }
  insertBefore(kid: Node, next: Node | null) {
    this.kids = this.kids.filter((k) => k !== kid);
    this.kids.splice(next ? this.kids.indexOf(next) : this.kids.length, 0, kid);
  }
  remove() { const from = this.parentElement; if (from) from.kids = from.kids.filter((k) => k !== this); }
  get inside(): string { return this.kids.map(String).join(''); }
  toString(): string { return `<${this.tag}${[...this.attrs].map(([k, v]) => ` ${k}="${text(v)}"`).join('')}>${this.inside}</${this.tag}>`; }
}

/** The inside of the `<svg>` for one mood. `part` keeps only the bust or the head. */
export function drawFox(mood: Mood, ids: string, part?: Part) {
  const svg = new Node('svg');
  const fox = new Fox(svg as unknown as Element, ids, (tag) => new Node(tag) as unknown as Element);
  Object.assign(fox.p, MOODS[mood]);
  fox.settle();
  if (part) fox.only(part);
  return svg.inside;
}
