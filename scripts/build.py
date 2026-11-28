from pathlib import Path
import shutil, json, os, subprocess, re, base64, html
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
            from media import prepare
            content=prepare(content,root,out)
        def inline_image(path):
            file=root/path
            mime={'svg':'image/svg+xml','webp':'image/webp','png':'image/png'}[file.suffix[1:]]
            return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
        # Small supplied icons and tool marks render without separate image requests.
        asset_map={p.as_posix():inline_image(p.as_posix()) for p in
            [p.relative_to(root) for folder in ('social','tools') for p in (root/'assets'/folder).iterdir() if p.suffix in ('.svg','.webp','.png') and p.stat().st_size < 20_000]}
        for path in re.findall(r'<img[^>]+src="(assets/[^"]+)"',page):
            if path=='assets/portrait.webp' or (path.startswith(('assets/brand/','assets/tools/')) and (root/path).stat().st_size < 20_000):
                page=page.replace('src="'+path+'"','src="'+inline_image(path)+'"')
        # Pre-render content so search engines and visitors see it without waiting for JS.
        def gallery(items):
            rows=[]
            for item in items:
                title=html.escape(item.get('titleFa') or item.get('titleEn') or 'نمونه‌کار')
                src=html.escape(item.get('displayCover') or item.get('cover',''),quote=True)
                width=item.get('width',1);height=item.get('height',1);ratio=width/height
                if item.get('type')=='video':
                    media='<video src="'+html.escape(item.get('media',''),quote=True)+'" poster="'+src+'" controls controlslist="nodownload" draggable="false" playsinline preload="none" aria-label="'+title+'"></video>'
                else:
                    srcset=', '.join(html.escape(v['src'],quote=True)+' '+str(v['width'])+'w' for v in item.get('coverSources',[]))
                    media='<img src="'+src+'" srcset="'+srcset+'" sizes="(max-width:680px) calc(100vw - 40px), (max-width:1180px) 80vw, 1116px" width="'+str(width)+'" height="'+str(height)+'" loading="lazy" decoding="async" alt="'+title+'">'
                rows.append('<div class="portfolio-row"><article class="project-card" style="--image-ratio:'+str(ratio)+';--image-flex:100" aria-label="'+title+'">'+media+'</article></div>')
            return ''.join(rows)
        for key,is_video in [('projects',False),('video-projects',True)]:
            page=page.replace('<div id="'+key+'" class="projects '+('video-gallery' if is_video else 'image-gallery')+'"></div>', '<div id="'+key+'" class="projects '+('video-gallery' if is_video else 'image-gallery')+'"><noscript>'+gallery([p for p in content.get('projects',[]) if (p.get('type')=='video')==is_video])+'</noscript></div>')
        person={'@context':'https://schema.org','@type':'ProfilePage','@id':'https://forouzanwork.ir/#profile','url':'https://forouzanwork.ir/','name':'مرتضی فروزان | نمونه‌کارها','mainEntity':{'@type':'Person','@id':'https://forouzanwork.ir/#person','name':'مرتضی فروزان','alternateName':['Morteza Forozan','Morteza Forouzan'],'url':'https://forouzanwork.ir/','image':'https://forouzanwork.ir/assets/portrait.webp','jobTitle':'طراح گرافیک و موشن‌گرافیک','sameAs':[content['contact'][k] for k in ('telegram','whatsapp','linkedin','instagram') if content.get('contact',{}).get(k)]}}
        page=page.replace('</head>','<script type="application/ld+json">'+json.dumps(person,ensure_ascii=False).replace('<','\\u003c')+'</script></head>')
        data=json.dumps(content,ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
        page=page.replace('<script src=\"app.js', '<script>window.__assetMap='+json.dumps(asset_map)+';window.__portfolioData='+data+';</script><script src=\"app.js')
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

(out/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: https://forouzanwork.ir/sitemap.xml\n')
(out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://forouzanwork.ir/</loc></url></urlset>')
