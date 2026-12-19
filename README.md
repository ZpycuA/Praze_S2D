# prazeS2D · Core 06

[一页可视报告](docs/core-06.html) · [侧摆动画](experiments/06/dance.png) · [技术记录与复验](docs/core-06.md)

执行 `python3 tools/pack06.py` 后双击 **prazeS2D-06.html**。也可执行 `python3 -m http.server 8765 --bind 127.0.0.1` 后打开 [全身动作实验](http://127.0.0.1:8765/lab.html)。

选抬手、招手、踏步、下蹲防守或侧摆，拖动循环进度，打开骨架查看肩、肘、腕和脚踝。比较 42.5°、45°、47°、49° 的发尾、远眼与鼻梁。导出动画会从头渲染当前动作。旧版交接保留历史记录，复现历史程序需要对应版本源码。

## Core 05 历史交接

[一页可视报告](docs/core-05.html) · [技术记录与复验](docs/core-05.md)

运行 `python3 tools/pack05.py` 后双击 **prazeS2D-05.html**。也可以执行 `python3 -m http.server 8765 --bind 127.0.0.1`，打开 [实验页](http://127.0.0.1:8765/lab.html)。

默认 40°。切换“全身使用 05 头像”比较远眼和下巴。点击“屈肘”，把身体朝向拖到 ±35°，再播放抬手，检查肩、肘和手腕。42.5° 的发尾和 47° 的远眼仍有瑕疵。全身继续使用正面衣装，极限角度仅供实验。

## Core 04 历史交接



[全身与远眼可视报告](docs/core-04.html) · [透明抬手动画](experiments/04/gesture.png) · [技术记录与复验](docs/core-04.md)

下载包中的 **prazeS2D-04.html** 可直接用浏览器打开。源码版在本目录执行 `python3 -m http.server 8765 --bind 127.0.0.1`，访问 [新版实验页](http://127.0.0.1:8765/lab.html)。用 `python3 tools/pack04.py` 重建离线版。

1. 选择“伸臂”和“遮脸”，打开骨架或深度检查前后关系。尝试组合身体朝向和单腿屈膝。
2. 拖动头像角度，两张放大图分别显示 Core 03 与 Core 04。重点观察 34°–36° 的重影、40° 的远眼和鼻梁。
3. “保存 PNG”保存当前全身姿势。“导出动画”输出固定头部朝向的 4 秒抬手循环。APNG 使用 .png 扩展名，静态看图软件可能只显示第一帧。
4. 目前仅验证一个角色的正面小角度动作。新素材需要重新标注。每轮可视报告与失败帧保存在 docs 和 experiments 中。

## Core 03 历史对照

三张插画驱动水平转头的浏览器实验。项目独立运行，运行时不依赖在线服务和生成模型。当前仅处理同一水平线、白底、不透明的单角色头像。

### 运行旧版

在本目录运行 `python3 -m http.server 8765 --bind 127.0.0.1`，打开 http://127.0.0.1:8765/ 。也可以在本目录执行 `python3 tools/offline.py`，双击生成的 prazeS2D-03.html。离线打包仅适用旧版模块的固定依赖关系。

1. 默认 40°，左图是本轮轮廓遮挡，右图是 Core 02。看鼻尖外的白底和远眼。
2. 勾选“显示遮挡边界”，在 37°、40°、43°、45° 间切换。绿色线汇合的地方不再绘制远侧条带。
3. 播放后可拖动滑杆打断。保存 PNG 输出当前左图，不带辅助线。
4. 用 Node 22 执行 `node --test tests/*.test.mjs`。

### 历史交接 · 2026-12-14

- [先看一页实验报告](docs/core-03.html) · [开发记录与复验](docs/core-03.md) · [测量数据](experiments/nose.csv)
- [轮廓规则](src/contour.mjs) · [渲染](src/parts.mjs) · [部件素材覆盖](src/coverage.mjs)
- 每轮结束遵循 [AGENTS.md](AGENTS.md) 的可视报告要求。当前报告可用 `python3 tools/report.py` 从留档图和数据重新生成。下一轮保留历史报告，另存新版本。

## 阅读顺序

- [可行性与研究假设](docs/feasibility.zh-CN.md)
- [第一轮实验、失败案例和下一步](docs/core-01.md)
- [三视图与局部修正参数](src/sheet.mjs) · [独立求值与采样](src/core.mjs) · [交互示例](src/demo.mjs)

素材 assets/turn.png 为本次 AI 生成的原创测试图，2172 × 724 RGB PNG，三个等宽格。缺失时示例无法启动，核心与合成测试仍可运行。替换图片时需重新标注每格的对应点。不要以名义角度作为相机标定数据。
