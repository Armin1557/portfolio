"""Small static fallback: work and contact links must not depend on JavaScript."""
import html, re, ast

def gallery(items):
    cards=[]
    for item in items:
        title=html.escape(item.get('titleFa') or item.get('titleEn') or 'نمونه‌کار',quote=True)
        src=html.escape(item.get('displayCover') or item.get('cover',''),quote=True)
        width=item.get('width',1);height=item.get('height',1);ratio=width/height
        if item.get('type')=='video':
            url=html.escape(item.get('media',''),quote=True)
            media='<video src="'+url+'" poster="'+src+'" controlslist="nodownload" draggable="false" playsinline preload="none" aria-label="'+title+'"></video><a class="video-start" href="'+url+'" role="button" aria-label="پخش ویدئو: '+title+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z" fill="currentColor"/></svg></a>'
        else:
            sources=', '.join(html.escape(v['src'],quote=True)+' '+str(v['width'])+'w' for v in item.get('coverSources',[]))
            sizes='(max-width:1180px) calc(100vw - 40px), 1116px' if ratio>1.3 else '(max-width:680px) calc((100vw - 52px) / 2), (max-width:1180px) calc((100vw - 80px) / 3), 360px'
            media='<img src="'+src+'" srcset="'+sources+'" sizes="'+sizes+'" width="'+str(width)+'" height="'+str(height)+'" loading="lazy" decoding="async" draggable="false" alt="'+title+'">'
        cards.append('<article class="project-card" data-project-id="'+html.escape(str(item['id']),quote=True)+'" data-wide="'+str(ratio>1.3).lower()+'" style="--image-ratio:'+str(ratio)+'" aria-label="'+title+'">'+media+'</article>')
    return '<div class="gallery-batch fallback-grid">'+''.join(cards)+'</div>'

def contacts(content,asset_map):
    cards=[]
    for key,name,detail,caption in [('telegram','Telegram','@forouzan100','گفت‌وگو در تلگرام'),('whatsapp','WhatsApp','@forouzan100','گفت‌وگو در واتساپ'),('linkedin','LinkedIn','Morteza Forouzan','مسیر حرفه‌ای من'),('instagram','Instagram','@shadow.cre','اینستاگرام شدو استدیو')]:
        url=content.get('contact',{}).get(key,'')
        if not url.startswith(('https://','http://')):continue
        path='assets/social/'+key+'.webp'
        cards.append('<a class="social-card social-'+key+'" href="'+html.escape(url,quote=True)+'" target="_blank" rel="noopener noreferrer"><span class="social-icon"><img width="25" height="25" alt="" src="'+asset_map[path]+'"></span><strong>'+name+'</strong><span class="social-handle" dir="ltr">'+detail+'</span><span class="social-caption">'+caption+'</span></a>')
    contact=content.get('contact',{})
    email=contact.get('email','')
    if re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email):
        cards.append('<a class="email-contact" href="mailto:'+html.escape(email,quote=True)+'">'+html.escape(email)+'</a>')
    phone=re.sub(r'[^0-9+]','',contact.get('phone',''))
    if phone:cards.append('<a class="email-contact" dir="ltr" href="tel:'+phone+'">'+phone+'</a>')
    return ''.join(cards)

def services(source):
    block=re.search(r'const services = (\{.*?\n\});',source,re.S).group(1)
    data=ast.literal_eval(re.sub(r'^\s*(\w+):',r"'\1':",block,flags=re.M))
    return ''.join('<article class="service"><div class="service-icon" aria-hidden="true">'+(v[4] if v[4].startswith('<svg ') else html.escape(v[4]))+'</div><h3>'+html.escape(v[0])+'</h3><p>'+html.escape(v[2])+'</p></article>' for v in data.values())
