# 星穹衣橱 · 六对新翅膀和伙伴

在封面点「体验馆 → 试衣间」，从「翅膀」和「伙伴」中各选一件，再点「近看」或「拍照」。正式课堂从「进入游戏 → 星穹衣橱」开始，点学生角色可选收集偏好。学生已拥有的单品会直接换成新画，不需要重新抽取。

[六组造型前后对比](silk-flight-compare.jpg)　·　[60 位角色试穿总览](silk-flight-60.jpg)　·　[两到四人答题和搭配](silk-flight-class.jpg)　·　[从收集偏好到魅力榜](silk-flight-closet.jpg)　·　[课堂上手说明](../README.md)

## 美术替换清单

本次收到的 12 张透明 PNG 均可匹配，缺失 0 件，重复 0 件。[游戏用图](../src/silk/art)和[素材校验清单](../artwork/silk-flight/manifest.json)可供核对。下表中的收藏编号对应学生档案，图片键对应卡片、试穿和照片。

| 单品 | 收藏编号 | 图片键 | 运行文件 |
| --- | --- | --- | --- |
| 云隼机翼 | `wings:20` | `air-wings-0` | [flightW0.webp](../src/silk/art/flightW0.webp) |
| 烈焰战翼 | `wings:21` | `air-wings-1` | [flightW1.webp](../src/silk/art/flightW1.webp) |
| 苍穹光翼 | `wings:22` | `air-wings-2` | [flightW2.webp](../src/silk/art/flightW2.webp) |
| 琥珀星帆 | `wings:23` | `air-wings-3` | [flightW3.webp](../src/silk/art/flightW3.webp) |
| 青玉星帆 | `wings:24` | `air-wings-4` | [flightW4.webp](../src/silk/art/flightW4.webp) |
| 星云水晶 | `wings:25` | `air-wings-5` | [flightW5.webp](../src/silk/art/flightW5.webp) |
| 巡航小鲸 | `pet:20` | `air-pet-0` | [flightP0.webp](../src/silk/art/flightP0.webp) |
| 抹茶小鲸 | `pet:21` | `air-pet-1` | [flightP1.webp](../src/silk/art/flightP1.webp) |
| 云霞小鲸 | `pet:22` | `air-pet-2` | [flightP2.webp](../src/silk/art/flightP2.webp) |
| 闪电号 | `pet:23` | `air-pet-3` | [flightP3.webp](../src/silk/art/flightP3.webp) |
| 破晓号 | `pet:24` | `air-pet-4` | [flightP4.webp](../src/silk/art/flightP4.webp) |
| 极光号 | `pet:25` | `air-pet-5` | [flightP5.webp](../src/silk/art/flightP5.webp) |

## 画面与存档

- 六对翅膀以 1416 × 1000 保留原画幅，放在人物背后。每对翼单独设置肩颈中心、翼展和宝石闪光点。璃羽与风序的部分立绘本身带翼，仅在换上新翼时隐藏画中原翼，取下即可还原。[查看两名角色与原版的同装对照](silk-native-wings.jpg)。
- 六个伙伴的原图为 960 × 920，运行时等比缩至 480 × 460。按鲸身、机身和尾部重心安排阴影，遇到拖尾裙、宽下摆和披风会侧移或抬高。新画仍使用原奖励类别和风格标签。独立的星邮小狐 `pet:26` 保留原动作。
- 透明 WebP 共 2,733,518 字节。只清除远离主体的微弱杂点，编码时逐像素核对处理后的透明度。试衣间、自由搭配、个人定妆、角色预览、收集偏好、奖励卡、连对展示、限时搭配、结算、合影和班级领奖台读取同一组图。
- 单文件内嵌全部图片。站点和分屏桌面版按文件指纹加载。更换电脑或浏览器前请逐班下载「班级衣橱 → 私人备份」，普通题库导出不包含个人收藏。

## 复测

在仓库根目录运行 `python -B tools/prepare-silk-flight.py --check` 可从保留的 PNG 校验清单和运行文件。可在命令末尾加上原始 ZIP 路径，核对收到的原文件。运行游戏无需安装 Python。

构建完成后，运行 `npm run test:classroom -- chrome --release --only=flight`，在 `dist/classroom-check-*/flight-chrome` 查看试衣镜、课堂和榜单截图。检查覆盖 104 套立绘和 60 人叠穿，每种试 6 对组合，共 984 次。另测旧档恢复、双人、三人和四人课堂。画布检测包含人物脸部、边缘与伙伴可见区域，无法穷尽所有染色和服饰排列。

要逐一检查这 12 件新图的交叉组合，运行 `node tools/silk-flight.cjs index.html dist/flight-all chrome --all-pairs`。每套造型上逐件试完 6 对翅膀和 6 个伙伴，一共 `164 × 6 × 6 = 5,904` 次。首轮记录在 `fit.json`，另外五轮用 `mix-1-` 至 `mix-5-` 区分。逐行核对人物、套装、叠穿层数、翅膀和伙伴，确保无重复。`sheet-*.jpg` 的每一排对应同一造型，每列对应一对翅膀。`overlap / pet` 记录伙伴画在衣摆等已有图层上的面积比例，少量交叠保留前后景关系。脸部和画布边缘单独检查。

检查完成后，`paint-waits.json` 记录每次从选定单品到画布报告完成的等待时间。测量包含自动化检查图层和像素的开销。超时时日志保留角色编号、单品、画面可见状态和相邻帧间隔，便于定位是哪一次试穿受影响。

### 生成可离线翻看的对照图册

准备一份换图前的游戏存为 `dist/previous.html`，按下列顺序运行。截图使用脚本生成的测试班。请使用新文件名保存图册，避免覆盖已有对照资料。

```sh
node tools/silk-flight.cjs dist/previous.html dist/flight-before chrome --reference
node tools/silk-flight.cjs index.html dist/flight-after chrome
python -B tools/silk-gallery.py dist/flight-before dist/flight-after dist/silk-gallery.html
node tools/silk-gallery.cjs dist/silk-gallery.html dist/gallery-check chrome
```

双击 `dist/silk-gallery.html` 可查看六组同造型前后对照、按人翻看 984 幅试穿图、切换透明网格与深浅底色，并查看 15 个课堂画面。图册独立保存，不影响游戏体积或启动速度。

![六组同角色同服装同背景的前后对比](silk-flight-compare.jpg)
