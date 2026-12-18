import base64,pathlib
def read(s):return pathlib.Path(s).read_text()
js='\n'.join([read('src/'+f+'.mjs') for f in ['core','sheet','../assets/flow','coverage','contour','parts','demo']])
js='\n'.join(line for line in js.splitlines() if not line.startswith('import ')).replace('./assets/turn.png','data:image/png;base64,'+base64.b64encode(pathlib.Path('assets/turn.png').read_bytes()).decode())
pathlib.Path('prazeS2D-03.html').write_text(read('index.html').replace('src="./src/demo.mjs">','>'+js))
