"""Render the two original placeholder galaxies (no third-party imagery).

    pip install numpy opencv-python-headless
    python tools/render_galaxy.py /tmp/out      # writes sim.png and photo.png
Then split each with tools/split_background.py.
"""
import sys, os
import numpy as np, cv2

W, H = 2560, 1280
rng = np.random.default_rng(42)

def fbm(sx, sy, octaves=6):
    """Fractal noise in 0..1; sx/sy = number of blobs across at the coarsest level."""
    out = np.zeros((H, W), np.float32); amp = 1.0
    for o in range(octaves):
        n = rng.random((max(2, int(sy * 2**o)), max(2, int(sx * 2**o))), dtype=np.float32)
        out += amp * cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC); amp *= 0.55
    return (out - out.min()) / (out.max() - out.min())

def stars(img, n, prob=None, lo=.15, hi=1., power=5, big=0.01):
    k = 0
    while k < n:
        x, y = rng.integers(2, W-3), rng.integers(2, H-3)
        if prob is not None and rng.random() > prob[y, x]: 
            k += .2; continue
        k += 1
        b = lo + (hi - lo) * rng.random()**power
        tint = np.array([1, 1, 1]) + (rng.random() - .4) * np.array([-.25, 0, .3])
        img[y, x] += b * tint
        if rng.random() < big: cv2.circle(img, (int(x), int(y)), 1, (b*tint).tolist(), -1, cv2.LINE_AA)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
x = (xx - W/2) / (W/2); z = (yy - H/2) / (W/2)

def simulated():
    ax = abs(x)
    edge = 1 / (1 + np.exp((ax - .80) / .035))
    hz = .007 + .010 * np.exp(-ax / .35)
    n = fbm(40, 60)
    disk = 1.5 * np.exp(-ax / .42) / np.cosh(np.clip(z / hz, -30, 30))**2 * edge * (.55 + .9 * n)
    glow = .16 * np.exp(-ax / .30) * np.exp(-abs(z) / .035) * edge
    r = np.sqrt(x**2 + (z / .62)**2)
    bulge = 1.9 * np.exp(-(r / .085)**1.25)
    tau = 2.6 * np.exp(-(z / .0065)**2) * np.clip(fbm(50, 30) * 2 - .55, 0, 1.3) / (1 + np.exp((ax - .62) / .05))
    col = lambda f, c: f[..., None] * np.array(c, np.float32)
    img = col(bulge, (1, .93, .80)) + col(glow, (1, .62, .35)) + col(disk * np.exp(-ax/.25), (1, .85, .68)) \
        + col(disk * (1 - np.exp(-ax/.25)), (.68, .82, 1.15))
    img *= np.exp(-tau[..., None] * np.array([.7, 1., 1.35]))
    for _ in range(95):                                   # globular clusters
        rad = abs(rng.normal(0, .16)) + .05; th = rng.random() * 2*np.pi
        cx, cy = int(W/2 + rad*np.cos(th)*W/2), int(H/2 + rad*np.sin(th)*W/2)
        if 4 < cx < W-4 and 4 < cy < H-4:
            cv2.circle(img, (cx, cy), int(rng.integers(1, 4)), (1., .93, .75), -1, cv2.LINE_AA)
    stars(img, 1600, power=4, big=.03)
    return img

def photographic():
    wob = (fbm(5, 2, 3) - .5) * .05
    zz = z + wob
    band = np.exp(-abs(zz / .15)**1.4) * (.38 + .62 * np.exp(-(x/.55)**2))
    core = 1.1 * np.exp(-((x/.17)**2 + (zz/.07)**2))
    n1, n2 = fbm(9, 7, 7), fbm(16, 9, 7)
    ridge = 1 - abs(2*n1 - 1)
    lane = np.exp(-((zz + .012) / .055)**2)
    tau = 3.4 * lane * np.clip(ridge * 1.5 - .75, 0, 1) + 1.1 * np.clip(n2 - .45, 0, 1) * np.exp(-(zz/.12)**2)
    light = band * (.45 + .75 * n2) + core
    img = light[..., None] * np.array([1., .86, .70], np.float32) * .72
    img += (np.exp(-abs(zz/.26)**1.5) * .10)[..., None] * np.array([.7, .8, 1.1], np.float32)
    img *= np.exp(-tau[..., None] * np.array([.75, 1.05, 1.4]))
    prob = np.clip(.12 + band * np.exp(-tau * .8), 0, 1)
    stars(img, 60000, prob, lo=.12, hi=1.3, power=3, big=.05)
    return img

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name, f in (('sim', simulated), ('photo', photographic)):
        im = np.clip(1 - np.exp(-1.5 * np.maximum(f(), 0)), 0, 1)
        cv2.imwrite(f'{out}/{name}.png', (im[..., ::-1] * 255).astype(np.uint8))
    # starfield tile for the infinite middle section
    T = 640; t = np.zeros((T, T, 3), np.float32)
    for _ in range(150):
        b = .15 + .6 * rng.random()**4
        t[rng.integers(0, T), rng.integers(0, T)] = b
    for _ in range(5):
        a, c = rng.integers(2, T-2, 2); t[a, c-1:c+2] = .5; t[a-1:a+2, c] = .5; t[a, c] = .9
    cv2.imwrite(f'{out}/stars.png', (t*255).astype(np.uint8))
