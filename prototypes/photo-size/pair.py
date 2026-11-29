# Puts two pictures side by side (phone: today's 2K on the left, the 1K test on the right) or one above the other,
# each with a label. Usage: python3 pair.py <out.png> <left> <right> [x0 y0 x1 y1] [--scale s] [--stack]
import sys
from PIL import Image, ImageDraw, ImageFont

BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
flags = [a for a in sys.argv[1:] if a.startswith('--')]
out, left, right = args[:3]
box = tuple(int(v) for v in args[3:7]) if len(args) >= 7 else None
scale = 1.0
for f in flags:
    if f.startswith('--scale='):
        scale = float(f.split('=')[1])
stack = '--stack' in flags
labels = ('2K: today (2048 px)', '1K: the test (1024 px)')
for f in flags:
    if f.startswith('--labels='):
        labels = tuple(f.split('=', 1)[1].split('|'))

ims = []
for path in (left, right):
    im = Image.open(path).convert('RGB')
    if box:
        im = im.crop(box)
    if scale != 1.0:
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    ims.append(im)

w, h = ims[0].size
bar = max(44, round(w * 0.06)) if not stack else max(44, round(w * 0.035))
gap = 12
font = ImageFont.truetype(BOLD, round(bar * 0.5))
if stack:
    canvas = Image.new('RGB', (w, 2 * (h + bar) + gap), (255, 255, 255))
    spots = [(0, 0), (0, h + bar + gap)]
else:
    canvas = Image.new('RGB', (2 * w + gap, h + bar), (255, 255, 255))
    spots = [(0, 0), (w + gap, 0)]
d = ImageDraw.Draw(canvas)
for (x, y), im, label, colour in zip(spots, ims, labels, [(31, 41, 55), (37, 99, 235)]):
    d.rectangle([x, y, x + w, y + bar], fill=colour)
    d.text((x + w / 2, y + bar / 2), label, font=font, fill=(255, 255, 255), anchor='mm')
    canvas.paste(im, (x, y + bar))
if not stack:
    d.rectangle([w, 0, w + gap, h + bar], fill=(255, 255, 255))
canvas.save(out, optimize=True)
print(out, canvas.size)
