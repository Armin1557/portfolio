"""Ensure visible HTML arrives early and no commercial font is shipped."""
from pathlib import Path
for name in ('index.html', 'en.html', 'work.html', 'work-en.html'):
    page=(Path(__file__).resolve().parents[1]/'dist'/name).read_bytes()
    body=page.index(b'<body>')
    assert body < 48_000, (name, 'visible content delayed by a large head', body)
    assert page.index(b'<main') > body
    assert b'data:font/woff2;base64,' not in page
    assert b'assets/fonts/Estedad-variable.woff2' in page
    assert b'assets/fonts/Ravi' not in page
    assert b'Vazirmatn' not in page and b'assets/fonts/Post' not in page
    assert b'as="font"' not in page
    assert page.count(b'@font-face') == 1
    assert b'font-weight:100 900' in page
    assert b'font-family:Estedad,Tahoma,Arial,sans-serif' in page
    assert b'font-family:Ravi' not in page
    assert b'html[lang=en] body{font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif}' in page
    if name in ('index.html','en.html'):
        assert len(page)<185_000, ('public HTML is too large',len(page))
        assert (b'data-prerendered="fa"' if name=='index.html' else b'data-prerendered="en"') in page
        assert b'<noscript>' not in page
    print(name, 'visible content begins after', body, 'bytes; one licensed variable fallback, no Ravi downloads')

assert not any((Path(__file__).resolve().parents[1]/'dist'/p).exists() for p in ['admin','admin.html','editor.js','admin-auth.js'])

from xml.etree import ElementTree as ET
out=Path(__file__).resolve().parents[1]/'dist'
sitemap=ET.parse(out/'sitemap.xml')
assert {e.text for e in sitemap.findall('.//{*}loc')} == {'https://forouzanwork.ir/','https://forouzanwork.ir/en.html'}
assert (out/'favicon.ico').read_bytes().startswith(b'\x00\x00\x01\x00')

# Validate the actual packaged HTML, including the no-JS fallback and hydration.
import subprocess
subprocess.run(['node','--test','tests/built-render.mjs'],cwd=Path(__file__).resolve().parents[1],check=True)

# Permit only the licensed fallback, never commercial or renamed font binaries.
import hashlib
fonts=[p for p in out.rglob('*') if p.suffix.lower() in {'.ttf','.otf','.woff','.woff2','.zip'}]
assert [p.relative_to(out).as_posix() for p in fonts] == ['assets/fonts/Estedad-variable.woff2']
assert hashlib.sha256(fonts[0].read_bytes()).hexdigest() == '18a2278ad5c9c2f60e034270ea2d5856d04c4e984e47c65483aa63b41e3c5a1e'
assert fonts[0].read_bytes().startswith(b'wOF2')
assert b'SIL OPEN FONT LICENSE Version 1.1' in (out/'assets/fonts/OFL-Estedad.txt').read_bytes()
css=(out/'style.css').read_bytes()
assert css.count(b'@font-face') == 1 and b'assets/fonts/Ravi' not in css
