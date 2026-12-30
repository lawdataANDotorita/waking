import * as THREE from 'three';

// Tileable value-gradient noise baked once at boot so shaders stay cheap.
export function bakeNoise(N = 256) {
  const layer = (freq, seed) => {
    const g = [];
    let s = seed;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < freq * freq; i++) { const a = r() * 6.2832; g.push(Math.cos(a), Math.sin(a)); }
    const at = (ix, iy, dx, dy) => { const k = (((iy % freq) + freq) % freq * freq + ((ix % freq) + freq) % freq) * 2; return g[k] * dx + g[k + 1] * dy; };
    const f = t => t * t * t * (t * (t * 6 - 15) + 10);
    return (x, y) => {
      x *= freq; y *= freq;
      const ix = Math.floor(x), iy = Math.floor(y), dx = x - ix, dy = y - iy, u = f(dx), v = f(dy);
      const a = at(ix, iy, dx, dy), b = at(ix + 1, iy, dx - 1, dy), c = at(ix, iy + 1, dx, dy - 1), d = at(ix + 1, iy + 1, dx - 1, dy - 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  };
  const fbm = (base, oct, seed) => {
    const ls = Array.from({ length: oct }, (_, i) => layer(base << i, seed + i * 77));
    return (x, y) => { let a = 0, k = 0.7; for (const l of ls) { a += l(x, y) * k; k *= 0.5; } return a; };
  };
  const A = fbm(3, 5, 11), B = fbm(3, 2, 523), C = fbm(2, 2, 77), H = fbm(5, 4, 907);
  const noise = new Uint8Array(N * N * 4), h = new Float32Array(N * N);
  const put = v => Math.max(0, Math.min(255, (v * 0.85 + 0.5) * 255));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / N, v = y / N;
    h[i] = H(u, v);
    noise.set([put(A(u, v)), put(B(u, v)), put(h[i]), put(C(u, v))], i * 4);
  }
  const normal = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    normal.set([Math.max(0, Math.min(255, 128 - dx * 1100)), Math.max(0, Math.min(255, 128 - dy * 1100)), put(h[i]), 255], i * 4);
  }
  const tex = d => {
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  return { noise: tex(noise), normal: tex(normal) };
}
