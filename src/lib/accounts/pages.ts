/** Behaviour for /sign-in, /register, /reset-password, /account and /auth/action. */
import { accountsConfigured } from './config';
import { messageFor } from './errors';
import { readNote, safeNext } from './reader';
import type { NeedsPassword, User } from './service';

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

  const chart = page.querySelector<SVGElement>('[data-chart]');
  const light = (n: number) => chart?.setAttribute('data-lit', String(n));

  const setText = (sel: string, text: string) => $$(sel).forEach((el) => { el.textContent = text; });
  const show = (view: string, focus = true) => {
    $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== view; });
    if (focus) $<HTMLElement>(`[data-view="${view}"] h1`)?.focus();
  };
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  const leave = (user: User) => location.assign(user.emailVerified ? next ?? '/account' : '/account');

  if (next) $$<HTMLAnchorElement>('[data-keep-next]').forEach((a) => { a.href += `?next=${encodeURIComponent(next)}`; });

  $$<HTMLButtonElement>('[data-reveal-password]').forEach((btn) => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.getAttribute('aria-controls')!) as HTMLInputElement;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(reveal));
    btn.firstChild!.textContent = reveal ? 'Hide' : 'Show';
  }));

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
  function form(name: string, run: (values: Record<string, string>, say: (text: string) => void) => Promise<void>, opts: { chart?: boolean; passwordOnly?: boolean } = {}) {
    const el = $<HTMLFormElement>(`[data-form="${name}"]`);
    if (!el) return;
    const inputs = $$<HTMLInputElement>('[data-field] input', el);
    const status = $('[data-form-status]', el)!;
    const submit = $<HTMLButtonElement>('[type="submit"]', el)!;
    const say = (text: string) => { status.textContent = text; };

    inputs.forEach((input) => {
      input.addEventListener('input', () => {
        if (input.hasAttribute('aria-invalid')) mark(input, problem(input));
        if (opts.chart) light(Math.floor((inputs.filter((i) => !problem(i)).length / inputs.length) * 2));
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
      if (bad) { bad.focus(); return; }
      if (!accountsConfigured) { say(OFF); return; }
      submit.setAttribute('aria-disabled', 'true');
      try {
        await run(Object.fromEntries(shown.map((i) => [i.name, i.name === 'password' ? i.value : i.value.trim()])), say);
      } catch (err) { say(messageFor(err, opts.passwordOnly) ?? ''); } finally { submit.removeAttribute('aria-disabled'); }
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
      try {
        if (!service) await warm();
        const user = await service!.signInWithGoogle();
        light(3);
        leave(user);
      } catch (err) {
        if (service && err instanceof service.NeedsPassword) askToLink(err);
        else status.textContent = messageFor(err) ?? '';
      } finally { btn.removeAttribute('aria-disabled'); }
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
      if (user && !gone.signal.aborted) leave(user);
    } catch { /* stay on the form */ }
  }

  function entryPages() {
    skipIfSignedIn();
    googleButton();
    form('sign-in', async ({ email, password }) => {
      const user = await (await loadService()).signIn(email, password);
      light(3);
      leave(user);
    }, { chart: true });
    form('register', async ({ name, email, password }) => {
      const { emailSent } = await (await loadService()).register(name, email, password);
      light(3);
      location.assign(emailSent ? '/account' : '/account?email=failed');
    }, { chart: true });
    form('link', async ({ password }) => {
      const user = await (await loadService()).linkGoogle(pending!, password);
      light(3);
      leave(user);
    }, { passwordOnly: true });
    $('[data-link-cancel]')?.addEventListener('click', () => { pending = null; show('form', false); $('[data-google]')?.focus(); });
  }

  function resetPage() {
    form('reset', async ({ email }) => {
      await (await loadService()).requestPasswordReset(email);
      setText('[data-sent-email]', email);
      light(3);
      show('sent');
    }, { chart: true });
  }

  async function accountPage() {
    if (!accountsConfigured) { setText('[data-view="loading"] p', ''); return; }
    const unavailable = (err: unknown) => { setText('[data-unavailable-text]', messageFor(err) ?? ''); show('unavailable'); };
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
      light(user.emailVerified ? 3 : 2);
      $('[data-delete-password]')!.hidden = !m.password;
      $('[data-delete-google]')!.hidden = m.password;
    };
    nameInput.value = user.displayName ?? '';
    if (new URLSearchParams(location.search).get('email') === 'failed') setText('[data-confirm-text]', 'Your account is ready, but we could not send the confirmation email. Please send it again.');
    render();
    show('account', false);

    // The email may have been confirmed since this session began, on this device or another.
    const check = async () => { await service.refresh(user); render(); };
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
    form('rename', async ({ name }, say) => { await service.rename(name); nameInput.value = user.displayName ?? name; say('Saved.'); });
    $('[data-account-signout]')!.addEventListener('click', () => service.signOut().catch(() => {}));

    const dialog = $<HTMLDialogElement>('[data-delete-dialog]')!;
    $('[data-delete-open]')!.addEventListener('click', () => dialog.showModal());
    $('[data-delete-cancel]')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => $<HTMLFormElement>('form', dialog)!.reset());
    form('delete', async ({ password }) => {
      stop(); // leave for the homepage, not the sign-in page
      await service.deleteAccount(password);
      location.replace('/');
    }, { passwordOnly: true });
  }

  async function actionPage() {
    const q = new URLSearchParams(location.search);
    const mode = q.get('mode');
    const code = q.get('oobCode') ?? '';
    const fail = (err?: unknown) => { setText('[data-problem-text]', (err ? messageFor(err) : null) ?? 'It may be incomplete. Open it again from the email, or ask for a new one.'); show('problem'); };
    const done = (title: string, text: string, href: string, label: string) => {
      setText('[data-done-title]', title); setText('[data-done-text]', text);
      const a = $<HTMLAnchorElement>('[data-done-link]')!; a.href = href; a.textContent = label;
      light(3); show('done');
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
        light(1); show('password');
        form('new-password', async ({ password }) => {
          await service.finishReset(code, password);
          done('Password saved', 'You can sign in with it now.', '/sign-in', 'Sign in');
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
      light(2); show('confirm');
      // A press, not a page load, so that email scanners cannot use up the link.
      $('[data-apply]')!.addEventListener('click', async () => {
        const status = $('[data-view="confirm"] [data-form-status]')!;
        status.textContent = '';
        try {
          const user = await service.applyCode(code);
          if (recover) done('Email restored', 'If you did not ask for the change, reset your password too.', '/reset-password', 'Reset password');
          else if (user) done('Email confirmed', 'Your account is ready.', '/account', 'Your account');
          else done('Email confirmed', 'Your account is ready. Sign in to open it.', '/sign-in', 'Sign in');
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
