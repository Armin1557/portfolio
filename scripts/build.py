from pathlib import Path
import shutil, json, os, subprocess
root=Path(__file__).resolve().parents[1]
out=root/'dist'
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ['index.html','site.webmanifest','style.css','app.js','content.json','admin.html','editor.js','admin-auth.js','.nojekyll','_headers','_routes.json']:
    shutil.copy2(root/name,out/name)
shutil.copytree(root/'assets',out/'assets')
commit=os.environ.get('CF_PAGES_COMMIT_SHA') or subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
for name in ['index.html','admin.html']:
    page=(out/name).read_text()
    for asset in ['style.css','app.js','admin-auth.js']:
        page=page.replace('\"'+asset+'\"','\"'+asset+'?v='+commit+'\"')
    if name == 'index.html':
        data=json.dumps(json.loads((root/'content.json').read_text()),ensure_ascii=False).replace('<', chr(92)+'u003c').replace('>', chr(92)+'u003e').replace('&', chr(92)+'u0026')
        page=page.replace('<script src=\"app.js', '<script>window.__portfolioData='+data+';</script><script src=\"app.js')
    (out/name).write_text(page)
(out/'deployment.json').write_text(json.dumps({'commit':commit}))
print('Static assets ready in dist/')
