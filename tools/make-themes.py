# Makes the extra colour themes from the Eclipse ones: colour-themes.css, the logos and the icons.
# Every colour keeps its brightness, so text stays as easy to read. Run after changing eclipse-theme.css:
#   python3 tools/make-themes.py      (needs Pillow for the Home Screen icons)
import colorsys, os, re
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# accent hue and strength, then background hue and strength
THEMES = {'forest': (150, .62, 120, .75), 'ocean': (192, .85, 205, 1.2), 'graphite': (215, .10, 220, .45)}
KEEP = {'ff7b86', 'ffb84d', '808080'}  # warnings keep their meaning
lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
lum = lambda r: .2126 * lin(r[0]) + .7152 * lin(r[1]) + .0722 * lin(r[2])

def shift(rgb, theme):
    r = [x / 255 for x in rgb]
    chroma = max(r) - min(r)
    if not chroma:
        return tuple(rgb)
    hue, strength = theme[:2] if chroma > .09 else theme[2:]
    s = min(1, colorsys.rgb_to_hls(*r)[2] * strength)
    want, lo, hi = lum(r), 0, 1
    for _ in range(30):
        mid = (lo + hi) / 2
        c = colorsys.hls_to_rgb(hue / 360, mid, s)
        lo, hi = (mid, hi) if lum(c) < want else (lo, mid)
    return tuple(round(x * 255) for x in c)

def recolour(text, theme):
    def one(m):
        if m[1].lower() in KEEP:
            return m[0]
        return '#%02x%02x%02x' % shift([int(m[1][i:i + 2], 16) for i in (0, 2, 4)], theme) + (m[2] or '')
    # Attribute selectors name the original drawing's colours, so those stay.
    parts = re.split(r'(\[[^\]]*\])', text)
    return ''.join(p if p.startswith('[') else re.sub(r'#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?\b', one, p) for p in parts)

rules = []
for name in ('eclipse-theme.css', 'university.css'):
    css = re.sub(r'/\*.*?\*/', '', open(name).read(), flags=re.S)
    rules += [m[0].strip() for m in re.finditer(r'[^{}]+\{[^{}]*\}', css) if 'body.eclipse-theme' in m[0]]
out = ['/* Made by tools/make-themes.py from the Eclipse colours. Change those and run it again instead of editing this. */']
for name, theme in THEMES.items():
    out.append('/* ' + name.title() + ' */')
    for rule in rules:
        out.append(recolour(rule, theme).replace('body.eclipse-theme', 'body.eclipse-theme.theme-' + name).replace('mylife-sidebar-eclipse', 'mylife-sidebar-' + name))
    for svg in ('mylife-sidebar', 'mylife-favicon'):
        open(f'{svg}-{name}.svg', 'w').write(recolour(open(svg + '-eclipse.svg').read(), theme))
    icon, seen = Image.open('mylife-apple-touch-icon-eclipse.png').convert('RGB'), {}
    dots = icon.load()
    for x in range(icon.width):
        for y in range(icon.height):
            dot = dots[x, y]
            if dot not in seen:
                seen[dot] = shift(dot, theme)
            dots[x, y] = seen[dot]
    icon.save(f'mylife-apple-touch-icon-{name}.png', optimize=True)
open('colour-themes.css', 'w').write('\n'.join(out) + '\n')
