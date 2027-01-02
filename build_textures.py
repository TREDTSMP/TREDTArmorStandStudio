"""Rebuild textures-data.js from everything under textures/ (run after adding or changing PNGs)."""
import base64, json, os
out = {}
for root, _, files in os.walk('textures'):
    for f in files:
        if f.lower().endswith('.png'):
            p = os.path.join(root, f).replace('\\', '/')
            out[p] = 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
open('textures-data.js', 'w').write('window.TEXDATA=' + json.dumps(out) + ';\n')
print(len(out), 'textures embedded')
