"""Create pixel-identical, smaller runtime copies of the existing PNG sheets."""
from io import BytesIO
from pathlib import Path
import sys
from PIL import Image

folder = Path(__file__).resolve().parents[1] / 'src/ring'
verify = '--check' in sys.argv
saved = 0
for name in ['azure', 'crimson', 'duel', 'momentum', 'terrace']:
    source = folder / (name + '.png')
    target = folder / (name + '.webp')
    with Image.open(source) as image:
        if verify:
            data = target.read_bytes()
        else:
            buf = BytesIO()
            image.save(buf, 'WEBP', lossless=True, quality=100, method=5, exact=True)
            data = buf.getvalue()
        with Image.open(BytesIO(data)) as copy:
            if image.size != copy.size or image.convert('RGBA').tobytes() != copy.convert('RGBA').tobytes():
                raise ValueError('Ring pixels changed: ' + name)
        print(name, image.size, 'identical RGBA', len(data), flush=True)
        saved += source.stat().st_size - len(data)
        if not verify:
            target.write_bytes(data)
print('Saved', saved, 'bytes before base64')
