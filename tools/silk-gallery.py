"""Build an offline art booklet from two tools/silk-flight.cjs captures.

The inputs must be the generated sample scenes, never a real class photo or
roster. This optional publication is kept out of the game's asset bundle.
"""
from argparse import ArgumentParser
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def compile_book(before, after):
    images = {}

    def add(key, path, expected=None):
        data = path.read_bytes()
        if expected and sha256(data).hexdigest() != expected:
            raise ValueError(f'{path.name} 与素材清单不符')
        mime = {'.png': 'png', '.jpg': 'jpeg', '.webp': 'webp'}[path.suffix]
        images[key] = f'data:image/{mime};base64,' + b64encode(data).decode('ascii')

    actors = [r['name'] for r in json.loads((ROOT / 'src/silk/models.json').read_bytes())['people']]
    art = json.loads((ROOT / 'artwork/silk-flight/manifest.json').read_bytes())
    if len(actors) != 60 or set(art) != {f'flight{k}{i}' for k in 'WP' for i in range(6)}:
        raise ValueError('角色或单品数量与图册不符')
    for name, info in art.items():
        add(name, ROOT / 'src/silk/art' / (name + '.webp'), info['webp'])
    for i in range(6):
        for label, folder in [('was', before), ('now', after)]:
            add(label + str(i), folder / f'mirror-{i}.png')
        if images[f'was{i}'] == images[f'now{i}']:
            raise ValueError(f'第 {i+1} 组前后截图相同，请核对两个版本')
    scenes = ['preference', 'personal', 'wing-prize', 'pet-prize', 'streak', 'finish-4', 'scores', 'charm']
    for name in scenes + [f'{k}-{n}' for n in [2, 3, 4] for k in ['play', 'diy']]:
        add(name, after / (name + '.jpg'))
    add('group', after / 'group.png')

    records = json.loads((after / 'fit.json').read_bytes())
    if len(records) != 984:
        raise ValueError('请先完成 984 次试穿检查')
    looks = [[] for _ in actors]
    for k in range(164):
        rows = records[6*k:6*k+6]
        first = rows[0]
        idx = first['person']
        if not 0 <= idx < len(actors) or not all(
            r['person'] == idx and r['suit'] == first['suit'] and r['layers'] == first['layers']
            and r['face'] == r['edge'] == 0 and r['kit'] == i for i, r in enumerate(rows)
        ):
            raise ValueError(f'第 {k+1} 行造型或边缘检查异常')
        variant = '基础装' if first['suit'] is None else '造型 ' + str(len(looks[idx]) + 1)
        looks[idx].append([k, '叠穿' if first['layers'] else variant])
        if k % 8 == 0:
            add('s' + str(k // 8), after / f'sheet-{k}.jpg')
    if any(len(choices) < 2 for choices in looks):
        raise ValueError('有角色缺少试穿画面')
    data = dict(actors=actors, looks=looks, tags={k: Path(v['source']).stem for k, v in art.items()}, images=images)
    template = Path(__file__).with_suffix('.html').read_text('utf8')
    if template.count('/*DATA*/') != 1:
        raise ValueError('图册模板缺少数据位置')
    return template.replace('/*DATA*/', json.dumps(data, separators=(',', ':'), ensure_ascii=False).replace('<', '\\u003c'))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path, help='capture directory from --reference')
    parser.add_argument('after', type=Path, help='full flight check directory')
    parser.add_argument('output', type=Path, nargs='?', default=Path('dist/silk-gallery.html'))
    args = parser.parse_args()
    content = compile_book(args.before, args.after)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('x', encoding='utf8', newline='\n') as output:
        output.write(content)
    print(args.output, args.output.stat().st_size, 'bytes')
