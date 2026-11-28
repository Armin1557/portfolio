"""Produce responsive local images; never leave a tiny preview as the final cover."""
from pathlib import Path
from PIL import Image, ImageOps
import hashlib, io

def webp(image, edge, quality):
    image = ImageOps.exif_transpose(image)
    image = image.convert('RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB')
    image.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    image.save(buf, 'WEBP', quality=quality, method=6)
    return buf.getvalue()

def prepare(data, root, out):
    cache = {}
    for item in data.get('projects', []):
        cover = item.get('cover', '')
        path = (root / cover).resolve()
        if not path.is_relative_to(root / 'assets') or not path.is_file():
            continue
        if cover not in cache:
            raw = path.read_bytes()
            digest = hashlib.sha256(raw).hexdigest()[:16]
            sources = []
            with Image.open(path) as opened:
                image = ImageOps.exif_transpose(opened)
                for width in sorted({min(w, image.width) for w in (640, 1280, 1920)}):
                    resized = image.copy()
                    resized.thumbnail((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)
                    dest = Path('assets/optimized') / f'{digest}-w{resized.width}.webp'
                    encoded = webp(resized, max(resized.size), 88)
                    # Preserve the original pixels when the supplied WebP is smaller.
                    if resized.size == image.size and opened.format == 'WEBP' and len(raw) < len(encoded):
                        encoded = raw
                    (out / dest).parent.mkdir(parents=True, exist_ok=True)
                    (out / dest).write_bytes(encoded)
                    sources.append({'src': dest.as_posix(), 'width': resized.width})
            default = next((s['src'] for s in sources if s['width'] >= 1280), sources[-1]['src'])
            cache[cover] = (default, sources)
        item.pop('previewCover', None)
        item['displayCover'], item['coverSources'] = cache[cover]
    return data
