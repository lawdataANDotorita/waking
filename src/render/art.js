// The cast, drawn in code in the manner of Indian leather shadow puppets: flat jewel colours lit from
// behind, dark contour, gold ornament and rows of punched holes that let the lamp through.
// Coordinates: 100 units = 1 world unit, y down, origin = the part's pivot.
const INK = '#26060f', GOLD = '#ffc23d', GOLD2 = '#e07a10', HOLE = '#fff3c4';
const P = d => new Path2D(d);

class Pen {
  constructor(g) { this.g = g; g.lineJoin = g.lineCap = 'round'; }
  rad(x, y, r, a, b) { const k = this.g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, a); k.addColorStop(1, b); return k; }
  lin(x0, y0, x1, y1, ...c) { const k = this.g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => k.addColorStop(i / (c.length - 1), v)); return k; }
  fill(d, f, lw = 2.6, ink = INK) { const p = typeof d === 'string' ? P(d) : d; this.g.fillStyle = f; this.g.fill(p); if (lw) { this.g.strokeStyle = ink; this.g.lineWidth = lw; this.g.stroke(p); } return this; }
  line(d, c = GOLD, lw = 2) { this.g.strokeStyle = c; this.g.lineWidth = lw; this.g.stroke(P(d)); return this; }
  // a gold strap: dark edge under a bright line
  strap(d, w = 4, c = GOLD) { return this.line(d, INK, w + 3).line(d, c, w); }
  oval(x, y, rx, ry, f, lw = 2.6, rot = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return this.fill(p, f, lw); }
  dot(x, y, r, c = HOLE) { this.g.fillStyle = c; this.g.beginPath(); this.g.arc(x, y, r, 0, 7); this.g.fill(); return this; }
  dots(x0, y0, x1, y1, n, r = 1.4, c, sag = 0) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; this.dot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t), r, c); } return this; }
  ringDots(x, y, r, n, s = 1.4, c, a0 = 0, a1 = Math.PI * 2) { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; this.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, s, c); } return this; }
  at(x, y, rot, f, sx = 1, sy = sx) { this.g.save(); this.g.translate(x, y); this.g.rotate(rot); this.g.scale(sx, sy); f(this); this.g.restore(); return this; }
  both(f) { f(this, 1); this.g.save(); this.g.scale(-1, 1); f(this, -1); this.g.restore(); return this; }
  // garland of marigolds along a sagging line
  garland(x0, y0, x1, y1, sag, n, r = 4) { for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); this.oval(x, y, r, r, i % 3 ? '#ff9a14' : '#ffe04a', 1.2, 0); this.dot(x, y, r * 0.35, '#c2410a'); } return this; }
  petal(x, y, rot, l, w, a, b, lw = 2) { return this.at(x, y, rot, p => p.fill(`M0 0 C${-w} ${-l * 0.3} ${-w * 0.9} ${-l * 0.75} 0 ${-l} C${w * 0.9} ${-l * 0.75} ${w} ${-l * 0.3} 0 0Z`, p.lin(0, 0, 0, -l, a, b), lw)); }
}

function canvas([x0, y0, x1, y1], scale, draw) {
  const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * scale); c.height = Math.ceil((y1 - y0) * scale);
  const g = c.getContext('2d'); g.scale(scale, scale); g.translate(-x0, -y0); draw(new Pen(g)); return { canvas: c, box: [x0, y0, x1, y1] };
}

// ---- eyes for the small figures ----
function eye(p, x, y, w, open, iris = '#5a2408') {
  p.at(x, y, 0, () => {
    if (open) {
      p.fill(`M${-w} 1 C${-w * 0.5} ${-w * 0.85} ${w * 0.5} ${-w * 0.85} ${w} -1 C${w * 0.5} ${w * 0.75} ${-w * 0.5} ${w * 0.75} ${-w} 1Z`, '#fffbe8', 2.6);
      p.dot(0, 0, w * 0.46, iris).dot(0, 0, w * 0.24, '#0a0204').dot(-w * 0.16, -w * 0.18, w * 0.13, '#fff');
    } else {
      p.line(`M${-w} -1 C${-w * 0.5} ${w * 0.62} ${w * 0.5} ${w * 0.62} ${w} -1`, INK, 3.4);
      for (const t of [-0.55, 0, 0.55]) p.line(`M${w * t} ${w * 0.42 * (1 - t * t)} l${t * 3} ${w * 0.4}`, INK, 1.8);
    }
  });
}

// Every god rides a lotus boat with a lamp under the keel: that's the gun.
function lotusBoat(p, a, b) {
  for (const i of [-3, 3, -2, 2, -1, 1, 0]) p.petal(i * 15, 72, i * 0.27, 30 - Math.abs(i) * 1.5, 11, a, b, 2);
  p.fill('M-64 60 C-46 82 46 82 64 60 C38 70 -38 70 -64 60Z', p.lin(0, 60, 0, 80, GOLD, GOLD2), 2.6);
  p.both(q => q.line('M62 61 C76 56 80 44 72 40 C66 38 63 45 68 47', INK, 6.5).line('M62 61 C76 56 80 44 72 40 C66 38 63 45 68 47', GOLD, 3.6));
  p.dots(-38, 69, 38, 69, 11, 1.7, HOLE, 2);
  p.fill('M-9 77 C-8 84 8 84 9 77Z', GOLD2, 2).fill('M0 92 C-7 86 -4 82 0 79 C4 82 7 86 0 92Z', '#fff0a0', 1.6, '#c2410a');
}
function crown(p, x, y, w, h, gem = '#e01e4c') {
  p.at(x, y, 0, () => {
    p.fill(`M${-w} 0 C${-w * 1.05} ${-h * 0.35} ${-w * 0.7} ${-h * 0.45} ${-w * 0.62} ${-h * 0.6} C${-w * 0.35} ${-h * 0.62} ${-w * 0.2} ${-h * 0.85} 0 ${-h} C${w * 0.2} ${-h * 0.85} ${w * 0.35} ${-h * 0.62} ${w * 0.62} ${-h * 0.6} C${w * 0.7} ${-h * 0.45} ${w * 1.05} ${-h * 0.35} ${w} 0 C${w * 0.5} ${h * 0.16} ${-w * 0.5} ${h * 0.16} ${-w} 0Z`, p.lin(0, -h, 0, 0, '#ffe27a', GOLD, GOLD2));
    p.line(`M${-w * 0.9} ${-h * 0.14} C${-w * 0.4} ${h * 0.02} ${w * 0.4} ${h * 0.02} ${w * 0.9} ${-h * 0.14}`, '#a83a08', 2);
    p.oval(0, -h * 0.42, w * 0.2, h * 0.17, gem, 1.8).dot(-w * 0.05, -h * 0.47, w * 0.06);
    p.both(q => q.dot(w * 0.45, -h * 0.28, 2, '#27d3a2')); p.dot(0, -h, 3.4, HOLE);
  });
}
const limb = (p, d, c, w) => p.line(d, INK, w + 4.4).line(d, c, w);

function garuda(p, open) {
  // wings: three ranks of feathers
  p.both(() => {
    for (let i = 7; i >= 0; i--) { const a = 0.62 + i * 0.2; p.petal(20, -4, a, 74 - Math.abs(i - 3) * 3.4, 9, '#0f7f58', i % 2 ? '#38e0a0' : '#ffd24a', 2); }
    for (let i = 6; i >= 0; i--) p.petal(18, -4, 0.72 + i * 0.21, 50 - Math.abs(i - 3) * 2, 8, '#c21d3a', '#ff7a4a', 1.8);
    for (let i = 5; i >= 0; i--) p.petal(16, -4, 0.8 + i * 0.22, 30, 7, '#e08a10', '#fff0a8', 1.6);
  });
  p.fill('M-24 6 C-30 40 -26 58 0 62 C26 58 30 40 24 6Z', p.rad(0, 25, 42, '#ffd36a', '#e0861a'));
  p.fill('M-26 40 C-14 50 14 50 26 40 C32 58 24 66 0 67 C-24 66 -32 58 -26 40Z', p.lin(0, 40, 0, 66, '#e01e4c', '#8a0f3c')).dots(-20, 47, 20, 47, 8, 1.6, HOLE, 2.4);
  p.garland(-19, 10, 19, 10, 8, 9, 3.6);
  p.both(() => limb(p, 'M25 14 C36 30 22 38 5 31', '#ffc55a', 9)); p.fill('M0 14 C-7 20 -6 34 0 38 C6 34 7 20 0 14Z', '#ffd98a', 2);
  p.oval(0, -20, 25, 25, p.rad(0, -26, 34, '#ffffff', '#ffd9a0'));
  p.both(() => p.fill('M22 -30 C34 -26 32 -8 21 -4 C25 -12 25 -20 22 -30Z', '#ff9a3a', 2));
  eye(p, -11.5, -21, 9.5, open); eye(p, 11.5, -21, 9.5, open); p.both(() => p.line('M4 -31 C10 -36 18 -34 22 -29', INK, 2.6));
  p.fill('M-8 -14 C-5 -20 5 -20 8 -14 C9 -4 5 6 0 9 C-2 4 -8 -4 -8 -14Z', p.lin(0, -16, 0, 8, '#ffb300', '#e0480a')).line('M-6 -7 C-2 -4 3 -4 7 -8', INK, 1.8);
  crown(p, 0, -40, 23, 32);
}

function hanuman(p, open) {
  // tail sweeping up over the shoulder
  limb(p, 'M-16 48 C-66 58 -84 12 -62 -22 C-50 -42 -66 -58 -76 -48', '#f0651e', 8); p.oval(-77, -48, 9, 11, '#ffcf6a', 2.4, 0.5);
  // mace
  p.at(58, 2, 0.24, () => { p.strap('M0 44 L0 -34', 5, '#ffb83a'); p.oval(0, -48, 19, 18, p.rad(-4, -54, 26, '#fff0a0', '#e07a10')); p.line('M-18 -48 C-8 -42 8 -42 18 -48 M-9 -64 C-13 -54 -13 -42 -9 -32 M9 -64 C13 -54 13 -42 9 -32', '#a83a08', 1.8); p.dot(0, -68, 3.6).dot(0, 45, 4, GOLD); });
  p.fill('M-27 4 C-32 30 -26 56 0 62 C26 56 32 30 27 4Z', p.rad(0, 20, 44, '#ff9a4a', '#dd4a10'));
  limb(p, 'M-27 12 C-46 22 -40 42 -22 40', '#ff8a3a', 11); limb(p, 'M27 12 C42 20 50 14 57 4', '#ff8a3a', 11); p.oval(58, 3, 7.5, 7, '#ffb26a', 2.4);
  p.strap('M-41 28 L-34 34', 4).strap('M42 21 L46 11', 4);
  p.fill('M-27 38 C-14 47 14 47 27 38 C32 58 22 66 0 67 C-22 66 -32 58 -27 38Z', p.lin(0, 38, 0, 66, '#ffe04a', '#f08a10')).dots(-21, 45, 21, 45, 9, 1.6, '#c21d3a', 2.4);
  p.garland(-21, 9, 21, 9, 11, 9, 3.6); p.oval(0, 26, 6, 6, '#e01e4c', 2);
  p.both(() => { p.oval(29, -17, 9, 10, '#ff9a4a'); p.oval(29, -4, 4.6, 4.6, GOLD, 2); });
  p.oval(0, -19, 28, 25, p.rad(0, -24, 36, '#ff9a4a', '#e0560f'));
  p.fill('M0 -20 C-10 -36 -25 -32 -23 -18 C-22 -8 -25 2 -13 5 C-7 8 7 8 13 5 C25 2 22 -8 23 -18 C25 -32 10 -36 0 -20Z', p.rad(0, -10, 26, '#ffe9c0', '#ffc58a'), 2);
  eye(p, -11, -19, 9.5, open); eye(p, 11, -19, 9.5, open);
  p.line('M-3 -8 C-1 -6 1 -6 3 -8', INK, 2.4).line('M-12 -2 C-5 4 5 4 12 -2', INK, 2.4);
  p.fill('M-4 -26 L0 -40 L4 -26 C2 -23 -2 -23 -4 -26Z', '#e01e4c', 1.4); crown(p, 0, -39, 26, 34, '#1fa0ff');
}

function ganesha(p, open) {
  p.both(() => { // fan ears
    p.fill('M20 -34 C44 -58 78 -46 76 -14 C75 6 58 18 44 10 C32 4 24 -4 20 -12Z', p.rad(46, -18, 40, '#ff9aa8', '#d8436a'));
    p.fill('M28 -28 C44 -44 66 -36 65 -14 C64 0 54 6 44 1 C35 -4 30 -10 28 -28Z', p.rad(48, -18, 26, '#ffd3c4', '#ff8a92'), 1.6).dots(64, -34, 70, 0, 5, 1.6);
  });
  // rear hands with axe and lotus
  limb(p, 'M-24 14 C-42 14 -52 4 -56 -2', '#ff9aa0', 9); limb(p, 'M24 14 C42 14 52 4 56 -2', '#ff9aa0', 9);
  p.at(-62, 0, -0.2, () => { p.strap('M0 26 L0 -22', 3.6, '#ffb83a'); p.fill('M0 -20 C-10 -26 -18 -22 -20 -12 C-14 -8 -8 -8 0 -8Z', '#cfe8ff'); });
  p.at(62, 4, 0.2, () => { p.line('M0 22 L0 0', '#1fb070', 4); for (const i of [-2, 2, -1, 1, 0]) p.petal(0, 2, i * 0.45, 20, 7, '#e0246a', '#ffc0d8', 1.6); });
  p.fill('M-33 22 C-40 52 -26 66 0 66 C26 66 40 52 33 22 C24 4 -24 4 -33 22Z', p.rad(-4, 32, 44, '#ffc0b4', '#f06a80'));
  p.fill('M-46 60 C-44 44 -20 46 0 56 C20 46 44 44 46 60 C40 72 -40 72 -46 60Z', p.lin(0, 46, 0, 70, '#ffd23a', '#e8780c')).dots(-34, 58, 34, 58, 10, 1.7, '#c21d3a', 4);
  p.garland(-24, 12, 24, 12, 13, 11, 3.6);
  p.fill('M-31 -22 C-33 -48 -14 -54 0 -46 C14 -54 33 -48 31 -22 C31 -6 22 4 12 6 L-12 6 C-22 4 -31 -6 -31 -22Z', p.rad(0, -28, 42, '#ffc4b8', '#f4788a'));
  p.both((_, s) => p.fill(s > 0 ? 'M13 4 C20 10 28 10 33 3 C27 5 21 2 18 -3Z' : 'M13 4 C16 8 20 9 23 8 C22 4 20 0 18 -3Z', '#fffbe8', 2));
  // trunk curling towards the sweet in his hand
  limb(p, 'M0 -8 C-2 12 -5 26 5 33 C14 38 23 32 20 25', '#ffa0a0', 15); p.line('M-7 2 C-2 5 3 5 7 2 M-9 11 C-4 14 2 14 6 11 M-9 20 C-4 22 0 22 5 19', '#c23a5c', 1.8);
  limb(p, 'M31 26 C40 38 32 44 25 40', '#ff9aa0', 9); p.fill('M14 40 C14 30 20 27 24 24 C28 27 34 30 34 40 C28 44 20 44 14 40Z', '#ffe9a0', 2); limb(p, 'M-31 26 C-44 38 -36 48 -26 46', '#ff9aa0', 9);
  eye(p, -14, -20, 9, open); eye(p, 14, -20, 9, open); p.both(() => p.line('M6 -31 C12 -35 19 -34 23 -29', '#a8274a', 2));
  p.line('M-6 -44 L-5 -32 C-3 -29 3 -29 5 -32 L6 -44 M0 -44 L0 -30', '#e01e2c', 2.4); crown(p, 0, -48, 24, 30, '#1fb070');
}

function mayura(p, open) {
  const feather = (a, l, r) => p.at(0, 26, a, () => {
    p.line(`M0 0 L0 ${-l + r}`, '#0a5a4a', 5).line(`M0 0 L0 ${-l + r}`, '#4af0b0', 2);
    p.fill(`M0 ${-l - r} C${r * 1.1} ${-l - r * 0.4} ${r} ${-l + r * 0.9} 0 ${-l + r * 1.6} C${-r} ${-l + r * 0.9} ${-r * 1.1} ${-l - r * 0.4} 0 ${-l - r}Z`, p.rad(0, -l, r * 1.5, '#3affb0', '#0a8a6a'), 2);
    p.oval(0, -l, r * 0.62, r * 0.7, '#ffc23d', 0).oval(0, -l + 1, r * 0.42, r * 0.48, '#1450e0', 0).dot(0, -l + 2, r * 0.2, '#04103a');
  });
  p.fill('M0 58 C-34 40 -86 40 -82 -4 C-78 -58 -34 -88 0 -88 C34 -88 78 -58 82 -4 C86 40 34 40 0 58Z', p.rad(0, 26, 116, '#1fc48a', '#07506a'), 2.6);
  for (let i = -6; i <= 6; i++) feather(i * 0.215, 98 - Math.abs(i) * 1.6, 11); for (let i = -5; i <= 5; i++) feather(i * 0.235, 70, 9); for (let i = -3; i <= 3; i++) feather(i * 0.3, 46, 7);
  p.fill('M-19 34 C-27 58 -14 68 0 68 C14 68 27 58 19 34 C16 14 13 4 13 -6 L-13 -6 C-13 4 -16 14 -19 34Z', p.lin(0, -10, 0, 66, '#2a8aff', '#1230c0'));
  for (let r = 0; r < 4; r++) p.dots(-9 - r * 1.6, 24 + r * 9, 9 + r * 1.6, 24 + r * 9, 4 + r, 1.8, r % 2 ? '#7af0ff' : GOLD, 2); p.strap('M-13 9 C-5 14 5 14 13 9', 4.4).garland(-14, 14, 14, 14, 5, 6, 3);
  p.oval(0, -16, 20, 19, p.rad(-3, -22, 28, '#5ab0ff', '#1638cc')); p.both(() => p.oval(10, -17, 9.5, 8.6, '#eafcff', 1.4));
  eye(p, -10, -17, 7.6, open); eye(p, 10, -17, 7.6, open); p.fill('M-5 -10 C-3 -14 3 -14 5 -10 C4 -4 2 0 0 3 C-2 0 -4 -4 -5 -10Z', p.lin(0, -12, 0, 2, '#ffd23a', '#e0700a'), 2);
  for (let i = -2; i <= 2; i++) p.at(0, -34, i * 0.3, () => { p.line('M0 0 L0 -18', INK, 3.4).line('M0 0 L0 -18', '#7af0ff', 1.6); p.oval(0, -20, 4, 4.6, i % 2 ? GOLD : '#ff4a7a', 1.6); }); crown(p, 0, -31, 13, 10);
}

function nandi(p, open) {
  p.fill('M-46 60 C-58 22 -34 -4 0 -8 C34 -4 58 22 46 60 C30 70 -30 70 -46 60Z', p.rad(0, 16, 62, '#ffffff', '#b8c4e8'));
  p.fill('M-49 44 C-52 24 -40 8 -26 2 L-20 60 L-46 62Z M49 44 C52 24 40 8 26 2 L20 60 L46 62Z', p.lin(0, 0, 0, 62, '#e01e4c', '#8a0f5c')); p.both(() => p.dots(27, 10, 24, 58, 7, 1.8).dots(37, 18, 36, 58, 5, 1.8, GOLD));
  p.both(() => { // horns and ears
    p.fill('M16 -44 C36 -48 50 -62 44 -86 C62 -70 58 -36 22 -30Z', p.lin(20, -40, 48, -86, '#c8d2e8', '#ffc23d', '#fff0a8')); p.strap('M33 -46 L39 -40', 3.6);
    p.fill('M24 -28 C40 -34 58 -28 62 -18 C50 -10 34 -10 25 -16Z', '#e8ecff').fill('M31 -24 C40 -27 50 -24 54 -19 C46 -15 38 -15 31 -18Z', '#ff9ab0', 0); p.oval(58, -10, 4, 5, GOLD, 2);
  });
  p.garland(-30, 14, 30, 14, 14, 13, 4.2);
  p.fill('M-27 -34 C-22 -46 22 -46 27 -34 C31 -16 22 -4 21 8 C20 24 -20 24 -21 8 C-22 -4 -31 -16 -27 -34Z', p.rad(0, -22, 48, '#ffffff', '#ccd6f2'));
  p.fill('M-20 8 C-20 -2 20 -2 20 8 C20 23 -20 23 -20 8Z', p.rad(0, 6, 22, '#ffd0c8', '#f090a0'), 2); p.both(() => p.oval(8.5, 7, 3, 4, '#7a1f3c', 0)); p.line('M-10 15 C-4 19 4 19 10 15', INK, 2);
  eye(p, -14, -20, 9.4, open); eye(p, 14, -20, 9.4, open);
  p.fill('M0 -46 C-9 -38 -8 -28 0 -18 C8 -28 9 -38 0 -46Z', GOLD, 2).oval(0, -33, 4, 5.4, '#e01e4c', 1.4); p.both(() => p.line('M4 -44 C12 -42 20 -38 26 -32', INK, 5).line('M4 -44 C12 -42 20 -38 26 -32', GOLD, 2.6));
  p.oval(0, 38, 9, 10, p.rad(-2, 34, 12, '#fff0a0', GOLD2)).line('M-7 40 L7 40', '#a83a08', 1.8).dot(0, 46, 2.4, INK);
}

const BOATS = [['#0e7a5a', '#8affc8'], ['#c2300a', '#ffc27a'], ['#c21d5a', '#ffc0dc'], ['#1450c0', '#9ae0ff'], ['#5a2ab0', '#e0c0ff']];
export const GODS = ['Garuda', 'Hanuman', 'Ganesha', 'Mayura', 'Nandi'];
export const GOD_BOX = [-100, -94, 100, 94];
export function godArt(kind, open) { return canvas(GOD_BOX, 3, p => { p.g.translate(0, 2); lotusBoat(p, ...BOATS[kind]); [garuda, hanuman, ganesha, mayura, nandi][kind](p, open); }); }

// ---- Durga, in parts that move separately ----
const SKIN = '#ffb84a', SKIN2 = '#e8821a';
export const DURGA = {
  aura: () => canvas([-190, -190, 190, 190], 2.4, p => {
    const N = 32; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = i % 2; p.at(0, 0, a, () => p.fill(b ? 'M-14 -134 C-16 -152 -2 -158 2 -182 C12 -164 16 -150 13 -134Z' : 'M-10 -134 C-10 -146 -2 -150 0 -162 C6 -150 10 -146 10 -134Z', p.lin(0, -130, 0, -182, '#ff3a14', '#ffd24a'), 1.6, '#5a0808')); }
    const ring = (r, w, c) => { p.g.strokeStyle = c; p.g.lineWidth = w; p.g.beginPath(); p.g.arc(0, 0, r, 0, 7); p.g.stroke(); };
    ring(124, 26, INK); ring(124, 21, '#b8123c'); ring(136, 3, GOLD); ring(112, 3, GOLD);
    for (let i = 0; i < 28; i++) p.at(0, 0, i / 28 * Math.PI * 2, () => { p.oval(0, -124, 6.4, 7.4, i % 2 ? '#ffc23d' : '#1fb0a0', 1.4).dot(0, -124, 2.4); });
    p.ringDots(0, 0, 105, 72, 1.8, GOLD);
  }),
  lotus: () => canvas([-190, -62, 190, 40], 2.4, p => {
    for (let r = 2; r >= 0; r--) for (let i = -6; i <= 6; i++) { const o = i + (r % 2 ? 0.5 : 0); if (Math.abs(o) > 6) continue; p.petal(o * 21, 26 - r * 3, o * 0.13, 58 + r * 9 - Math.abs(o) * 3.4, 20, ['#c21d6a', '#a8145c', '#7a0f4c'][r], ['#ffd0e4', '#ff8ab8', '#f05a98'][r], 2.4); }
    p.fill('M-160 14 C-120 44 120 44 160 14 C90 30 -90 30 -160 14Z', p.lin(0, 14, 0, 38, GOLD, GOLD2)).dots(-110, 27, 110, 27, 23, 2.2, HOLE, 2.4);
  }),
  lion: () => canvas([-120, -112, 120, 60], 2.8, p => {
    p.both(() => { p.fill('M44 -10 C74 -4 82 26 78 46 C64 56 44 54 38 44Z', p.rad(58, 20, 46, '#ffcf6a', '#d8780f')); p.fill('M34 40 C38 28 82 28 86 42 C86 54 36 56 34 40Z', '#ffd98a'); for (const x of [48, 60, 72]) p.line(`M${x} 38 l0 10`, INK, 2.4); });
    for (let ring = 2; ring >= 0; ring--) { const n = 22 - ring; for (let i = 0; i < n; i++) p.petal(0, -34, (i + ring * 0.5) / n * Math.PI * 2, 58 + ring * 9, 12, ['#ffb02e', '#e0480a', '#a81a1a'][ring], ['#e0480a', '#ff8a1e', '#f0561a'][ring], 1.8); }
    p.both(() => p.oval(34, -72, 12, 13, '#ffb84a').oval(34, -71, 6, 7, '#c2300a', 0));
    p.fill('M-40 -48 C-42 -78 42 -78 40 -48 C42 -30 34 -20 30 -6 C24 14 -24 14 -30 -6 C-34 -20 -42 -30 -40 -48Z', p.rad(0, -42, 56, '#ffe08a', '#f0961e'));
    p.both(() => { p.fill('M7 -48 C13 -62 30 -62 35 -51 C28 -42 14 -41 7 -48Z', '#fff8d0', 3).dot(21, -51, 6, '#1f8a4a').dot(21, -51, 3, '#04100a'); p.line('M4 -56 C14 -72 30 -68 38 -58', INK, 4.4); });
    p.fill('M-12 -36 C-8 -42 8 -42 12 -36 C8 -28 3 -25 0 -24 C-3 -25 -8 -28 -12 -36Z', '#a81a2a', 2.4);
    p.fill('M-24 -18 C-12 -28 -4 -22 0 -24 C4 -22 12 -28 24 -18 C22 6 -22 6 -24 -18Z', '#7a0a1e', 2.6); p.both(() => p.fill('M10 -22 L17 -8 L20 -21Z', '#fffbe8', 1.6).fill('M8 1 L13 -10 L16 -1Z', '#fffbe8', 1.4)); p.oval(0, -4, 8, 5, '#ff6a7a', 1.4);
    p.both(() => p.dots(26, -30, 32, -22, 3, 1.6, INK)); p.garland(-52, 10, 52, 10, 16, 15, 5.4);
  }),
  body: () => canvas([-150, -168, 150, 40], 2.8, p => {
    // crossed legs under a pleated sari
    p.fill('M-140 10 C-146 -26 -84 -44 -40 -46 L40 -46 C84 -44 146 -26 140 10 C120 34 -120 34 -140 10Z', p.lin(0, -46, 0, 34, '#ff2a4a', '#b80f3c', '#7a0a3a'), 3.2);
    p.both(() => { for (const k of [0, 1, 2, 3]) p.line(`M${16 + k * 8} -40 C${44 + k * 14} ${-22 + k * 3} ${80 + k * 14} ${-14 + k * 6} ${104 + k * 9} ${2 + k * 6}`, k % 2 ? '#ff7a6a' : '#6a0730', 2); p.strap('M134 -4 C100 -24 60 -8 26 22', 7); p.dots(126, -4, 34, 14, 11, 2, '#a81a2a', -5); p.fill('M96 14 C112 4 134 8 136 18 C126 28 100 28 96 14Z', SKIN, 2.6).dots(104, 20, 128, 21, 4, 2, '#c21d3a'); });
    for (let i = -3; i <= 3; i++) p.petal(i * 7, -36, Math.PI + i * -0.11, 62, 9, '#ffc23d', '#ff7a1e', 1.8);
    // waist, blouse, sash
    p.fill('M-34 -46 C-26 -66 -30 -78 -44 -96 C-52 -116 -40 -138 -20 -142 L20 -142 C40 -138 52 -116 44 -96 C30 -78 26 -66 34 -46 C14 -38 -14 -38 -34 -46Z', p.rad(0, -90, 70, '#ffd07a', SKIN2), 3.2);
    p.fill('M-44 -98 C-52 -118 -40 -138 -24 -140 C-14 -122 14 -122 24 -140 C40 -138 52 -118 44 -98 C28 -82 -28 -82 -44 -98Z', p.lin(0, -140, 0, -84, '#1fb08a', '#0a5a6a'), 2.6);
    p.strap('M-43 -97 C-28 -82 28 -82 43 -97', 4.4).dots(-34, -100, 34, -100, 10, 1.9, HOLE, 6); p.dot(0, -64, 2.4, '#a84a10');
    p.fill('M20 -142 C44 -138 50 -122 40 -98 C20 -70 -10 -52 -34 -44 L-36 -58 C-10 -68 14 -90 22 -112Z', p.lin(40, -140, -30, -44, '#ff4a5a', '#c2123c'), 2.4).line('M41 -120 C36 -88 0 -62 -33 -49', GOLD, 3);
    p.strap('M-35 -50 C-14 -40 14 -40 35 -50', 9).dots(-28, -48, 28, -48, 9, 2.2, '#c21d3a', 4); p.oval(0, -43, 9, 8, '#1fa0ff', 2.4).dot(-2, -46, 2.4);
    for (const [w, s, c] of [[15, 9, GOLD], [21, 15, '#ffe89a']]) p.line(`M${-w} -142 C${-w * 0.7} ${-142 + s * 1.8} ${w * 0.7} ${-142 + s * 1.8} ${w} -142`, INK, 5.4).line(`M${-w} -142 C${-w * 0.7} ${-142 + s * 1.8} ${w * 0.7} ${-142 + s * 1.8} ${w} -142`, c, 3.2);
    p.garland(-30, -138, 30, -138, 56, 25, 5.4); p.fill('M-11 -162 L11 -162 L14 -138 C6 -132 -6 -132 -14 -138Z', p.lin(0, -160, 0, -136, SKIN2, SKIN), 2.4);
  }),
  hair: () => canvas([-100, -90, 100, 130], 2.2, p => {
    p.fill('M-52 -40 C-84 -10 -66 40 -88 84 C-74 80 -72 104 -84 120 C-56 114 -44 90 -42 60 L42 60 C44 90 56 114 84 120 C72 104 74 80 88 84 C66 40 84 -10 52 -40 C30 -66 -30 -66 -52 -40Z', p.lin(0, -60, 0, 120, '#2a1040', '#100820'), 3);
    p.both(() => { p.line('M50 -20 C66 10 56 50 72 82', '#5a3a8a', 2.4).line('M44 0 C54 30 48 60 62 100', '#4a2a78', 2.4); });
  }),
  head: () => canvas([-80, -140, 80, 66], 3.4, p => {
    p.both(() => { p.fill('M48 -4 C60 -8 62 10 50 14Z', SKIN, 2.4); p.oval(56, 20, 8, 8, GOLD).dot(56, 20, 3, '#e01e4c'); p.fill('M48 30 L64 30 L56 48Z', GOLD, 2.2).dots(50, 34, 62, 34, 3, 1.6); });
    p.fill('M-49 -14 C-50 -56 50 -56 49 -14 C49 18 26 44 0 54 C-26 44 -49 18 -49 -14Z', p.rad(0, -6, 66, '#ffdc92', '#f79a2c'), 3.2);
    p.fill('M-50 -8 C-54 -52 -22 -52 0 -46 C22 -52 54 -52 50 -8 C46 -28 26 -38 0 -39 C-26 -38 -46 -28 -50 -8Z', '#1a0a2c', 2); p.line('M0 -46 L0 -38', '#e01e2c', 4);
    p.both(() => { p.line('M9 -13 C18 -23 34 -23 45 -13', INK, 4.4); p.oval(30, 17, 9, 6, '#ff7a4a66', 0); });
    p.line('M-2 -8 C-3 4 -7 10 -6 14 C-3 18 3 18 6 14', '#a84410', 2.6); p.line('M-7 13 C-15 14 -15 24 -7 23', INK, 3.6).line('M-7 13 C-15 14 -15 24 -7 23', '#fff0a0', 2).dot(-14, 19, 2.4, '#e01e4c');
    p.fill('M-17 27 C-9 21 -4 24 0 25 C4 24 9 21 17 27 C9 39 -9 39 -17 27Z', p.lin(0, 22, 0, 38, '#e8183c', '#a80f34'), 2.2).line('M-18 26 C-8 31 8 31 18 26', INK, 2); p.dot(0, 45, 1.8, '#a84410');
    // the mukuta
    p.fill('M-52 -28 C-60 -52 -46 -58 -44 -70 C-34 -68 -32 -80 -26 -92 C-14 -92 -10 -108 0 -132 C10 -108 14 -92 26 -92 C32 -80 34 -68 44 -70 C46 -58 60 -52 52 -28 C30 -44 -30 -44 -52 -28Z', p.lin(0, -132, 0, -30, '#fff0a0', GOLD, GOLD2), 3.2);
    p.line('M-50 -38 C-28 -53 28 -53 50 -38', '#a8280a', 2.6).dots(-44, -36, 44, -36, 15, 2.2, HOLE, -9);
    p.fill('M0 -112 C-12 -92 -12 -76 0 -64 C12 -76 12 -92 0 -112Z', '#e01e4c', 2.6).dot(-3, -88, 3.4); p.both(() => p.fill('M26 -82 C16 -72 18 -62 26 -56 C34 -62 36 -72 26 -82Z', '#1fb08a', 2.2).dot(43, -56, 3.4, '#1fa0ff').dot(14, -60, 2.4)); p.dot(0, -132, 5, HOLE);
  }),
  // reaches straight up from the shoulder; the hand is at (0,-118)
  arm: () => canvas([-30, -140, 30, 24], 2.6, p => {
    p.fill('M-15 8 C-19 -20 -13 -44 -12 -58 C-11 -80 -9 -92 -8 -104 L8 -104 C9 -92 12 -78 12 -58 C13 -40 18 -20 15 8 C8 18 -8 18 -15 8Z', p.lin(-16, 0, 16, 0, SKIN2, '#ffd68a', SKIN2), 3);
    p.fill('M-16 4 C-18 -10 -16 -18 -15 -24 L15 -24 C16 -18 18 -10 16 4 C8 12 -8 12 -16 4Z', p.lin(0, -24, 0, 8, '#1fb08a', '#0a5a6a'), 2.4).strap('M-15 -24 L15 -24', 4.4);
    p.strap('M-13 -40 C-5 -36 5 -36 13 -40', 5).dot(0, -38, 3, '#e01e4c'); for (const y of [-84, -91, -98]) p.strap(`M-9 ${y} L9 ${y}`, 3, y === -91 ? '#ff4a5a' : GOLD);
    p.oval(0, -118, 13, 15, p.rad(0, -122, 18, '#ffd68a', '#f0982e'), 2.8); for (const y of [-126, -119, -112]) p.line(`M-3 ${y} C4 ${y - 2} 9 ${y - 1} 12 ${y}`, INK, 1.8); p.dot(-5, -117, 3, '#e01e2c');
  }),
};

const pole = (p, a, b) => p.strap(`M0 ${a} L0 ${b}`, 6, '#e0861a').dots(0, a - 12, 0, b + 12, 9, 1.4);
export const WEAPONS = {
  bow: p => { p.line('M-4 -92 L-4 92', '#fff0c0', 1.8); p.strap('M-6 -94 C14 -84 14 -56 30 -38 C38 -22 26 -10 24 0 C26 10 38 22 30 38 C14 56 14 84 -6 94', 8, '#ffb02e'); p.strap('M24 -10 L24 10', 11, '#e01e4c'); p.dot(-6, -94, 4).dot(-6, 94, 4); p.dots(28, -36, 10, -76, 5, 1.8, '#a81a1a').dots(28, 36, 10, 76, 5, 1.8, '#a81a1a'); },
  arrow: p => { pole(p, 60, -60); p.fill('M0 -92 C-9 -78 -11 -66 -12 -56 L0 -62 L12 -56 C11 -66 9 -78 0 -92Z', '#eaf6ff'); p.both(() => p.fill('M2 62 L14 74 L14 50 L2 38Z', '#e01e4c', 2)); },
  spear: p => { pole(p, 110, -70); p.fill('M0 -138 C-20 -108 -16 -84 0 -66 C16 -84 20 -108 0 -138Z', p.lin(-16, 0, 16, 0, '#9ac8f0', '#ffffff', '#6a9ad0'), 3).line('M0 -128 L0 -76', '#4a7ab0', 2); p.both(() => p.petal(0, -60, 2.5, 26, 8, '#ff2a2a', '#ffb02e', 1.8)); p.oval(0, -62, 8, 6, GOLD); },
  lotusFlower: p => { p.line('M0 50 C-6 20 4 0 0 -16', INK, 8).line('M0 50 C-6 20 4 0 0 -16', '#1fb070', 5); for (const i of [-3, 3, -2, 2, -1, 1, 0]) p.petal(0, -14, i * 0.38, 42 - Math.abs(i) * 2, 13, '#e0246a', '#ffd0e4', 2.2); },
  vajra: p => { for (const s of [1, -1]) p.at(0, 0, 0, () => { p.fill('M0 -72 C-7 -56 -6 -38 0 -18 C6 -38 7 -56 0 -72Z', '#fff6c8', 2.4); p.both(() => p.fill('M5 -16 C34 -26 32 -50 8 -66 C16 -48 16 -36 2 -26Z', p.lin(0, -66, 20, -16, '#ffffff', GOLD), 2.6)); p.oval(0, -15, 13, 7, GOLD); }, s); p.at(0, 0, Math.PI, () => { p.fill('M0 -72 C-7 -56 -6 -38 0 -18 C6 -38 7 -56 0 -72Z', '#fff6c8', 2.4); p.both(() => p.fill('M5 -16 C34 -26 32 -50 8 -66 C16 -48 16 -36 2 -26Z', p.lin(0, -66, 20, -16, '#ffffff', GOLD), 2.6)); p.oval(0, -15, 13, 7, GOLD); }); p.oval(0, 0, 10, 11, '#1fa0ff'); },
  conch: p => { p.fill('M-6 34 C-32 18 -36 -20 -8 -40 C-2 -46 4 -52 4 -62 C12 -52 14 -46 18 -40 C36 -20 26 18 6 34 C4 42 2 46 0 50 C-2 46 -4 42 -6 34Z', p.rad(-6, -14, 44, '#ffffff', '#ffc8b8'), 3); p.fill('M4 -34 C26 -18 20 14 2 28 C10 6 8 -14 4 -34Z', '#ff7a8a', 2); for (const y of [-36, -44, -51]) p.line(`M${-8 - (y + 36) * 0.4} ${y} C0 ${y + 5} 8 ${y + 5} ${15 + (y + 36) * 0.4} ${y}`, '#c23a5c', 2); p.strap('M-20 22 C-8 30 6 30 14 22', 4); },
  trident: p => { pole(p, 126, -56); p.fill('M0 -150 C-10 -128 -8 -100 -6 -62 L6 -62 C8 -100 10 -128 0 -150Z', p.lin(-8, 0, 8, 0, '#ffd24a', '#fffbe0', '#ffb02e'), 3); p.both(() => p.fill('M4 -56 C46 -58 52 -92 34 -138 C30 -112 32 -84 4 -74Z', p.lin(0, -138, 30, -56, '#fffbe0', '#ffb02e'), 3)); p.oval(0, -58, 12, 9, '#e01e4c', 2.6); p.fill('M-3 -48 L-34 -34 L-3 -28 L-24 -10 L-3 -18Z', '#ff3a2a', 2.2); p.oval(12, -38, 9, 7, '#ffd98a', 2.2).line('M5 -38 L19 -38 M12 -30 L12 -26', INK, 2); },
  sword: p => { p.fill('M-6 -14 C-10 -56 -14 -84 10 -128 C24 -104 22 -60 8 -14Z', p.lin(-10, 0, 20, 0, '#8ab8e8', '#ffffff', '#7aa8d8'), 3).line('M9 -114 C2 -80 2 -50 2 -20', '#5a8ac0', 2); p.strap('M-18 -12 C-8 -6 10 -6 20 -12', 7).strap('M1 -6 L1 22', 7, '#e01e4c').dot(1, 26, 6, GOLD); },
  chakra: p => { const N = 20; for (let i = 0; i < N; i++) p.at(0, 0, i / N * Math.PI * 2, () => p.fill('M-8 -46 C-4 -56 4 -58 12 -64 C10 -54 9 -50 8 -46Z', '#fff0a0', 2)); p.oval(0, 0, 48, 48, p.rad(0, 0, 50, '#fff6c0', '#ff9a14'), 3).oval(0, 0, 34, 34, '#b8123c', 2.4); for (let i = 0; i < 8; i++) p.petal(0, 0, i * Math.PI / 4, 32, 8, '#ffc23d', '#fff6c8', 1.6); p.oval(0, 0, 9, 9, '#1fa0ff', 2.4).ringDots(0, 0, 41, 24, 2.2, '#a81a1a'); },
  mace: p => { pole(p, 80, -40); p.oval(0, -70, 32, 30, p.rad(-8, -80, 44, '#fff6c0', '#e07a10'), 3).line('M-31 -70 C-12 -60 12 -60 31 -70 M-14 -97 C-20 -80 -20 -60 -14 -43 M14 -97 C20 -80 20 -60 14 -43', '#a83a08', 2.4); p.fill('M-8 -98 L0 -116 L8 -98Z', GOLD, 2.4).oval(0, -40, 13, 6, '#e01e4c', 2.4).dot(0, 82, 7, GOLD); },
};
export const weaponArt = k => canvas([-72, -156, 72, 132], 2.4, WEAPONS[k]);
