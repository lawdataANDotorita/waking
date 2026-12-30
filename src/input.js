const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'fire', KeyE: 'wake', Enter: 'enter' };

export class Input {
  constructor(handlers) {
    this.k = {}; this.stick = { x: 0, y: 0, id: null }; this.fireTouch = false; this.wakeEdge = false; this.touch = false;
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM') return handlers.mute();
      if (e.code === 'KeyP' || e.code === 'Escape') return handlers.pause();
      const a = MAP[e.code]; if (!a) return;
      const onButton = document.activeElement?.tagName === 'BUTTON' && (a === 'fire' || a === 'enter');
      if (onButton && e.repeat) e.preventDefault(); // a held trigger must not press the next screen's button
      if (!onButton) { if (a !== 'enter') e.preventDefault(); if ((a === 'fire' || a === 'enter') && !e.repeat) handlers.confirm(); }
      if (a === 'wake' && !e.repeat) this.wakeEdge = true;
      this.k[a] = true;
    });
    addEventListener('keyup', e => { const a = MAP[e.code]; if (a) this.k[a] = false; });
    addEventListener('blur', () => { this.k = {}; });

    const $ = id => document.getElementById(id), stick = $('stick'), nub = stick.firstElementChild, fire = $('bfire'), home = [stick.style.left, stick.style.bottom];
    const seen = () => { if (!this.touch) { this.touch = true; document.documentElement.classList.add('touch'); handlers.touch(); } };
    if (matchMedia('(pointer: coarse)').matches) setTimeout(seen);
    // The stick appears under the thumb anywhere on the left side.
    $('c').addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return; seen();
      if (e.clientX > innerWidth * 0.6 || this.stick.id !== null) return;
      this.stick.id = e.pointerId; this.ox = e.clientX; this.oy = e.clientY;
      const r = stick.offsetWidth / 2; stick.style.left = e.clientX - r + 'px'; stick.style.bottom = innerHeight - e.clientY - r + 'px';
    });
    addEventListener('pointermove', e => {
      if (e.pointerId !== this.stick.id) return; const R = 44; let x = (e.clientX - this.ox) / R, y = (e.clientY - this.oy) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      this.stick.x = Math.abs(x) < 0.15 ? 0 : x; this.stick.y = Math.abs(y) < 0.15 ? 0 : -y; nub.style.transform = `translate(${x * 32}px,${y * 32}px)`;
    });
    const up = e => { if (e.pointerId === this.stick.id) { this.stick.id = null; this.stick.x = this.stick.y = 0; nub.style.transform = ''; [stick.style.left, stick.style.bottom] = home; } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    fire.addEventListener('pointerdown', e => { e.preventDefault(); fire.setPointerCapture(e.pointerId); this.fireTouch = true; fire.classList.add('down'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(n, () => { this.fireTouch = false; fire.classList.remove('down'); });
    $('bwake').addEventListener('pointerdown', e => { e.preventDefault(); this.wakeEdge = true; });
    document.addEventListener('contextmenu', e => e.preventDefault());
  }
  clear() { this.k = {}; this.fireTouch = false; this.wakeEdge = false; }
  read() {
    const k = this.k, o = { x: (k.r ? 1 : 0) - (k.l ? 1 : 0) + this.stick.x, y: (k.u ? 1 : 0) - (k.d ? 1 : 0) + this.stick.y, fire: !!k.fire || this.fireTouch, wake: this.wakeEdge };
    this.wakeEdge = false; return o;
  }
}
