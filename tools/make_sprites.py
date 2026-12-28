"""Draw the site's pixel sprites (original art). pip install pillow; python tools/make_sprites.py"""
import math, pathlib, random
from PIL import Image, ImageDraw
OUT = pathlib.Path(__file__).parent.parent / 'public/sprites'; OUT.mkdir(parents=True, exist_ok=True)

def d20(n=68):
    im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); c = n / 2 - .5
    pt = lambda a, r: (c + r * math.sin(math.radians(a)), c - r * math.cos(math.radians(a)))
    O, T = [pt(a, n * .465) for a in range(0, 360, 60)], [pt(a, n * .28) for a in (0, 120, 240)]
    faces = [([O[0], O[1], T[0]], 'f6ead0'), ([O[1], T[0], T[1]], 'ecdcb8'), ([O[1], O[2], T[1]], 'd9c597'), ([O[2], O[3], T[1]], 'c4ad7a'),
             ([O[3], T[1], T[2]], 'd4bf90'), ([O[3], O[4], T[2]], 'd0ba8a'), ([O[4], O[5], T[2]], 'eadab6'), ([O[5], T[2], T[0]], 'f8efd9'),
             ([O[5], O[0], T[0]], 'fffaf0'), (T, 'fff6e0')]
    for p, col in faces: d.polygon(p, fill='#' + col)
    for p, _ in faces: d.line(p + [p[0]], fill='#c89a2b', width=2)
    d.line(O + [O[0]], fill='#8a6412', width=2)
    for a, b in ((O[5], O[0]), (T[2], T[0])):                         # glints on the edges facing the light
        for k in (.3, .36, .42, .6): d.point((a[0] + (b[0]-a[0])*k, a[1] + (b[1]-a[1])*k), fill='#fff3b8')
    im.save(OUT / 'd20.png')

def observatory(n=72):
    R = random.Random(11); im = Image.new('RGB', (n, n)); p = im.load(); d = ImageDraw.Draw(im)
    bands = [(10, 14, 38), (16, 24, 60), (28, 40, 88), (52, 62, 120), (96, 84, 140)]
    for y in range(n):
        for x in range(n):
            t = y / 52 * 4; i = min(3, int(t)); f = t - i                # ordered dithering between sky bands
            p[x, y] = bands[min(4, i + (f > ((x % 2) * 2 + (y % 2) * 3 + .5) / 6))]
            m = abs((x * .8 + y) - 44) / 9 + R.random() * .9               # a Milky Way streak
            if m < 1 and y < 46: p[x, y] = [(214, 190, 170), (150, 130, 160), (104, 100, 150)][min(2, int(m * 3))]
    for _ in range(46): p[R.randrange(n), R.randrange(44)] = R.choice([(255, 255, 255), (190, 210, 255), (255, 232, 190)])
    d.point([(12, 11), (11, 12), (13, 12), (12, 13), (12, 12)], fill='#fff')
    for x in range(n):                                                    # hills
        d.line([(x, 52 + int(4 * math.sin(x / 9)) + (x % 3 == 0)), (x, n)], fill='#1b2a4a')
        d.line([(x, 60 + int(3 * math.sin(x / 13 + 2))), (x, n)], fill='#0e1730')
    d.rectangle([25, 42, 51, 60], fill='#aeb8cc'); d.rectangle([25, 42, 30, 60], fill='#dfe5f0'); d.rectangle([46, 42, 51, 60], fill='#7e8aa6')
    d.pieslice([22, 22, 54, 60], 180, 360, fill='#c9d1e0'); d.pieslice([22, 22, 40, 60], 180, 270, fill='#f2f5fa')
    d.pieslice([40, 24, 54, 58], 270, 360, fill='#93a0bb'); d.rectangle([21, 40, 55, 42], fill='#5b6784')
    d.polygon([(33, 23), (39, 22), (42, 39), (34, 39)], fill='#141c36')   # slit
    d.line([(38, 36), (31, 18)], fill='#e0a93a', width=4); d.line([(37, 36), (30, 18)], fill='#ffd978', width=1); d.line([(29, 18), (33, 16)], fill='#8a6412', width=2)
    d.rectangle([35, 50, 41, 60], fill='#3a2c4a'); d.point((40, 55), fill='#ffd978'); d.rectangle([28, 47, 32, 51], fill='#ffd978'); d.rectangle([45, 47, 48, 51], fill='#ffb84d')
    im.save(OUT / 'observatory.png')

d20(); observatory()
