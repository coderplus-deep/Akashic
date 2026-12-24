/**
 * Reading aids for essay pages: progress bar, contents tracking, code copy
 * buttons and share controls. Plain DOM, no framework; everything is
 * progressive enhancement over content that works without JavaScript.
 */

export function setupEssay() {
  const prose = document.querySelector<HTMLElement>('[data-prose]');
  if (!prose) return;
  const cleanups: Array<() => void> = [];

  /* ── Progress + contents tracking (one rAF-throttled scroll handler) ── */
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  const fill = bar?.querySelector<HTMLElement>('span');
  const headings = [...prose.querySelectorAll<HTMLElement>('h2[id], h3[id]')].filter((h) => h.id !== 'footnote-label' && !h.closest('.not-prose'));
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc-link]')];
  const current = document.querySelector<HTMLElement>('[data-toc-current]');
  let active = '';
  let lastPct = -1;
  let ticking = false;

  const update = () => {
    ticking = false;
    const r = prose.getBoundingClientRect();
    /* A text shorter than the window would make the first figure zero or negative
       and run the bar backwards, so short texts are measured by their own height. */
    const total = Math.max(r.height - innerHeight * 0.6, Math.min(r.height, innerHeight * 0.4), 1);
    const p = Math.min(1, Math.max(0, (innerHeight * 0.25 - r.top) / total));
    if (fill) fill.style.transform = `scaleX(${p})`;
    const pct = Math.round(p * 100);
    if (bar && pct !== lastPct) { bar.setAttribute('aria-valuenow', String(pct)); lastPct = pct; }

    if (!headings.length) return;
    const line = innerHeight * 0.3;
    let id = '';
    for (const h of headings) { if (h.getBoundingClientRect().top <= line) id = h.id; else break; }
    if (id !== active) {
      active = id;
      for (const l of links) {
        const on = l.dataset.tocLink === id;
        l.toggleAttribute('data-active', on);
        if (on) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
      }
      if (current) current.textContent = id ? (headings.find((h) => h.id === id)?.textContent ?? '') : '';
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  cleanups.push(() => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); });
  update();

  /* Mobile contents: close after choosing a section. */
  const mobile = document.querySelector<HTMLDetailsElement>('[data-toc-mobile]');
  mobile?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) mobile.open = false;
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && mobile?.open) { mobile.open = false; mobile.querySelector('summary')?.focus(); }
  };
  document.addEventListener('keydown', onKey);
  cleanups.push(() => document.removeEventListener('keydown', onKey));

  /* ── Code blocks: language label + copy button ── */
  for (const pre of prose.querySelectorAll<HTMLPreElement>('pre')) {
    if (pre.parentElement?.classList.contains('codeblock')) continue;
    const wrap = document.createElement('div');
    wrap.className = 'codeblock';
    pre.replaceWith(wrap);
    wrap.append(pre);
    const bar = document.createElement('div');
    bar.className = 'codeblock__bar';
    const lang = pre.dataset.language;
    const label = document.createElement('span');
    label.className = 'codeblock__lang';
    label.textContent = lang && lang !== 'plaintext' ? lang : 'text';
    bar.append(label);
    if (navigator.clipboard) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'codeblock__copy';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy code to clipboard');
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(pre.querySelector('code')?.innerText ?? pre.innerText);
          btn.textContent = 'Copied';
        } catch { btn.textContent = 'Press Ctrl+C'; }
        setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
      });
      bar.append(btn);
    }
    wrap.prepend(bar);
    pre.tabIndex = 0;
  }

  /* ── Share menus ── */
  for (const box of document.querySelectorAll<HTMLElement>('[data-share]')) {
    const url = box.dataset.url ?? location.href;
    const title = box.dataset.title ?? document.title;
    const toggle = box.querySelector<HTMLButtonElement>('[data-share-toggle]');
    const menu = box.querySelector<HTMLElement>('[data-share-menu]');
    const status = box.querySelector<HTMLElement>('[data-share-status]');
    const copyLabel = box.querySelector<HTMLElement>('[data-share-copy-label]');
    box.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => print()));
    const copyBtn = box.querySelector<HTMLElement>('[data-share-copy]');
    copyBtn?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(url); } catch { if (copyLabel) copyLabel.textContent = 'Copy failed'; return; }
      box.setAttribute('data-copied', '');
      if (copyLabel) copyLabel.textContent = 'Link copied';
      if (status) status.textContent = 'Link copied';
      setTimeout(() => {
        box.removeAttribute('data-copied');
        if (copyLabel) copyLabel.textContent = 'Copy link';
        if (status) status.textContent = '';
      }, 2200);
    });
    if (!toggle || !menu) continue;
    const setOpen = (open: boolean) => {
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) menu.querySelector<HTMLElement>('button, a')?.focus();
    };
    toggle.addEventListener('click', () => setOpen(menu.hidden));
    const onDoc = (e: MouseEvent) => { if (!menu.hidden && !box.contains(e.target as Node)) setOpen(false); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); toggle.focus(); } };
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onEsc);
    cleanups.push(() => { document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onEsc); });
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));

    const native = box.querySelector<HTMLButtonElement>('[data-share-native]');
    if (native && typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      native.hidden = false;
      native.addEventListener('click', () => { setOpen(false); navigator.share({ title, url }).catch(() => {}); });
    }
  }

  /* ── Sources panel ── */
  const panel = document.querySelector<HTMLDialogElement>('[data-sources-panel]');
  if (panel) {
    const open = (focusId?: string) => {
      if (!panel.open) panel.showModal();
      panel.querySelectorAll('[data-current]').forEach((el) => el.removeAttribute('data-current'));
      if (focusId) {
        const li = panel.querySelector<HTMLElement>(`#${CSS.escape(focusId)}`);
        if (li) { li.setAttribute('data-current', ''); li.scrollIntoView({ block: 'center' }); }
      }
    };
    document.querySelectorAll('[data-sources-open]').forEach((b) => b.addEventListener('click', () => open()));
    panel.querySelector('[data-sources-close]')?.addEventListener('click', () => panel.close());
    panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
    prose.querySelectorAll<HTMLAnchorElement>('a.cite').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      open(a.getAttribute('href')!.slice(1));
    }));
    panel.querySelectorAll<HTMLAnchorElement>('[data-sources-back]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      panel.close();
      const target = document.getElementById(a.getAttribute('href')!.slice(1));
      target?.scrollIntoView({ block: 'center' });
      target?.focus({ preventScroll: true });
    }));
    cleanups.push(() => { if (panel.open) panel.close(); });
  }

  /* ── Reactions (remembered on this device) ── */
  const reactions = document.querySelector<HTMLElement>('[data-reactions]');
  if (reactions) {
    const HEARTS = ['❤️', '🧡', '💛', '💚', '💙', '💜', '🩷', '🩵'];
    const store = (k: string, v?: string) => {
      try { if (v === undefined) return localStorage.getItem(k); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* private mode */ }
      return null;
    };
    let heart = store('akashic:heart');
    if (!heart || !HEARTS.includes(heart)) { heart = HEARTS[Math.floor(Math.random() * HEARTS.length)]; store('akashic:heart', heart); }
    const heartEl = reactions.querySelector('[data-reaction="heart"] [data-emoji]');
    if (heartEl) heartEl.textContent = heart;

    const key = `akashic:reaction:${reactions.dataset.reactions}`;
    const buttons = [...reactions.querySelectorAll<HTMLButtonElement>('[data-reaction]')];
    const status = reactions.querySelector<HTMLElement>('[data-reaction-status]');
    const render = (chosen: string | null, announce = false) => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.reaction === chosen));
      reactions.toggleAttribute('data-chosen', !!chosen);
      if (announce && status) status.textContent = chosen ? 'Thank you for reacting.' : 'Reaction removed.';
    };
    render(store(key));
    for (const b of buttons) b.addEventListener('click', () => {
      const next = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.reaction!;
      store(key, next);
      render(next || null, true);
      if (next) { b.classList.remove('is-popping'); void b.offsetWidth; b.classList.add('is-popping'); }
    });
  }

  document.addEventListener('astro:before-swap', () => cleanups.forEach((f) => f()), { once: true });
}
