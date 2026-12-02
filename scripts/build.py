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
# Fonts stay local, cacheable and non-blocking; never copy 5 font files into HTML.
font_css=''.join(re.findall(r'@font-face\{[^}]+\}',css))
css=re.sub(r'@font-face\{[^}]+\}','',css)
app=(root/'app.js').read_text()
assert '</script' not in app.lower()
content=json.loads((root/'content.json').read_text())
if os.environ.get('PORTFOLIO_PUBLIC_HOST') == 'github-pages':
    from media import prepare
    content=prepare(content,root,out)
for name in ['index.html','work.html','admin.html']:
    page=(root/('index.html' if name=='work.html' else name)).read_text()
    for asset in ['style.css','app.js','admin-auth.js']:
        page=page.replace('\"'+asset+'\"','\"'+asset+'?v='+commit+'\"')
    if name in ('index.html','work.html'):
        def inline_image(path):
            file=root/path
            mime={'svg':'image/svg+xml','webp':'image/webp','png':'image/png'}[file.suffix[1:]]
            return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
        from render import gallery, contacts, services
        asset_map={'assets/social/'+key+'.webp':inline_image('assets/social/'+key+'.webp') for key in ('telegram','whatsapp','linkedin','instagram')}
        # A small embedded logo avoids another potentially stalled CDN request.
        page=page.replace('src="assets/brand/shadow-studio.webp"','src="'+inline_image('assets/brand/shadow-studio.webp')+'"')
        full_page=page
        for key,is_video,limit,actions in [('projects',False,8,'more-projects'),('video-projects',True,6,'more-videos')]:
            items=[p for p in content.get('projects',[]) if (p.get('type')=='video')==is_video]
            old='<div id="'+key+'" class="projects '+('video-gallery' if is_video else 'image-gallery')+'"></div>'
            prefix='<div id="'+key+'" data-prerendered="fa" class="projects '+('video-gallery' if is_video else 'image-gallery')+'">'
            page=page.replace(old,prefix+gallery(items[:limit])+'</div>')
            if len(items)>limit:
                page=page.replace('<div id="'+actions+'" class="gallery-actions"></div>','<div id="'+actions+'" class="gallery-actions"><a class="button secondary" href="work.html#'+('video-work' if is_video else 'work')+'">نمونه‌های بیشتر</a></div>')
            full_page=full_page.replace(old,prefix+gallery(items)+'</div>')
        old_contacts='<div id="contact-links" class="social-grid"></div>'
        static_contacts='<div id="contact-links" data-prerendered="fa" class="social-grid">'+contacts(content,asset_map)+'</div>'
        page=page.replace(old_contacts,static_contacts)
        full_page=full_page.replace(old_contacts,static_contacts)
        if name=='work.html':page=full_page
        page=page.replace('<div class="services" id="service-list"></div>','<div class="services" id="service-list">'+services(app)+'</div>')
        person={'@context':'https://schema.org','@type':'ProfilePage','@id':'https://forouzanwork.ir/#profile','url':'https://forouzanwork.ir/','name':'مرتضی فروزان | نمونه‌کارها','mainEntity':{'@type':'Person','@id':'https://forouzanwork.ir/#person','name':'مرتضی فروزان','alternateName':['Morteza Forozan','Morteza Forouzan'],'url':'https://forouzanwork.ir/','image':'https://forouzanwork.ir/assets/portrait.webp','jobTitle':'طراح گرافیک و موشن‌گرافیک','sameAs':[content['contact'][k] for k in ('telegram','whatsapp','linkedin','instagram') if content.get('contact',{}).get(k)]}}
        page=page.replace('</head>','<script type="application/ld+json">'+json.dumps(person,ensure_ascii=False).replace('<','\\u003c')+'</script></head>')
        data=json.dumps(content,ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
        page=page.replace('<script src=\"app.js', '<script>window.__assetMap='+'{}'+';window.__portfolioData='+data+';</script><script src=\"app.js')
        page=re.sub(r'<script src="app\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+app+'</script>',page)
    # Inline styling and script keep first rendering independent of extra requests.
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
