"""Run after npm run check, npm run preview:workbench and npm run build:site."""
from pathlib import Path
import base64
import gzip
import hashlib
import re
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from desktop import material_files, wardrobe_files


def digest(stream):
    checksum = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        checksum.update(chunk)
    return checksum.hexdigest()


def media(path):
    # Digest one payload at a time. A failed comparison should never print
    # the entire encoded image, executable or audio bank to the terminal.
    content = path.read_bytes()
    result = {}
    for node in re.finditer(rb'<i id="((?:art|silk)-[a-zA-Z0-9-]+)">([^<]+)</i>', content):
        key = node[1].decode('ascii')
        if key in result:
            raise ValueError('Duplicate media ID: ' + key)
        result[key] = hashlib.sha256(node[2]).hexdigest()
    return result


class WorkbenchArt(unittest.TestCase):
    def test_built_manifest_and_export(self):
        folder = ROOT / 'dist/desktop'
        assets = wardrobe_files(folder / 'index.html')
        expected = {p.stem for p in (ROOT / 'src/silk/art').glob('*.webp')}
        self.assertTrue(expected)
        self.assertEqual(expected, {p.name.split('-')[1] for p in assets})
        self.assertEqual(set(assets), set(folder.glob('silk-*.webp')))
        self.assertTrue(material_files(True))
        self.assertNotIn(b'data-files="silk-', (folder / 'workbench.html').read_bytes())
        with gzip.open(folder / 'course.html.gz', 'rb') as source, (ROOT / 'dist/index.html').open('rb') as preview:
            self.assertEqual(digest(source), digest(preview))
        with (ROOT / 'index.html').open('rb') as official, (ROOT / 'dist/index.html').open('rb') as preview:
            self.assertEqual(digest(official), digest(preview))

    def test_clean_distribution(self):
        for name in ['index.html', 'dist/site/index.html', 'dist/desktop/index.html', 'dist/desktop/workbench.html']:
            page = (ROOT / name).read_bytes()
            self.assertEqual(page.count(b'<script id="pack" type="application/json">null</script>'), 1, name)
            self.assertFalse(b'<body data-classroom=' in page, name)
            self.assertFalse(re.search(rb'<(?:script|link|img)\b[^>]+(?:src|href)=["\']https?://', page, re.I), name)
            directive = b"connect-src 'self';" if name.startswith('dist/site/') else b"connect-src 'none';"
            self.assertIn(directive, page[:4096], name)
            del page

    def test_site_and_desktop_media_match_single_file(self):
        directory = ROOT / 'dist/site'
        page = directory / 'index.html'
        expected = media(ROOT / 'index.html')
        self.assertTrue(expected)
        self.assertEqual(media(ROOT / 'dist/desktop/index.html'),
                         {key: value for key, value in expected.items() if key.startswith('art-')})
        actual, used, sounds = {}, set(), {}
        for path in wardrobe_files(page):
            used.add(path.name)
            key = path.name.split('-')[1]
            data = path.read_bytes()
            self.assertTrue(data == (ROOT / 'src/silk/art' / (key + '.webp')).read_bytes(), key)
            actual['silk-' + key] = hashlib.sha256(base64.b64encode(data)).hexdigest()
        for node in re.finditer(rb'<i id="(art-[a-zA-Z0-9-]+)">([^<]+)</i>', page.read_bytes()):
            key, source = node[1].decode('ascii'), node[2]
            self.assertNotIn(key, actual)
            if key == 'art-portrait-silk-gate':
                payload = b'data:image/webp;base64,' + base64.b64encode((ROOT / 'src/silk/poster.webp').read_bytes())
                self.assertTrue(payload == source, key)
            else:
                name, _, segment = source.decode('ascii').partition('#')
                self.assertRegex(name, r'^(?:scene|sound)-[a-z0-9-]+-[a-f0-9]{16}\.(?:webp|png|bin|mp3)$')
                used.add(name)
                if segment:
                    if name not in sounds:
                        sounds[name] = (directory / name).read_bytes()
                    blob = sounds[name]
                    start, size = map(int, segment.split(':'))
                    self.assertTrue(start >= 0 and size > 0 and start + size <= len(blob), key)
                    payload = base64.b64encode(blob[start:start + size])
                else:
                    blob = (directory / name).read_bytes()
                    ext = name.split('.')[-1].encode('ascii')
                    payload = b'data:image/' + ext + b';base64,' + base64.b64encode(blob)
                self.assertTrue(name.split('.')[0].endswith('-' + hashlib.sha256(blob).hexdigest()[:16]), name)
            actual[key] = hashlib.sha256(payload).hexdigest()
        self.assertEqual(set(actual), set(expected))
        for key in actual:
            self.assertEqual(actual[key], expected[key], key)
        self.assertEqual(used, {p.name for p in directory.iterdir() if p.name not in ('index.html', 'guide.html')})

    def test_incomplete_or_stale_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            page = folder / 'index.html'
            image = folder / ('silk-test-' + hashlib.sha256(b'test').hexdigest()[:16] + '.webp')

            def write(files, count):
                page.write_text(f'<template id="silkMedia" data-files="{files}" data-count="{count}"></template>', 'utf-8')

            with self.assertRaises(ValueError):
                wardrobe_files(page)
            write(image.name, 1)
            with self.assertRaises(ValueError):
                wardrobe_files(page)
            image.write_bytes(b'truncated')
            with self.assertRaises(ValueError):
                wardrobe_files(page)
            image.write_bytes(b'test')
            self.assertEqual(wardrobe_files(page), [image])
            for names, n in [(image.name, 2), (image.name + ' ' + image.name, 2), ('../' + image.name, 1), (' ', 0)]:
                write(names, n)
                with self.assertRaises(ValueError):
                    wardrobe_files(page)


if __name__ == '__main__':
    unittest.main()
