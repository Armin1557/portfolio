"""Run from repository root with fonttools and brotli, then review and update font_assets.py hashes."""
from fontTools import subset
from fontTools.ttLib import TTFont
from pathlib import Path
import hashlib
for k in ('Regular','Bold','variable'):
 base=Path('assets/fonts/Estedad-'+k+'.woff2')
 f=TTFont(base)
 points=set(f.getBestCmap())
 opts=subset.Options()
 opts.hinting=False
 opts.layout_features=['*']
 ss=subset.Subsetter(options=opts)
 chars=set()
 for a,b in [(32,126),(0x600,0x61f),(0x621,0x65f),(0x660,0x66c),(0x6f0,0x6f9),(0x200c,0x200f)]:
  chars.update(range(a,b+1))
 chars.update(map(ord,'پچژکگیۀەؤيآءكی…—–«»٪٫٬×©·’‌ '))
 ss.populate(unicodes=chars)
 ss.subset(f)
 file=base.with_name('Estedad-fa-'+k+'.woff2')
 f.save(file)
 result=TTFont(file)
 assert (points&chars)==set(result.getBestCmap()) and 'GSUB' in result and 'GPOS' in result
 print(k,file.stat().st_size,hashlib.sha256(file.read_bytes()).hexdigest())
