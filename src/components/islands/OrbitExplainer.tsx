import { useId, useState } from 'react';

/**
 * Interactive explainer: how eccentricity reshapes an ellipse with fixed
 * semi-major axis a. Formulas: b = a·√(1−e²), c = a·e,
 * periapsis = a(1−e), apoapsis = a(1+e).
 */
export default function OrbitExplainer({ a = 1 }: { a?: number }) {
  const [e, setE] = useState(0.4);
  const id = useId();
  const A = 115; // drawing scale for a
  const b = Math.sqrt(1 - e * e);
  const c = e;
  const fmt = (n: number) => (n * a).toFixed(3);

  return (
    <figure className="not-prose my-10 border-y border-rule py-6 font-sans">
      <div className="flex flex-wrap items-center gap-4">
        <label htmlFor={id} className="meta">Eccentricity <span className="text-accent">e = {e.toFixed(2)}</span></label>
        <input
          id={id} type="range" min={0} max={0.95} step={0.01} value={e}
          onChange={(ev) => setE(Number(ev.target.value))}
          className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
          aria-describedby={`${id}-out`}
        />
      </div>
      <svg viewBox="-200 -125 400 250" className="mt-4 h-auto w-full" role="img" aria-label={`Ellipse with eccentricity ${e.toFixed(2)}`}>
        <path d="M-195 0H195M0 -120V120" stroke="var(--rule)" strokeWidth="1" />
        <ellipse cx={0} cy={0} rx={A} ry={A * b} fill="none" stroke="var(--fg)" strokeWidth="1.2" />
        <line x1={0} y1={0} x2={A} y2={0} stroke="var(--accent)" strokeWidth="1.5" />
        <line x1={0} y1={0} x2={0} y2={-A * b} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx={A * c} cy={0} r={6} fill="var(--accent)" />
        <circle cx={-A * c} cy={0} r={3} fill="none" stroke="var(--muted)" />
        <text x={A / 2} y={-6} textAnchor="middle" fontSize="11" fill="var(--accent)" fontFamily="var(--font-mono)">a</text>
        <text x={6} y={(-A * b) / 2} fontSize="11" fill="var(--muted)" fontFamily="var(--font-mono)">b</text>
        <text x={A * c} y={20} textAnchor="middle" fontSize="10" fill="var(--muted)" fontFamily="var(--font-mono)">focus</text>
      </svg>
      <figcaption>
        <dl id={`${id}-out`} aria-live="polite" className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
          <div><dt className="meta">Semi-minor b</dt><dd className="font-mono">{fmt(b)}</dd></div>
          <div><dt className="meta">Focal distance c</dt><dd className="font-mono">{fmt(c)}</dd></div>
          <div><dt className="meta">Periapsis</dt><dd className="font-mono">{fmt(1 - e)}</dd></div>
          <div><dt className="meta">Apoapsis</dt><dd className="font-mono">{fmt(1 + e)}</dd></div>
        </dl>
        <p className="mt-3 text-sm text-muted">Values in units of the semi-major axis a. Drag the slider or use the arrow keys.</p>
      </figcaption>
    </figure>
  );
}
