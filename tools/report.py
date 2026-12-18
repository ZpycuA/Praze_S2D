"""Assemble the one-page offline report from actual renderer output."""
from pathlib import Path
from base64 import b64encode
import csv

rows=list(csv.DictReader(Path('experiments/nose.csv').read_text().splitlines()))
assert [int(r['yaw']) for r in rows]==list(range(35,51))
def total(key):
    return sum(int(r[key]) for r in rows)

def photo(name,title,note,paired=False):
    data=b64encode(Path('experiments/03',name+'.png').read_bytes()).decode()
    style='pair' if paired else ''
    return f'<figure><div class="crop {style}"><img alt="{title}" src="data:image/png;base64,{data}"></div><figcaption><b>{title}</b>{note}</figcaption></figure>'

def chart(key,label):
    cells=''.join(f'<td style="background:rgba(205,83,47,{int(r[key])/16:.3f})">{r[key]}</td>' for r in rows)
    return f'<tr><th>{label}</th>{cells}</tr>'

html=f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>prazeS2D · 03 远眼去了哪里</title>
<style>
*{{box-sizing:border-box}}body{{background:#f5f5f0;color:#192637;font:16px/1.55 system-ui,sans-serif;margin:0}}
main{{margin:auto;padding:24px;max-width:1040px}}h1{{font-size:clamp(25px,4vw,40px);line-height:1.2;margin:12px 0}}
small,strong{{color:#00665c}}section{{display:grid;gap:12px;grid-template-columns:repeat(4,1fr)}}
figure{{background:white;margin:0;border-radius:12px;overflow:hidden}}.crop{{overflow:hidden;aspect-ratio:1/1;position:relative}}
img{{position:absolute;width:282.8125%;left:-152%;top:-121%}}.pair img{{width:565.625%;left:-434.8125%}}
figcaption{{padding:8px 12px 14px;font-size:14px}}b{{display:block;margin-bottom:4px}}h2{{font-size:20px;margin:18px 0 8px}}
aside{{overflow-x:auto}}table{{width:100%;text-align:center;font-size:14px}}td,th{{padding:4px;min-width:28px}}th{{white-space:nowrap}}
footer{{font-size:14px;color:#516070}}@media(max-width:700px){{section{{grid-template-columns:1fr 1fr}}main{{padding:14px}}}}
@media print{{main{{padding:0}}body{{print-color-adjust:exact}}}}
</style>
<main><small>prazeS2D　/　CORE 02 → 03　　2026.12.14　　单角色转头实验</small>
<h1>鼻尖转出去了，远眼还能露出多少？</h1>
<p>让鼻尖先成为脸的外边缘，再让远眼慢慢躲到鼻梁后面。<strong>40° 的两条鼻线合成了一条。</strong>早一些的角度仍会露出细缝，眼角和刘海也还要修。</p>
<section>
{photo('test40','02　40° · 原问题','耳朵和近眼已经比较清楚，鼻尖外面却多了一条线和灰色发影。',True)}
{photo('fail40','03　40° · 失败尝试','把远侧整片压窄，连头发也挤到了鼻尖，眼睛变成一条缝。')}
{photo('new40','03　40° · 当前结果','鼻尖先挡住后面的脸颊，远眼仍能露出一角。看鼻尖外的白底。')}
{photo('new37','03　37° · 剩余问题','鼻梁内侧还有细线，轮廓衔接偏硬。下一张局部参考优先补这里。')}
</section>
<h2>同一段转头里，重复暗线从 {total("02_multiple")} 行减到 {total("03_multiple")} 行</h2>
<aside><table><tr><th>角度</th>{''.join('<td>'+r['yaw']+'°</td>' for r in rows)}</tr>
{chart('02_multiple','02')}{chart('03_multiple','03')}</table></aside>
<p>每度取鼻尖附近 16 行像素，数字是其中出现至少两段分离暗色的行数。颜色越深，重复越多。两个版本都没有整行检测不到暗线的情况。</p>
<footer>画师的下一步　试补 37° 的远眼、鼻梁和脸颊小图，验证能否少画一整张脸。<br>
范围　同一张 AI 三视图，角度是设定值。这项检查也会数到正常的内轮廓，无法评价整脸、动作流畅度或省下的工时。<br>
复看　打开配套的 prazeS2D-03.html，勾选“显示遮挡边界”，在 37°、40° 和 43° 之间拖动。</footer></main></html>"""
Path('docs/core-03.html').write_text(html)
