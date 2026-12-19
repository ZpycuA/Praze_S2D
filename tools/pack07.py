"""Offline lab. Embedded dependencies have no external imports at runtime."""
from base64 import b64encode
from pathlib import Path
modules=['src/core','src/sheet','assets/flow','src/contour','src/parts','src/motion','src/body','src/raster','src/animation','src/profile','src/lab']
js='\n'.join(line for module in modules for line in Path(module+'.mjs').read_text().splitlines() if not line.startswith('import '))
for name in ['turn','suit']:
    path='./assets/'+name+'.png'
    js=js.replace(path,'data:image/png;base64,'+b64encode(Path(path).read_bytes()).decode())
Path('prazeS2D-07.html').write_text(Path('lab.html').read_text().replace('src="./src/lab.mjs">','>'+js))
