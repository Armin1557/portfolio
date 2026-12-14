from pathlib import Path
import shutil, json, os, subprocess, re, base64, html
from localized import page_locale, sitemap, HOME, ORIGIN, TITLES, NAMES
root=Path(__file__).resolve().parents[1]
out=root/'dist'
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ['index.html','site.webmanifest','style.css','app.js','content.json','locale.js','.nojekyll','_headers','_routes.json']:
    shutil.copy2(root/name,out/name)
shutil.copytree(root/'assets',out/'assets')
shutil.copy2(root/'assets/brand/favicon.ico',out/'favicon.ico')
commit=os.environ.get('CF_PAGES_COMMIT_SHA') or subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
css=(root/'style.css').read_text()
# Only the unmodified OFL-licensed fallback may be published. Ravi stays local.
font_files=[p.relative_to(root).as_posix() for p in (root/'assets').rglob('*') if p.suffix.lower() in {'.ttf','.otf','.woff','.woff2'}]
assert font_files == ['assets/fonts/Estedad-variable.woff2']
assert (root/'assets/fonts/OFL-Estedad.txt').exists()
import hashlib
assert hashlib.sha256((root/'assets/fonts/Estedad-variable.woff2').read_bytes()).hexdigest() == '18a2278ad5c9c2f60e034270ea2d5856d04c4e984e47c65483aa63b41e3c5a1e'
locale=(root/'locale.js').read_text()
assert '</script' not in locale.lower()
app=(root/'app.js').read_text()
assert '</script' not in app.lower()
content=json.loads((root/'content.json').read_text())
if os.environ.get('PORTFOLIO_PUBLIC_HOST') == 'github-pages':
    from media import prepare
    content=prepare(content,root,out)
for name,lang,full in [('index.html','fa',False),('en.html','en',False),('work.html','fa',True),('work-en.html','en',True)]:
    page=page_locale((root/'index.html').read_text(),lang,full)
    page=page.replace('</head>',f'<script>window.__staticLanguage={json.dumps(lang)};</script></head>')
    for asset in ['style.css','locale.js','app.js']:
        page=page.replace('\"'+asset+'\"','\"'+asset+'?v='+commit+'\"')
    def inline_image(path):
        file=root/path
        mime={'svg':'image/svg+xml','webp':'image/webp','png':'image/png'}[file.suffix[1:]]
        return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
    from render import gallery, contacts, services
    # A small embedded logo avoids another potentially stalled CDN request.
    page=page.replace('src="assets/brand/shadow-studio.webp"','src="'+inline_image('assets/brand/shadow-studio.webp')+'"')
    full_page=page
    for key,is_video,limit,actions in [('projects',False,8,'more-projects'),('video-projects',True,6,'more-videos')]:
        items=[p for p in content.get('projects',[]) if (p.get('type')=='video')==is_video]
        old='<div id="'+key+'" class="projects '+('video-gallery' if is_video else 'image-gallery')+'"></div>'
        prefix='<div id="'+key+'" data-prerendered="'+lang+'" class="projects '+('video-gallery' if is_video else 'image-gallery')+'">'
        page=page.replace(old,prefix+gallery(items[:limit],lang)+'</div>')
        if len(items)>limit:
            gallery_path='work.html' if lang=='fa' else 'work-en.html'
            more='نمونه‌های بیشتر' if lang=='fa' else 'More work'
            page=page.replace('<div id="'+actions+'" class="gallery-actions"></div>','<div id="'+actions+'" class="gallery-actions"><a class="button secondary" href="'+gallery_path+'#'+('video-work' if is_video else 'work')+'">'+more+'</a></div>')
        full_page=full_page.replace(old,prefix+gallery(items,lang)+'</div>')
    old_contacts='<div id="contact-links" class="social-grid"></div>'
    static_contacts='<div id="contact-links" data-prerendered="'+lang+'" class="social-grid">'+contacts(content,lang)+'</div>'
    page=page.replace(old_contacts,static_contacts)
    full_page=full_page.replace(old_contacts,static_contacts)
    if full:page=full_page
    page=page.replace('<div class="services" id="service-list"></div>','<div class="services" id="service-list">'+services(app,lang)+'</div>')
    if not full:
        website={'@type':'WebSite','@id':ORIGIN+'/#website','url':ORIGIN+'/','name':NAMES['en'],'alternateName':NAMES['fa'],'inLanguage':['fa','en']}
        entity={'@type':'Person','@id':ORIGIN+'/#person','name':NAMES[lang],'alternateName':NAMES['en' if lang=='fa' else 'fa'],'url':ORIGIN+'/','image':ORIGIN+'/assets/portrait.webp','jobTitle':'موشن دیزاینر و تدوینگر' if lang=='fa' else 'Motion Designer and Video Editor','sameAs':[content['contact'][k] for k in ('telegram','whatsapp','linkedin') if content.get('contact',{}).get(k)]}
        profile={'@type':'ProfilePage','@id':ORIGIN+HOME[lang]+'#profile','url':ORIGIN+HOME[lang],'name':TITLES[lang],'inLanguage':lang,'isPartOf':{'@id':ORIGIN+'/#website'},'mainEntity':entity}
        studio={'@type':'Organization','@id':ORIGIN+'/#shadow-studio','name':'Shadow Studio','alternateName':'شدو استودیو','url':ORIGIN+'/#studio','sameAs':[content['contact']['instagram']]}
        entity['memberOf']={'@id':studio['@id']}
        schema={'@context':'https://schema.org','@graph':[website,profile,studio]}
        page=page.replace('</body>','<script type="application/ld+json">'+json.dumps(schema,ensure_ascii=False).replace('<', chr(92)+'u003c')+'</script></body>')
    data=json.dumps(content,ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
    page=page.replace('<script src=\"app.js', '<script>window.__assetMap='+'{}'+';window.__portfolioData='+data+';</script><script src=\"app.js')
    page=re.sub(r'<script src="locale\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+locale+'</script>',page)
    page=re.sub(r'<script src="app\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+app+'</script>',page)
    # Inline styling and script keep first rendering independent of extra requests.
    page=re.sub(r'<link rel="preload"[^>]*as="font"[^>]*>','',page)
    page=re.sub(r'<link rel="stylesheet" href="style\.css\?v=[a-f0-9]+">',lambda _: '<style>'+css+'</style>',page)
    (out/name).write_text(page)
(out/'deployment.json').write_text(json.dumps({'commit':commit}))
print('Static assets ready in dist/')

(out/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: https://forouzanwork.ir/sitemap.xml\n')
(out/'sitemap.xml').write_text(sitemap())
