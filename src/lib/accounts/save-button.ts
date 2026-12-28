/** The Save button on essay pages. Firebase loads only when a logged-in reader presses it. */
import { messageFor } from './errors';
import { readNote } from './reader';
import { askToSave, readSaved } from './saved';

function setup() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-save]')];
  if (!buttons.length || buttons[0].dataset.bound) return;
  const id = buttons[0].dataset.save!;
  const boxes = buttons.map((b) => b.closest<HTMLElement>('[data-save-box]')!);
  const all = (sel: string) => boxes.flatMap((box) => [...box.querySelectorAll<HTMLElement>(sel)]);

  let wanted = readSaved().includes(id);
  let working = false;
  const render = () => buttons.forEach((b) => b.toggleAttribute('data-saved', wanted));
  const say = (text: string) => all('[data-save-status]').forEach((el) => { el.textContent = text; });

  // Came back from the login page without logging in: forget the wish.
  if (!readNote()) askToSave(null);
  render();

  async function settle() {
    if (working) return; // the loop below picks up the newest choice
    working = true;
    let done = !wanted;
    all('[data-save-guard]').forEach((el) => { el.hidden = false; });
    try {
      const service = await import('./service');
      while (done !== wanted) {
        const next = wanted;
        const outcome = await service.setSaved(id, next);
        if (outcome !== 'ok') { leave(outcome); return; }
        done = next;
      }
    } catch (err) {
      wanted = done;
      render();
      say(messageFor(err) ?? '');
    } finally {
      working = false;
      follow(); // the reader may have logged out while this was on its way
    }
  }

  function leave(why: 'signed-out' | 'unconfirmed') {
    askToSave(id);
    location.assign(why === 'unconfirmed' ? '/account' : `/sign-in?next=${encodeURIComponent(location.pathname)}`);
  }

  buttons.forEach((b) => {
    b.dataset.bound = '1';
    b.addEventListener('click', () => {
      say('');
      const note = readNote();
      if (!note) { leave('signed-out'); return; }
      wanted = !wanted;
      b.toggleAttribute('data-pressed', wanted);
      render();
      void settle();
    });
  });

  const follow = () => { if (!working) { wanted = readSaved().includes(id); render(); } };
  const elsewhere = (e: StorageEvent) => { if (e.key === 'akashic:saved' || e.key === null) follow(); };
  document.addEventListener('akashic:saved', follow);
  addEventListener('storage', elsewhere);
  document.addEventListener('astro:before-swap', () => {
    document.removeEventListener('akashic:saved', follow);
    removeEventListener('storage', elsewhere);
  }, { once: true });
}

setup();
document.addEventListener('astro:page-load', setup);
