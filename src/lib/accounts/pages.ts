/** Behaviour for /sign-in, /register, /reset-password, /account and /auth/action. */
import { companion } from './companion';
import { accountsConfigured } from './config';
import { messageFor } from './errors';
import { readNote, safeNext } from './reader';
import { readSaved } from './saved';
import type { NeedsPassword, User } from './service';
import { STRENGTH, strength } from './strength';

type Service = typeof import('./service');
const loadService = () => import('./service');

const OFF = 'Accounts are not switched on yet.';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function start() {
  const page = document.querySelector<HTMLElement>('[data-auth-page]');
  if (!page || page.dataset.bound) return;
  page.dataset.bound = '1';

  const $ = <T extends HTMLElement>(sel: string, root: ParentNode = page) => root.querySelector<T>(sel);
  const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = page) => [...root.querySelectorAll<T>(sel)];
  const gone = new AbortController();
  document.addEventListener('astro:before-swap', () => gone.abort(), { once: true });

  const fox = companion(page);

  const setText = (sel: string, text: string) => $$(sel).forEach((el) => { el.textContent = text; });
  const show = (view: string, focus = true) => {
    $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== view; });
    if (focus) $<HTMLElement>(`[data-view="${view}"] h1`)?.focus();
  };
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  /** Moves on, and never comes back, so buttons stay busy until the next page. Back then skips this one. */
  const go = (to: string) => { location.replace(to); return new Promise<never>(() => {}); };
  const destination = (user: User) => (user.emailVerified ? next ?? '/account' : '/account');
  /** The fox jumps for joy, then the reader is on the way. */
  const welcome = async (to: string) => { await fox.rejoice(); return go(to); };

  if (next) {
    $$<HTMLAnchorElement>('[data-keep-next]').forEach((a) => { a.href += `?next=${encodeURIComponent(next)}`; });
    const back = $<HTMLAnchorElement>('[data-auth-back]')!;
    back.href = next;
    back.setAttribute('aria-label', 'Back to the page you were on');
  }

  $$<HTMLButtonElement>('[data-reveal-password]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the cursor, and a phone's keyboard, where they are
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('aria-controls')!) as HTMLInputElement;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      if (!input.closest('[data-field]')!.contains(document.activeElement)) input.focus();
      fox.follow();
    });
  });

  $$('[data-strength]').forEach((meter) => {
    const input = $<HTMLInputElement>('input', meter.closest('[data-field]')!)!;
    const own = $$<HTMLInputElement>('[data-field] input', input.form!).filter((i) => i !== input);
    input.form!.addEventListener('input', () => {
      const n = strength(input.value, own.map((i) => i.value));
      if (meter.dataset.strength === String(n)) return;
      meter.dataset.strength = String(n);
      $('span', meter)!.textContent = STRENGTH[n];
    });
  });

  // ── Forms ──────────────────────────────────────────────────────────────

  const problem = (input: HTMLInputElement): string => {
    const v = input.value.trim();
    if (input.type === 'email' || input.name === 'email') return !v ? 'Enter your email address.' : EMAIL.test(v) ? '' : 'That does not look like an email address.';
    if (input.name === 'password') {
      if (!input.value) return 'Enter your password.';
      return input.minLength > 0 && input.value.length < input.minLength ? `Use at least ${input.minLength} characters.` : '';
    }
    return v ? '' : 'Enter your name.';
  };
  const mark = (input: HTMLInputElement, text: string) => {
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    $('[data-error]', input.closest('[data-field]')!)!.textContent = text;
  };

  // `method="post"` in the markup keeps passwords out of the address bar if a form is ever sent before this script runs.
  /** Validates, shows progress and turns any failure into a message beside the button. */
  function form(name: string, run: (values: Record<string, string>, say: (text: string) => void) => Promise<void>, opts: { passwordOnly?: boolean } = {}) {
    const el = $<HTMLFormElement>(`[data-form="${name}"]`);
    if (!el) return;
    const inputs = $$<HTMLInputElement>('[data-field] input', el);
    const status = $('[data-form-status]', el)!;
    const submit = $<HTMLButtonElement>('[type="submit"]', el)!;
    const say = (text: string) => { status.textContent = text; };

    inputs.forEach((input) => {
      input.addEventListener('input', () => {
        if (input.hasAttribute('aria-invalid')) mark(input, problem(input));
      });
      input.addEventListener('blur', () => { if (input.value) mark(input, problem(input)); });
    });

    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.getAttribute('aria-disabled') === 'true') return;
      say('');
      // Fields hidden on purpose (the password, for readers who use Google) are skipped.
      const shown = inputs.filter((i) => !i.closest('[hidden]'));
      shown.forEach((i) => mark(i, problem(i)));
      const bad = shown.find((i) => problem(i));
      if (bad) { fox.show('error', 2.6); bad.focus(); return; }
      if (!accountsConfigured) { say(OFF); return; }
      const label = submit.textContent;
      submit.setAttribute('aria-disabled', 'true');
      if (submit.dataset.busy) submit.textContent = submit.dataset.busy;
      fox.show('loading');
      try {
        await run(Object.fromEntries(shown.map((i) => [i.name, i.name === 'password' ? i.value : i.value.trim()])), say);
      } catch (err) {
        const text = messageFor(err, opts.passwordOnly);
        say(text ?? '');
        if (text) fox.show('error', 2.6); else fox.follow();
      }
      submit.removeAttribute('aria-disabled');
      submit.textContent = label;
    });
  }

  // ── Google ─────────────────────────────────────────────────────────────

  function googleButton() {
    const btn = $<HTMLButtonElement>('[data-google]');
    if (!btn) return;
    const status = $('[data-view="form"] [data-form-status]')!;
    // Load ahead of the click: browsers block a window that opens late.
    let service: Service | undefined;
    const warm = () => loadService().then((s) => { service = s; });
    if (accountsConfigured) warm().catch(() => {});

    btn.addEventListener('click', async () => {
      status.textContent = '';
      if (!accountsConfigured) { status.textContent = OFF; return; }
      if (btn.getAttribute('aria-disabled') === 'true') return;
      btn.setAttribute('aria-disabled', 'true');
      fox.show('loading');
      try {
        if (!service) await warm();
        await welcome(destination(await service!.signInWithGoogle()));
      } catch (err) {
        const text = messageFor(err) ?? '';
        if (service && err instanceof service.NeedsPassword) { fox.follow(); askToLink(err); }
        else if (text) { status.textContent = text; fox.show('error', 2.6); }
        else fox.follow(); // the reader closed Google's window
      }
      btn.removeAttribute('aria-disabled');
    });
  }

  let pending: NeedsPassword | null = null;
  function askToLink(needs: NeedsPassword) {
    pending = needs;
    setText('[data-link-email]', needs.email);
    show('link');
  }

  // ── Pages ──────────────────────────────────────────────────────────────

  /** Already signed in? The note is only a hint, so ask Firebase before moving on. */
  async function skipIfSignedIn() {
    if (!accountsConfigured || !readNote()) return;
    try {
      const user = await (await loadService()).currentUser();
      if (user && !gone.signal.aborted) go(destination(user));
    } catch { /* stay on the form */ }
  }

  function entryPages() {
    skipIfSignedIn();
    googleButton();
    form('sign-in', async ({ email, password }) => {
      await welcome(destination(await (await loadService()).signIn(email, password)));
    });
    form('register', async ({ name, email, password }) => {
      const { emailSent } = await (await loadService()).register(name, email, password);
      await welcome(emailSent ? '/account' : '/account?email=failed');
    });
    form('link', async ({ password }) => {
      await welcome(destination(await (await loadService()).linkGoogle(pending!, password)));
    }, { passwordOnly: true });
    $('[data-link-cancel]')?.addEventListener('click', () => { pending = null; show('form', false); $('[data-google]')?.focus(); });
  }

  function resetPage() {
    form('reset', async ({ email }) => {
      await (await loadService()).requestPasswordReset(email);
      setText('[data-sent-email]', email);
      show('sent');
      void fox.rejoice();
    });
  }

  async function accountPage() {
    if (!accountsConfigured) { setText('[data-view="loading"] p', ''); return; }
    const unavailable = (err: unknown) => { setText('[data-unavailable-text]', messageFor(err) ?? ''); show('unavailable'); fox.show('error'); };
    $('[data-retry]')!.addEventListener('click', () => location.reload());

    let service: Service;
    let user: User;
    try {
      service = await loadService();
      const found = await service.currentUser();
      if (gone.signal.aborted) return;
      if (!found) { location.replace('/sign-in'); return; }
      user = found;
    } catch (err) { unavailable(err); return; }

    const nameInput = $<HTMLInputElement>('[data-form="rename"] input')!;
    const confirmStatus = $('[data-confirm-status]')!;
    const render = () => {
      setText('[data-email]', user.email ?? '');
      const m = service.methods(user);
      setText('[data-methods]', [m.password && 'Email and password', m.google && 'Google'].filter(Boolean).join(', and '));
      const box = $('[data-confirm]')!;
      const hadFocus = box.contains(document.activeElement);
      box.hidden = user.emailVerified;
      if (box.hidden && hadFocus) $('[data-view="account"] h1')!.focus();
      $('[data-delete-password]')!.hidden = !m.password;
      $('[data-delete-google]')!.hidden = m.password;
    };
    nameInput.value = user.displayName ?? '';
    if (new URLSearchParams(location.search).get('email') === 'failed') setText('[data-confirm-text]', 'Your account is ready, but we could not send the confirmation email. Please send it again.');
    render();
    const shelf = $('[data-saved-section]')!;
    let shown = '';
    const showSaved = async (ids: string[]) => {
      if (shown === ids.join() && !shelf.hidden) return;
      const essays: Array<{ url: string; title: string; field: string }> = ids.length ? await (await fetch('/search.json')).json() : [];
      const status = $('[data-saved-status]')!;
      // An essay that has since been taken down is left out.
      const rows = ids.flatMap((id) => {
        const essay = essays.find((e) => e.url === `/essays/${id}`);
        if (!essay) return [];
        const row = ($<HTMLTemplateElement>('[data-saved-row]')!.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
        const btn = $<HTMLButtonElement>('button', row)!;
        $<HTMLAnchorElement>('a', row)!.href = essay.url;
        $('.meta', row)!.textContent = essay.field;
        $('.saved__title', row)!.textContent = essay.title;
        // A removed essay keeps its place until the next visit, so a slip is easy to undo.
        const mark = (saved: boolean) => {
          row.toggleAttribute('data-removed', !saved);
          btn.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${essay.title}`);
        };
        mark(true);
        btn.addEventListener('click', async () => {
          if (btn.getAttribute('aria-disabled') === 'true') return;
          const saved = row.hasAttribute('data-removed');
          btn.setAttribute('aria-disabled', 'true');
          status.textContent = '';
          mark(saved);
          try {
            if (await service.setSaved(id, saved) !== 'ok') mark(!saved);
          } catch (err) { mark(!saved); status.textContent = messageFor(err) ?? ''; }
          btn.removeAttribute('aria-disabled');
        });
        return [row];
      });
      shown = ids.join();
      $('[data-saved-list]')!.replaceChildren(...rows);
      $('[data-saved-empty]')!.hidden = rows.length > 0;
      shelf.hidden = false;
    };
    if (user.emailVerified) await showSaved(readSaved()).catch(() => { /* the fresh list follows */ });
    show('account', false);
    if (location.hash === '#saved') shelf.scrollIntoView();

    // The email may have been confirmed since this session began, on this device or another.
    const check = async () => {
      const before = user.emailVerified;
      await service.refresh(user);
      render();
      if (user.emailVerified) await showSaved(readSaved());
      if (!before && user.emailVerified) void fox.rejoice();
    };
    check().catch(() => { /* offline: show what this device already knows */ });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !user.emailVerified) check().catch(() => {});
    }, { signal: gone.signal });
    const stop = service.onReader((u) => { if (!u && !gone.signal.aborted) location.replace('/sign-in'); });
    gone.signal.addEventListener('abort', stop);

    $('[data-check]')!.addEventListener('click', async () => {
      confirmStatus.textContent = 'Checking…';
      try { await check(); confirmStatus.textContent = user.emailVerified ? '' : 'Not confirmed yet. Open the link in the email, then try again.'; } catch (err) { confirmStatus.textContent = messageFor(err) ?? ''; }
    });
    $('[data-resend]')!.addEventListener('click', async () => {
      confirmStatus.textContent = 'Sending…';
      try { await service.sendVerification(user); confirmStatus.textContent = 'Sent. It can take a few minutes to arrive.'; } catch (err) { confirmStatus.textContent = messageFor(err) ?? ''; }
    });
    form('rename', async ({ name }, say) => { await service.rename(name); nameInput.value = user.displayName ?? name; say('Saved.'); fox.follow(); });
    $('[data-account-signout]')!.addEventListener('click', () => service.signOut().catch(() => {}));

    const dialog = $<HTMLDialogElement>('[data-delete-dialog]')!;
    $('[data-delete-open]')!.addEventListener('click', () => dialog.showModal());
    $('[data-delete-cancel]')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => $<HTMLFormElement>('form', dialog)!.reset());
    form('delete', async ({ password }) => {
      stop(); // leave for the homepage, not the sign-in page
      await service.deleteAccount(password);
      await go('/');
    }, { passwordOnly: true });
  }

  async function actionPage() {
    const q = new URLSearchParams(location.search);
    const mode = q.get('mode');
    const code = q.get('oobCode') ?? '';
    const fail = (err?: unknown) => { setText('[data-problem-text]', (err ? messageFor(err) : null) ?? 'It may be incomplete. Open it again from the email, or ask for a new one.'); show('problem'); fox.show('error'); };
    const done = (title: string, text: string, href: string, label: string) => {
      setText('[data-done-title]', title); setText('[data-done-text]', text);
      const a = $<HTMLAnchorElement>('[data-done-link]')!; a.href = href; a.textContent = label;
      show('done'); void fox.rejoice();
    };
    if (!accountsConfigured) { setText('[data-view="loading"] p', ''); return; }
    if (!code) { fail(); return; }
    // Keep the one-time code out of the address bar and history.
    history.replaceState(history.state, '', location.pathname);
    try {
      const service = await loadService();
      if (mode === 'resetPassword') {
        const email = await service.checkResetCode(code);
        setText('[data-reset-email]', email);
        $<HTMLInputElement>('[data-reset-username]')!.value = email;
        show('password');
        form('new-password', async ({ password }) => {
          await service.finishReset(code, password);
          done('Password saved', 'You can log in with it now.', '/sign-in', 'Log in');
        });
        return;
      }
      const recover = mode === 'recoverEmail';
      if (!recover && mode !== 'verifyEmail' && mode !== 'verifyAndChangeEmail') { fail(); return; }
      await service.checkCode(code);
      if (recover) {
        setText('[data-confirm-title]', 'Undo the email change');
        setText('[data-confirm-lede]', 'This puts your earlier email address back on your account.');
        setText('[data-apply]', 'Restore my email');
      }
      show('confirm');
      // A press, not a page load, so that email scanners cannot use up the link.
      $('[data-apply]')!.addEventListener('click', async () => {
        const status = $('[data-view="confirm"] [data-form-status]')!;
        status.textContent = '';
        try {
          const user = await service.applyCode(code);
          if (recover) done('Email restored', 'If you did not ask for the change, reset your password too.', '/reset-password', 'Reset password');
          else if (user) done('Email confirmed', 'Your account is ready.', '/account', 'Your account');
          else done('Email confirmed', 'Your account is ready. Log in to open it.', '/sign-in', 'Log in');
        } catch (err) { status.textContent = messageFor(err) ?? ''; }
      });
    } catch (err) { fail(err); }
  }

  switch (page.dataset.authPage) {
    case 'sign-in': case 'register': entryPages(); break;
    case 'reset-password': resetPage(); break;
    case 'account': accountPage(); break;
    case 'action': actionPage(); break;
  }
}

start();
document.addEventListener('astro:page-load', start);
