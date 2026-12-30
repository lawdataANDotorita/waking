const $ = id => document.getElementById(id);
const LEAF = '<svg viewBox="0 0 17 24"><path d="M8.5 0C15 7 16 15 8.5 24 1 15 2 7 8.5 0Z"/></svg>';
const ICON = {
  on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zM16.5 9a4.5 4.5 0 010 6M19 6.5a8 8 0 010 11"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zM17 9.5l5 5M22 9.5l-5 5"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
};
const WHY = { burst: 'Firing too fast', tracking: 'Following her', stray: 'Out of formation', alone: 'Nowhere to hide' };

export class UI {
  constructor() { this.shown = {}; this.look = 0; $('pause').innerHTML = ICON.pause; this.lid(0); }
  set(id, v, html) { if (this.shown[id] === v) return false; this.shown[id] = v; if (html) $(id).innerHTML = html(v); else $(id).textContent = v; return true; }
  muted(m) { $('mute').innerHTML = m ? ICON.off : ICON.on; }
  hud(on) { $('hud').hidden = !on; }
  dim(on) { $('hud').classList.toggle('dim', on); document.documentElement.classList.toggle('menu', on); }
  lid(o) {
    o = Math.round(o * 40) / 40; if (this.lidNow === o) return; this.lidNow = o;
    const y1 = 46 - o * 62, y2 = 66 - (1 - o) * 0, top = `M264 40 Q320 ${y1 + (1 - o) * 20} 376 40`, bot = `M264 40 Q320 ${y2 + o * 16} 376 40`;
    $('lidtop').setAttribute('d', top); $('lidbot').setAttribute('d', bot); $('lidpath').setAttribute('d', top + ` Q320 ${y2 + o * 16} 264 40Z`);
  }
  frame(w, view, levels, at) {
    const r = w.run;
    this.set('score', r.score.toLocaleString('en'));
    this.set('lvl', `Level ${r.level + 1} of ${levels}, ${w.cfg.gift.toLowerCase()}${r.loop ? `, night ${r.loop + 1}` : ''}`);
    this.set('hull', Math.max(0, w.player.hp) + '/' + Math.max(5, w.player.hp), v => { const [a, b] = v.split('/').map(Number); return Array.from({ length: b }, (_, i) => (i < a ? LEAF : LEAF.replace('<svg', '<svg class="off"'))).join(''); });
    this.set('wakes', r.charges ? (r.charges > 1 ? `${r.charges} gods to wake` : '1 god to wake') : '');
    const hp = (w.boss.hp / w.boss.maxHp).toFixed(3); if (this.shown.hp !== hp) { this.shown.hp = hp; $('hpbar').style.cssText = `transform-origin:320px 37px;transform:scaleX(${0.18 + hp * 0.82});opacity:${+hp ? 1 : 0}`; }
    this.lid(w.discovered ? 1 : view.susp * 0.95);
    $('boss').classList.toggle('found', w.discovered);
    const lx = Math.max(-1, Math.min(1, (w.player.x - w.boss.x) / 10)) * 16; if (Math.abs(lx - this.look) > 0.5) { this.look = lx; $('iris').setAttribute('transform', `translate(${lx.toFixed(1)} -3)`); }
    const why = !w.discovered && w.suspicion.reason && w.suspicion.reasonAge < 1.2 && w.suspicion.value > 0.03 ? WHY[w.suspicion.reason] : null;
    if (why) this.set('why', why); $('why').classList.toggle('on', !!why);
    if (why) { const e = $('why'), half = e.offsetWidth / 2 + 8; e.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, at[0]))}px, ${at[1]}px) translate(-50%, 0)`; }
    $('bwake').hidden = !w.touching;
  }
  hint(text, secs = 4.5) { clearTimeout(this.ht); const h = $('hint'); if (!text) { h.classList.remove('on'); return; } h.textContent = text; h.classList.add('on'); this.ht = setTimeout(() => h.classList.remove('on'), secs * 1000); }
  shout(text) { const s = $('shout'); s.textContent = text; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
  screen(html, actions = {}, cls = '') {
    const s = $('screen'); if (!html) { s.classList.remove('on'); s.inert = true; this.actions = null; return; }
    s.className = cls; s.innerHTML = `<div>${html}</div>`; s.inert = false; s.classList.add('on'); this.actions = actions;
    for (const b of s.querySelectorAll('[data-do]')) b.addEventListener('click', () => actions[b.dataset.do]());
    s.querySelector('.go')?.focus({ preventScroll: true });
    s.scrollTop = 0;
  }
  touchMode() { $('touch').hidden = false; }
}
export const tally = rows => `<dl class="tally">${rows.map(([a, b, sum]) => `<dt${sum ? ' class="sum"' : ''}>${a}</dt><dd${sum ? ' class="sum"' : ''}>${typeof b === 'number' ? b.toLocaleString('en') : b}</dd>`).join('')}</dl>`;
