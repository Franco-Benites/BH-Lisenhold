from pathlib import Path
from PIL import Image, ImageDraw

root = Path.home() / 'AppData/Local/Temp/bh-p5-routes'
ids = [f'A{x}' for x in range(801, 831)] + [f'I{x}' for x in range(501, 509)]
for width in (426, 1400):
    for group in range(4):
        names = ids[group * 10:group * 10 + 10]
        canvas = Image.new('RGB', (1200, ((len(names) + 3) // 4) * 540), 'white')
        draw = ImageDraw.Draw(canvas)
        for index, name in enumerate(names):
            x, y = index % 4 * 300, index // 4 * 540
            draw.text((x + 4, y + 4), name, fill='black')
            image = Image.open(root / f'{name}-{width}.png').convert('RGB')
            image.thumbnail((290, 510))
            canvas.paste(image, (x, y + 20))
        canvas.save(root / f'contact-{width}-{group}.jpg')
