"""Turn ANY galaxy image into the site's split background.

    pip install pillow
    python tools/split_background.py my_photo.jpg mygalaxy --angle -33 --center 0.52

--angle   degrees to rotate (counter-clockwise) so the galactic plane is horizontal
--center  where the plane sits after rotation, 0 = top, 1 = bottom
Writes public/backgrounds/<name>-top.webp    (BOTTOM half of the galaxy, for the page top)
   and public/backgrounds/<name>-bottom.webp (TOP half, for the page bottom).
Then set "background": "<name>" in src/content/site.json.
"""
import argparse, math, pathlib
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument('image'); p.add_argument('name')
p.add_argument('--angle', type=float, default=0); p.add_argument('--center', type=float, default=.5)
p.add_argument('--out', default=str(pathlib.Path(__file__).parent.parent / 'public/backgrounds'))
a = p.parse_args()
im = Image.open(a.image).convert('RGB')
if a.angle:                                   # rotate, then crop the largest corner-free rectangle
    w, h = im.size; t = math.radians(abs(a.angle)); s, c = math.sin(t), math.cos(t)
    lo, hi = min(w, h), max(w, h)
    if lo <= 2 * s * c * hi:
        cw, ch = ((lo/2/s, lo/2/c) if w >= h else (lo/2/c, lo/2/s))
    else:
        d = c*c - s*s; cw, ch = (w*c - h*s)/d, (h*c - w*s)/d
    im = im.rotate(a.angle, Image.BICUBIC, expand=True); W, H = im.size
    im = im.crop((int((W-cw)/2), int((H-ch)/2), int((W+cw)/2), int((H+ch)/2)))
W, H = im.size; mid = int(H * a.center)
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
im.crop((0, mid, W, H)).save(out / f'{a.name}-top.webp', quality=82)
im.crop((0, 0, W, mid)).save(out / f'{a.name}-bottom.webp', quality=82)
print('wrote', out / f'{a.name}-top.webp', 'and', out / f'{a.name}-bottom.webp', 'from', im.size)
