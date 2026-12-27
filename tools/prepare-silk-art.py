"""Refresh the checked-in classroom WebP files from a local star-silk art project.

The offline and hosted builds consume only the checked-in images, without
requiring Python, Pillow, or a second checkout on a teacher's computer.
"""
from pathlib import Path
import argparse
import json
import re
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

def image(key):
    name = key + '.webp'
    opt = args.source / 'optimized' / name
    with Image.open(opt if opt.is_file() else original / name) as src:
        return src.convert('RGBA')

def encode(key):
    im = image(key)
    output = target / (key + '.webp')
    if key.startswith('bg'):
        im = im.convert('RGB')
        im.thumbnail((1600, 960) if key in ['bg0', 'bg2', 'bg6'] else (1280, 768), Image.Resampling.LANCZOS)
        im.save(output, quality=82, method=5)
    elif re.fullmatch(r'(p\d+|styled\d|torso\d)', key):
        # At 1080p the largest full-length mirror is about 820 px tall.
        im.thumbnail((576, 864), Image.Resampling.LANCZOS)
        im.save(output, quality=84, method=5)
    elif im.width > 540 and key.startswith('sk'):
        im.thumbnail((576, 620), Image.Resampling.LANCZOS)
        im.save(output, quality=85, method=5)
    else:
        # Fixed anchors and clipping paths refer to these native sizes.
        im.save(output, quality=86, method=5)

keys = [p.stem for p in sorted(original.glob('*.webp')) if not re.fullmatch(
    r'(?:a\d+|d\d+|mp\d+|face\d|title|moonshirt|pinkskirt|top|shoes|pumps|flats)', p.stem)]
with ThreadPoolExecutor(max_workers=3) as pool:
    list(pool.map(encode, keys))

# A single sheet lets the entire role picker avoid decoding 60 large models.
people = read('input/data/characters_30.json') + read('src/starpost.json')['people']
fit = read('art/fit.json')
model = []
faces = Image.new('RGBA', (1280, 768))
for i, row in enumerate(people):
    one = {k: row[k] for k in ['name', 'role', 'signature_outfit', 'accent']}
    if i >= 30:
        one['outfits'] = [v['title'] for v in row['outfits']]
    model.append(one)
    im = image('p' + str(i if i < 30 else 2000 + (i - 30) * 2))
    w = round(im.width * (.39 if i < 30 else .37))
    left = (im.width - w) // 2
    crop = im.crop((left, 0, left+w, w)).resize((128, 128), Image.Resampling.LANCZOS)
    faces.alpha_composite(crop, (128 * (i % 10), 128 * (i // 10)))
faces.save(target / 'faces.webp', quality=86, method=5)
(target.parent / 'models.json').write_text(json.dumps({'people': model, 'fit': fit}, ensure_ascii=False, indent=2)+'\n','utf8')

# Only this small cropped key visual belongs to the main hall. Nothing in
# the experience entrance loads the actual fitting room or full portraits.
keyart = ImageOps.fit(image('bg6'), (560, 270)).filter(ImageFilter.GaussianBlur(1.5))
for person, size, x, y in [('p2036', (864, 1296), -10, -7), ('p19', (900, 1350), -215, -5)]:
    body = image(person).resize(size, Image.Resampling.LANCZOS)
    keyart.alpha_composite(body, (x, y))
keyart.convert('RGB').save(target.parent / 'poster.webp', quality=85,method=5)
print('Art', len(keys)+1, 'WebP,',sum(p.stat().st_size for p in target.glob('*.webp')), 'bytes,',len(model),'roles')
