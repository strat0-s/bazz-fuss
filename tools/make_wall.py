# Builds assets/wall.jpg (a 2:1 poster-wall collage, also used as the ball's reflection map) and prints a palette.
# Input images live in assets/pins-local/ (gitignored: not mine to republish). Swap in your own photos before publishing.
import glob, random, colorsys, json
from PIL import Image, ImageEnhance, ImageFilter
random.seed(7)
files = sorted(glob.glob("assets/pins-local/*.jpg"))
imgs = []
for f in files:
    try: imgs.append(Image.open(f).convert("RGB"))
    except Exception: pass

# palette: weighted hue histogram over saturated, bright pixels
bins = [[0, 0, 0, 0] for _ in range(12)]  # weight, r, g, b
for im in imgs:
    t = im.copy(); t.thumbnail((48, 48))
    for r, g, b in t.getdata():
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s > 0.55 and v > 0.55:
            k = int(h * 12) % 12; w = s * v
            bins[k][0] += w; bins[k][1] += r * w; bins[k][2] += g * w; bins[k][3] += b * w
top = sorted(range(12), key=lambda k: -bins[k][0])[:6]
pal = ["#%02x%02x%02x" % tuple(int(bins[k][c] / bins[k][0]) for c in (1, 2, 3)) for k in sorted(top, key=lambda k: k)]
json.dump(pal, open("assets/palette.json", "w")); print("palette", pal)

# collage: overlapping rotated posters over a dark base
W, H = 2400, 1200
wall = Image.new("RGB", (W, H), (12, 12, 12))
order = imgs[:] * 2; random.shuffle(order)
for im in order:
    h = random.randint(380, 620); w = int(im.width * h / im.height)
    p = im.resize((w, h), Image.LANCZOS)
    p = ImageEnhance.Contrast(p).enhance(1.15)
    p = p.convert("RGBA").rotate(random.uniform(-9, 9), expand=True, resample=Image.BICUBIC)
    x = random.randint(-80, W - p.width + 80); y = random.randint(-120, H - p.height + 120)
    wall.paste(p, (x, y), p)
wall = ImageEnhance.Brightness(wall).enhance(0.62)
wall = wall.filter(ImageFilter.GaussianBlur(0.6))
# abstraction: push the collage through a swirling flow field until the posters are no longer readable
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
a = np.asarray(wall.resize((1600, 800), Image.LANCZOS)).astype(np.float32) / 255
H, W = a.shape[:2]; rng = np.random.default_rng(5)
def noise(sc): f = gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), sc, mode="wrap"); return f / f.std()
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
psi = noise(64) + 0.5 * noise(30)
gy, gx = np.gradient(psi); u, v = gy, -gx                      # divergence-free flow, so it swirls and does not just stretch
m = np.sqrt(u * u + v * v).max(); u /= m; v /= m
dx, dy = xx - W * 0.55, yy - H * 0.5; r = np.hypot(dx, dy) + 1e-3; sw = np.exp(-(r / (H * 0.55)) ** 2)
u += -dy / r * sw * 0.9; v += dx / r * sw * 0.9             # one big vortex off centre
for _ in range(16):
    sy, sx = yy - v * 22, xx - u * 22
    a = np.stack([map_coordinates(a[..., c], [sy, sx], order=1, mode="reflect") for c in range(3)], -1)
glow = gaussian_filter(a, (6, 6, 0)); a = np.clip(a * 0.75 + glow * 0.45, 0, 1)
out = Image.fromarray((a * 255).astype(np.uint8)).resize((W * 3 // 2, H * 3 // 2), Image.LANCZOS)
out = ImageEnhance.Color(out).enhance(1.5); out = ImageEnhance.Contrast(out).enhance(1.12)
g = np.asarray(out).astype(np.float32) + rng.normal(0, 7, (out.height, out.width, 1)).astype(np.float32)   # film grain
Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).save("assets/wall.jpg", quality=86); print("wall", out.size)
