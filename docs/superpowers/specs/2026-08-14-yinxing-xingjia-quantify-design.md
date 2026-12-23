# 阴宅形家量化架构设计（需求⑩）

> **For agentic workers:** 本文件是设计规格（spec），供后续执行计划（writing-plans）逐任务拆分实现。执行阶段建议使用 superpowers:subagent-driven-development。

**Goal:** 将阴宅形家的核心要素（山形/峰/脉/水/穴）从"文档描述"量化为可计算指标，以现有寻龙链（DEM→龙脉→点穴→五维评分→条文调整）为底座，新增形家量化规则引擎，成批救活阴宅死规则（当前仅 7.9% 可触发），并为卫星影像识别与人工标注辅助预留扩展。

**Architecture:** 纯函数引擎扩展（`src/engine/fengshui/yin/xingjia_*` 新模块 + `terrain.ts` 曲率扩展）+ 五维评分链 breakdown 接入 + `feature_registry` 契约 token 登记 + TerrainMap 图层/标注挂载。不引入新 npm 依赖；卫星指数优先用免 key 瓦片源。

**Tech Stack:** TypeScript 5.8 / vitest（沿用现有）/ Leaflet 瓦片叠加 / Web Worker（沿用 yin_analysis_worker 模式）。

---

## 一、背景与目标

### 1.1 现状（调研实证）

- 阴宅适用条文 **4845** 条，可触发仅 **384（7.9%）**，死规则 **4461** 条。未覆盖 token Top10 中 `nipple_point`/`nest_point`/`spear_shaped_peak`/`peeping_sand`/`sand_facing_away`/`arm_embrace_form`/`fire_star_ancestor`/`wrapping_mountains_layers` 等均属形家要素 → **每个新量化要素可直接救活一批死规则**。
- 已量化（可直接复用）：蜿蜒指数 sinuosity、起伏度 undulation、脊线连续性、九星判定（五指标为函数内部局部变量，消费需重算）、五星山形、倒杖四指标、过峡束气宽度比（`detectNarrowPass` 已实现但**未接入 details/评分**）、四象砂法、五形水城、明堂、窝钳乳突平穴形。
- 未量化（设计目标）：**曲率 curvature（全引擎无实现）**、开帐角度（中出/偏出脉）、化生脑/球檐/虾须蟹眼（穴星微地形，需 HD DEM）、五星对朝案/穴星的评分接入、砂体朝向/反背判定、卫星影像要素（NDWI/NDVI）、土壤辨土（远期）。
- 数据缺口：DEM 网格按源钳制（dem_client.ts L570-576：瓦片/COG 源 standard 100×100 ~40m/格、HD 200×200 ~20m/格；逐点 API 源 standard 50×50 ~80m/格、HD 100×100 ~40m/格），现状阴宅走 standard（主路径即 100×100）；卫星影像需新增瓦片源。

### 1.2 设计原则

1. **复用优先**：新指标全部以既有 DEM/龙脉/评分链为基础，不另起炉灶；曲率是唯一需要新增的底层地形算法。
2. **契约先行**：所有新量化特征必须先登记 `feature_registry`（produced 类型）才可挂条文规则；新增 details 键必须同步四消费端（yinScene3D / terrain3DView / terrainMap2D / dragonFlythrough），杜绝"幽灵键"。
3. **降级安全**：卫星/HD DEM 源不可用时静默降级（沿用 `dem_client.ts` 五源降级链模式），不阻塞主流程。
4. **口径合规**：穴形命名遵古籍"脉、息、窟、突"（堪舆反校报告 ZFDZ_004 修正），新规则只用已登记 token。

---

## 二、形家要素结构化模型

统一要素类型（新增 `types.ts` 扩展段或 `xingjia_types.ts`）：

```ts
/** 形家要素类型（结构化输出，供评分/条文/图层三端消费） */
export type XingjiaElementType =
  | "mountain_shape"   // 山形：五星/九星判定结果
  | "peak"             // 峰：尖/圆/方/直/曲五态
  | "vein"             // 脉：来龙起伏/过峡/束气
  | "water"            // 水：水法/水口/明堂
  | "xue"              // 穴：窝钳乳突（脉息窟突）判形

export interface XingjiaElement {
  id: string;
  type: XingjiaElementType;
  label: string;                 // 中文名，如 "金星"、"天罡星"
  /** 0-100 量化得分（形家判定置信度/贴合度） */
  score: number;
  /** 量化指标明细（可溯源，供 breakdown 展示） */
  metrics: Record<string, number | string>;
  /** 地理范围（供图层渲染） */
  geometry?: { lat: number; lng: number; radiusKm?: number };
  /** 对应条文 token（feature_registry 登记后的 produced key） */
  tokens: string[];
  /** 判定依据文本（人工复核/标注辅助） */
  evidence?: string;
  /** 人工标注修正（卫星识别辅助路径） */
  manualOverride?: { key: string; value: string; note?: string };
}
```

### 2.1 山形（五星/九星）结构化

复用 `mountain_method.classifyMountainWuxing`（多尺度投票）与 `nine_star_peaks.classifyNineStarPeak`（五指标），输出规整为 `XingjiaElement`：

| 指标 | 来源函数 | 输出 |
|---|---|---|
| 五星 | `classifyMountainWuxing` (mountain_method.ts L528) | wuxing: 金木水火土（返回 `WuxingShape` 纯字符串，无 confidence）→ 置信度需新增：多尺度投票一致性 `1 - 异票数/3` |
| 九星 | `classifyNineStarPeak` (nine_star_peaks.ts L56) | star: 贪巨禄文廉武破辅弼 + wuxing/auspicious/description/confidence；五指标（relHeight/topFlat/steepness/asymmetry/raggedness）为函数内部局部变量不外露 → `xingjia_peak` 消费需重算或扩展 `NineStarPeak` 接口 |
| 峰态 | 新增 `classifyPeakForm`（基于曲率剖面） | 尖/圆/方/直/曲 + 依据 |

**峰态量化（新增）**：以峰顶点为圆心沿 8 方向取高程剖面（复用 `terrain.getElevationProfile`），归一化后计算：
- 尖：剖面斜率单调递增至顶点且曲率>0（凸）
- 圆：顶点附近曲率≈0 的平缓过渡带
- 方：顶点 100m 内出现平台段（坡度<3° 且宽度>50m）
- 直：剖面近似直线（曲率≈0 无凹凸）
- 曲：剖面呈 S 形（凸凹交替）

### 2.2 脉（来龙/过峡/束气）结构化

| 指标 | 来源 | 现状 |
|---|---|---|
| 蜿蜒指数 | `dragon_vein_trace.calculateSinuosity` | ✅ 已量化（≥1.05 有情） |
| 起伏度 | `calculateUndulation` | ✅ |
| 过峡束气宽度比 | `dragon_vein.detectNarrowPass` (L1626) | ⚠ 已实现**未接入** → 接入 `dragonFeatures.gorgeWidthRatio` |
| 开帐角度 | `dragon_vein.detectCurtainSpread`（只测支脉数）/`dragon_classify.detectKaizhang` | ❌ 需扩展角度量化 |
| 剥换 | `dragon_classify.detectBohuan` | ✅ |

**开帐角度量化（新增）**：`detectKaizhang` 输出扩展 `kaizhangAngleDeg`（主脉前进方向与两侧帐臂展开方向的夹角，中出脉 0-15° / 偏出脉 15-40° / 旁出脉 >40°），同时保留支脉数指标。

### 2.3 水（水法/水口/明堂）结构化

复用 `water_method`/`water_extended` 全部既有函数（五形水城/九曲/虾须合襟/天门地户/黄泉/三合/禄马贵人/水口关锁），仅做输出规整为 `XingjiaElement` 与 token 映射，**本期不新增水法算法**。

### 2.4 穴（窝钳乳突）结构化

| 指标 | 来源 | 现状 |
|---|---|---|
| 穴形 | `point_selection.identifyXueShape` (L315) | ⚠ 命名"窝钳乳突平"与古籍"脉息窟突"有出入 → 新增别名映射表 |
| 化生脑/球檐 | 新增 `xue_star_metrics` | ❌ 需 HD DEM 微地形 |
| 坡度适穴 | `scoreXueTerrain`（5-12° 最佳） | ✅ |

**穴形口径修正**：`identifyXueShape` 输出加 `classicName` 字段映射（窝→窟、钳→突、乳→脉、突→息 的宽松映射，注：古籍"脉息窟突是生四象"，现代"窝钳乳突"为通说，二者并存标注，不做互斥替换）。

---

## 三、量化规则引擎模块划分

新增文件（沿用 `src/engine/fengshui/yin/` 子模块惯例，全部纯函数）：

| 模块 | 职责 | 关键导出 |
|---|---|---|
| `terrain.ts`（扩展） | 曲率计算 + 坡形分类 | `computeCurvature(dem): Float32Array`（剖面曲率）、`computePlanCurvature(dem)`（平面曲率）、`classifySlopeForm(curvature): 'convex'\|'concave'\|'straight'` |
| `xingjia_peak.ts`（新增） | 峰态判定 + 五星/九星规整 | `classifyPeakForm(elevProfile): PeakFormResult`、`buildPeakElement(...)` |
| `xingjia_vein.ts`（新增） | 开帐角度 + 过峡宽度比接线 | `computeKaizhangAngle(ridgePath): number`、`attachGorgeWidthRatio(dragonFeatures)` |
| `xingjia_xue.ts`（新增） | 穴星量化 + 穴形口径映射 | `analyzeXueStar(dem, xuePoint): XueStarMetrics`（化生脑/球檐/穴星高度，HD DEM 才有，否则降级）、`mapXueShapeClassic(shape): string` |
| `satellite_index.ts`（新增） | 卫星指数栅格（NDWI/NDVI，免 key 源） | `fetchSatelliteIndex(bbox, index: 'ndwi'\|'ndvi'): Float32Array\|null`（失败返回 null 降级） |
| `xingjia_runner.ts`（新增） | 编排：DEM/龙脉/水/穴 → 汇总 XingjiaElement[] + 五维 breakdown 增量 | `runXingjiaQuantify(ctx): XingjiaResult` |
| `xingjia_annotations.ts`（新增） | 形家要素 → MapAnnotation（图层挂载） | `buildXingjiaAnnotations(elements): MapAnnotation[]` |

**执行时序**（挂入 `index.ts analyzeYinHouse` 主链，9.0pre 扩展分析之前）：

```
DEM (standard/hd 由配置决定)
  → computeCurvature / classifySlopeForm          [terrain.ts 扩展]
  → classifyPeakForm → 峰态                        [xingjia_peak.ts]
  → 五星/九星规整（复用既有）                        [xingjia_peak.ts]
  → computeKaizhangAngle + attachGorgeWidthRatio   [xingjia_vein.ts]
  → analyzeXueStar（HD 有则算，无则降级）            [xingjia_xue.ts]
  → satellite_index（NDWI/NDVI，失败 null）         [satellite_index.ts]
  → runXingjiaQuantify 汇总                        [xingjia_runner.ts]
    → XingjiaElement[]（含 tokens）
    → 五维 breakdown 增量（scoreDragon/scoreSand/scoreWater/scoreXue/scoreFacing 各 +0~±8，参照 nineStarScoreAdjust 模式）
  → feature_registry token 注入（terrainFeatureList 追加）→ 条文救活
  → buildXingjiaAnnotations → R6 标注渲染
```

---

## 四、数据源设计

### 4.1 DEM（现有，配置化）

- 网格按源钳制（dem_client.ts L438-439/L570-576）：瓦片/COG 源（copernicus-gl30/terrarium，浏览器主路径）standard `TILE_MAX_GRID=100`（~40m/格）、HD `TILE_MAX_GRID_HD=200`（~20m/格）；逐点 API 源（open-meteo/opentopo，防 429 限流）standard `MAX_GRID=50`（~80m/格）、HD `MAX_GRID_HD=100`（~40m/格）
- **阴宅默认 HD：200×200（~20m/格，瓦片源主路径）**——`dem_client.ts` 已有 `gridSize: 'standard' | 'hd'` 参数（L37），本期将阴宅默认切换为 hd（`index.ts` DEM 获取处传 `hd`）；HD 像素量为 standard 的 4 倍，需按 200×200 重估耗时/内存（worker 内执行 + cache_service 缓存缓解，超时回退 standard）
- 降级链（sourcePref='auto' 主路径）：copernicus-gl30 → terrarium → open-meteo → opentopo-srtm30 → mapzen（node 端）；sourcePref='synthetic' 时跳过真实源直接合成，并非链尾（沿用）

### 4.2 卫星影像（新增，免 key 优先）

| 指数 | 用途 | 候选源（免 key） | 降级 |
|---|---|---|---|
| NDWI（水体） | 真实水形/水口验证 | Copernicus GLO-30 WMS（`https://io.biodiversity.ro/geoserver/wms`）或 AWS Sentinel-2 COG 直读 | null → 纯 DEM 水网 |
| NDVI（植被荣枯） | 山体"气"之表征 | 同上 WMS 或 ESA WorldCover 10m（`https://s2maps.eu` WMTS） | null → 不渲染 |
| 底图 | 人工标注辅助 | 既有 Esri World Imagery（TerrainMap L291） | 既有回退链 |

**实现约束**：瓦片获取在 `yin_analysis_worker` 内做（不阻塞主线程）；栅格计算与 `computeXueHeatmap` 同模式（ImageOverlay/raster 叠加）。无 key 源 4xx 时静默返回 null，不重试（防拖慢）。

### 4.3 土壤/地质（远期，本期不实现）

SoilGrids 250m（辨土）列入远期，仅在设计文档预留 `soil_client.ts` 模块位与 `bone_soil` token 映射说明。

---

## 五、评分与条文接线

### 5.1 五维评分 breakdown 接入

- 新增形家因子以 `ScoreFactor[]` 形式并入 `evaluateXuePoint` 评分明细段（point_selection.ts L687-704，五维顺序计算 + breakdown，实际非并行），字段对齐既有接口 `{ name, measurement, ideal, contribution, reasoning }`（point_selection.ts L118-129）；本设计的 delta 语义并入 `contribution`（取值 **0 ~ ±8**，与 `nineStarScoreAdjust` 同量纲），不改变五维主评分算法。
- 形家因子清单（本期落地的 8 项）：

| # | 因子 | 影响维度 | delta 规则 | 依据 token |
|---|---|---|---|---|
| F1 | 五星判定贴合（穴星/朝案） | xue / facing | 命中且置信度≥0.7（多尺度投票一致性，见 §2.1）：+6；conflict：-4 | `fire_star_ancestor` 等 |
| F2 | 九星吉星（贪/巨/武/辅弼） | xue | 吉 +6 / 凶（廉贞作祖反转为权星 +6） | 既有 `nineStarScoreAdjust` |
| F3 | 峰态尖圆方直曲 | xue | 尖圆方 +4 / 直 +2 / 曲 -2 | `spear_shaped_peak` |
| F4 | 过峡束气宽度比 | dragon | 0.4-0.6 蜂腰 +5 / 0.6-0.8 束气 +3 / >0.8 散漫 -3 | `guoxia_tight` / `wasp_waist_pass` / `bee_waist_crane_knee` |
| F5 | 开帐角度 | dragon | 中出 0-15° +5 / 偏出 15-40° +2 / 旁出 >40° -3 | `dragon_kaizhang`（既有）/ 新登记 `kaizhang_center` 等 |
| F6 | 化生脑（HD 有） | xue | 检出 +4 | `hua_sheng_nao`（新增登记） |
| F7 | 卫星 NDWI 水形 | water | 水口关锁与 NDWI 水体一致 +4 / 枯水 -3 | `water_gate_locked`（既有） |
| F8 | 砂体朝向（反背/斜飞） | sand | 朝穴 +4 / 反背 -5 | `peeping_sand` / `sand_facing_away` / `fleeing_sand` |

### 5.2 feature_registry 契约 token 登记（新增 produced）

本期新增登记（全部为 produced 类型，规则可挂）：

```
hua_sheng_nao        // 化生脑（穴星顶部微凸）
kaizhang_center      // 开帐中出
kaizhang_side        // 开帐偏出
kaizhang_bypass      // 开帐旁出
gorge_waist          // 过峡蜂腰（宽度比 0.4-0.6）
gorge_tight          // 过峡束气（0.6-0.8）
gorge_loose          // 过峡散漫（>0.8）
peak_sharp / peak_round / peak_square / peak_straight / peak_curved  // 峰态五形
slope_convex / slope_concave / slope_straight                       // 坡形三态
ndwi_water_present / ndvi_lush / ndvi_barren                        // 卫星要素
```

同时将既有未覆盖 token（`nipple_point`/`nest_point`/`spear_shaped_peak`/`peeping_sand`/`sand_facing_away`/`wrapping_mountains_layers`/`dragon_tiger_balanced` 等）在 `xingjia_runner` 中按实际量化结果产出（若量化逻辑支持则登记，否则标记"待人工标注"）。

**derive 桥接（关键）**：规则库实际消费的是既有 derived token（`wasp_waist_pass`/`guoxia_tight`/`bee_waist_crane_knee`，见 feature_registry.ts L123-125，规则见 dili_wujue.ts/luantou_zhimi.ts/kanyu_shuoyuan.ts），新登记的 produced token 必须补充 DERIVE_RULES 桥接（沿用 feature_registry.ts L112-153 现有 derived 模式），否则新 token 无人消费、对账救活率断言落空。桥接清单（M1/M2 落地）：

| 新 produced | → 既有 derived | 规则消费方 |
|---|---|---|
| `gorge_waist` | `wasp_waist_pass` | dili_wujue / luantou_zhimi |
| `gorge_tight` | `guoxia_tight` | kanyu_shuoyuan |
| `gorge_loose` | `dragon_peeling`（散漫-） | 既有链 |
| `peak_sharp` | `spear_shaped_peak` | 既有 |
| `kaizhang_center` / `kaizhang_side` / `kaizhang_bypass` | `dragon_kaizhang` | 既有 |
| `slope_*` / `ndwi_*` / `ndvi_*` | 按规则库匹配补充登记 | 对账后定 |

### 5.3 权重收敛

五维权重常量当前分散三处：`index.ts` L443、`manual_merge.ts` L430-431（内联字面量），以及 `point_selection.ts` L227 `WEIGHT_PRESETS['综合'] = { dragon: 0.25, sand: 0.20, water: 0.20, xue: 0.20, xiang: 0.15 }`（`evaluateXuePoint` 实际消费，L681）→ 本期收敛为 `yin/weights.ts` 共享常量（`DRAGON_W .25 / SAND_W .20 / WATER_W .20 / XUE_W .20 / FACING_W .15`），三处 import 同一常量（行为不变，仅去重）。

---

## 六、卫星/3D 图层叠加与人工标注辅助

### 6.1 图层叠加（TerrainMap）

| 图层 | 实现 | 挂载点 |
|---|---|---|
| 形家要素标注 | `buildXingjiaAnnotations` → `renderAnnotationsLeaflet`（L1878） | R6 统一标注管线，minZoom 显隐（峰 ≥14、穴星 ≥15） |
| 卫星指数叠加 | NDWI/NDVI 栅格 → `ImageOverlay/raster`（复用 xueHeatmap 模式 L130） | 新 viewMode 切换项"卫星指数"或 layer 开关 |
| 开帐/过峡标注 | 并入寻龙要素层组（L553-645），接续既有序号追加（结穴已占 ⑦，新层自 ⑧ 起） | zoom≥15 显隐 |
| 3D 同步 | `layer_sync.ts` LAYER_MAP_ZH_TO_EN 注册新图层名（如 "形家" ↔ 'xingjia'） | 2D/3D/寻龙/卫星四视图同步 |

### 6.2 人工标注辅助（卫星识别辅助路径）

- 形家要素卡片（寻龙面板或详情区）提供"人工标注"入口：对 `XingjiaElement.manualOverride` 赋值（如五星判定人工改为"金星"、穴形改为"脉"），写入 `applyYinOverrides` 的 B 级覆盖链（manual_merge.ts L220-238 模式）。
- 覆盖后：token 重新注入 → 条文重跑（沿用 manual_merge 的"先扣旧增量→重跑→加新增量" L409-433 模式）→ 五维 breakdown 刷新。
- 标注值持久化：manualOverride 经 `applyYinOverrides` 写入既有 `YinOverrideMap`（manual_merge.ts L38-68 覆盖键扩展）随盘面持久化，而非仅随 details 实时输出（details 每次分析实时生成、不天然持久化）。

### 6.3 三视图 props 契约同步

新增 details 键（`xingjiaElements` / `curvatureStats` / `satelliteIndices` 等）**必须先登记四消费端 props 并集**（yinScene3D / terrain3DView / terrainMap2D / dragonFlythrough，可复用 pipeline_coverage.ts L172-196 `VIEW_PROPS` 机制做静态并集校验），评审以"无幽灵键"为通过标准。

---

## 七、与 manual_merge/longmai 集成点

| 集成点 | 位置 | 动作 |
|---|---|---|
| 手工建盘骨架 | `createManualReportSkeleton` (manual_merge.ts L454) | 骨架新增 `xingjiaElements: []` 空数组 + `curvatureStats: null` |
| 覆盖键 | `YinOverrideKey` (manual_merge.ts L38-56) | 追加 `xueStarShape`（已有）之外的 `wuxing` / `kaizhangType` / `gorgeType` / `peakForm` 四键 |
| B 级覆盖重算 | manual_merge.ts L220-238 | 形家量化在 B 级依赖 DEM 重算后执行（复用同一 try/catch 降级） |
| 龙脉本体 | `DragonVein` 接口定义于 `src/engine/fengshui/types.ts` L122-137（dragon_vein.ts 自该处 import） | 接口追加 `gorgeWidthRatio?` / `kaizhangAngle?`（可选，避免破坏既有）；extractDragonVeins 实例构造处（dragon_vein.ts L167-174）同步赋值 |
| 条文证据 | `index.ts` L339-375 terrainFeatureList | 形家 token 注入追加于列表尾部（与既有 ~17 token 并列） |
| 聚合器 | `extended_analysis.ts` runYinExtendedAnalysis L54-135 | 新增 E1.5 形家深化子分析（沿用 try/catch 降级 + 标注 + feature 模式） |

---

## 八、任务拆分（执行阶段按此拆分，每任务 TDD + 双段评审）

### M1 曲率与坡形（纯 DEM，无新依赖，风险最低）
- **T1.1**：`terrain.ts` 新增 `computeCurvature`（剖面曲率，Horn 同法局部差分）+ `classifySlopeForm`；测试断言凸/凹/直坡分类、数值稳定。
- **T1.2**：`index.ts` DEM 获取后预热曲率，`DragonVein` 接口追加可选字段；五维评分链挂 F4（过峡宽度比，接线 `detectNarrowPass` 输出）+ F5（开帐角度）；测试断言 delta 生效、无回归。
- **T1.3**：feature_registry 登记 `gorge_*` / `kaizhang_*` / `slope_*` token，terrainFeatureList 注入；对账测试断言死规则救活数提升。

### M2 山形与峰态（复用既有五星/九星）
- **T2.1**：`xingjia_peak.ts` 新增 `classifyPeakForm` + `buildPeakElement`；五星/九星输出规整为 XingjiaElement；测试断言峰态五形分类。
- **T2.2**：评分链挂 F1/F2/F3；`weights.ts` 权重收敛（index.ts/manual_merge.ts 改 import）；测试断言 delta 与权重一致性。
- **T2.3**：`xingjia_annotations.ts` + TerrainMap 形家图层（minZoom 显隐）+ layer_sync 注册；测试断言标注生成与图层名映射。

### M3 卫星指数（新数据源，降级安全）
- **T3.1**：`satellite_index.ts` NDWI/NDVI 获取 + 栅格计算（worker 内）；先做真实源可行性探针（社区 WMS/WMTS 的 CORS/可用性无保证，4xx 静默 null 不重试）；测试用 mock 瓦片断言指数计算与 null 降级。
- **T3.2**：TerrainMap"卫星指数"viewMode 叠加 + 评分链挂 F7；测试断言叠加渲染与 delta。
- **T3.3**：人工标注入口（XingjiaElement.manualOverride + manual_merge 覆盖链 + 回显）；测试断言覆盖→token→条文重跑闭环。

### M4 穴星微地形与砂体朝向（依赖 HD DEM，最高价值）
- **T4.1**：阴宅默认 HD DEM（index.ts 传 hd gridSize；网格按 §4.1 钳制：瓦片源 200×200 / 逐点源 100×100）+ `xingjia_xue.ts`（化生脑/球檐/穴星高度）；测试断言 HD 有值 / standard 降级 null。
- **T4.2**：穴形口径映射（`mapXueShapeClassic`）+ 评分链挂 F6；测试断言映射表与 delta。
- **T4.3**：砂体朝向判定（F8，`peeping_sand`/`sand_facing_away`/`fleeing_sand` token 产出）；测试断言反背/朝穴分类。

### M5 集成与对账（收尾）
- **T5.1**：`runXingjiaQuantify` 全链编排 + details 新键 + 三视图 props 四端同步；测试断言无幽灵键。
- **T5.2**：全量阴宅回归（一条龙/平洋/手工建盘/门店），对账报告更新（死规则 7.9% → 目标 ≥15%）；commit。

### M6 龙脉路径质量与点穴绑定（需求④核心，纯既有数据源）
> 根因见 §11.1 R1/R2/R3：渲染路径后处理失真（截断直连/削峰/粗重采样）致候选点偏离真实山脊；主脉判定门槛苛刻致 UI 无主脉；truncated 脉被隐藏。
- **T6.1**：`dragon_vein.ts` 路径保真修复——①`limitTurns` 改分段保留（>30° 转折处不直连，以转折点为界分段输出，直连仅限末 15% 且打 `pathSynthetic` 标记）；②重采样间距 150m → 60m（末 20% 结穴段 30m）；③平滑改弦长参数化（alpha）保形，仅平滑摆动噪声段、保留 >30m 真实起伏；④输出 `pathFidelity`（smoothed 与原始脊线 path 的 RMS 偏差/格）；测试断言：合成 DEM 已知脊线场景 smoothed 与原始脊线 RMS 偏差 <1 格、转折段不再直线失真、pathSynthetic 仅末段。
- **T6.2**：主脉判定放宽（`qualifiesMain` 无达标者时，长度>800m 的 branch 中取 strength 最高者升 main）+ 候选点-龙脉距离约束（`generateXueCandidates` 每候选点断言距最近龙脉 <2 格分辨率，回退/兜底采样同约束，剔除点打 `noVeinProximity` 标记供报告说明）；测试断言：候选点全部距最近龙脉 <2 格、回退采样剔除无龙脉点、UI 主脉不再缺失。
- **T6.3**：2D/3D 绘制端消费 `pathFidelity`——低保真段（偏差>1 格）虚线化、`truncated` 脉半透明显示不隐藏；测试断言渲染配置正确。

### M7 3D 视角稳定性（需求④补充，渲染一致性）
> 根因见 §11.1 R4：标记点 y 高程采样与地形网格顶点采样不一致（最近邻 vs 双线性）+ 固定浮高，视角变化时标记浮起/陷落。
- **T7.1**：`terrain.ts` 新增 `sampleElevationAt(dem, lat, lng)` 双线性插值；`yin_terrain_3d_engine.ts` 龙脉节点/穴位/水系折线全部改用统一采样 + 0.3m 贴合余量（删除 `p.y += 0.15` 固定浮高）；测试断言：同一坐标在俯仰 30°/60°/90° 三视角投影后 y 一致、相邻采样格单调一致。
- **T7.2**：标签 Sprite billboard 化（始终面向相机 + 深度测试）+ 龙脉管道距离 LOD（近景 1.0× / 远景 0.5× 半径）；测试断言近/远景渲染参数切换。
- **T7.3**：三视图 props 补 `pathFidelity` 等新键登记（无幽灵键评审）+ 全量阴宅回归；commit。

## 九、里程碑与验收

- **M1 完成**：曲率/坡形/过峡束气/开帐角度接入评分链，死规则救活率 >10%（可度量：对账 token 覆盖率）。
- **M2 完成**：形家要素结构化 + 五星/九星/峰态评分接入 + 图层标注。
- **M3 完成**：卫星指数叠加与人工标注闭环（降级安全验证）。
- **M4 完成**：HD DEM 穴星微地形 + 砂体朝向。
- **M5 完成**：全链集成，对账死规则救活率 ≥15%，无幽灵键，tsc 0 错误 + 全量 vitest 通过。
- **M6 完成**：龙脉路径保真（RMS 偏差 <1 格）、候选点全部绑定龙脉（距离 <2 格）、主脉判定不再漏判（对照夹具新旧路径对比，仅接受偏差收敛方向变更）。
- **M7 完成**：3D 多视角位置一致（vitest 三视角断言通过），标签/管道视角自适应，无幽灵键。

## 十、风险与约束

| 风险 | 缓解 |
|---|---|
| HD DEM 100×100 计算耗时增加 | worker 内执行；结果缓存（cache_service）；失败回退 standard |
| 免 key 卫星源不可用 | 静默 null 降级，不阻塞主链，不重试 |
| 新 details 键幽灵化 | 三视图 props 并集先登记，评审含"无幽灵键"检查项 |
| 穴形口径古籍 vs 通说冲突 | 并存标注（classicName 映射），不做互斥替换 |
| 权重常量双处复制漂移 | M2 收敛为 `yin/weights.ts` 共享常量 |
| 条文规则误挂 | 新 token 全部 produced 登记 + 对账测试断言（按堪舆反校专项报告规则） |
| 龙脉路径保真改动变更对账基线 | 同一夹具对比新旧路径，仅接受 RMS 偏差收敛方向变更 |
| 3D 采样统一引入 z-fighting | 0.3m 贴合余量 + 深度偏移（polygonOffset） |

## 十一、需求④补充：龙脉识别/绘制准确性与 3D 视角稳定性（架构设计）

> 本节直接回应三个用户反馈：**①很多龙穴不沿龙脉；②龙脉绘制不准确/未绘制；③3D 图不同视角下山、峰、脉、水位置变化**。结论先行：三者根因位于**提取路径后处理失真**（dragon_vein.ts L138-141）与**候选点-龙脉约束缺失**（point_selection.ts L520-654），以及**3D 高程采样不一致**（yin_terrain_3d_engine.ts L841-850）。修复不依赖新数据源，已并入 §8 M6/M7 任务、§9 里程碑与 §10 风险表。

### 11.1 根因分析（实证定位）

| # | 现象 | 根因 | 代码定位 |
|---|---|---|---|
| R1 | 龙穴不沿龙脉 | ① 渲染路径 `smoothed` = `resamplePathByDistance(smoothPath(limitTurns(path,8,30).path))`：`limitTurns` 第 9 处 >30° 转折起**截断直连终点**（转弯密集段变直线）、Catmull-Rom 平滑削峰、150m 粗重采样 → 路径偏离真实山脊顶线，候选点沿此采样落在山坡；② 回退采样（candidates<5）与坡度最缓兜底**完全脱离龙脉**，无"到龙脉距离"约束 | dragon_vein.ts L138-141；point_selection.ts L604-617/L621-642 |
| R2 | 龙脉绘制不准确 | `limitTurns` 直连段视觉直线；3D 端 `smoothPathPoints` 二次平滑进一步削峰；固定浮高 0.15 在陡/缓坡视觉深浅不一 | dragon_vein.ts L138-141；yin_terrain_3d_engine.ts L849-850 |
| R3 | 龙脉未绘制 | `classifyDragonLevel` 主脉门槛苛刻（strength>70 && 长度>500 && 蜿蜒≥1.05，dragon_vein.ts L223-229），真龙常判 branch → UI 仅强调 main 时视觉无脉；`truncated` 边缘截断脉（L153-157）若被 UI 隐藏则不显示 | dragon_vein.ts L153-157/L223-229 |
| R4 | 3D 不同视角位置变化 | 标记点 y 用最近邻高程采样、地形网格顶点用插值（或不一致），视角/俯仰变化时标记浮起/陷落；Sprite 标签未 billboard、深度未测 | yin_terrain_3d_engine.ts L841-850 |

### 11.2 修复设计（对应 M6/M7 任务）

**（一）龙脉路径保真（M6-T6.1）**：`limitTurns` 改分段保留（转折点分界，直连仅限末 15% 且 `pathSynthetic` 标记）；重采样 60m（结穴段 30m）；平滑弦长参数化保形（仅平滑摆动噪声、保留 >30m 起伏）；输出 `pathFidelity`（RMS 偏差/格）供绘制端消费。

**（二）候选点-龙脉绑定（M6-T6.2）**：候选点距最近龙脉 <2 格分辨率硬约束（含回退/兜底路径），剔除点打 `noVeinProximity` 标记；主脉判定加"唯一长脉兜底"（无达标者时 >800m 的 branch 中 strength 最高者升 main）。

**（三）3D 视角一致性（M7）**：`sampleElevationAt` 双线性插值统一地形网格顶点/龙脉节点/穴位/水系四类高程采样（terrain.ts 新增，删除固定浮高改 0.3m 贴合余量）；标签 billboard + 深度测试；管道距离 LOD。**多视角一致性纳入 vitest 断言**（30°/60°/90° 俯仰投影 y 一致），将"视角导致位置变化"固化为回归用例。

### 11.3 验收口径

- 龙穴-龙脉贴合：对账夹具中全部结穴点到最近龙脉距离 <2 格分辨率（HD 40-80m）。
- 绘制完整：非 truncated 龙脉全部可见；truncated 半透明；低保真段虚线；主脉始终存在。
- 3D 一致：三视角投影断言通过；标签始终朝向相机。
