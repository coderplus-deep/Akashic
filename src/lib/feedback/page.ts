/** Behaviour for /feedback. Without this script the form still posts to Web3Forms, which shows its own thank-you page. */
import { feedbackKey } from './config';
import { moodOf } from '../fox/alive';
import { LONGEST, problemsIn, toSubmission, type Letter } from './letter';
import { fly } from './plane';

const FAILED = 'Your feedback was not sent. It is still here, so you can try again.';
const OFFLINE = 'The connection failed before your feedback was confirmed as sent. It is still here, so check your connection and try again.';
const BUSY = 'Too many messages have been sent just now. Yours is still here, so wait a few minutes and try again.';

/** Long enough to see the button working, even when the answer is instant. */
const SHORTEST = 700;

function start() {
  const page = document.querySelector<HTMLElement>('[data-feedback]');
  const form = page?.querySelector<HTMLFormElement>('form');
  if (!page || !form || page.dataset.bound) return;
  page.dataset.bound = '1';
  form.noValidate = true;

  const message = form.querySelector<HTMLTextAreaElement>('[name="message"]')!;
  const name = form.querySelector<HTMLInputElement>('[name="name"]')!;
  const email = form.querySelector<HTMLInputElement>('[name="email"]')!;
  const trap = form.querySelector<HTMLInputElement>('[name="botcheck"]')!;
  const status = form.querySelector<HTMLElement>('[data-form-status]')!;
  const count = form.querySelector<HTMLElement>('[data-count]')!;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const written = page.querySelector<HTMLElement>('[data-view="write"]')!;
  const sent = page.querySelector<HTMLElement>('[data-view="sent"]')!;
  const label = button.querySelector<HTMLElement>('[data-label]')!;
  const idle = label.textContent;
  const rory = page.querySelector('[data-fox]');
  let sending = false;

  const mark = (input: HTMLElement, text = '') => {
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    input.closest('[data-field]')!.querySelector('[data-error]')!.textContent = text;
  };
  const read = (): Letter => {
    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) ?? '');
    return { topic: get('topic'), message: get('message'), name: get('name'), email: get('email') };
  };
  const busy = (on: boolean) => {
    sending = on;
    label.textContent = on ? 'Sending' : idle;
    button.toggleAttribute('data-sending', on);
    if (on) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
  };
  /** Says how much room is left, only once it starts to matter. */
  const measure = () => {
    const left = LONGEST - message.value.length;
    count.textContent = left <= 500 ? `${left} characters left` : '';
  };

  message.addEventListener('input', () => { measure(); if (message.value.trim()) mark(message); });
  name.addEventListener('input', () => { if (name.value.trim()) mark(name); });
  email.addEventListener('input', () => { if (!problemsIn(read()).email) mark(email); });
  measure();

  // RORY leans in while the reader types, and sits back once they pause.
  let pause: ReturnType<typeof setTimeout> | undefined;
  form.addEventListener('input', () => {
    if (!rory) return;
    clearTimeout(pause);
    moodOf(rory, 'attend');
    pause = setTimeout(() => moodOf(rory, 'listen'), 1400);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const letter = read(), wrong = problemsIn(letter);
    mark(message, wrong.message);
    mark(name, wrong.name);
    mark(email, wrong.email);
    status.textContent = '';
    if (wrong.message) return message.focus();
    if (wrong.name) return name.focus();
    if (wrong.email) return email.focus();
    if (!feedbackKey) { status.textContent = 'The form is not switched on yet, so nothing was sent.'; return; }

    busy(true);
    try {
      const [res] = await Promise.all([fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...toSubmission(letter, feedbackKey), ...(trap.checked && { botcheck: true }) }),
        signal: AbortSignal.timeout(20_000),
      }), new Promise((done) => setTimeout(done, SHORTEST))]);
      const answer = await res.json().catch(() => null);
      if (res.ok && answer?.success) {
        form.reset();
        measure();
        written.hidden = true;
        sent.hidden = false;
        window.scrollTo({ top: 0, behavior: 'instant' });
        sent.querySelector<HTMLElement>('h1')!.focus({ preventScroll: true });
        fly(sent.querySelector<SVGSVGElement>('[data-plane]')!);
      } else {
        status.textContent = res.status === 429 ? BUSY : FAILED;
      }
    } catch {
      status.textContent = OFFLINE;
    } finally {
      busy(false);
    }
  });

  page.querySelector('[data-again]')!.addEventListener('click', () => {
    sent.hidden = true;
    written.hidden = false;
    message.focus();
  });
}

document.addEventListener('astro:page-load', start);
