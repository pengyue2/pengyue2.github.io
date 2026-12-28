// Guard logic with no drawing code, so it can be tested or ported on its own.
// Mirrors tools/stealth_prototype.py. Units: one map cell, seconds, radians.
export type Vec = [number, number];
export interface Params { fov: number; range: number; guardSpeed: number; chaseSpeed: number; playerSpeed: number; gain: number; searchTime: number }
export interface MapDef { name: string; grid: string[]; player: Vec; guards: { patrol: Vec[] }[]; params: Params }
export type State = 'patrol' | 'suspicious' | 'alert' | 'search';
export interface Guard { pos: Vec; heading: number; state: State; meter: number; patrol: Vec[]; leg: number; last: Vec; timer: number; path: Vec[]; goal: string }

const centre = (c: Vec): Vec => [c[0] + 0.5, c[1] + 0.5];
const cell = (p: Vec): Vec => [Math.floor(p[0]), Math.floor(p[1])];
const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const isWall = (m: MapDef, x: number, y: number) => (m.grid[Math.floor(y)]?.[Math.floor(x)] ?? '#') === '#';

/** Distance from p to the first wall along an angle, up to max. */
export function ray(m: MapDef, p: Vec, angle: number, max: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let cx = Math.floor(p[0]), cy = Math.floor(p[1]), t = 0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const ix = Math.abs(1 / dx), iy = Math.abs(1 / dy);
  let tx = (dx > 0 ? cx + 1 - p[0] : p[0] - cx) * ix, ty = (dy > 0 ? cy + 1 - p[1] : p[1] - cy) * iy;
  while (t < max) {
    if (tx < ty) { t = tx; tx += ix; cx += sx; } else { t = ty; ty += iy; cy += sy; }
    if (isWall(m, cx, cy)) return Math.min(t, max);
  }
  return max;
}

export function sees(m: MapDef, g: { pos: Vec; heading: number }, target: Vec, p: Params) {
  const d = dist(g.pos, target), a = Math.atan2(target[1] - g.pos[1], target[0] - g.pos[0]);
  return d <= p.range && Math.abs(wrap(a - g.heading)) <= (p.fov * Math.PI) / 360 && ray(m, g.pos, a, d) >= d - 1e-6;
}

/** Shortest route on the grid (breadth-first search), as cells after the start. */
export function route(m: MapDef, from: Vec, to: Vec): Vec[] {
  const key = (c: Vec) => c[1] * 1000 + c[0], prev = new Map<number, Vec | null>([[key(from), null]]), q: Vec[] = [from];
  for (const c of q) {
    if (c[0] === to[0] && c[1] === to[1]) {
      const out: Vec[] = []; let k: Vec | null = c;
      while (k) { out.push(k); k = prev.get(key(k))!; }
      return out.reverse().slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: Vec = [c[0] + dx, c[1] + dy];
      if (!isWall(m, n[0], n[1]) && !prev.has(key(n))) { prev.set(key(n), c); q.push(n); }
    }
  }
  return [];
}

export class World {
  player!: Vec; guards!: Guard[]; caught = false; time = 0; params: Params;
  constructor(public map: MapDef) { this.params = { ...map.params }; this.reset(); }

  reset() {
    this.player = centre(this.map.player); this.caught = false; this.time = 0;
    this.guards = this.map.guards.map(({ patrol }) => ({
      pos: centre(patrol[0]), heading: Math.atan2(patrol[1][1] - patrol[0][1], patrol[1][0] - patrol[0][0]),
      state: 'patrol', meter: 0, patrol, leg: 1, last: centre(patrol[0]), timer: 0, path: [], goal: '',
    }));
  }

  private turn(g: Guard, to: number, rate: number, dt: number) {
    const d = wrap(to - g.heading); g.heading += Math.sign(d) * Math.min(Math.abs(d), rate * dt); return Math.abs(d);
  }
  /** Walk towards a cell; true once there. */
  private walk(g: Guard, to: Vec, speed: number, dt: number) {
    const goal = to.join();
    if (g.goal !== goal) { g.goal = goal; g.path = route(this.map, cell(g.pos), to); if (!g.path.length) g.path = [cell(g.pos)]; }
    const next = g.path[0]; if (!next) return true;
    const c = centre(next), d = dist(g.pos, c);
    if (d > 1e-3) {
      const a = Math.atan2(c[1] - g.pos[1], c[0] - g.pos[0]);
      if (this.turn(g, a, 6, dt) < 0.9) { const s = Math.min(d, speed * dt); g.pos = [g.pos[0] + Math.cos(a) * s, g.pos[1] + Math.sin(a) * s]; }
    }
    if (dist(g.pos, c) < 0.02) g.path.shift();
    return !g.path.length;
  }

  movePlayer(dir: Vec, dt: number) {
    const n = Math.hypot(...dir); if (!n || this.caught) return;
    const r = 0.26, s = (this.params.playerSpeed * dt) / Math.max(1, n);
    const free = (x: number, y: number) => ![[-r, -r], [r, -r], [-r, r], [r, r]].some(([a, b]) => isWall(this.map, x + a, y + b));
    const [x, y] = this.player, nx = x + dir[0] * s, ny = y + dir[1] * s;
    if (free(nx, y)) this.player[0] = nx;
    if (free(this.player[0], ny)) this.player[1] = ny;
    // Nudge towards the corridor centre so corners are easy to take.
    const k = Math.min(1, 8 * dt);
    if (Math.abs(dir[0]) > Math.abs(dir[1]) * 2) { const t = Math.floor(y) + 0.5; if (free(this.player[0], this.player[1] + (t - y) * k)) this.player[1] += (t - y) * k; }
    if (Math.abs(dir[1]) > Math.abs(dir[0]) * 2) { const t = Math.floor(x) + 0.5; if (free(this.player[0] + (t - x) * k, this.player[1])) this.player[0] += (t - x) * k; }
  }

  step(dt: number) {
    if (this.caught) return;
    this.time += dt;
    for (const g of this.guards) {
      const p = this.params, seen = sees(this.map, g, this.player, p), d = dist(g.pos, this.player);
      // Suspicion accumulates like flux on a detector: rate falls off as 1 / distance squared.
      g.meter = Math.max(0, Math.min(1, g.meter + (seen ? p.gain / Math.max(1, d * d) : g.state === 'alert' ? 0 : -0.25) * dt));
      if (seen) g.last = [...this.player];
      if (g.meter >= 1 && g.state !== 'alert') { g.state = 'alert'; g.goal = ''; g.timer = 0; }

      if (g.state === 'patrol') {
        if (g.meter > 0.3) { g.state = 'suspicious'; g.timer = 0; }
        else if (this.walk(g, g.patrol[g.leg], p.guardSpeed, dt)) g.leg = (g.leg + 1) % g.patrol.length;
      } else if (g.state === 'suspicious') {
        // Stop and stare, then go and look.
        g.timer += dt;
        if (g.timer < 1) this.turn(g, Math.atan2(g.last[1] - g.pos[1], g.last[0] - g.pos[0]), 5, dt);
        else if (this.walk(g, cell(g.last), p.guardSpeed, dt)) { g.state = 'search'; g.timer = p.searchTime / 2; }
      } else if (g.state === 'alert') {
        g.timer = seen ? 0 : g.timer + dt;
        const there = this.walk(g, cell(seen ? this.player : g.last), p.chaseSpeed, dt);
        if (d < 0.6) this.caught = true;
        else if (!seen && (there || g.timer > 5)) { g.state = 'search'; g.timer = p.searchTime; g.meter = 0.6; g.goal = ''; }
      } else {
        g.timer -= dt; g.heading += Math.sin(g.timer * 1.6) * 2.4 * dt + 0.6 * dt;
        if (g.timer <= 0) { g.state = 'patrol'; g.meter = 0; g.goal = ''; }
      }
    }
  }
}
