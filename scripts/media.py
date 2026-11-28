"""Build local, embedded previews and bounded-size display images for GitHub Pages."""
from pathlib import Path
from PIL import Image, ImageOps
import base64, hashlib, io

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
            with Image.open(path) as image:
                preview = webp(image, 360, 62)
                display = webp(image, 1200, 84)
            dest = Path('assets/optimized') / (digest + '-1200.webp')
            (out / dest).parent.mkdir(parents=True, exist_ok=True)
            (out / dest).write_bytes(display)
            cache[cover] = ('data:image/webp;base64,' + base64.b64encode(preview).decode(), dest.as_posix())
        item['previewCover'], item['displayCover'] = cache[cover]
    return data
