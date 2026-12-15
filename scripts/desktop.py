"""Build a portable offline app from the verified, unmodified Electron release."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import sys
import struct
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
VERSION = '45.4.1'
RUNTIMES = {
    'windows': ('win32-x64', '2ba6223afa9121f42831fefe92c434334907540165294fc56697449d12e7cfe9'),
    'mac': ('darwin-arm64', 'd080c3b05a01bd16137f2c12ab9ebf083c577757fe846844ba325bafa8e8bdf4'),
}
FILES = [ROOT / 'index.html', *(ROOT / 'desktop' / f for f in ('package.json', 'main.cjs', 'preload.cjs', 'portable.cjs', 'classroom-format.cjs', 'check.cjs', 'icon.png'))]
LICENSES = sorted((ROOT / 'licenses').glob('*.txt'))


def get_runtime(target, local, tmp):
    platform, expected = RUNTIMES[target]
    runtime = local or tmp / 'runtime.zip'
    if not local:
        name = f'electron-v{VERSION}-{platform}.zip'
        url = f'https://github.com/electron/electron/releases/download/v{VERSION}/{name}'
        print('Downloading', name, flush=True)
        with urllib.request.urlopen(url, timeout=120) as src, runtime.open('wb') as dst:
            shutil.copyfileobj(src, dst)
    digest = hashlib.sha256()
    with runtime.open('rb') as src:
        for chunk in iter(lambda: src.read(1024*1024), b''):
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise SystemExit('Electron SHA-256 mismatch. Please verify the platform and release.')
    return runtime


APP_DIR = '星穹对决/'
FILES_DIR = APP_DIR + '游戏文件/'
RUNTIME_DIR = FILES_DIR + '程序/'
LAUNCHER = '启动星穹对决.exe'
TEMPLATES = ('题库模板.csv', '学生名单模板.xlsx', '三人竞速-桌面课件.json')


def launcher(tmp):
    # A relative launcher is portable across drives and needs no installation.
    csc = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    if not csc.is_file():
        raise SystemExit('Build the Windows launcher with the .NET Framework 4 compiler on Windows.')
    png = (ROOT / 'desktop/icon.png').read_bytes()
    width, height = struct.unpack('>II', png[16:24])
    icon = tmp / 'StarDuel.ico'
    icon.write_bytes(struct.pack('<HHHBBBBHHII', 0, 1, 1, width % 256, height % 256,
                                0, 0, 1, 32, len(png), 22) + png)
    exe = tmp / LAUNCHER
    subprocess.run([str(csc), '/nologo', '/codepage:65001', '/target:winexe', '/optimize+',
                    '/platform:x64', '/reference:System.Windows.Forms.dll',
                    '/win32icon:' + str(icon), '/out:' + str(exe), str(ROOT / 'desktop/Launcher.cs')], check=True)
    return exe


def materials(bundle):
    folder = FILES_DIR + '模板与说明/'
    text = (ROOT / '使用说明.txt').read_text('utf-8').replace('\n','\r\n')
    bundle.writestr(folder + '使用说明.txt', text.encode('utf-8-sig'))
    for name in TEMPLATES:
        bundle.write(ROOT / name, folder + name)


def windows(runtime, dest, tmp):
    prefix = RUNTIME_DIR
    out = tmp / 'StarDuel-Windows-x64.zip'
    with ZipFile(runtime) as raw, ZipFile(out, 'w', compression=ZIP_DEFLATED, compresslevel=6) as bundle:
        bundle.write(launcher(tmp), APP_DIR + LAUNCHER)
        materials(bundle)
        for item in raw.infolist():
            if item.is_dir() or item.filename == 'resources/default_app.asar':
                continue
            name = 'StarDuel.exe' if item.filename == 'electron.exe' else item.filename
            with raw.open(item) as src, bundle.open(prefix + name, 'w') as dst:
                shutil.copyfileobj(src, dst, 1024*1024)
        for path in FILES:
            bundle.write(path, prefix + 'resources/app/' + path.name)
        for path in LICENSES:
            bundle.write(path, prefix + 'resources/app/licenses/' + path.name)
    with ZipFile(out) as check:
        names = check.namelist()
        assert {n.split('/')[1] for n in names} == {LAUNCHER, '游戏文件'}
        assert prefix + 'resources/default_app.asar' not in names
        with check.open(prefix + 'StarDuel.exe') as exe:
            assert exe.read(2) == b'MZ'
        for f in FILES:
            assert check.read(prefix + 'resources/app/' + f.name) == f.read_bytes()
        broken = check.testzip()
        if broken:
            raise SystemExit('Corrupt entry: ' + broken)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(out), str(dest))


def mac(runtime, dest, tmp):
    if sys.platform != 'darwin':
        raise SystemExit('The mac target needs macOS and codesign.')
    subprocess.run(['ditto', '-x', '-k', str(runtime), str(tmp / 'unpacked')], check=True)
    source = tmp / 'unpacked'
    app = source / 'Electron.app'
    contents = app / 'Contents'
    r = contents / 'Resources'
    (r / 'default_app.asar').unlink()
    (r / 'app' / 'licenses').mkdir(parents=True)
    for f in FILES:
        shutil.copy2(f, r / 'app' / f.name)
    for f in LICENSES:
        shutil.copy2(f, r / 'app' / 'licenses' / f.name)
    for name in ['LICENSE','LICENSES.chromium.html']:
        shutil.copy2(source / name, r / name)
    plist = contents / 'Info.plist'
    info = plistlib.loads(plist.read_bytes())
    info.pop('ElectronAsarIntegrity', None)
    for k in list(info):
        if k.endswith('UsageDescription'):
            del info[k]
    version=json.loads((ROOT / 'desktop' / 'package.json').read_text('utf-8'))['version']
    info.update(CFBundleDisplayName='星穹对决', CFBundleName='星穹对决', CFBundleIdentifier='app.starduel.classroom',
                CFBundleVersion=version, CFBundleShortVersionString=version, CFBundleExecutable='StarDuel',
                CFBundleIconFile='StarDuel.icns', LSApplicationCategoryType='public.app-category.education')
    (contents / 'MacOS' / 'Electron').rename(contents / 'MacOS' / 'StarDuel')
    plist.write_bytes(plistlib.dumps(info))
    shutil.copy2(ROOT / 'desktop' / 'StarDuel.icns', r / 'StarDuel.icns')
    subprocess.run(['codesign', '--force', '--deep', '--sign', '-', str(app)], check=True)
    subprocess.run(['codesign', '--verify', '--deep', '--strict', str(app)], check=True)
    subprocess.run([str(contents / 'MacOS' / 'StarDuel'), '--star-duel-check'], check=True, timeout=35)
    if dest.exists():
        raise SystemExit('The output app already exists. Choose another --out path.')
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(app), str(dest))
    guide = dest.parent / '游戏文件' / '模板与说明'
    guide.mkdir(parents=True, exist_ok=True)
    for name in ('使用说明.txt', *TEMPLATES):
        shutil.copy2(ROOT / name, guide / name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=RUNTIMES)
    parser.add_argument('--runtime', type=Path, help='Path to the matching official Electron ZIP')
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    filename = 'StarDuel-Windows-x64.zip' if args.target == 'windows' else '星穹对决/启动星穹对决.app'
    dest = (args.out or ROOT / 'release' / filename).resolve()
    with tempfile.TemporaryDirectory(prefix='star-duel-build-') as tmpdir:
        tmp = Path(tmpdir)
        runtime = get_runtime(args.target, args.runtime, tmp)
        (windows if args.target == 'windows' else mac)(runtime, dest, tmp)
    print(dest)


if __name__ == '__main__':
    main()
