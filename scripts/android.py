"""Build the offline single-page Android app without Gradle, network access or a workbench."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'android'
VERSION = json.loads((ROOT / 'package.json').read_text('utf-8'))['version']
MAJOR, MINOR, PATCH = map(int, VERSION.split('.'))
MIN_API, API = 26, 36
ANDROID_BUILD = 3  # Increment for Android-only updates within the same classroom version.
VERSION_CODE = MAJOR * 1000000 + MINOR * 10000 + PATCH * 100 + ANDROID_BUILD
PACKAGE = 'app.starduel.classroom'


def run(*args, signing=False):
    env = os.environ.copy()
    if not signing:
        env.pop('STAR_ANDROID_STORE_PASS', None)
    subprocess.run([str(a) for a in args], cwd=ROOT, check=True, env=env)


def lesson_plan(index, media, adapter):
    """Build a compact, read-only description of the ordinary offline HTML.

    A pair is a byte range in the APK's index, a triple is a media slice to
    base64-encode, strings are literal markup and null is the teacher's JSON.
    No file name or byte range comes from the WebView or imported materials.
    """
    page = index.read_bytes()
    edits = []

    def replace_once(old, replacement):
        pos = page.index(old)
        edits.append((pos, pos + len(old), replacement))

    replace_once(b"connect-src 'self'", ["connect-src 'none'"])
    replace_once(b"img-src 'self' data:", ['img-src data:'])
    replace_once(adapter.encode('utf-8'), [])
    marker = b'<script id="pack" type="application/json">null'
    pos = page.index(marker) + len(marker) - 4
    edits.append((pos, pos + 4, [None]))
    for match in re.finditer(rb'<i id="art-[^"]+">((?:scene|sound)-[^<]+)</i>', page):
        name, _, clip = match[1].decode('ascii').partition('#')
        if clip:
            start, length = map(int, clip.split(':'))
            items = [[name, start, length]]
        else:
            items = ['data:image/' + name.split('.')[-1] + ';base64,', [name, 0, len(media[name])]]
        edits.append((*match.span(1), items))
    silk = re.search(rb'<template id="silkMedia" data-files="([^"]+)" data-count="\d+"></template>', page)
    items = ['<template id="silkMedia">']
    for name in silk[1].decode('ascii').split():
        items.extend([f'<i id="silk-{name.split("-")[1]}">', [name, 0, len(media[name])], '</i>'])
    edits.append((*silk.span(), [*items, '</template>']))
    plan, cursor = [], 0
    for start, end, pieces in sorted(edits):
        if start < cursor:
            raise ValueError('Overlapping lesson inserts')
        if start > cursor:
            plan.append([cursor, start - cursor])
        plan.extend(pieces)
        cursor = end
    plan.append([cursor, len(page) - cursor])

    # Verify the plan against the real single-file build before signing.
    digest = hashlib.sha256()
    for part in plan:
        if part is None:
            digest.update(b'null')
        elif isinstance(part, str):
            digest.update(part.encode('utf-8'))
        elif len(part) == 2:
            offset, size = part
            digest.update(page[offset:offset + size])
        else:
            name, offset, size = part
            digest.update(base64.b64encode(media[name][offset:offset + size]))
    with (ROOT / 'dist/index.html').open('rb') as preview:
        if digest.digest() != hashlib.file_digest(preview, 'sha256').digest():
            raise ValueError('Android export template differs from the offline game')
    recipe = index.with_name('lesson.json')
    recipe.write_bytes(json.dumps(plan, separators=(',', ':')).encode('ascii'))
    return recipe


def assets(work):
    # The site build already splits the large hero, wardrobe and audio banks.
    # Keep the Android adapter outside the engine copied into portable lessons.
    run('node', 'scripts/build.cjs', '--site')
    run('node', 'scripts/build.cjs', '--preview')
    site = ROOT / 'dist/site'
    page = (site / 'index.html').read_text('utf-8')
    adapter = (APP / 'mobile.js').read_text('utf-8')
    marker = '<script id="engine">'
    if (page.count(marker) != 1 or '</script' in adapter.lower() or
            '<script id="pack" type="application/json">null</script>' not in page or
            f'<strong>NOVA {VERSION}</strong>' not in page or '<body data-classroom=' in page or
            'function mountPreparation' not in page or 'function enterWorkbench' in page):
        raise ValueError('Expected a clean, complete standard game page')
    # Match lessonData() import limits, including the full standalone shell.
    capacity = min(96 * 1024**2, 180 * 1024**2 - (ROOT / 'dist/index.html').stat().st_size + 4)
    if capacity <= 0:
        raise ValueError('Offline game too large to import as a classroom lesson')
    injection = f'<script id="android" data-lesson-limit="{capacity}">\n' + adapter + '\n</script>\n'
    page = page.replace(marker, injection + marker)
    index = work / 'index.html'
    index.write_bytes(page.encode('utf-8'))
    names = sorted(set(re.findall(r'(?:scene|sound|silk)-[A-Za-z0-9-]+-[a-f0-9]{16}\.(?:webp|png|bin|mp3)', page)))
    result, media = [index], {}
    for name in names:
        file = site / name
        media[name] = file.read_bytes()
        if hashlib.sha256(media[name]).hexdigest()[:16] != file.stem.rsplit('-', 1)[1]:
            raise ValueError('Incomplete Android asset: ' + name)
        result.append(file)
    if not names or set(names) != {p.name for p in site.iterdir() if p.name.startswith(('scene-', 'silk-', 'sound-'))}:
        raise ValueError('Mismatch between the asset catalog and generated files')
    result.append(lesson_plan(index, media, injection))
    print('Bundled classroom files:', len(result), flush=True)
    return result


def build(work, args):
    exe = '.exe' if os.name == 'nt' else ''
    sdk = Path(os.environ['ANDROID_HOME'])
    jdk = Path(os.environ['JAVA_HOME']) / 'bin'
    tools = sdk / 'build-tools' / '36.0.0'
    platform = sdk / 'platforms' / f'android-{API}' / 'android.jar'
    aapt = tools / ('aapt2' + exe)
    align = tools / ('zipalign' + exe)
    java = jdk / ('java' + exe)
    signer = tools / 'lib/apksigner.jar'
    keys = Path(os.environ['STAR_ANDROID_KEYSTORE']).resolve()
    if not keys.is_file() or keys.is_relative_to(ROOT) or not os.environ.get('STAR_ANDROID_STORE_PASS'):
        raise SystemExit('Use an external release keystore and STAR_ANDROID_STORE_PASS')
    debug = args.inspect
    xml = (APP / 'AndroidManifest.xml').read_text('utf-8')
    if debug:
        xml = xml.replace('android:name=".MainActivity"', f'android:name="{PACKAGE}.MainActivity"')
        xml = xml.replace(f'package="{PACKAGE}"', f'package="{PACKAGE}.preview"')
        xml = xml.replace('<application ', '<application android:debuggable="true" ')
    manifest = work / 'AndroidManifest.xml'
    manifest.write_text(xml, 'utf-8')
    files = assets(work)
    res = work / 'res'
    shutil.copytree(APP / 'res', res)
    icon = res / 'drawable-nodpi/duel.png'
    icon.parent.mkdir(exist_ok=True)
    shutil.copyfile(ROOT / 'desktop/icon.png', icon)
    unaligned = work / 'base.apk'
    run(aapt, 'compile', '--dir', res, '-o', work / 'compiled.zip')
    run(aapt, 'link', '-o', unaligned, '-I', platform, '--manifest', manifest,
        '--min-sdk-version', MIN_API, '--target-sdk-version', API, '--version-name', VERSION,
        '--version-code', VERSION_CODE, work / 'compiled.zip')
    classes, dex = work / 'classes', work / 'dex'
    classes.mkdir()
    dex.mkdir()
    run(jdk / ('javac' + exe), '-J-Duser.language=en', '-encoding', 'UTF-8', '--release', '8', '-classpath', platform,
        '-d', classes, *sorted((APP / 'src').rglob('*.java')))
    run(java, '-Xmx512m', '-cp', tools / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release',
        '--min-api', MIN_API, '--lib', platform, '--output', dex, *sorted(classes.rglob('*.class')))
    with ZipFile(unaligned, 'a') as apk:
        apk.write(dex / 'classes.dex', 'classes.dex', compress_type=ZIP_DEFLATED)
        for file in files:
            # Already compressed media can be memory-mapped instead of inflated.
            apk.write(file, 'assets/' + file.name, compress_type=ZIP_DEFLATED if file.suffix in ('.html', '.json') else ZIP_STORED)
    aligned, signed = work / 'aligned.apk', work / 'signed.apk'
    run(align, '-P', 16, '4', unaligned, aligned)
    run(java, '-jar', signer, 'sign', '--ks', keys, '--ks-key-alias', os.getenv('STAR_ANDROID_ALIAS', 'starduel'),
        '--ks-pass', 'env:STAR_ANDROID_STORE_PASS', '--v4-signing-enabled', 'false', '--out', signed, aligned, signing=True)
    run(align, '-c', '-P', 16, '4', signed)
    run(java, '-jar', signer, 'verify', '--verbose', '--print-certs', signed)
    badging = subprocess.check_output([str(aapt), 'dump', 'badging', str(signed)], cwd=ROOT).decode('utf-8')
    appid = PACKAGE + ('.preview' if debug else '')
    if (f"package: name='{appid}'" not in badging or f"versionName='{VERSION}'" not in badging or
            f"versionCode='{VERSION_CODE}'" not in badging or
            re.search(r'^uses-permission', badging, re.M) or ('application-debuggable' in badging) != debug):
        raise ValueError('Unexpected Android identity, permissions or debug settings')
    with ZipFile(signed) as apk:
        names = apk.namelist()
        if len(names) != len(set(names)) or apk.testzip() is not None:
            raise ValueError('Invalid APK')
        if {n for n in names if n.startswith('assets/')} != {'assets/' + p.name for p in files}:
            raise ValueError('Unexpected files inside the Android game')
    tag = 'preview' if debug else '安卓版'
    output = args.out or ROOT / 'release' / f'星穹对决-星装觉醒-{VERSION}-{tag}.apk'
    output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(signed, output)
    print(output, output.stat().st_size, hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--inspect', action='store_true', help='Build a separate, debuggable emulator package only')
    options = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='duel-android-') as tmp:
        build(Path(tmp), options)
