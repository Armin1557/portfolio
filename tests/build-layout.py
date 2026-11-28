"""Ensure visible HTML arrives before the embedded font payload on slow links."""
from pathlib import Path
for name in ('index.html', 'admin.html'):
    page=(Path(__file__).resolve().parents[1]/'dist'/name).read_bytes()
    body=page.index(b'<body>')
    fonts=page.index(b'<style id="local-fonts">')
    assert body < 48_000, (name, 'visible content delayed by a large head', body)
    assert body < fonts and page.index(b'<main') < fonts
    assert b'data:font/woff2;base64,' not in page[:body]
    assert page.count(b'@font-face') == 5
    print(name, 'visible content begins after', body, 'bytes; local fonts load later')
