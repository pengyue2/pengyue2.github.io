"""Prototype guard AI in Python, then replay it on the site. Standard library only.

    python tools/stealth_prototype.py          # writes public/traces/demo.json

Show the result in any article with:
    <div data-sim="trace" data-src="/traces/demo.json"></div>

Change update_guard() freely. The website only needs each frame's positions,
headings, state numbers and meters, in the format written by main().
"""
import json, math, pathlib
from collections import deque

ROOT = pathlib.Path(__file__).parent.parent
MAP = json.loads((ROOT / 'src/sims/maps/maze-01.json').read_text())
P, GRID = MAP['params'], MAP['grid']
STATES = ['patrol', 'suspicious', 'alert', 'search']
PATROL, SUSPICIOUS, ALERT, SEARCH = range(4)
FPS, SECONDS = 20, 45
INTRUDER = [[1, 11], [9, 11], [9, 9], [7, 9], [7, 7], [9, 5], [9, 1], [1, 1], [3, 5], [1, 7], [1, 11]]

wall = lambda x, y: GRID[int(y)][int(x)] == '#'
centre = lambda c: (c[0] + .5, c[1] + .5)
cell = lambda p: (int(p[0]), int(p[1]))
wrap = lambda a: math.atan2(math.sin(a), math.cos(a))

def line_of_sight(a, b, step=.05):
    n = max(1, int(math.dist(a, b) / step))
    return not any(wall(a[0] + (b[0]-a[0])*i/n, a[1] + (b[1]-a[1])*i/n) for i in range(n + 1))

def route(start, goal):
    prev, q = {start: None}, deque([start])
    while q:
        c = q.popleft()
        if c == goal:
            out = []
            while c: out.append(c); c = prev[c]
            return out[::-1][1:]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (c[0] + dx, c[1] + dy)
            if n not in prev and not wall(*n): prev[n] = c; q.append(n)
    return []

class Agent:
    def __init__(self, start):
        self.pos, self.heading, self.path, self.goal = centre(start), 0., [], None
    def turn(self, to, rate, dt):
        d = wrap(to - self.heading); self.heading += math.copysign(min(abs(d), rate*dt), d); return abs(d)
    def walk(self, goal, speed, dt):
        goal = tuple(goal)
        if goal != self.goal: self.goal, self.path = goal, route(cell(self.pos), goal) or [cell(self.pos)]
        if not self.path: return True
        c = centre(self.path[0]); d = math.dist(self.pos, c)
        if d > 1e-3:
            a = math.atan2(c[1]-self.pos[1], c[0]-self.pos[0])
            if self.turn(a, 6, dt) < .9:
                s = min(d, speed*dt); self.pos = (self.pos[0] + math.cos(a)*s, self.pos[1] + math.sin(a)*s)
        if math.dist(self.pos, c) < .02: self.path.pop(0)
        return not self.path

class Guard(Agent):
    def __init__(self, patrol):
        super().__init__(patrol[0]); self.patrol, self.leg = patrol, 1
        self.state, self.meter, self.timer, self.last = PATROL, 0., 0., self.pos

def update_guard(g, target, dt):
    d = math.dist(g.pos, target); a = math.atan2(target[1]-g.pos[1], target[0]-g.pos[0])
    seen = d <= P['range'] and abs(wrap(a - g.heading)) <= math.radians(P['fov']/2) and line_of_sight(g.pos, target)
    # Suspicion accumulates like flux on a detector: 1 / distance squared.
    rate = P['gain'] / max(1, d*d) if seen else (0 if g.state == ALERT else -.25)
    g.meter = min(1, max(0, g.meter + rate*dt))
    if seen: g.last = target
    if g.meter >= 1 and g.state != ALERT: g.state, g.goal, g.timer = ALERT, None, 0
    if g.state == PATROL:
        if g.meter > .3: g.state, g.timer = SUSPICIOUS, 0
        elif g.walk(g.patrol[g.leg], P['guardSpeed'], dt): g.leg = (g.leg + 1) % len(g.patrol)
    elif g.state == SUSPICIOUS:
        g.timer += dt
        if g.timer < 1: g.turn(math.atan2(g.last[1]-g.pos[1], g.last[0]-g.pos[0]), 5, dt)
        elif g.walk(cell(g.last), P['guardSpeed'], dt): g.state, g.timer = SEARCH, P['searchTime']/2
    elif g.state == ALERT:
        g.timer = 0 if seen else g.timer + dt
        there = g.walk(cell(target if seen else g.last), P['chaseSpeed'], dt)
        if not seen and (there or g.timer > 5): g.state, g.timer, g.meter, g.goal = SEARCH, P['searchTime'], .6, None
    else:
        g.timer -= dt; g.heading += (math.sin(g.timer*1.6)*2.4 + .6)*dt
        if g.timer <= 0: g.state, g.meter, g.goal = PATROL, 0, None

def main():
    guards = [Guard(g['patrol']) for g in MAP['guards']]
    intruder, leg, frames, dt = Agent(INTRUDER[0]), 1, [], 1/FPS
    for _ in range(FPS * SECONDS):
        if intruder.walk(INTRUDER[leg], 2.4, dt): leg = (leg + 1) % len(INTRUDER)
        for g in guards: update_guard(g, intruder.pos, dt)
        r = lambda v: round(v, 3)
        frames.append({'p': [r(v) for v in intruder.pos],
                       'g': [[r(g.pos[0]), r(g.pos[1]), r(wrap(g.heading)), g.state, r(g.meter)] for g in guards]})
    out = ROOT / 'public/traces/demo.json'; out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps({'map': MAP, 'fps': FPS, 'states': STATES, 'frames': frames}, separators=(',', ':')))
    used = sorted({STATES[g[3]] for f in frames for g in f['g']})
    print(f'wrote {out.name}: {len(frames)} frames, states seen: {used}')

if __name__ == '__main__': main()
