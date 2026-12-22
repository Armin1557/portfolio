"""Ensure visible HTML arrives early and no commercial font is shipped."""
from pathlib import Path
for name in ('index.html', 'fa.html', 'work.html', 'work-en.html'):
    page=(Path(__file__).resolve().parents[1]/'dist'/name).read_bytes()
    body=page.index(b'<body>')
    assert body < 48_000, (name, 'visible content delayed by a large head', body)
    assert page.index(b'<main') > body
    assert b'data:font/woff2;base64,' not in page
    assert b'assets/fonts/Estedad-fa-variable.woff2' in page
    assert b'assets/fonts/Ravi' not in page
    assert b'Vazirmatn' not in page and b'assets/fonts/Post' not in page
    hint = b"l.as='font'"
    if name in ('fa.html','work.html'):
        assert page.index(hint) < 1500 and b"l.crossOrigin='anonymous'" in page[:1500]
    else:
        assert hint not in page
    assert b'assets/collaboration-v2.css' not in page[:body]
    assert b'.stage-top' in page[body:]
    assert page.count(b'@font-face') == (4 if name in ('index.html','work-en.html') else 3)
    assert (b'Manrope-latin-variable.woff2' in page) == (name in ('index.html','work-en.html'))
    assert b'id="feedback-preview"' not in page and b'assets/feedback/' not in page
    assert b'id="contact"' in page and b'id="collaborate"' in page
    assert b'@supports (-webkit-touch-callout:none)' in page
    assert b'--persian-font:EstedadStatic' in page
    for face in (b'Regular', b'Bold'):
        assert b'assets/fonts/Estedad-fa-'+face+b'.woff2' in page
    assert b'font-weight:100 900' in page
    assert b'font-family:var(--persian-font),Tahoma,Arial,sans-serif' in page
    assert b'font-family:Ravi' not in page
    assert b'html[lang=en] body{font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif}' in page
    if name in ('index.html','fa.html'):
        # Preserve the original 18 KB transparent logo rather than recompressing it.
        assert len(page)<200_000, ('public HTML is too large',len(page))
        assert (b'data-prerendered="fa"' if name=='fa.html' else b'data-prerendered="en"') in page
        assert b'<noscript>' not in page
    print(name, 'visible content begins after', body, 'bytes; licensed Estedad only, no Ravi downloads')

assert not any((Path(__file__).resolve().parents[1]/'dist'/p).exists() for p in ['admin','admin.html','editor.js','admin-auth.js'])

from xml.etree import ElementTree as ET
out=Path(__file__).resolve().parents[1]/'dist'
error_page=(out/'404.html').read_text(encoding='utf-8')
assert '<meta name="robots" content="noindex, follow">' in error_page
assert '<title>Page not found | Morteza Forouzan</title>' in error_page
assert all(f'href="{path}"' in error_page for path in ('/','/#work','/fa.html'))
assert 'github' not in error_page.lower() and 'refresh' not in error_page.lower()
assert '404.html' not in (out/'sitemap.xml').read_text()
sitemap=ET.parse(out/'sitemap.xml')
assert {e.text for e in sitemap.findall('.//{*}loc')} == {'https://forouzanwork.ir/','https://forouzanwork.ir/fa.html'}
for url in sitemap.findall('.//{*}url'):
    assert {e.attrib['hreflang']:e.attrib['href'] for e in url.findall('{http://www.w3.org/1999/xhtml}link')} == {
        'en':'https://forouzanwork.ir/','x-default':'https://forouzanwork.ir/',
        'fa':'https://forouzanwork.ir/fa.html','fa-IR':'https://forouzanwork.ir/fa.html',
    }
legacy=(out/'en.html').read_text()
assert '<link rel="canonical" href="https://forouzanwork.ir/">' in legacy
assert 'content="0; url=/"' in legacy and "location.replace('/'+location.search+location.hash)" in legacy
for page in ('index.html','fa.html'):
    assert 'google-site-verification' in (out/page).read_text()
assert (out/'favicon.ico').read_bytes().startswith(b'\x00\x00\x01\x00')

# Validate the actual packaged HTML, including the no-JS fallback and hydration.
import subprocess
subprocess.run(['node','--test','tests/built-render.mjs'],cwd=Path(__file__).resolve().parents[1],check=True)

# The approved Studio mark has no rectangular backdrop.
from PIL import Image
with Image.open(out/'assets/brand/shadow-studio.webp') as logo:
    assert logo.mode == 'RGBA' and logo.size == (250, 250)
    for x, y in ((0, 0), (249, 0), (0, 249), (249, 249)):
        assert logo.getpixel((x, y))[3] == 0
    assert logo.getextrema()[3] == (0, 255)
    assert (out/'assets/brand/shadow-studio.webp').stat().st_size < 20000

# Permit only the licensed fallback, never commercial or renamed font binaries.
import sys
sys.path.insert(0, str(out.parent / 'scripts'))
from font_assets import verify_fonts
verify_fonts(out, allowlist_file_types={'.ttf','.otf','.woff','.woff2','.zip'})
assert not any(p.is_file() and p.suffix.lower() in {'.ttf','.otf','.woff','.woff2','.zip'}
               for p in out.iterdir())
css=(out/'style.css').read_bytes()
assert css.count(b'@font-face') == 3 and b'assets/fonts/Ravi' not in css
