"""Build a portable offline app from the verified, unmodified Electron release."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import hashlib
import json
import os
import plistlib
import re
import shutil
import subprocess
import sys
import struct
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / 'package.json').read_text('utf-8'))['version']
if json.loads((ROOT / 'desktop/package.json').read_text('utf-8'))['version'] != VERSION:
    raise SystemExit('Desktop and HTML versions must match')
RELEASE_NAME = f'星穹对决-星装觉醒-{VERSION}'
RUNTIMES = {
    'windows': ('45.4.1', 'win32-x64', '2ba6223afa9121f42831fefe92c434334907540165294fc56697449d12e7cfe9'),
    'mac': ('45.4.1', 'darwin-arm64', 'd080c3b05a01bd16137f2c12ab9ebf083c577757fe846844ba325bafa8e8bdf4'),
    # Last Electron line for Windows 7 SP1. Keep it separate from the current desktop builds.
    'win7': ('22.3.27', 'win32-ia32', '1119ac7112590cb9c10a8c9b0bb5be65c0e11648a4f1311e6b7a5a00e497c2ce'),
}
FILES = [ROOT / 'index.html', *(ROOT / 'desktop' / f for f in ('package.json', 'main.cjs', 'preload.cjs', 'portable.cjs', 'classroom-format.cjs', 'check.cjs', 'icon.png'))]
LICENSES = sorted((ROOT / 'licenses').glob('*.txt'))


def get_runtime(target, local, tmp):
    version, platform, expected = RUNTIMES[target]
    runtime = local or tmp / 'runtime.zip'
    if not local:
        name = f'electron-v{version}-{platform}.zip'
        url = f'https://github.com/electron/electron/releases/download/v{version}/{name}'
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
MANUAL = '使用手册.html'
TEMPLATES = ('通用题库模板.xlsx', '混合题库模板.xlsx', '题库模板.csv', '学生名单模板.xlsx', '三人竞速-桌面课件.json', '在线游戏二维码.png')


def material_files(workbench=False):
    files = {name: ROOT / name for name in (MANUAL, *TEMPLATES)}
    if workbench:
        files['使用说明.txt'] = ROOT / 'desktop/workbench-guide.txt'
    missing = [str(path.relative_to(ROOT)) for path in files.values() if not path.is_file() or not path.stat().st_size]
    if missing:
        raise SystemExit('缺少打包材料或文件为空：' + '、'.join(missing))
    return files


def wardrobe_files(page):
    """Package exactly the images referenced by the split game's manifest."""
    manifest = re.search(rb'<template id="silkMedia" data-files="([^"]+)" data-count="(\d+)">',
                         page.read_bytes()) if page.is_file() else None
    if not manifest:
        raise ValueError('Rebuild the desktop preview with its fitting-room manifest.')
    names = manifest[1].split()
    if not names or str(len(names)).encode() != manifest[2]:
        raise ValueError('Incomplete fitting-room manifest. Rebuild the desktop preview.')
    images, seen = [], set()
    for name in names:
        match = re.fullmatch(rb'silk-([a-zA-Z0-9]+)-([a-f0-9]{16})\.webp', name)
        if not match or match[1] in seen:
            raise ValueError('Invalid or duplicate fitting-room image in the desktop manifest.')
        seen.add(match[1])
        image = page.parent / name.decode('ascii')
        if not image.is_file() or hashlib.sha256(image.read_bytes()).hexdigest()[:16] != match[2].decode('ascii'):
            raise ValueError('Missing or damaged fitting-room image: ' + image.name)
        images.append(image)
    return images


def native_launcher_sources(tmp):
    shutil.copyfile(ROOT / 'desktop/LauncherWin7.c', tmp / 'LauncherWin7.c')
    version = VERSION.replace('.', ',') + ',0'
    (tmp / 'LauncherWin7.rc').write_text(f'''1 ICON "StarDuel.ico"
1 VERSIONINFO
 FILEVERSION {version}
 PRODUCTVERSION {version}
 FILEOS 0x40004
 FILETYPE 1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "080404B0"
  BEGIN
   VALUE "FileVersion", "{VERSION}.0\\0"
   VALUE "ProductVersion", "{VERSION}\\0"
   VALUE "ProductName", "Star Duel NOVA\\0"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x0804, 1200
 END
END
''', encoding='ascii')


def cross_launcher(tmp, win7, toolchain):
    # Use a caller-provided LLVM-MinGW bin directory without changing the host PATH.
    native_launcher_sources(tmp)
    triple = 'i686' if win7 else 'x86_64'
    prefix = str(Path(toolchain).resolve() / (triple + '-w64-mingw32-'))
    entry = '_WinMainCRTStartup@0' if win7 else 'WinMainCRTStartup'
    exe = tmp / LAUNCHER
    subprocess.run([prefix + 'windres', '-i', 'LauncherWin7.rc', '-O', 'coff', '-o', 'icon.o'], cwd=tmp, check=True)
    subprocess.run([prefix + 'clang', '-Os', '-Wall', '-Werror', '-nostdlib', '-mwindows',
                    '-Wl,--entry,' + entry, '-Wl,--subsystem,windows:6.01',
                    'LauncherWin7.c', 'icon.o', '-lkernel32', '-luser32', '-lshell32', '-lshlwapi',
                    '-o', str(exe)], cwd=tmp, check=True)
    return exe


def msvc_launcher(tmp, win7):
    vcvars_name, machine = ('vcvars32.bat', 'X86') if win7 else ('vcvars64.bat', 'X64')
    # Only the build machine needs MSVC and the Windows SDK. No .NET or VC runtime on the teacher's PC.
    vswhere = Path(os.environ.get('ProgramFiles(x86)', 'C:/Program Files (x86)')) / 'Microsoft Visual Studio/Installer/vswhere.exe'
    vcvars = subprocess.check_output([str(vswhere), '-utf8', '-latest', '-products', '*', '-requires',
                                     'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-find',
                                     rf'VC\Auxiliary\Build\{vcvars_name}'], encoding='utf-8').strip() if vswhere.is_file() else ''
    if not vcvars or not Path(vcvars).is_file():
        raise SystemExit(f'Build on Windows with Visual Studio C++ {machine} Build Tools and the Windows SDK.')
    native_launcher_sources(tmp)
    subprocess.run(f'call "{vcvars}" >nul && rc.exe /nologo LauncherWin7.rc && '
                   'cl.exe /nologo /utf-8 /O1 /Zl /W4 /WX LauncherWin7.c LauncherWin7.res '
                   f'/link /NODEFAULTLIB /ENTRY:WinMainCRTStartup /SUBSYSTEM:WINDOWS,6.01 /MACHINE:{machine} '
                   'kernel32.lib user32.lib shell32.lib shlwapi.lib', cwd=tmp, shell=True, check=True)
    return tmp / 'LauncherWin7.exe'


def launcher(tmp, win7):
    # A relative launcher is portable across drives and needs no installation.
    png = (ROOT / 'desktop/icon.png').read_bytes()
    width, height = struct.unpack('>II', png[16:24])
    icon = tmp / 'StarDuel.ico'
    icon.write_bytes(struct.pack('<HHHBBBBHHII', 0, 1, 1, width % 256, height % 256,
                                0, 0, 1, 32, len(png), 22) + png)
    # The tiny no-CRT stub targets the same 6.01 subsystem on both architectures.
    # A 10.00 stub can fail in the loader before it can even show PLATFORM_TIP.
    # Electron still determines which Windows versions can run the game.
    toolchain = os.environ.get('LLVM_MINGW_BIN')
    if toolchain:
        return cross_launcher(tmp, win7, toolchain)
    return msvc_launcher(tmp, win7)


def materials(bundle, workbench=False):
    folder = FILES_DIR + '模板与说明/'
    for name, path in material_files(workbench).items():
        if name == '使用说明.txt':
            text = path.read_text('utf-8').replace('\n','\r\n')
            bundle.writestr(folder + name, text.encode('utf-8-sig'))
        else:
            bundle.write(path, folder + name)


def offline(dest, tmp):
    # Distribute the verified standalone game, never a saved classroom copy.
    game = FILES[0].read_bytes()
    # The window title shows major.minor. The cover carries the exact build.
    badge = f'<strong>NOVA {VERSION}</strong>'.encode('utf-8')
    if (b'<script id="pack" type="application/json">null</script>' not in game
            or b'<body data-classroom=' in game or badge not in game):
        raise SystemExit('Run npm run check to create a clean standalone game first.')
    out = tmp / 'offline.html'
    out.write_bytes(game)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(out), str(dest))


def check_windows_launcher(exe, tmp):
    # Exercise the teacher's actual entry point, including the path to Electron.
    env = os.environ.copy()
    for key in ('APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP'):
        folder = tmp / key
        folder.mkdir(exist_ok=True)
        env[key] = str(folder)
    try:
        result = subprocess.run([str(exe), '--star-duel-check'], cwd=exe.parent,
                                env=env, capture_output=True, timeout=60,
                                creationflags=subprocess.CREATE_NO_WINDOW)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise SystemExit(f'Windows launcher check failed: {error}') from error
    if result.returncode or b'STAR_DUEL_OK' not in result.stdout:
        detail = result.stderr.decode('utf-8', 'replace')[-500:]
        raise SystemExit(f'Windows launcher check failed (0x{result.returncode & 0xffffffff:08X}, '
                         f'expected STAR_DUEL_OK): {detail}')
    print('Windows launcher: STAR_DUEL_OK')


def launcher_patch(exe, dest):
    guide = (ROOT / 'desktop/launcher-patch.txt').read_text('utf-8')
    guide = guide.replace('@VERSION@', VERSION).replace('\n', '\r\n')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(dest, 'x', compression=ZIP_DEFLATED) as patch:
        patch.write(exe, LAUNCHER)
        patch.writestr('先看这里.txt', guide.encode('utf-8-sig'))


def windows(runtime, dest, tmp, files, win7, workbench=False, patch=None):
    prefix = RUNTIME_DIR
    out = tmp / 'bundle.zip'
    with ZipFile(runtime) as raw, ZipFile(out, 'w', compression=ZIP_DEFLATED, compresslevel=6) as bundle:
        bundle.write(launcher(tmp, win7), APP_DIR + LAUNCHER)
        materials(bundle, workbench)
        for item in raw.infolist():
            if item.is_dir() or item.filename == 'resources/default_app.asar':
                continue
            name = 'StarDuel.exe' if item.filename == 'electron.exe' else item.filename
            with raw.open(item) as src, bundle.open(prefix + name, 'w') as dst:
                shutil.copyfileobj(src, dst, 1024*1024)
        for path in files:
            bundle.write(path, prefix + 'resources/app/' + path.name)
        for path in LICENSES:
            bundle.write(path, prefix + 'resources/app/licenses/' + path.name)
    with ZipFile(out) as check:
        names = check.namelist()
        assert {n.split('/')[1] for n in names} == {LAUNCHER, '游戏文件'}
        assert FILES_DIR + '模板与说明/' + MANUAL in names
        assert prefix + 'resources/default_app.asar' not in names
        with check.open(prefix + 'StarDuel.exe') as exe:
            assert exe.read(2) == b'MZ'
        for f in files:
            assert check.read(prefix + 'resources/app/' + f.name) == f.read_bytes()
        if sys.platform == 'win32':
            # Extraction verifies CRCs and tests the real archive under a non-ASCII path.
            test_dir = tmp / '课堂 试用'
            check.extractall(test_dir)
            exe = test_dir / APP_DIR / LAUNCHER
            check_windows_launcher(exe, tmp)
            if patch:
                launcher_patch(exe, patch)
        else:
            broken = check.testzip()
            if broken:
                raise SystemExit('Corrupt entry: ' + broken)
            print('Cross-build only: test the extracted launcher on Windows before release.', file=sys.stderr)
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
    for name, path in material_files().items():
        shutil.copy2(path, guide / name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('target', choices=[*RUNTIMES, 'offline'])
    parser.add_argument('--runtime', type=Path, help='Path to the matching official Electron ZIP')
    parser.add_argument('--preview', action='store_true', help='Use dist/index.html from npm run dev (win7 only)')
    parser.add_argument('--workbench', action='store_true', help='Windows x64 two-page preview from dist/desktop')
    parser.add_argument('--launcher-patch', type=Path, help='Also save the tested Windows x64 launcher and instructions as a ZIP')
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    win7 = args.target == 'win7'
    if args.preview and not win7:
        parser.error('--preview is only supported for win7')
    filename = {'offline': RELEASE_NAME + '-离线版.html', 'windows': RELEASE_NAME + '-Windows-x64.zip', 'win7': RELEASE_NAME + '-Win7兼容版（32位和64位）.zip',
                'mac': RELEASE_NAME + '-Mac-Apple芯片版/启动星穹对决.app'}[args.target]
    if args.workbench:
        if args.target != 'windows' or args.preview:
            parser.error('--workbench is for the x64 Windows preview only')
        filename = RELEASE_NAME + '-Windows-x64桌面版（含教师工作台）.zip'
    dest = (args.out or ROOT / 'release' / filename).resolve()
    if args.launcher_patch:
        if args.target != 'windows' or sys.platform != 'win32' or args.workbench:
            parser.error('--launcher-patch requires a Windows x64 release build on Windows')
        patch = args.launcher_patch.resolve()
        if patch.suffix.lower() != '.zip' or patch == dest or patch.exists():
            parser.error('Choose a new, separate .zip path for --launcher-patch')
    if args.target == 'offline':
        if args.runtime:
            parser.error('The offline HTML package does not need a runtime.')
        if dest.suffix.lower() != '.html':
            parser.error('The offline game needs a .html output path.')
        with tempfile.TemporaryDirectory(prefix='star-duel-offline-') as folder:
            offline(dest, Path(folder))
        print(dest)
        return
    files = [ROOT / 'dist/index.html', *FILES[1:]] if args.preview else FILES
    if args.workbench:
        if dest.exists():
            parser.error('The preview already exists. Choose another --out path.')
        files = [*(ROOT / 'dist' / 'desktop' / f for f in ('index.html', 'workbench.html', 'course.html.gz')),
                 ROOT / 'desktop' / 'workspace.cjs', *FILES[1:]]
        try:
            files.extend(wardrobe_files(files[0]))
        except ValueError as error:
            parser.error(str(error))
        if not all(f.is_file() for f in files):
            parser.error('Build the preview first with node scripts/build.cjs --preview --split.')
    if win7:
        if dest.exists():
            parser.error('The output already exists. Choose another --out path.')
        if not files[0].is_file():
            parser.error('Build the game first with npm run dev, then use win7 --preview.')
        html = files[0].read_bytes()
        if (b'<body data-classroom=' in html or b'<script id="pack" type="application/json">null</script>' not in html
                or b"function syncMotion(" not in html):
            parser.error('Build a clean standalone page with npm run dev and use --preview.')
    material_files(args.workbench)  # Fail before downloading Electron or starting a platform build.
    with tempfile.TemporaryDirectory(prefix='star-duel-build-') as tmpdir:
        tmp = Path(tmpdir)
        runtime = get_runtime(args.target, args.runtime, tmp)
        if args.target == 'mac':
            mac(runtime, dest, tmp)
        else:
            windows(runtime, dest, tmp, files, win7, args.workbench, args.launcher_patch)
            if args.launcher_patch:
                print(args.launcher_patch.resolve())
    print(dest)


if __name__ == '__main__':
    main()
