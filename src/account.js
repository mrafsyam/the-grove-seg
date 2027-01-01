// Your username: choosing one that nobody else has, the password that goes with it, and coming back with both on another device.
import { check } from './username.js';

const WHY = { taken: 'Somebody already has this name. Try another one.', bad: 'This name cannot be used. Try another one.', wrong: 'This username and password do not go together. Check both.', often: 'Too many tries. Wait a few minutes and try again.', away: 'The game server does not answer. Check your connection and try again.', refused: 'The game server did not allow this. Reload the page and try again.' };
// server: accountsAt(...); enter(account): called with { name, key, left, who } when the player may come in; alone(): they play without the others
export function makeAccount($, server, { enter, alone }) {
  const box = $('#account'), form = box.querySelector('form'), title = $('#accounttitle'), lead = $('#accountlead'), name = $('#username'), code = $('#usercode'), note = $('#accountnote'), go = $('#accountgo'), other = $('#accountother'), none = $('#accountalone'), copy = $('#accountcopy'), quit = $('#accountclose'); let step = 'name', made = null, busy = false, timer = 0, turn = 0, back = null;
  const say = (text, how = '') => { note.textContent = text; note.className = how; name.setAttribute('aria-invalid', how === 'bad' && step === 'name'); }, work = on => { busy = on; go.disabled = on; form.setAttribute('aria-busy', on); };
  const turnTo = s => {
    step = s; clearTimeout(timer); turn++; const save = s === 'save'; $('#askname').hidden = save; $('#askcode').hidden = s !== 'enter'; $('#savethis').hidden = !save; other.hidden = save; quit.hidden = save; none.hidden = true; say(''); work(false);
    title.textContent = { name: 'Choose your username', enter: 'Welcome back', save: 'Save these now' }[s]; lead.textContent = { name: 'Other players see it above your head. 2 to 20 characters.', enter: 'Type your username and its 6-digit password.', save: 'You need both to play on another device. The password is shown only this once.' }[s];
    go.textContent = { name: 'Continue', enter: 'Start', save: 'I saved both, start' }[s]; other.textContent = s === 'enter' ? 'Choose a new username' : 'I already have a username'; if (save) { $('#savedname').textContent = made.name; $('#savedcode').textContent = made.code.replace(/(...)/, '$1 '); copy.textContent = 'Copy both'; go.focus(); } else { name.autocomplete = s === 'enter' ? 'username' : 'off'; (s === 'enter' && name.value ? code : name).focus(); }
  };
  name.addEventListener('input', () => { // while you type: may it be this one?
    clearTimeout(timer); const mine = ++turn; if (step !== 'name') return say(''); const q = check(name.value); if (!q.name) return say(q.why, q.why && [...name.value.trim()].length > 1 ? 'bad' : ''); say('Checking…'); timer = setTimeout(async () => { const r = await server.free(q.name); if (mine !== turn || step !== 'name') return; r.ok ? say(`${r.name} is free.`, 'good') : r.why === 'away' || r.why === 'often' ? say('') : say(WHY[r.why] ?? WHY.bad, 'bad'); }, 350);
  });
  code.addEventListener('input', () => { const v = code.value.replace(/\D/g, '').slice(0, 6); if (v !== code.value) code.value = v; say(''); });
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return; if (step === 'save') { close(); return enter(made); } clearTimeout(timer); turn++; const q = check(name.value); if (!q.name) { say(q.why || 'Type a username first.', 'bad'); return name.focus(); } if (step === 'enter' && code.value.length !== 6) { say('The password has 6 digits.', 'bad'); return code.focus(); }
    work(true); say(step === 'name' ? 'Saving your username…' : 'Checking…'); const at = step, r = at === 'name' ? await server.register(q.name) : await server.enter(q.name, code.value); work(false); if (!r.ok) { say(WHY[r.why] ?? WHY.away, 'bad'); none.hidden = r.why !== 'away'; return (at === 'enter' && r.why === 'wrong' ? code : name).focus(); }
    if (at === 'name') { made = { name: r.name, key: r.key, left: r.left, who: r.who, code: r.code }; back?.(made); turnTo('save'); } else { close(); enter({ name: r.name, key: r.key, left: r.left, who: r.who }, true); }
  });
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(`The Grove\nUsername: ${made.name}\nPassword: ${made.code}`); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy. Write them down.'; } });
  const close = () => { box.hidden = true; code.value = ''; }; other.addEventListener('click', () => turnTo(step === 'enter' ? 'name' : 'enter')); quit.addEventListener('click', close); none.addEventListener('click', () => { close(); alone(); }); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && step !== 'save' && !busy) close(); });
  // kept(account): called as soon as the name is registered, before the player has pressed on, so that a closed page does not lose it
  return { open(s = 'name', why) { box.hidden = false; turnTo(s); if (why) say(why, 'bad'); }, close, get isOpen() { return !box.hidden; }, set kept(f) { back = f; } };
}
