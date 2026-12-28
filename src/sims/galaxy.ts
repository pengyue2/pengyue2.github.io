// Browser version of tools/render_galaxy.py at lower resolution, so readers can switch each layer on and off.
export interface Options { model: 'photo' | 'sim'; band: boolean; core: boolean; dust: boolean; stars: boolean; redden: boolean; amount: number; thick: number }
const W = 960, H = 480;

function random(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Fractal noise from 0 to 1: random grids, each twice as fine and about half as strong as the last. */
function fbm(rnd: () => number, sx: number, sy: number, octaves: number) {
  const out = new Float32Array(W * H); let amp = 1;
  for (let o = 0; o < octaves; o++, amp *= 0.55) {
    const nx = sx * 2 ** o, ny = sy * 2 ** o;
    if (nx > W) break;
    const g = Float32Array.from({ length: (nx + 1) * (ny + 1) }, rnd);
    for (let y = 0, i = 0; y < H; y++) {
      const v = (y / H) * ny, y0 = Math.floor(v), fy = v - y0, wy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < W; x++, i++) {
        const u = (x / W) * nx, x0 = Math.floor(u), fx = u - x0, wx = fx * fx * (3 - 2 * fx), k = y0 * (nx + 1) + x0;
        out[i] += amp * ((g[k] * (1 - wx) + g[k + 1] * wx) * (1 - wy) + (g[k + nx + 1] * (1 - wx) + g[k + nx + 2] * wx) * wy);
      }
    }
  }
  let lo = Infinity, hi = -Infinity; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return out.map((v) => (v - lo) / (hi - lo));
}

export function createGalaxy(canvas: HTMLCanvasElement) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!, px = ctx.createImageData(W, H), rnd = random(42), { exp, abs, max, min } = Math;
  const wob = fbm(rnd, 5, 2, 3), n1 = fbm(rnd, 9, 7, 7), n2 = fbm(rnd, 16, 9, 7), fine = fbm(rnd, 40, 60, 4), lane = fbm(rnd, 50, 30, 4);
  const stars = Array.from({ length: 16000 }, () => ({ i: Math.floor(rnd() * W * H), keep: rnd(), b: rnd(), c: rnd() - 0.4 }));
  const globulars = Array.from({ length: 95 }, () => { const r = abs(Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283 * rnd()) * 0.16) + 0.05, a = rnd() * 6.283; return [W / 2 + (r * Math.cos(a) * W) / 2, H / 2 + (r * Math.sin(a) * W) / 2, 0.5 + rnd()]; });
  const img = new Float32Array(W * H * 3), prob = new Float32Array(W * H);

  return (o: Options) => {
    const k = o.redden ? (o.model === 'photo' ? [0.75, 1.05, 1.4] : [0.7, 1, 1.35]) : [1, 1, 1];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const X = (x - W / 2) / (W / 2), Z = (y - H / 2) / (W / 2), ax = abs(X);
      let r = 0, g = 0, b = 0, tau = 0, band = 0;
      if (o.model === 'photo') {
        const z = Z + (wob[i] - 0.5) * 0.05;
        band = exp(-((abs(z) / (0.15 * o.thick)) ** 1.4)) * (0.38 + 0.62 * exp(-((X / 0.55) ** 2)));
        const L = 0.72 * ((o.band ? band * (0.45 + 0.75 * n2[i]) : 0) + (o.core ? 1.1 * exp(-((X / 0.17) ** 2 + (z / 0.07) ** 2)) : 0));
        const haze = o.band ? exp(-((abs(z) / 0.26) ** 1.5)) * 0.1 : 0;
        r = L + 0.7 * haze; g = 0.86 * L + 0.8 * haze; b = 0.7 * L + 1.1 * haze;
        const ridge = 1 - abs(2 * n1[i] - 1);
        tau = 3.4 * exp(-(((z + 0.012) / 0.055) ** 2)) * max(0, min(1, ridge * 1.5 - 0.75)) + 1.1 * max(0, n2[i] - 0.45) * exp(-((z / 0.12) ** 2));
      } else {
        const edge = 1 / (1 + exp((ax - 0.8) / 0.035)), h = (0.007 + 0.01 * exp(-ax / 0.35)) * o.thick, inner = exp(-ax / 0.25);
        const D = o.band ? (1.5 * exp(-ax / 0.42) * edge * (0.55 + 0.9 * fine[i])) / Math.cosh(min(30, abs(Z / h))) ** 2 : 0;
        const glow = o.band ? 0.16 * exp(-ax / 0.3) * exp(-abs(Z) / 0.035) * edge : 0;
        const B = o.core ? 1.9 * exp(-((Math.hypot(X, Z / 0.62) / 0.085) ** 1.25)) : 0;
        r = B + glow + D * (inner + 0.68 * (1 - inner)); g = 0.93 * B + 0.62 * glow + D * (0.85 * inner + 0.82 * (1 - inner)); b = 0.8 * B + 0.35 * glow + D * (0.68 * inner + 1.15 * (1 - inner));
        tau = (2.6 * exp(-((Z / 0.0065) ** 2)) * max(0, min(1.3, lane[i] * 2 - 0.55))) / (1 + exp((ax - 0.62) / 0.05));
      }
      tau = o.dust ? tau * o.amount : 0;
      img[i * 3] = r * exp(-tau * k[0]); img[i * 3 + 1] = g * exp(-tau * k[1]); img[i * 3 + 2] = b * exp(-tau * k[2]);
      prob[i] = o.model === 'photo' ? min(1, 0.12 + band * exp(-tau * 0.8)) : 0.05;
    }
    if (o.stars) for (const s of stars) if (s.keep < prob[s.i]) { const v = 0.12 + 1.1 * s.b ** 3; img[s.i * 3] += v * (1 - 0.25 * s.c); img[s.i * 3 + 1] += v; img[s.i * 3 + 2] += v * (1 + 0.3 * s.c); }
    for (let i = 0; i < W * H; i++) { for (let c = 0; c < 3; c++) px.data[i * 4 + c] = 255 * (1 - exp(-1.5 * img[i * 3 + c])); px.data[i * 4 + 3] = 255; }
    ctx.putImageData(px, 0, 0);
    if (o.stars && o.model === 'sim') { ctx.fillStyle = '#fff0c4'; for (const [x, y, r] of globulars) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } }
  };
}
