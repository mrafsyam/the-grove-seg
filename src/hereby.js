// Who else is in The Grove: the small button that counts them, and the list behind it, from where you can go to somebody or start a game of tag.
export function makePlayers($, online, { letGo, mates }) {
  const box = $('#players'), list = $('#playerlist'), tag = $('#playertag'), here = $('#here'); let listed = '';
  const close = () => { box.hidden = true; document.activeElement?.blur?.(); };
  const show = () => {
    const { state } = online, on = state === 'on', who = on ? [...online.people.values()] : [], n = who.length + 1, key = `${state} ${who.map(p => p.id + p.name)}`; $('#playersnote').textContent = !on ? 'The connection is lost. Trying again…' : n === 1 ? 'Nobody else is here at the moment.' : '';
    if (key !== listed) { listed = key; list.replaceChildren(...who.map(p => { const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'); s.textContent = p.name; b.type = 'button'; b.textContent = 'Go to'; b.setAttribute('aria-label', `Go to ${p.name}`); b.addEventListener('click', () => { close(); mates.goTo(p); }); li.append(s, b); return li; })); }
    tag.hidden = n < 2; tag.textContent = mates.tag ? 'Stop tag' : 'Play tag'; here.hidden = state === 'off'; here.classList.toggle('bad', !on); const t = on ? n === 1 ? 'Only you' : `${n} players` : ['again', 'joining'].includes(state) ? 'Connecting…' : 'Playing alone'; if (here.lastElementChild.textContent !== t) here.lastElementChild.textContent = t;
  };
  here.addEventListener('click', () => { here.blur(); letGo(); show(); box.hidden = false; $('#playersclose').focus(); }); $('#playersclose').addEventListener('click', close); tag.addEventListener('click', () => { online.tag(!mates.tag); close(); }); box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
  return { show, close, get isOpen() { return !box.hidden; } };
}
