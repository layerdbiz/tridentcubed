# Made-up camera-size photos for the 1K vs 2K test (#482). Nothing here is a real record or a real company.
# Usage: python3 make_photos.py <out dir>
import sys, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 4032, 3024
rng = np.random.default_rng(482)
random.seed(482)
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'


def font(path, size):
    return ImageFont.truetype(path, size)


def camera(img, blur=0.8, noise=5.0):
    # A camera's softness and grain, so the picture is not unnaturally crisp.
    img = img.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img).astype(np.float32)
    a += rng.normal(0, noise, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def vignette(img, strength=0.35):
    a = np.asarray(img).astype(np.float32)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    d = np.sqrt(((xx - a.shape[1] / 2) / (a.shape[1] / 2)) ** 2 + ((yy - a.shape[0] / 2) / (a.shape[0] / 2)) ** 2)
    a *= (1 - strength * np.clip(d - 0.4, 0, 1))[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# 1. A machine's nameplate: brushed steel, stamped text from big to very small, rivets.
def nameplate():
    bg = np.full((H, W, 3), (58, 64, 70), np.float32)
    bg += rng.normal(0, 6, (H, W))[..., None]
    img = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))
    # The plate, brushed: streaks along its length.
    pw, ph = 3300, 2300
    streak = rng.normal(0, 1, (ph, 1)) * 10 + rng.normal(0, 4, (ph, pw))
    streak = np.cumsum(rng.normal(0, 0.6, (ph, pw)), axis=1) * 0.02 + streak
    plate = np.clip(np.full((ph, pw, 3), (196, 198, 200), np.float32) + streak[..., None], 0, 255).astype(np.uint8)
    plate = Image.fromarray(plate)
    d = ImageDraw.Draw(plate)
    d.rectangle([30, 30, pw - 30, ph - 30], outline=(70, 72, 76), width=14)
    for x, y in [(90, 90), (pw - 90, 90), (90, ph - 90), (pw - 90, ph - 90)]:
        d.ellipse([x - 42, y - 42, x + 42, y + 42], fill=(150, 152, 155), outline=(90, 92, 95), width=6)
        d.line([x - 26, y, x + 26, y], fill=(80, 82, 85), width=8)
    ink = (28, 30, 34)
    d.text((pw / 2, 230), 'NORTHWIND MARINE WORKS', font=font(BOLD, 150), fill=ink, anchor='mm')
    d.text((pw / 2, 390), 'DECK CRANE  -  MADE-UP TEST PLATE', font=font(SANS, 80), fill=ink, anchor='mm')
    d.line([120, 480, pw - 120, 480], fill=ink, width=8)
    rows = [
        ('MODEL', 'DC-482 / 35T', 110),
        ('SERIAL NO.', 'NW-2026-0482-117', 96),
        ('SAFE WORKING LOAD', '35 000 kg AT 6.0 - 24.0 m', 80),
        ('TEST LOAD', '43 750 kg   15 NOV 2026', 66),
        ('HOIST SPEED', '0 - 18 m/min   SLEW 0.8 rpm', 54),
        ('HYDRAULIC PRESSURE', 'MAX 280 bar   WORKING 240 bar', 44),
        ('MOTOR', '440 V  60 Hz  3 PH  110 kW  IP56', 36),
        ('CERTIFICATE', 'TC-CR-2026/0482 CLASS CHECKED', 30),
        ('SERVICE', 'GREASE SLEW RING EVERY 200 h. CHECK WIRE ROPE MONTHLY.', 24),
        ('NOTE', 'This plate is made up for a photo test. It is not a real machine.', 20),
    ]
    y = 560
    for label, value, size in rows:
        d.text((170, y), label, font=font(BOLD, size), fill=ink)
        d.text((1500, y), value, font=font(MONO, size), fill=ink)
        y += int(size * 1.55) + 20
    # Small print at the foot, the hardest to read.
    for i, size in enumerate([18, 15, 12]):
        d.text((170, ph - 250 + i * 50), f'{size} px: The quick brown fox jumps over the lazy dog 0123456789 / SN 7741-{size}', font=font(SANS, size), fill=ink)
    plate = plate.rotate(-3.5, resample=Image.BICUBIC, expand=True, fillcolor=(58, 64, 70))
    img.paste(plate, ((W - plate.width) // 2, (H - plate.height) // 2))
    return vignette(camera(img, 1.1, 4.0))


# 2. A container's doors: corrugated steel, stencilled codes, a dent and rust.
def container():
    xs = np.arange(W)
    ridge = (np.sin(xs / 46.0) * 0.5 + 0.5)
    base = np.array((34, 92, 140), np.float32)
    shade = 0.72 + 0.38 * ridge
    a = base[None, None, :] * shade[None, :, None] * np.ones((H, 1, 1), np.float32)
    a += rng.normal(0, 7, (H, W))[..., None]
    # Rust patches.
    for _ in range(46):
        cx, cy, r = rng.integers(0, W), rng.integers(0, H), rng.integers(12, 90)
        yy, xx = np.ogrid[-cy:H - cy, -cx:W - cx]
        m = np.exp(-(xx * xx + yy * yy) / (2.0 * r * r))
        a = a * (1 - m[..., None] * 0.8) + np.array((120, 62, 30))[None, None, :] * m[..., None] * 0.8
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    white = (238, 238, 232)
    # Door bars and lock rods.
    for x in [700, 1500, 2550, 3350]:
        d.rectangle([x - 22, 0, x + 22, H], fill=(70, 74, 78))
        for y in [600, 2400]:
            d.rectangle([x - 70, y - 40, x + 70, y + 40], fill=(90, 92, 96), outline=(40, 40, 40), width=6)
    d.line([2016, 0, 2016, H], fill=(20, 30, 40), width=18)
    d.text((2200, 260), 'XTCU 482104 5', font=font(BOLD, 190), fill=white)
    d.text((2200, 490), '45G1', font=font(BOLD, 150), fill=white)
    spec = [('MAX. GROSS', '32,500 KG', '71,650 LB'), ('TARE', '3,900 KG', '8,600 LB'), ('NET', '28,600 KG', '63,050 LB'), ('CU. CAP.', '76.4 CU.M', '2,700 CU.FT')]
    y = 900
    for name, kg, lb in spec:
        d.text((2200, y), name, font=font(BOLD, 64), fill=white)
        d.text((2750, y), kg, font=font(BOLD, 64), fill=white)
        d.text((3250, y), lb, font=font(BOLD, 64), fill=white)
        y += 100
    d.text((180, 260), 'MADE-UP TEST BOX', font=font(BOLD, 110), fill=white)
    d.text((180, 420), 'CSC SAFETY APPROVAL', font=font(BOLD, 52), fill=white)
    plate_lines = ['APPROVAL REF  XX/482/2026', 'DATE MANUFACTURED  10-2026', 'IDENTIFICATION NO.  TT-482-9917', 'MAX GROSS WEIGHT  32,500 KG', 'ALLOWABLE STACK WT  213,360 KG', 'RACKING TEST LOAD  15,240 KG']
    d.rectangle([170, 500, 1150, 1080], fill=(205, 205, 198))
    for i, line in enumerate(plate_lines):
        d.text((200, 530 + i * 88), line, font=font(MONO, 40), fill=(30, 30, 30))
    # A seal on the lock rod with a small number.
    d.rounded_rectangle([1440, 1300, 1560, 1700], 30, fill=(230, 200, 30))
    d.text((1500, 1500), 'SEAL 0048217', font=font(BOLD, 30), fill=(20, 20, 20), anchor='mm')
    img = img.filter(ImageFilter.GaussianBlur(0.4))
    # A dent: darker smudge with a bright rim, bottom right.
    a = np.asarray(img).astype(np.float32)
    cx, cy = 3000, 2350
    yy, xx = np.ogrid[-cy:H - cy, -cx:W - cx]
    r2 = (xx * xx) / (380.0 ** 2) + (yy * yy) / (220.0 ** 2)
    a *= (1 - 0.45 * np.exp(-r2 * 2.2))[..., None]
    a += (60 * np.exp(-((np.sqrt(r2) - 1.0) ** 2) / 0.004))[..., None]
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    d.text((2650, 2700), 'DENT 380 x 220 mm  (made up)', font=font(BOLD, 44), fill=(250, 240, 120))
    return vignette(camera(img, 0.9, 5.0), 0.3)


# 3. A test chart: lines closer and closer, and text smaller and smaller, to show where detail is lost.
def chart():
    img = Image.new('RGB', (W, H), (246, 246, 244))
    d = ImageDraw.Draw(img)
    ink = (20, 20, 20)
    d.text((W / 2, 140), 'PHOTO TEST CHART  (made up for #482)', font=font(BOLD, 120), fill=ink, anchor='mm')
    # Line groups: gaps from 16 px down to 1 px in the camera picture.
    x = 160
    for gap in [16, 12, 8, 6, 4, 3, 2, 1]:
        for i in range(10):
            d.rectangle([x + i * 2 * gap, 330, x + i * 2 * gap + gap - 1, 1130], fill=ink)
        d.text((x + 10 * gap, 1200), f'{gap} px', font=font(BOLD, 60), fill=ink, anchor='mm')
        x += 20 * gap + 140
    # Text ladder.
    y = 1350
    for size in [96, 72, 56, 44, 34, 26, 20, 16, 12]:
        d.text((160, y), f'{size} px  SERIAL NW-0482-{size}  The quick brown fox jumps over the lazy dog', font=font(SANS, size), fill=ink)
        y += int(size * 1.4) + 24
    # A star of fine spokes, bottom right.
    cx, cy, r = 3400, 2450, 480
    for k in range(72):
        if k % 2:
            continue
        t0, t1 = np.radians(k * 5), np.radians(k * 5 + 5)
        d.polygon([(cx, cy), (cx + r * np.cos(t0), cy + r * np.sin(t0)), (cx + r * np.cos(t1), cy + r * np.sin(t1))], fill=ink)
    # Grey and colour patches.
    for i, c in enumerate([(255, 255, 255), (200, 200, 200), (150, 150, 150), (100, 100, 100), (50, 50, 50), (0, 0, 0), (200, 40, 40), (40, 160, 60), (40, 70, 190), (230, 200, 40)]):
        d.rectangle([2250 + (i % 5) * 120, 1900 + (i // 5) * 140, 2350 + (i % 5) * 120, 2020 + (i // 5) * 140], fill=c, outline=ink)
    return camera(img, 0.7, 3.0)


for name, make in [('nameplate', nameplate), ('container', container), ('chart', chart)]:
    path = os.path.join(OUT, f'test-{name}.jpg')
    make().save(path, quality=92)
    print(path, os.path.getsize(path) // 1024, 'KB')
