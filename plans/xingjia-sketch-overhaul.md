# 形峦线稿与卫星3D 修复计划

## 上下文

用户实机反馈的问题：

1. **OSM 瓦片策略错误**：卫星3D 提示 "APP IS NOT FOLLOWING THE TILE USAGE POLICY OF OPENSTREETMAPS VOLUNTEER-RUN SERVER"——tile_proxy 的 OSM 上层未设 User-Agent；用户不确认此项，允许切换底图源。
2. **形峦线稿太多太密**：`buildXingjiaSketch` 绘制全部龙脉（主/支/砂）全路径，几乎满屏。参考图（222/）显示线稿只画关键位置（龙脉骨架、穴场、来去水口），非全部路径。
3. **无主次颜色区分**：当前所有线用同色系，未按主次/内容类型区分颜色粗细。
4. **视角不准确且不全**：当前仅 3 个预设（overview/side/closeup），用户要求 10+ 视角。
5. **红色虚线（坐向轴）无法开关**：annotation 层不受 `layers[name]` 控制。
6. **元辰/随龙水线曲折过多**：水法路径未做 DP 抽稀。

## 用户确认的关键决策

- **关键绘制范围**：以「穴位→父母山」距离为半径的圆形范围——要看到朝山、曜星、四象及其余要素。
- **视角**：按我的 12 视角方案实施。
- **颜色**：按方案（主脉朱红/支脉橙/砂手棕/水法青蓝/穴红/文字白黄混合），**字体必须清晰易读**（字号加大、对比度增强）。
- **OSM**：加 User-Agent 头 + 可切换底图源（高德/Esri 卫星兜底）。

## 方案

### 修复 1：OSM 瓦片策略错误（快速修复）
- **问题**：tile_proxy 的 OSM 上层出站请求未设 `User-Agent` 头，OSM 服务器拒绝服务。
- **修复**：
  - tile_proxy 的 `outbound` 对 `openstreetmap.org` 请求加 `User-Agent: xmsy-fengshui/1.0 (+https://xm365.top)` 头。
  - 若 OSM 持续不可用，将 osm 源链回退到高德/Esri 卫星（map_source_config 已有 pref 切换，确认 satellite 源优先）。
- **文件**：`server/routes/tile_proxy.ts`

### 修复 2：形峦线稿分层绘制（核心重构）
- **问题**：绘制所有 vein 全路径（数十条线），无优先级筛选 → 满屏。
- **修复**（关键位置 = 穴位→父母山半径范围）：
  - **半径计算**：`radius = dist(xue, parentMountain)`（fallback 1500m，无父母山数据时）。
  - **筛选规则**：
    - 主脉：全部保留（骨架），抽稀容差 25m。
    - 一级支脉：仅保留与穴位距离 ≤ radius 的段。
    - 二级支脉/砂脉：仅保留距穴位 ≤ radius*0.5 且 strength ≥ 45 的段。
    - 所有路径：DP 抽稀容差加大（手绘 25m / 矢量 15m）。
  - **颜色主次**（矢量风）：主脉朱红 3px 实线 / 一级支橙 2px / 二级支灰 1.5px 虚线 / 水法蓝 1.5px / 砂手弧线青 1px / 来龙方向虚线。
  - **文字标注清晰**：字号 ≥ 14px（当前 11-12px 太小），颜色白/黄高对比，`placeLabel` 网格避让防重叠，可加描边。
- **文件**：`src/engine/fengshui/yin/xingjia_sketch.ts`（buildXingjiaSketch 重构 + 新增 radius 计算）
- **输入扩展**：`XingjiaSketchInput` 增加 `parentMountain?: [number, number] | null`（useYinDerived 传 `dragonFeaturesData?.parentMountain`）。

### 修复 3：视角系统扩展（12 预设）
- **文件**：`xingjia_sketch.ts`（`sketchViewPresets` 扩展）+ `XingjiaSketchCard.tsx`（网格展示 + 每视角独立截图/下载）
- **12 视角**（`SketchViewPreset` 扩展）：

| key | 名称 | altitude | pitch | heading |
|-----|------|----------|-------|---------|
| `satellite-plan` | 卫星平面图 | 5000 | -90 | 0 |
| `overview` | 形峦总览 | 4000 | -60 | heading+180 |
| `side-long` | 来龙侧视 | 1800 | -22 | heading |
| `front-xue` | 正看穴星 | 900 | -18 | heading |
| `left-sand` | 左看青龙砂 | 1100 | -20 | heading+90 |
| `right-sand` | 右看白虎砂 | 1100 | -20 | heading-90 |
| `from-parent` | 父母山看穴星 | 1500 | -15 | heading 反向 |
| `xue-mingtang` | 穴星看明堂朝山 | 800 | -10 | heading |
| `xue-parent` | 穴星看父母山 | 900 | -10 | heading+180 |
| `water-entry` | 来水方向 | 1200 | -45 | 来水朝向 |
| `water-exit` | 去水方向 | 1200 | -45 | 去水朝向 |
| `four-symbols` | 四象方位 | 2200 | -55 | heading |

- 保留 `overview/side/closeup` 兼容旧调用（closeup→front-xue 映射）。

### 修复 4：红色虚线（坐向轴）开关
- **问题**：satelliteAnnotations 坐向轴不在 `layers[name]` 控制中。
- **修复**：`TerrainMap` 的图层显隐 effect 增加 annotationLayer 控制——`layers['标注'] === false` 时 `map.removeLayer(annotationLayer)`，开启时 `map.addLayer`。
- **文件**：`src/components/visualizations/TerrainMap.tsx`

### 修复 5：元辰/随龙水线抽稀
- **问题**：waterFeatures 路径未抽稀。
- **修复**：`YinMapView` 传 waterFeatures 前 `simplifyPolyline(path, 25)`。
- **文件**：`src/components/panels/yin/YinMapView.tsx`

## 复用

- `simplifyPolyline`（DP 抽稀）：`src/engine/fengshui/yin/xingjia_sketch.ts:213`
- `placeLabel`（文字避让）：`src/engine/fengshui/yin/xingjia_sketch.ts`（内部）
- `sketchViewPresets`：`src/engine/fengshui/yin/xingjia_sketch.ts:704`
- `captureView`（Cesium 截图）：`src/engine/fengshui/yang/cesium_integration.ts:456`
- `parentMountain` 坐标：`dragonFeaturesData.parentMountain`（`DragonVeinFeatures`）
- OSM User-Agent：参考 tile_proxy 现有 outbound 结构

## 步骤

- [ ] Step 1: OSM tile User-Agent 修复 + satellite 源优先确认（tile_proxy.ts）
- [ ] Step 2: 形峦线稿分层重构（半径筛选 + 颜色主次 + 字号加大 + 抽稀容差加大 + 输入扩展）
- [ ] Step 3: 视角系统扩展（12 预设 + XingjiaSketchCard 网格展示）
- [ ] Step 4: 红色虚线开关（TerrainMap 标注层显隐控制）
- [ ] Step 5: 元辰/随龙抽稀（YinMapView 水法 simplifyPolyline）
- [ ] Step 6: 全量验证（tsc + vitest + build + health_check）

## 验证

- `npx tsc --noEmit`
- `node node_modules/vitest/vitest.mjs run --maxWorkers=4`
- `npm run build`
- `node scripts/health_check.mjs`
- 实机：卫星3D 无 OSM 警告、线稿清爽/主次分明/文字清晰、12 视角可切换、红色虚线可开关、水线平滑