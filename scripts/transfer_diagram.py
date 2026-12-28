"""Draw a digit on a 32-pixel grid and compute the two preprocessing stages."""
from pathlib import Path
from io import BytesIO
from base64 import b64encode
from PIL import Image, ImageDraw

image = Image.new('RGB', (32, 32), '#152a47')
pen = ImageDraw.Draw(image)
pen.rectangle((0, 0, 31, 31), outline='#efb46c')
pen.rectangle((6, 5, 25, 9), fill='#fff4db')
pen.line([(23, 9), (13, 26)], fill='#fff4db', width=5)
large = image.resize((256, 256), Image.Resampling.BILINEAR)
crop = large.crop((16, 16, 240, 240))
for stage, pixels in [('digit', image), ('resize', large), ('center', crop)]:
    buf = BytesIO()
    pixels.save(buf, format='PNG')
    url = 'data:image/png;base64,' + b64encode(buf.getvalue()).decode()
    n = pixels.width
    guide = '<rect x="16" y="16" width="224" height="224" fill="none" stroke="#60e2ce" stroke-width="2" stroke-dasharray="6 4"/>' if stage == 'resize' else ''
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}"><image href="{url}" width="{n}" height="{n}"/>{guide}</svg>'
    if stage == 'digit':
        # SVG 내부의 비트맵 보간을 피하도록 원본 픽셀을 색별 경로로 묶는다.
        paths = {}
        for y in range(n):
            for x in range(n):
                color = '#%02x%02x%02x' % pixels.getpixel((x, y))
                paths.setdefault(color, []).append(f'M{x} {y}h1v1h-1z')
        shapes = ''.join(f'<path fill="{color}" d="{"".join(cells)}"/>' for color, cells in paths.items())
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">{shapes}</svg>'
    Path(f'public/images/deep/{stage}.svg').write_text(svg+'\n')
