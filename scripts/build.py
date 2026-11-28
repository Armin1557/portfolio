from pathlib import Path
import shutil, json, os, subprocess, re, base64
root=Path(__file__).resolve().parents[1]
out=root/'dist'
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ['index.html','site.webmanifest','style.css','app.js','content.json','admin.html','editor.js','admin-auth.js','.nojekyll','_headers','_routes.json']:
    shutil.copy2(root/name,out/name)
shutil.copytree(root/'assets',out/'assets')
commit=os.environ.get('CF_PAGES_COMMIT_SHA') or subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
css=(root/'style.css').read_text()
def embed_font(match):
    path=match.group(1)
    encoded=base64.b64encode((root/path).read_bytes()).decode('ascii')
    return "url('data:font/woff2;base64,"+encoded+"')"
css=re.sub(r"url\('([^']+\.woff2)'\)",embed_font,css)
# Paint the page before downloading/parsing the embedded font payload.
font_css=''.join(re.findall(r'@font-face\{[^}]+\}',css))
css=re.sub(r'@font-face\{[^}]+\}','',css)
app=(root/'app.js').read_text()
assert '</script' not in app.lower()
for name in ['index.html','admin.html']:
    page=(out/name).read_text()
    for asset in ['style.css','app.js','admin-auth.js']:
        page=page.replace('\"'+asset+'\"','\"'+asset+'?v='+commit+'\"')
    if name == 'index.html':
        content=json.loads((root/'content.json').read_text())
        if os.environ.get('PORTFOLIO_PUBLIC_HOST') == 'github-pages':
            from media import prepare, webp
            from PIL import Image
            content=prepare(content,root,out)
            with Image.open(root/'assets/portrait.webp') as portrait:
                hero='data:image/webp;base64,'+base64.b64encode(webp(portrait,800,80)).decode()
            page=page.replace('src="assets/portrait.webp"','src="'+hero+'"')
        data=json.dumps(content,ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
        page=page.replace('<script src=\"app.js', '<script>window.__portfolioData='+data+';</script><script src=\"app.js')
        page=re.sub(r'<script src="app\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+app+'</script>',page)
    # Critical styles and fonts arrive in the document, with no network waterfall.
    page=re.sub(r'<link rel="preload"[^>]*as="font"[^>]*>','',page)
    page=re.sub(r'<link rel="stylesheet" href="style\.css\?v=[a-f0-9]+">',lambda _: '<style>'+css+'</style>',page)
    page=page.replace('</body>','<style id="local-fonts">'+font_css+'</style></body>')
    (out/name).write_text(page)
(out/'deployment.json').write_text(json.dumps({'commit':commit}))
print('Static assets ready in dist/')

# GitHub's static host needs a directory index for the old /admin entry point.
# Cloudflare keeps its existing clean /admin.html route and same-origin session.
if os.environ.get('PORTFOLIO_PUBLIC_HOST') == 'github-pages':
    (out/'admin').mkdir()
    (out/'admin'/'index.html').write_text(
        '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex,nofollow">'
        '<meta http-equiv="refresh" content="0;url=https://api.forouzanwork.ir/admin">'
        '<title>ورود مدیریت</title><a href="https://api.forouzanwork.ir/admin">ورود مدیریت</a></html>')
