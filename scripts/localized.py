"""Generate crawlable language editions from the shared portfolio template."""
import html
import re
from html.parser import HTMLParser

ORIGIN = 'https://forouzanwork.ir'
NAMES = {'fa': 'مرتضی فروزان', 'en': 'Morteza Forouzan'}
TITLES = {'fa': 'مرتضی فروزان | موشن دیزاین و تدوین', 'en': 'Morteza Forouzan | Motion Designer & Video Editor'}
DESCRIPTIONS = {
    'fa': 'مرتضی فروزان، موشن دیزاینر و تدوینگر ویدئو. نمونه‌کارهای موشن گرافیک تبلیغاتی، تدوین ریلز اینستاگرام و طراحی گرافیک تبلیغاتی را ببینید.',
    'en': 'Motion graphics, short-form video editing and graphic design for brands. See selected work by Morteza Forouzan, motion designer and video editor.',
}
HOME = {'en': '/', 'fa': '/fa.html'}
ALTERNATES = {'fa': HOME['fa'], 'fa-IR': HOME['fa'], 'en': HOME['en'], 'x-default': HOME['en']}

class EnglishBody(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.offsets = [0]
        self.stack, self.replacements = [], []
        for line in source.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.feed(source)
    def source_pos(self):
        line, col = self.getpos()
        return self.offsets[line - 1] + col
    def handle_starttag(self, tag, attrs):
        if tag in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:
            return
        attrs = dict(attrs)
        self.stack.append((tag, self.source_pos() + len(self.get_starttag_text()), attrs.get('data-en')))
    def handle_startendtag(self, tag, attrs):
        pass
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1, -1, -1):
            candidate, start, translation = self.stack[i]
            if candidate != tag:
                continue
            del self.stack[i:]
            if translation is not None:
                self.replacements.append((start, self.source_pos(), translation))
            break
    def apply(self, source):
        end = -1
        # A parent translation replaces its whole subtree, including nested translations.
        for start, stop, value in sorted(self.replacements):
            if start < end:
                continue
            yield source[max(0, end):start]
            yield value
            end = stop
        yield source[max(0, end):]

def page_locale(page, lang, full):
    head, body = page.split('<body>', 1)
    if lang == 'en':
        head = head.replace('<html lang="fa" dir="rtl">', '<html lang="en" dir="ltr">')
        head = head.replace('content="fa_IR"', 'content="en_US"')
        body = ''.join(EnglishBody(body).apply(body))
        for fa, en in {
            'رفتن به محتوا': 'Skip to content',
            'alt="مرتضی فروزان — Morteza Forouzan"': 'alt="Morteza Forouzan"',
            'alt="نشان شخصی مرتضی فروزان"': 'alt="Morteza Forouzan’s personal logo"',
            'aria-label="تغییر تم"': 'aria-label="Switch theme"',
            '>دانلود درخواست<': '>Download request<',
        }.items():
            body = body.replace(fa, en)
    title = TITLES[lang] if not full else {'fa':'نمونه‌کارهای مرتضی فروزان','en':'Selected work | Morteza Forouzan'}[lang]
    esc = lambda s: html.escape(s, quote=True)
    head = re.sub(r'<title>.*?</title>', lambda _: f'<title>{esc(title)}</title>', head)
    for attr, key, value in [
        ('name','description',DESCRIPTIONS[lang]),
        ('name','apple-mobile-web-app-title',NAMES[lang]),
        ('property','og:title',title),
        ('property','og:description',DESCRIPTIONS[lang]),
        ('property','og:url',ORIGIN+HOME[lang]),
        ('name','robots','noindex,follow' if full else 'index,follow,max-image-preview:large'),
    ]:
        head = re.sub(rf'<meta {attr}="{re.escape(key)}" content="[^"]*">',lambda _:f'<meta {attr}="{key}" content="{esc(value)}">',head)
    links = '' if full else (
        f'<link rel="canonical" href="{ORIGIN}{HOME[lang]}">'
        + ''.join(f'<link rel="alternate" hreflang="{code}" href="{ORIGIN}{path}">' for code,path in ALTERNATES.items())
    )
    head = re.sub(r'<link rel="canonical" href="[^"]*">',lambda _:links,head)
    head = head.replace('sizes="48x48" href="assets/brand/favicon-48.png"', 'sizes="192x192" href="/assets/brand/icon-192.png"')
    other = ('/work-en.html' if lang=='fa' else '/work.html') if full else HOME['en' if lang=='fa' else 'fa']
    label = 'تغییر زبان به انگلیسی' if lang=='fa' else 'Switch language to Persian'
    body = body.replace('<button id="language" aria-label="Change language">EN</button>',
        f'<a id="language" data-locale-link href="{other}" hreflang="{"en" if lang=="fa" else "fa"}" aria-label="{label}">{"EN" if lang=="fa" else "فا"}</a>')
    return head+'<body>'+body

def sitemap():
    alternates = ''.join(f'<xhtml:link rel="alternate" hreflang="{code}" href="{ORIGIN}{path}"/>' for code, path in ALTERNATES.items())
    return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + ''.join(f'<url><loc>{ORIGIN}{path}</loc>{alternates}</url>' for path in HOME.values()) + '</urlset>\n'
