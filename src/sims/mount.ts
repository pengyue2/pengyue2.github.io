// Turns <div data-sim="..."> placeholders inside articles into running simulations.
//   <div data-sim="live"  data-map="maze-01"></div>           playable, logic in engine.ts
//   <div data-sim="galaxy"></div>                         layer-by-layer galaxy render
//   <div data-sim="trace" data-src="/traces/demo.json"></div> replays a Python recording
import { World, type MapDef, type Params, type State, type Vec } from './engine';
import { COLORS, draw } from './draw';
import { createGalaxy, type Options } from './galaxy';

const maps = import.meta.glob<MapDef>('./maps/*.json', { eager: true, import: 'default' });
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function shell(el: HTMLElement, label: string) {
  el.className = 'sim'; el.replaceChildren();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label); canvas.tabIndex = 0;
  const bar = document.createElement('div'); bar.className = 'sim-bar';
  const key = document.createElement('p'); key.className = 'sim-key';
  for (const s of Object.keys(COLORS)) { const k = document.createElement('span'); k.style.setProperty('--c', COLORS[s as State]); k.textContent = s; key.append(k); }
  el.append(canvas, bar, key);
  return { canvas, bar };
}
const button = (text: string, fn: () => void) => { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = text; b.onclick = fn; return b; };
/** Animation loop that pauses off-screen. Returns a stop function. */
function loop(el: HTMLElement, fn: (dt: number) => void) {
  let id = 0, t0 = 0, visible = false;
  const tick = (t: number) => { fn(Math.max(0, Math.min(0.05, (t - t0) / 1000))); t0 = t; id = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting === visible) return; visible = e.isIntersecting; cancelAnimationFrame(id); if (visible) { t0 = performance.now(); id = requestAnimationFrame(tick); } });
  io.observe(el);
  return () => { io.disconnect(); cancelAnimationFrame(id); };
}

function live(el: HTMLElement) {
  const map = maps[`./maps/${el.dataset.map}.json`];
  if (!map) { el.textContent = `Map "${el.dataset.map}" not found.`; return () => {}; }
  const w = new World(map), { canvas, bar } = shell(el, 'Top-down maze with patrolling guards and their vision cones. Move with arrow keys, WASD or by dragging.');
  let running = !reduced();
  const keys = new Set<string>(); let aim: Vec | null = null;
  const dirs: Record<string, Vec> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const at = (e: PointerEvent): Vec => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * map.grid[0].length, ((e.clientY - r.top) / r.height) * map.grid.length]; };
  canvas.addEventListener('keydown', (e) => { if (dirs[e.code]) { keys.add(e.code); e.preventDefault(); e.stopPropagation(); } });
  canvas.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => { if (w.caught) w.reset(); canvas.setPointerCapture(e.pointerId); aim = at(e); });
  canvas.addEventListener('pointermove', (e) => { if (aim) aim = at(e); });
  for (const n of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(n, () => { aim = null; });

  const play = button(running ? 'Pause' : 'Play', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; });
  bar.append(play, button('Reset', () => { w.reset(); canvas.focus(); }));
  const slider = (name: string, k: keyof Params, min: number, max: number, step: number, unit: string) => {
    const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
    Object.assign(i, { type: 'range', min, max, step }); i.value = String(w.params[k]);
    const set = () => { w.params[k] = +i.value; o.textContent = i.value + unit; }; i.oninput = set; set();
    l.append(name, i, o); bar.append(l);
  };
  slider('Vision angle', 'fov', 20, 160, 5, '°'); slider('Vision range', 'range', 2, 12, 0.5, ' cells');

  return loop(el, (dt) => {
    if (running) {
      let d: Vec = [0, 0]; keys.forEach((k) => { d = [d[0] + dirs[k][0], d[1] + dirs[k][1]]; });
      if (aim) { const v: Vec = [aim[0] - w.player[0], aim[1] - w.player[1]]; if (Math.hypot(...v) > 0.2) d = v; }
      w.movePlayer(d, dt); w.step(dt);
    }
    el.dataset.states = w.guards.map((g) => g.state).join();
    draw(canvas, map, w.params, w, w.caught ? 'Caught! Click to retry' : '');
  });
}

interface Trace { map: MapDef; fps: number; states: State[]; frames: { p: Vec; g: [number, number, number, number, number][] }[] }
function trace(el: HTMLElement) {
  const { canvas, bar } = shell(el, 'Replay of a Python simulation: guards, vision cones and an intruder in a maze.');
  let stop = () => {}, dead = false;
  fetch(el.dataset.src!).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((t: Trace) => {
    if (dead) return;
    let f = 0, running = !reduced();
    const play = button(running ? 'Pause' : 'Play', () => { running = !running; play.textContent = running ? 'Pause' : 'Play'; });
    const l = document.createElement('label'), i = document.createElement('input');
    Object.assign(i, { type: 'range', min: 0, max: t.frames.length - 1, step: 1, value: 0 }); i.oninput = () => { f = +i.value; };
    l.append('Time', i); bar.append(play, l);
    stop = loop(el, (dt) => {
      if (running) { f = (f + dt * t.fps) % t.frames.length; i.value = String(Math.floor(f)); }
      const k = t.frames[Math.floor(f)];
      draw(canvas, t.map, t.map.params, { player: k.p, guards: k.g.map(([x, y, h, s, m]) => ({ pos: [x, y], heading: h, state: t.states[s], meter: m })) });
    });
  }).catch((e) => { console.error(e); el.textContent = 'This recording could not load.'; });
  return () => { dead = true; stop(); };
}

function galaxy(el: HTMLElement) {
  el.className = 'sim galaxy'; el.replaceChildren();
  const canvas = document.createElement('canvas'), bar = document.createElement('div'); bar.className = 'sim-bar';
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Computed picture of the Milky Way. The controls below switch its layers on and off.');
  el.append(canvas, bar);
  const o: Options = { model: 'photo', band: true, core: true, dust: true, stars: true, redden: true, amount: 1, thick: 1 };
  let paint: ((o: Options) => void) | undefined, id = 0;
  const redraw = () => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { paint ??= createGalaxy(canvas); paint(o); }); };
  const views = (['photo', 'sim'] as const).map((m) => { const b = button(m === 'photo' ? 'From inside' : 'From outside', () => { o.model = m; views.forEach((v) => v.setAttribute('aria-pressed', String(v === b))); redraw(); }); b.setAttribute('aria-pressed', String(m === o.model)); return b; });
  bar.append(...views);
  for (const [k, name] of [['band', 'Disc'], ['core', 'Bulge'], ['dust', 'Dust'], ['redden', 'Dust reddens light'], ['stars', 'Stars']] as const) {
    const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.checked = o[k]; i.onchange = () => { o[k] = i.checked; redraw(); }; l.append(i, name); bar.append(l);
  }
  for (const [k, name, lo, hi] of [['amount', 'Dust amount', 0, 3], ['thick', 'Disc thickness', 0.4, 2.5]] as const) {
    const l = document.createElement('label'), i = document.createElement('input'), out = document.createElement('output');
    Object.assign(i, { type: 'range', min: lo, max: hi, step: 0.1 }); i.value = '1'; out.textContent = '1×';
    i.oninput = () => { o[k] = +i.value; out.textContent = i.value + '×'; redraw(); }; l.append(name, i, out); bar.append(l);
  }
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); redraw(); } }); io.observe(el);
  return () => { io.disconnect(); cancelAnimationFrame(id); };
}

/** Start every simulation under root. Returns one function that stops them all. */
export function mountSims(root: ParentNode) {
  const stops = [...root.querySelectorAll<HTMLElement>('[data-sim]')].map((el) => ({ trace, galaxy }[el.dataset.sim!] ?? live)(el));
  return () => stops.forEach((s) => s());
}
