import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/'
libs = ['build/three.min.js'] + ['examples/js/' + p for p in (
    'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'postprocessing/Pass.js',
    'postprocessing/ShaderPass.js', 'postprocessing/MaskPass.js', 'postprocessing/EffectComposer.js',
    'postprocessing/RenderPass.js', 'postprocessing/UnrealBloomPass.js',
    'geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js')]
tags = '\n'.join(f'<script src="{CDN}{l}"></script>' for l in libs)
js = '\n'.join(p.read_text() for p in sorted((src / 'js').glob('*.js')))
guard = """<script>
if (!window.THREE || !document.createElement('canvas').getContext('webgl2')) {
  document.body.insertAdjacentHTML('beforeend', '<div id="fail"><p>The 3D hall could not load. Check your connection and that WebGL is turned on, then reload.</p></div>');
}
</script>"""
page = f"""{(src / 'head.html').read_text()}<style>
{(src / 'style.css').read_text()}</style>
{(src / 'body.html').read_text()}
{tags}
{guard}
<script>
(() => {{
if (document.getElementById('fail')) return;
{js}
}})();
</script>
"""
(root / 'dist' / 'reelhaus.html').write_text(page)
print(len(page), 'bytes')

# ---- standalone copy: one file with Three.js and the fonts inside, works offline ----
import base64, re
modules = root / 'node_modules'
def inline_lib(rel):
    code = (modules / 'three' / rel).read_text()
    assert '</script' not in code.lower(), rel
    return f'<script>\n{code}\n</script>'
faces = ''
for family, pkg, weights in (('Unbounded', 'unbounded', (400, 500, 600)), ('Figtree', 'figtree', (400, 500, 600, 700))):
    for w in weights:
        data = base64.b64encode((modules / '@fontsource' / pkg / 'files' / f'{pkg}-latin-{w}-normal.woff2').read_bytes()).decode()
        faces += f"@font-face{{font-family:'{family}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{data}) format('woff2')}}\n"
head = re.sub(r'<link[^>]*fonts\.g[^>]*>\n?', '', (src / 'head.html').read_text())
offline_guard = guard.replace('Check your connection and that WebGL is turned on', 'Check that your browser has WebGL turned on')
standalone = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
{head}<style>
{faces}body {{ margin: 0; }}
[hidden] {{ display: none !important; }}
{(src / 'style.css').read_text()}</style>
</head>
<body>
{(src / 'body.html').read_text()}
{chr(10).join(inline_lib(l) for l in libs)}
{offline_guard}
<script>
(() => {{
if (document.getElementById('fail')) return;
{js}
}})();
</script>
</body>
</html>
"""
(root / 'dist' / 'index.html').write_text(standalone)
print(len(standalone), 'bytes standalone')
