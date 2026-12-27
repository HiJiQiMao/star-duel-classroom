"""Refresh the checked-in classroom WebP files from a local star-silk art project.

The offline and hosted builds consume only the checked-in images, without
requiring Python, Pillow, or a second checkout on a teacher's computer.
"""
from pathlib import Path
import argparse
import json
import re
import shutil
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageOps, ImageFilter

parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path, help='original star-silk project')
args = parser.parse_args()
original = args.source / 'art'
target = Path(__file__).resolve().parents[1] / 'src/silk/art'
target.mkdir(parents=True, exist_ok=True)

def read(name):
    return json.loads((args.source / name).read_text('utf-8-sig'))

def source_image(key):
    name = key + '.webp'
    opt = args.source / 'optimized' / name
    return opt if opt.is_file() else original / name

def image(key):
    with Image.open(source_image(key)) as src:
        return src.convert('RGBA')

def encode(key):
    output = target / (key + '.webp')
    # Keep the artist's original bytes and native anchors for the 60 models,
    # garment layers, hair, face details and the two large stage backdrops.
    # Only small previews and the secondary scenes need another encode.
    if not key.startswith('bg') or key in {'bg1', 'bg2'}:
        shutil.copyfile(source_image(key), output)
    else:
        im = image(key).convert('RGB')
        im.thumbnail((1600, 960) if key in {'bg0', 'bg6'} else (1280, 768), Image.Resampling.LANCZOS)
        im.save(output, quality=82, method=5)
    if key in preview_keys:
        im = image(key).resize((240, 360), Image.Resampling.LANCZOS)
        im.save(target / ('thumb' + key[1:] + '.webp'), quality=83, method=5)

preview_keys = {'p0', *(f'p{i}' for i in range(34, 42))}

keys = [p.stem for p in sorted(original.glob('*.webp')) if not re.fullmatch(
    r'(?:a\d+|d\d+|mp\d+|face\d|title|moonshirt|pinkskirt|top|shoes|pumps|flats)', p.stem)]
with ThreadPoolExecutor(max_workers=3) as pool:
    list(pool.map(encode, keys))

# A single sheet lets the entire role picker avoid decoding 60 large models.
people = read('input/data/characters_30.json') + read('src/starpost.json')['people']
fit = read('art/fit.json')
model = []
tile = 192  # Native detail for the larger first-day portraits on a 1080p projector.
faces = Image.new('RGBA', (tile * 10, tile * 6))
for i, row in enumerate(people):
    one = {k: row[k] for k in ['name', 'role', 'signature_outfit', 'accent']}
    if i >= 30:
        one['outfits'] = [v['title'] for v in row['outfits']]
    model.append(one)
    im = image('p' + str(i if i < 30 else 2000 + (i - 30) * 2))
    w = round(im.width * (.39 if i < 30 else .37))
    left = (im.width - w) // 2
    crop = im.crop((left, 0, left+w, w)).resize((tile, tile), Image.Resampling.LANCZOS)
    faces.alpha_composite(crop, (tile * (i % 10), tile * (i // 10)))
faces.save(target / 'faces.webp', quality=86, method=5)
(target.parent / 'models.json').write_text(json.dumps({'people': model, 'fit': fit}, ensure_ascii=False, indent=2)+'\n','utf8',newline='\n')

# Only this small cropped key visual belongs to the main hall. Nothing in
# the experience entrance loads the actual fitting room or full portraits.
keyart = ImageOps.fit(image('bg6'), (560, 270)).filter(ImageFilter.GaussianBlur(1.5))
for person, size, x, y in [('p2036', (864, 1296), -10, -7), ('p19', (900, 1350), -215, -5)]:
    body = image(person).resize(size, Image.Resampling.LANCZOS)
    keyart.alpha_composite(body, (x, y))
keyart.convert('RGB').save(target.parent / 'poster.webp', quality=85,method=5)
print('Art', len(keys)+1+len(preview_keys), 'WebP,',sum(p.stat().st_size for p in target.glob('*.webp')), 'bytes,',len(model),'roles')
