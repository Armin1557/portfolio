"""Ensure visible HTML arrives before the embedded font payload on slow links."""
from pathlib import Path
for name in ('index.html', 'en.html', 'work.html', 'work-en.html'):
    page=(Path(__file__).resolve().parents[1]/'dist'/name).read_bytes()
    body=page.index(b'<body>')
    fonts=page.index(b'<style id="local-fonts">')
    assert body < 48_000, (name, 'visible content delayed by a large head', body)
    assert body < fonts and page.index(b'<main') < fonts
    assert b'data:font/woff2;base64,' not in page
    assert b"url('assets/fonts/" in page
    if name in ('index.html','en.html'):
        assert len(page)<185_000, ('public HTML is too large',len(page))
        assert (b'data-prerendered="fa"' if name=='index.html' else b'data-prerendered="en"') in page
        assert b'<noscript>' not in page
    assert page.count(b'@font-face') == 5
    print(name, 'visible content begins after', body, 'bytes; local fonts load later')

assert not any((Path(__file__).resolve().parents[1]/'dist'/p).exists() for p in ['admin','admin.html','editor.js','admin-auth.js'])

from xml.etree import ElementTree as ET
out=Path(__file__).resolve().parents[1]/'dist'
sitemap=ET.parse(out/'sitemap.xml')
assert {e.text for e in sitemap.findall('.//{*}loc')} == {'https://forouzanwork.ir/','https://forouzanwork.ir/en.html'}
assert (out/'favicon.ico').read_bytes().startswith(b'\x00\x00\x01\x00')

# Validate the actual packaged HTML, including the no-JS fallback and hydration.
import subprocess
subprocess.run(['node','--test','tests/built-render.mjs'],cwd=Path(__file__).resolve().parents[1],check=True)
