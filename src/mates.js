// What you and the other players do to each other: chat, shooting, tag, high fives, going to a friend. The server decides who is hit and who is "it".
import { headingOf } from './geo.js';

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function results(list, name) { if (!list.length) return ''; const most = list.at(-1), best = list.filter(q => q[1] === list[0][1]).map(q => name(q[0])); return list.length > 1 && most[1] > list[0][1] ? `${best.join(' and ')} ${best.length > 1 || best[0] === 'You' ? 'win' : 'wins'}! ${name(most[0])} ${name(most[0]) === 'You' ? 'were' : 'was'} "it" the longest: ${most[1]} seconds.` : 'Tag is over. It is a draw.'; }

// game: { get you, get tall, toast, sound, blaster, laser, stop() when you are hit, place(at) }
export function makeMates($, online, others, game) {
  const now = () => performance.now(), me = { stunned: 0, safe: 0 }, box = $('#talk'), log = $('#talklog'), line = $('#talkline'), chip = $('#tagchip'), state = $('#zapped'); let tag = null, shown = '';
  const of = i => i === online.id ? 'You' : online.people.get(i)?.name ?? 'Somebody', loud = (n, far) => Math.max(0, 1 - Math.hypot(n.x - game.you.x, n.z - game.you.z) / far), says = (n, say, o) => { if (n) n.act = { t: 0, len: Math.min(7, 2.4 + say.length * 0.06), say, told: true, ...o }; };
  const write = (who, text) => { const p = document.createElement('p'), b = document.createElement('b'); if (who) { b.textContent = who + ' '; p.append(b); } else p.className = 'note'; p.append(text); log.append(p); while (log.children.length > 6) log.firstChild.remove(); setTimeout(() => p.classList.add('old'), 14000); setTimeout(() => p.remove(), 15000); };
  const left = q => Math.max(0, (q.stunned - now()) / 1000), guard = q => left(q) ? 0 : Math.max(0, (q.safe - now()) / 1000);
  const on = {
    say(p, text) { p.track.act = null; says(p.track, text); write(p.name, text); game.sound.tone([880, 1175], 0.05, 'sine', 0.05); },
    said(m) { if (m.why) return write('', m.why === 'link' ? 'Links are not allowed in the chat.' : 'Slow down a little.'); says(game.you, m.text); write('You', m.text); if (!m.n) write('', 'Nobody is close enough to hear you.'); },
    shot(p, from, to) { const [a, b] = [from, to].map(([x, y, z]) => ({ x, y, z })); if (Math.hypot(a.x - game.you.x, a.z - game.you.z) > 120) return; const tone = game.laser.spend(p?.model); game.blaster.show(a, { ...b, wall: true }, tone); game.laser.flash(a, 0.35, 0.1, tone); const k = loud(a, 70); if (k) game.sound.tone([1500, 700], 0.05, 'sawtooth', 0.07 * k); },
    hit(p, by, m) { if (!p) { me.stunned = now() + m.stun * 1000; me.safe = me.stunned + m.safe * 1000; game.stop(); game.sound.crackle(1); game.toast(by ? `${by.name} got you!` : 'You are hit!', 2200); } else { if (by === null) game.toast(`You got ${p.name}!`, 1800); if (p.at) game.sound.crackle(loud(p.at, 60)); } },
    five(a, b) { const ns = [a, b].map(p => p ? p.track : game.you), at = [a, b].map(p => p ? p.at : game.you); for (const n of ns) says(n, '🙌', { wave: true, high: true, len: 2.4 }); if (at[0] && at[1]) game.laser.flash({ x: (at[0].x + at[1].x) / 2, y: at[0].y + 1.5, z: (at[0].z + at[1].z) / 2 }, 0.5, 0.25); if (!a || !b) { game.sound.chime(true); game.toast(`High five with ${(a ?? b).name}!`, 1800); } },
    tag(m) { const was = tag?.it; tag = m && { it: m.it, ends: now() + m.left * 1000 }; if (tag && was !== tag.it) { const you = tag.it === online.id; game.sound.tone(you ? [330, 262] : [660, 880], 0.18, 'triangle', 0.16); game.toast(you ? 'You are "it"! Touch somebody.' : `${of(tag.it)} is "it"${was === online.id ? '. Run!' : '!'}`, 2400); } game.changed(); },
    tagend(m) { tag = null; const text = m.why === 'alone' ? 'Tag needs at least two players in The Grove.' : m.why === 'stopped' ? 'Tag was stopped.' : results(m.list, of); game.toast(text, 6000); write('', text); if (!m.why) game.sound.chime(true); game.changed(); },
  };
  const close = () => { line.blur(); line.value = ''; box.classList.remove('on'); }, open = () => { if (online.state !== 'on') return; game.letGo(); box.classList.add('on'); line.focus(); };
  box.addEventListener('submit', e => { e.preventDefault(); const t = line.value.trim(); if (t) online.say(t); close(); }); line.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); }); line.addEventListener('keyup', e => e.stopPropagation()); line.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== line) box.classList.remove('on'); }, 150));
  return {
    on, open, get typing() { return document.activeElement === line; }, get frozen() { return left(me) > 0; }, get tag() { return tag; }, forget() { me.stunned = me.safe = 0; tag = null; log.textContent = ''; },
    isIt: p => tag?.it === p.id, label: p => `${tag?.it === p.id ? '"It": ' : ''}${p.name}${left(p) ? `, stunned ${Math.ceil(left(p))}` : guard(p) ? `, protected ${Math.ceil(guard(p))}` : ''}`,
    // whom you can shoot: shots go through whoever is protected
    targets: () => others.shown.filter(q => !guard(q.p)).map(q => ({ n: q.n, tall: q.tall, label: q.p.name, name: '', wild: true, mate: q.p, shown: () => !!q.p.model?.root.visible })),
    shot(from, end, t, npc) { online.shot([from.x, from.y, from.z], [end.x, end.y, end.z], t?.mate?.id, npc); }, wave() { online.wave(); },
    // Before the others are drawn
    step(playing) {
      const s = game.you, { asleep } = game.blaster; s.stun = left(me); if (s.stun) asleep.set(s, { n: s, tall: game.tall, wild: true }); for (const p of online.people.values()) { p.zap = left(p); if (p.at) { p.at.stun = p.zap; if (p.zap && p.model) asleep.set(p.at, { n: p.at, tall: 1.6, wild: true, shown: () => !!p.model?.root.visible }); else asleep.delete(p.at); } }
      const g = guard(me), text = s.stun ? `Stunned ${Math.ceil(s.stun)}` : g ? `Protected ${Math.ceil(g)}` : ''; state.hidden = !playing || !text; if (state.textContent !== text) state.textContent = text; state.classList.toggle('safe', !s.stun);
      const t = tag ? `${tag.it === online.id ? 'You are "it"' : of(tag.it) + ' is "it"'}  ${clock(Math.max(0, tag.ends - now()) / 1000)}` : ''; if (t !== shown) { shown = t; chip.hidden = !t; chip.textContent = t; chip.classList.toggle('me', tag?.it === online.id); } box.hidden = online.state !== 'on' || !playing;
    },
    goTo(p) { if (!p.at || !p.here) return game.toast(`${p.name} is in the menu`, 1600); if (left(me)) return game.toast('You are stunned', 1200); const { x, z, h } = p.at; game.place({ x: x - Math.sin(h) * 3, z: z + Math.cos(h) * 3, h: headingOf(Math.sin(h), -Math.cos(h)) }); game.toast(`You are with ${p.name}`, 1600); },
  };
}
