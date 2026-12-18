"""Rebuild the standalone visual handoff without generating new imagery."""
from pathlib import Path
from base64 import b64encode
from csv import DictReader
root = Path('experiments/04')
def image(name):
    return 'data:image/png;base64,' + b64encode((root/(name+'.png')).read_bytes()).decode()
def readings(file,column):
    rows=list(DictReader((root/file).read_text().splitlines()))
    assert [int(r['yaw']) for r in rows]==list(range(32,47))
    return [int(r[column]) for r in rows]
old=readings('eyes.csv','oldGreenPixels')
mid=readings('eyes-before.csv','newGreenPixels')
new=readings('eyes.csv','newGreenPixels')
def peak(series):
    return max(abs(x-y) for x,y in zip(series,series[1:]))
def line(series,color):
    coords=' '.join(f'{i*30},{110-value/5}' for i,value in enumerate(series))
    return f'<polyline fill="none" stroke="{color}" stroke-width="3" points="{coords}"/>'
page=f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Core 04 · 远眼与全身</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{{box-sizing:border-box}}body{{background:#f4f4f0;color:#192d3c;font:16px/1.56 system-ui,sans-serif;margin:0}}
main{{max-width:1120px;margin:auto;padding:24px}}small,strong{{color:#00685c}}h1{{font-size:clamp(23px,3.7vw,38px);margin:6px 0}}h2{{font-size:19px;margin:5px 0}}p{{margin:4px 0 12px}}
section{{display:grid;grid-template-columns:32% auto;gap:24px}}aside{{background:radial-gradient(white,#dce5e4);border-radius:14px;text-align:center;padding-bottom:12px}}aside img{{display:block;width:100%;height:auto;max-height:530px;object-fit:contain}}article{{min-width:0}}.strip{{overflow:auto}}.film{{min-width:640px}}.film img{{width:100%;display:block}}
.labels{{display:grid;grid-template-columns:repeat(10,1fr);text-align:center;font-size:12px;color:#54616a}}footer{{font-size:14px;border-top:1px solid #cbd6d4;margin-top:16px;padding-top:12px}}svg{{display:block;max-width:100%;margin:6px auto}}button{{background:white;border:1px solid #bdccc9;border-radius:7px;padding:7px 11px;color:inherit;font:inherit;cursor:pointer}}button[aria-pressed=true]{{background:#07584e;color:white}}
@media(max-width:720px){{main{{padding:12px}}section{{display:block}}aside{{margin-bottom:16px}}aside img{{max-height:370px}}}}
</style>
<main><small>PRAZES2D　/　CORE 04　 /　2026-12-14</small>
<h1>远眼还会突然消失吗？抬手能挡住脸吗？</h1>
<p>远眼的变化平缓了一些，补图接入时仍有重影。全身角色已能连续抬手，手套经过脸前时，由每个像素的前后位置决定显示哪一层。</p>
<section><aside>
<img id="sample" src="{image('gesture')}" alt="角色从垂手到遮脸再放下，四秒循环">
<button data-show="motion" aria-pressed="true">循环</button> <button data-show="middle">伸臂</button> <button data-show="last">遮脸</button>
<p>固定 40° · 64 帧 · 4 秒</p></aside>
<article><h2>同一段转头，逐度看眼角</h2>
<p>上排是 03，下面是加了眼角参考的 04。看 37° 的眼角和 40° 的睫毛，也留意 34°–36° 的两层眼线。</p>
<div class="strip"><div class="film"><div class="labels">{''.join('<span>'+str(a)+'°</span>' for a in range(34,44))}</div>
<img src="{image('sweep')}" alt="上下两组同角度实际输出，34 到 43 度"></div></div>
<h2>用绿色像素追踪虹膜</h2>
<p>同一区域内，相邻两度的最大变化从 03 的 {peak(old)} 个像素，降到首次调整后的 {peak(mid)} 个，再降到本版的 <strong>{peak(new)} 个</strong>。变化最急的地方仍在 34°–35°。</p>
<svg viewBox="-36 -2 480 143" width="510" role="img" aria-label="32 度到 46 度可见绿色像素随角度下降">
<path d="M0 10H420 M0 60H420 M0 110H420" stroke="#c7d1d0"/>
<g fill="#476069" font-size="11"><text x="-30" y="14">500</text><text x="-30" y="64">250</text><text x="-15" y="114">0</text>
{''.join(f'<text x="{i*30}" y="129" text-anchor="middle">{i+32}°</text>' for i in range(0,15,2))}</g>
{line(old,'#84939e')}{line(mid,'#ca7544')}{line(new,'#007666')}</svg>
<div style="text-align:center"><span style="color:#627483">━ 03</span>　<span style="color:#af5828">━ 04 调整前</span>　<strong>━ 04 当前</strong></div></article></section>
<footer>这是单个角色的局部检查。颜色变淡也会减少计数，曲线更平滑不等于眼睛更自然。全身仍缺侧面和背面素材，袖口、肩部和颈部接缝需要继续检查。<br>
复看时打开 prazeS2D-04.html，拖动头像角度，再切换骨架、深度和遮脸。下一步优先补齐眼角与鼻梁共用的边缘，再测试另一套服装能否复用骨架。</footer></main>
<script>
const img=document.querySelector('#sample'),sources={{motion:img.src,middle:'{image('body0.5')}',last:'{image('body1')}'}};
for(const btn of document.querySelectorAll('button'))btn.onclick=()=>{{
 img.src=sources[btn.dataset.show];
 for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===btn));
}};
</script></html>"""
Path('docs/core-04.html').write_text(page)
