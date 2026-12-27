"""Import the twelve approved paintings, or rebuild from the retained originals.

Only a developer refreshing the artwork needs Python and Pillow. No source ZIP
or image processing library is required by the HTML, site or desktop builds.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'artwork/silk-flight'
RUNTIME = ROOT / 'src/silk/art'
NAMES = '云隼机翼 烈焰战翼 苍穹光翼 琥珀星帆 青玉星帆 星云水晶 巡航小鲸 抹茶小鲸 云霞小鲸 闪电号 破晓号 极光号'.split()


def read_images(archive):
    names = [name + '.png' for name in NAMES]
    if not archive:
        return {name: (SOURCE / name).read_bytes() for name in names}
    with ZipFile(archive) as package:
        actual = package.namelist()
        if sorted(actual) != sorted(names):
            raise ValueError(f'缺少 {set(names) - set(actual)}，多出 {set(actual) - set(names)}，'
                             f'重复 {[n for n in names if actual.count(n) > 1]}')
        return {name: package.read(name) for name in names}


def prepare(images):
    seen, files, manifest = {}, {}, {}
    for index, (filename, data) in enumerate(images.items()):
        wings = index < 6
        key = ('flightW' if wings else 'flightP') + str(index % 6)
        size = (1416, 1000) if wings else (960, 920)
        with Image.open(BytesIO(data)) as src:
            if src.format != 'PNG' or src.mode != 'RGBA' or src.size != size:
                raise ValueError(f'{filename} 需要 {size} RGBA PNG')
            im = src.copy()
        identity = sha256(im.tobytes()).digest()
        if identity in seen:
            raise ValueError(f'{filename} 与 {seen[identity]} 内容重复')
        seen[identity] = filename
        alpha = im.getchannel('A')
        if alpha.getextrema() != (0, 255) or alpha.histogram()[0] < im.width * im.height * .25:
            raise ValueError(f'{filename} 透明通道异常')
        # Drop stray matte specks. Keep even very faint edge pixels next to
        # solid paint, including the fine chains, tiny stars and pendants.
        near = alpha.point(lambda a: 255 if a >= 32 else 0).filter(ImageFilter.MaxFilter(3))
        alpha = ImageChops.multiply(alpha, near)
        im.putalpha(alpha)
        bounds = alpha.point(lambda a: 255 if a >= 32 else 0).getbbox()
        if not bounds or 0 in bounds[:2] or bounds[2] >= im.width or bounds[3] >= im.height:
            raise ValueError(f'{filename} 主体触边 {bounds}')
        # 1292 px is the largest in-game portrait. A companion uses less
        # than 400 of those pixels. Keep its entire 24:23 frame, unwarped.
        if not wings:
            im = im.resize((480, 460), Image.Resampling.LANCZOS)
        stream = BytesIO()
        im.save(stream, 'WEBP', quality=93, method=6, alpha_quality=100)
        payload = stream.getvalue()
        with Image.open(BytesIO(payload)) as check:
            if check.size != im.size or check.getchannel('A').tobytes() != im.getchannel('A').tobytes():
                raise ValueError(f'{filename} 透明度或画幅变化')
        files[key] = payload
        manifest[key] = dict(source=filename, png=sha256(data).hexdigest(), webp=sha256(payload).hexdigest())
        print(key, filename, size, bounds, im.size, len(payload), flush=True)
    return files, manifest


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('zip', nargs='?', type=Path, help='original PNG package')
    parser.add_argument('--check', action='store_true', help='verify sources and runtime art without writing files')
    args = parser.parse_args()
    images = read_images(args.zip)
    files, manifest = prepare(images)
    # Do not overwrite an existing painting with a mislabelled ZIP entry.
    for row in manifest.values():
        original = SOURCE / row['source']
        if original.exists() and sha256(original.read_bytes()).hexdigest() != row['png']:
            raise ValueError(f'原图与已核对的素材不同，请先复核 {original.name}')
    if args.check:
        # Encoders may differ across machines. Compare the decoded alpha and
        # dimensions, and compare existing bytes against the pinned manifest.
        saved = json.loads((SOURCE / 'manifest.json').read_text(encoding='utf-8'))
        if set(saved) != set(manifest):
            raise ValueError('素材清单不完整')
        for key, row in manifest.items():
            source = SOURCE / row['source']
            actual = (RUNTIME / (key + '.webp')).read_bytes()
            if not source.is_file() or saved[key] != dict(row, webp=sha256(actual).hexdigest()):
                raise ValueError(f'素材与清单不符 {key}')
            with Image.open(BytesIO(files[key])) as expected, Image.open(BytesIO(actual)) as current:
                if current.size != expected.size or current.getchannel('A').tobytes() != expected.getchannel('A').tobytes():
                    raise ValueError(f'透明度或画幅变化 {key}')
        print('Checked', len(files), 'paintings and transparent game images')
        return
    SOURCE.mkdir(parents=True, exist_ok=True)
    RUNTIME.mkdir(parents=True, exist_ok=True)
    if args.zip:
        for name, data in images.items():
            (SOURCE / name).write_bytes(data)
    for key, data in files.items():
        (RUNTIME / (key + '.webp')).write_bytes(data)
    (SOURCE / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n',
                                          encoding='utf-8', newline='\n')
    print('Total WebP bytes', sum(map(len, files.values())))


if __name__ == '__main__':
    main()
