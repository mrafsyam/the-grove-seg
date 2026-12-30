// The "Play together" panel: your name, the room, and the link that brings friends into it.
import { newRoom, roomOf } from './friends.js';
import { tidy } from './catnames.js';

export const linkTo = (room, href = location.href) => { const u = new URL(href); u.search = ''; u.hash = ''; u.searchParams.set('room', room); return u.href; };
const SAY = { joining: 'Connecting…', again: 'Connection lost. Trying again…', full: 'This room is full. Ask your friend for another link.', refused: 'The server did not let you in. Reload the page and try again.' };
// online: see online.js; saved, save: what this device remembers; play(): start in The Grove
export function makeTogether($, online, { saved, save, play, letGo }) {
  const box = $('#together'), form = box.querySelector('form'), name = $('#myname'), note = $('#roomnote'), go = $('#roomgo'), link = $('#roomlink'), copy = $('#roomcopy'), quit = $('#roomquit'), here = $('#here'); let invited = roomOf(new URLSearchParams(location.search).get('room')), playing = () => false; name.value = saved.name ?? '';
  const show = () => {
    const { state } = online, inside = state === 'on' || state === 'again', n = online.people.size + 1; $('#roomtitle').textContent = inside ? 'You are in a room' : invited ? 'Join your friend' : 'Play together'; form.classList.toggle('inside', inside); for (const e of box.querySelectorAll('.in')) e.hidden = !inside; for (const e of box.querySelectorAll('.out')) e.hidden = inside;
    if (inside) link.value = linkTo(online.room); go.disabled = state === 'joining'; go.textContent = inside ? playing() ? 'Keep playing' : 'Start playing' : invited ? 'Join' : 'Create a room';
    note.classList.toggle('bad', ['full', 'refused', 'again'].includes(state)); note.textContent = SAY[state] ?? (inside ? n > 1 ? `Here now: you, ${[...online.people.values()].map(p => p.name).join(', ')}` : 'Send this link to your friends. Only people with the link can join.' : 'Use a nickname. Your friends will see it above your head.');
    here.hidden = state === 'off'; here.classList.toggle('bad', state !== 'on'); const t = state === 'on' ? n === 1 ? 'Only you' : `${n} here` : state === 'full' || state === 'refused' ? 'Not joined' : 'Connecting…'; if (here.lastElementChild.textContent !== t) here.lastElementChild.textContent = t; $('#friends').textContent = inside ? `Playing together (${n})` : 'Play together';
  };
  const close = () => { box.hidden = true; document.activeElement?.blur?.(); }, open = () => { letGo(); show(); box.hidden = false; if (online.state === 'on') copy.focus(); else name.focus(); };
  form.addEventListener('submit', e => { e.preventDefault(); if (online.state === 'on' || online.state === 'again') { close(); if (!playing()) play(); return; } const as = tidy(name.value); if (!as) { note.textContent = 'Type a name first.'; note.classList.add('bad'); return name.focus(); } name.value = as; save({ name: as }); online.join(invited ?? newRoom(), as); });
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(link.value); copy.textContent = 'Copied'; } catch { link.focus(); link.select(); copy.textContent = 'Press Ctrl+C'; } setTimeout(() => { copy.textContent = 'Copy link'; }, 1800); });
  quit.addEventListener('click', () => { online.leave(); invited = null; history.replaceState(null, '', location.pathname); show(); }); $('#roomno').addEventListener('click', close); box.addEventListener('pointerdown', e => { if (e.target === box) close(); }); here.addEventListener('click', () => { here.blur(); open(); }); $('#friends').addEventListener('click', open); $('#friends').hidden = false; show();
  return { show, open, close, get isOpen() { return !box.hidden; }, get invited() { return invited; }, set playing(f) { playing = f; } };
}
