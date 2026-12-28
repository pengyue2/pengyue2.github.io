import { ray, type MapDef, type Params, type State, type Vec } from './engine';
export interface View { player: Vec; guards: { pos: Vec; heading: number; state: State; meter: number }[] }
export const COLORS: Record<State, string> = { patrol: '#7fb2ff', suspicious: '#ffd166', alert: '#ff5d5d', search: '#ff9f43' };

export function draw(c: HTMLCanvasElement, m: MapDef, p: Pick<Params, 'fov' | 'range'>, v: View, banner = '') {
  const cols = m.grid[0].length, rows = m.grid.length, s = Math.round((c.clientWidth * Math.min(devicePixelRatio || 1, 2)) / cols);
  if (!s) return;
  if (c.width !== cols * s) { c.width = cols * s; c.height = rows * s; }
  const g = c.getContext('2d')!;
  g.setTransform(s, 0, 0, s, 0, 0); g.fillStyle = '#10183a'; g.fillRect(0, 0, cols, rows);
  const fov = (p.fov * Math.PI) / 180;
  for (const n of v.guards) {
    g.beginPath(); g.moveTo(...n.pos);
    for (let i = 0; i <= 90; i++) { const a = n.heading - fov / 2 + (fov * i) / 90, r = ray(m, n.pos, a, p.range); g.lineTo(n.pos[0] + Math.cos(a) * r, n.pos[1] + Math.sin(a) * r); }
    g.closePath();
    const f = g.createRadialGradient(...n.pos, 0, ...n.pos, p.range); f.addColorStop(0, COLORS[n.state] + 'cc'); f.addColorStop(1, COLORS[n.state] + '22');
    g.fillStyle = f; g.fill();
  }
  m.grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') { g.fillStyle = '#4763b5'; g.fillRect(x, y, 1.01, 1.01); g.fillStyle = '#6f8ddd'; g.fillRect(x, y, 1.01, 0.14); } }));
  const dot = (q: Vec, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(...q, r, 0, 7); g.fill(); };
  for (const n of v.guards) {
    dot(n.pos, 0.3, COLORS[n.state]);
    g.strokeStyle = '#10183a'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(...n.pos); g.lineTo(n.pos[0] + Math.cos(n.heading) * 0.3, n.pos[1] + Math.sin(n.heading) * 0.3); g.stroke();
    if (n.meter > 0.01) { g.fillStyle = '#000'; g.fillRect(n.pos[0] - 0.42, n.pos[1] - 0.62, 0.84, 0.18); g.fillStyle = COLORS[n.state]; g.fillRect(n.pos[0] - 0.4, n.pos[1] - 0.6, 0.8 * n.meter, 0.14); }
  }
  dot(v.player, 0.26, '#fff');
  if (banner) { g.fillStyle = 'rgb(5 8 22 / .8)'; g.fillRect(0, rows / 2 - 1.2, cols, 2.4); g.fillStyle = '#fff'; g.font = '1px "Jersey Pixel", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(banner, cols / 2, rows / 2); }
}
