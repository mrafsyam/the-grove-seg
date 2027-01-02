// The note with the rules of the game. It shows once each time somebody opens the game, when they come in.
export function makeRules($, { letGo }) {
  const box = $('#rules'); let seen = false; const close = () => { box.hidden = true; document.activeElement?.blur?.(); };
  for (const b of [$('#rulesx'), $('#rulesclose')]) b.addEventListener('click', close); box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
  return { close, skip() { seen = true; }, get isOpen() { return !box.hidden; }, show() { if (seen) return; seen = true; letGo(); box.hidden = false; $('#rulesclose').focus({ preventScroll: true }); } };
}
