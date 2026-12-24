from pathlib import Path
import shutil, json, os, subprocess, re, base64, html
from localized import page_locale, sitemap, HOME, ORIGIN, TITLES, NAMES
root=Path(__file__).resolve().parents[1]
out=root/'dist'
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ['index.html','404.html','site.webmanifest','style.css','app.js','content.json','locale.js','.nojekyll','_headers','_routes.json']:
    shutil.copy2(root/name,out/name)
shutil.copytree(root/'assets',out/'assets')
shutil.copy2(root/'assets/brand/favicon.ico',out/'favicon.ico')
commit=os.environ.get('CF_PAGES_COMMIT_SHA') or subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
def compact_css(source):
    return re.sub(r'/\*.*?\*/', '', source, flags=re.S).replace('\n','')

css=compact_css((root/'style.css').read_text())
collaboration=compact_css((root/'assets/collaboration-v2.css').read_text())
# Match the CSS face selection. Never request all three faces or preload on English pages.
font_hint="""<script type="text/javascript">(()=>{const touch=CSS.supports('-webkit-touch-callout','none')||matchMedia('(hover:none) and (pointer:coarse)').matches;for(const face of touch?['Regular','Bold']:['variable']){const l=document.createElement('link');l.rel='preload';l.as='font';l.type='font/woff2';l.crossOrigin='anonymous';l.href='assets/fonts/Estedad-fa-'+face+'.woff2';document.head.append(l)}})()</script>"""
# Permit only the approved OFL binaries (desktop variable and iOS static faces).
from font_assets import verify_fonts
verify_fonts(root, allowlist_file_types={'.ttf','.otf','.woff','.woff2'})
locale=(root/'locale.js').read_text()
assert '</script' not in locale.lower()
app=(root/'app.js').read_text()
assert '</script' not in app.lower()
content=json.loads((root/'content.json').read_text())
if os.environ.get('PORTFOLIO_PUBLIC_HOST') == 'github-pages':
    from media import prepare
    content=prepare(content,root,out)
for name,lang,full in [('index.html','en',False),('fa.html','fa',False),('work.html','fa',True),('work-en.html','en',True)]:
    page=page_locale((root/'index.html').read_text(),lang,full)
    page=page.replace('</head>',f'<script>window.__staticLanguage={json.dumps(lang)};</script></head>')
    for asset in ['style.css','locale.js','app.js','assets/collaboration-v2.js']:
        page=page.replace('\"'+asset+'\"','\"'+asset+'?v='+commit+'\"')
    def inline_image(path):
        file=root/path
        mime={'svg':'image/svg+xml','webp':'image/webp','png':'image/png'}[file.suffix[1:]]
        return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
    from render import gallery, contacts, services
    # A small embedded logo avoids another potentially stalled CDN request.
    page=page.replace('src="assets/brand/shadow-studio.png"','src="'+inline_image('assets/brand/shadow-studio.png')+'"')
    full_page=page
    for key,is_video,limit,actions in [('projects',False,8,'more-projects'),('video-projects',True,6,'more-videos')]:
        items=[p for p in content.get('projects',[]) if (p.get('type')=='video')==is_video]
        if is_video and items and items[0].get('width',0)>1.3*items[0].get('height',1):
            limit+=1  # Full-width feature, then six portrait slots.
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
        website={'@type':'WebSite','@id':ORIGIN+'/#website','url':ORIGIN+'/','name':NAMES['en'],'alternateName':NAMES['fa'],'inLanguage':['en','fa']}
        entity={'@type':'Person','@id':ORIGIN+'/#person','name':NAMES[lang],'alternateName':NAMES['en' if lang=='fa' else 'fa'],'url':ORIGIN+'/','image':ORIGIN+'/assets/portrait.webp','jobTitle':'موشن دیزاینر و تدوینگر' if lang=='fa' else 'Motion Designer and Video Editor','sameAs':[content['contact'][k] for k in ('telegram','whatsapp','linkedin','instagram') if content.get('contact',{}).get(k)]}
        profile={'@type':'ProfilePage','@id':ORIGIN+HOME[lang]+'#profile','url':ORIGIN+HOME[lang],'name':TITLES[lang],'inLanguage':lang,'isPartOf':{'@id':ORIGIN+'/#website'},'mainEntity':entity}
        studio={'@type':'Organization','@id':ORIGIN+'/#shadow-studio','name':'Shadow Studio','alternateName':'شدو استودیو','url':ORIGIN+'/#studio','sameAs':[content['contact']['studioInstagram']]}
        entity['memberOf']={'@id':studio['@id']}
        schema={'@context':'https://schema.org','@graph':[website,profile,studio]}
        page=page.replace('</body>','<script type="application/ld+json">'+json.dumps(schema,ensure_ascii=False).replace('<', chr(92)+'u003c')+'</script></body>')
    data=json.dumps(content,ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
    page=page.replace('<script src=\"app.js', '<script>window.__assetMap='+'{}'+';window.__portfolioData='+data+';</script><script src=\"app.js')
    page=re.sub(r'<script src="locale\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+locale+'</script>',page)
    page=re.sub(r'<script src="app\.js\?v=[a-f0-9]+" defer></script>',lambda _: '<script>'+app+'</script>',page)
    # Inline styling and script keep first rendering independent of extra requests.
    # The canonical pages already contain the selected translation.
    # Drop duplicate strings before injecting the stylesheet.
    page=re.sub(r' data-(?:fa|en)="[^"]*"', '', page)
    page=page.replace('<link rel="stylesheet" href="assets/collaboration-v2.css">','')
    page=page.replace('<section id="process"', '<style>'+collaboration+'</style><section id="process"',1)
    if lang=='fa':
        page=page.replace('<meta name="description"',font_hint+'<meta name="description"',1)
    page=page.replace('<video src=', '<video loading="lazy" src=')
    page=page.replace('<img src="assets/optimized/', '<img fetchpriority="low" src="assets/optimized/')
    page=re.sub(r'<link rel="stylesheet" href="style\.css\?v=[a-f0-9]+">',lambda _: '<style>'+css+'</style>',page)
    if lang=='en':
        page=page.replace('</head>', """<style>
@font-face{font-family:Manrope;src:url('assets/fonts/Manrope-latin-variable.woff2') format('woff2');font-weight:200 800;font-style:normal;font-display:swap}
html[lang=en] body{font-family:Manrope,system-ui,sans-serif;font-weight:400}
html[lang=en] :is(button,input,select,textarea,.portrait-caption,.video-notice){font-family:inherit}
html[lang=en] :is(h1,h2){font-weight:800}
html[lang=en] h3{font-weight:700}
html[lang=en] :is(.button,nav a){font-weight:650}
html[lang=en] .intro{font-weight:450}
</style></head>""",1)
    (out/name).write_text(page)
# A static permanent redirect fallback for GitHub Pages; preserve old deep links for users.
(out/'en.html').write_text(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Morteza Forouzan | Motion Designer &amp; Video Editor</title>
<link rel="canonical" href="{ORIGIN}/">
<script>location.replace('/'+location.search+location.hash)</script>
<meta http-equiv="refresh" content="0; url=/">
</head><body><a href="/">Continue to the English portfolio</a></body></html>
''', encoding='utf-8')
(out/'deployment.json').write_text(json.dumps({'commit':commit}))
print('Static assets ready in dist/')

(out/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: https://forouzanwork.ir/sitemap.xml\n')
(out/'sitemap.xml').write_text(sitemap())

# Cloudflare serves the API companion, not the canonical Persian portfolio.
# Only these exact static HTML paths redirect; the /api/* Functions stay untouched.
# GitHub Pages serves the canonical site and must not include these redirects.
if os.environ.get('PORTFOLIO_PUBLIC_HOST') != 'github-pages':
    (out/'_redirects').write_text(''.join(f'{path} {ORIGIN}/fa.html 301\n' for path in ('/fa', '/fa/', '/fa.html')), encoding='utf-8')
