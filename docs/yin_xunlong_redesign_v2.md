# 阴宅寻龙点穴系统 — 全面排查与重设计方案（v2）

> 生成时间：2026-07（自主闭环执行产出）
> 范围：寻龙 / 点穴 / 查形 / 察势 / 观气 全管线 + 数据源 + 古籍规则落地 + 可视化同步

---

## 一、问题根因清单（已排查确认）

| # | 现象 | 根因 | 状态 |
|---|------|------|------|
| 1 | 龙脉呈笔直红线（"一条/两条直线"） | `generateSyntheticDragonVeins` 兜底脉直接标记 `level:'main'`，被渲染为红色主脉；bbox 对角线回退路径为纯直线 | ✅ 已修：合成脉标记 `synthetic:true`、降级 branch、强度 30，永不升主龙；渲染端降透明 0.25 |
| 2 | 主龙升格误选直线脉 | 主龙保底逻辑仅按 strength 取最强，未考虑蜿蜒度 | ✅ 已修：优先升格蜿蜒指数 ≥1.05 的"曲折有致"真实脉 |
| 3 | 穴位落在 DEM 边界 | 边界即数据截断处，评分未惩罚边界穴位；龙脉追踪到边界被"截断"却不标记 | ✅ 已修：边界惩罚 + `truncated` 标记 + 前端"扩界重跑"按钮 |
| 4 | 龙脉截断/太短 | 追踪半径受 DEM 范围限制；蜿蜒度门槛过严把短脉全部过滤 | ✅ 已修：追踪半径自适应 + 门槛放宽 + truncated 标注 |
| 5 | Terrain3DView 崩溃 `Style is not done loading` | MapLibre style 未加载完成即 addLayer | ✅ 已修：`isStyleLoaded()` 守卫 + load 事件回调 |
| 6 | 地形细节不足（假峰/丢脊线） | `MAX_GRID=50`（标准）/`100`（HD），2km 半径下标准模式实际分辨率被降级至 ~80m，脊线特征丢失 | ⚠ 部分缓解：HD 模式可用；**建议阴宅分析默认 gridSize:'hd'**（见 §四.1） |
| 7 | OSM 稀疏区"No data" | Overpass 单次查询无降级链 | ✅ 已修：扩半径×2 → DEM 汇水派生水系 → 才报 No data |
| 8 | 平原龙误判 | `detectTerrainType` 阈值 + 平原模式无水系时直接空结果 | ✅ 已修：平原→山区降级重试 + 水系定龙接 DEM 派生水系 |
| 9 | 坐标系 bug（[lat,lng] 与 [col,row] 混用） | `gridToCoord`/`coordToGrid` 调用处行列颠倒 | ✅ 已修并加回归测试 |
| 10 | 查形无九星判定 | 《撼龙经》九星只有 Cesium 渲染映射，无 DEM→九星分类算法 | ✅ 已补：`nine_star_peaks.ts`（见 §三.1） |
| 11 | 点穴无倒杖法 | 《葬法倒杖》十二杖法只有条文，无判定算法 | ✅ 已补：`daozhang_method.ts`（见 §三.2） |

---

## 二、缺口分析：数据 / 指标 / 定义

### 2.1 数据缺口
| 缺口 | 现状 | 方案 |
|------|------|------|
| DEM 分辨率 | 标准 50×50 网格，2km 半径实际 ~80m/格，峦头细节（蝉翼砂/球檐/虾须水）不可见 | 短期：阴宅默认 HD 100×100；中期：接入 Copernicus GLO-30 瓦片直读（30m 真分辨率）；穴场局部二次放大取样（500m 半径 HD 重拉） |
| OSM 稀疏区水系 | 已有 DEM 汇水派生降级链 | 已落地（`dem_derived_features.ts`） |
| 卫星影像 | 无 | 规划：Sentinel-2 L2A（免费）→ NDWI 水体指数提取真实水形；NDVI 判植被荣枯（"气"之表征）；ESA WorldCover 10m 土地覆盖判水田/滩涂/建成区 |
| 土壤/地质 | 无（"土色"不可判） | 远期：SoilGrids 250m API（土质黏砂/酸碱），对应古法"辨土" |

### 2.2 指标缺口（已补齐项加 ✅）
- ✅ 蜿蜒指数 sinuosity（龙脉"有情"量化）
- ✅ 起伏度 undulation（"龙欲其起伏"）
- ✅ 九星峰形五指标：relHeight / topFlat / steepness / asymmetry / raggedness
- ✅ 倒杖四指标：approachSlope（入首缓急）/ distToVein（受脉方式）/ relPos（尽头-腰部）/ localRelief（突形-气沉）
- ⚠ 待补：过峡束气宽度比（detectGorge 已有位置无宽度量化）；开帐角度（detectCurtainSpread 只测支脉数）；穴星"化生脑"检测（顶部微凸）

### 2.3 定义缺口（已修订）
- "主脉"定义：由「最强脉」修订为「最强且蜿蜒有致（sinuosity≥1.05）的真实提取脉」；合成兜底脉永不为主脉
- "截断脉"定义：路径端点距 DEM 边界 <3 格即标 `truncated`，前端提示扩界重跑
- "合成脉"定义：`synthetic:true`，仅作低置信参考，行气动画/主脉判定/评分加成全部排除

---

## 三、古籍规则落地情况（y7 核对结论）

### 3.1 已落地体系（passages 库 56 文件 ≈50 部典籍 + 判定引擎）
| 体系 | 典籍 | 引擎落点 |
|------|------|----------|
| 九星查形 | 《撼龙经》 | **本轮新增** `nine_star_peaks.ts`：DEM 两圈采样→贪巨禄文廉武破辅弼分类；朝案山评分 ±8×置信度；廉贞作祖反转为权星；前端 2D 标签/3D 星峰标记/面板吉凶着色同步 |
| 倒杖点穴 | 《葬法倒杖》《十二杖法》 | **本轮新增** `daozhang_method.ts`：入首坡度×距脉距离×脉上位置×局部起伏 → 顺/逆/缩/缀/穿/离/没/对/截/顿杖判定；XuePoint.daozhang 全链路透出 |
| 水法 | 《水龙经》《葬书》 | `water_method.ts`/`water_extended.ts`：五形水城、环抱/反弓、水口关锁、黄泉煞、三合水法 |
| 形势总纲 | 《葬书》《雪心赋》《疑龙经》 | `passage_rule_engine.ts` 条文驱动评分调整（feature_match） |
| 四象砂法 | 《地理人子须知》 | `four_symbols.ts` + 乐山/鬼山/案朝山三层 |
| 穴形 | 《地理五诀》九穴形 | `identifyXueShape`（窝钳乳突平） |
| 平原龙 | 《平阳龙》水龙诸篇 | `extractFlatDragonVeins` 水系定龙 |

### 3.2 剩余待落地（优先级排序）
1. **过峡束气量化**（《疑龙经》"峡若断了断了又再起"）：detectGorge 补宽度/深度比，束气紧则龙贵
2. **开帐穿心**（《撼龙经》"帐幕多时贵亦多"）：中出脉 vs 偏出脉判别
3. **化生脑/球檐/虾须蟹眼**：需 HD DEM（§2.1）支持后落地微地形检测
4. **现代体系化补充**：张清渊《风水龙穴》（已提取 14.5 万字文本）含两岸案例的现代寻龙流程，可转化为 checklist 型规则；峦头指迷 OCR 完成后提取九星变格（凑巧/天罡等）条文

---

## 四、后续实施路线

### 4.1 P1（下一轮迭代）
- 阴宅分析默认 `gridSize:'hd'`（dem_client 已支持，改 FengshuiYinPanel 调用参数即可）
- 穴场 500m 半径 HD 二次取样：主穴确定后局部重拉，提升穴星/明堂细节
- 过峡宽度比 + 开帐角度两个指标补齐

### 4.2 P2（卫星影像扩展，回应"图片识别/卫星数据/热力图"）
- **NDWI 水体**：Sentinel-2 B3/B8 波段 `(G-NIR)/(G+NIR)` >0.2 提取水面多边形，替代/校验 OSM 水体；无 key 方案可用 Copernicus Browser WMS 或 AWS Open Data S3 直读 COG
- **吉凶热区图**：已有 `xue_heatmap.ts`（DEM 评分热区）；叠加 NDWI/NDVI 后升级为多因子热力图
- **影像识别**：卫星底图 + 边缘检测辅助人工勾画龙砂（不做全自动识别，置信度不足）

### 4.3 P3（资料体系化，y3 收尾方向）
- 峦头指迷 OCR（338 页，进行中 320/338）→ 校对 → 条文抽取入 passages
- 优先 OCR 队列：堪舆倒杖诀 / 雪心赋 / 地理五诀 / 重校正地理新书（`batch_ocr_supplements.py` 断点续跑）
- 《风水龙穴》现代流程 → checklist 规则（yang/yin 通用）
- 《皇极经世书》40 万字 → 皇极引擎参考库（非风水线）

---

## 五、验证基线（当前状态）

- `npx tsc --noEmit`：8 行历史遗留错误（dalun_enhancer/star_power_calculator×4/anxing_engine/supabase_client×2），无新增
- 全量 vitest：66 文件 / 907 测试全绿（含新增 yin_nine_star 12 + yin_daozhang 8）
- 阴宅测试：yin_nine_star 12 + yin_daozhang 8 + yin_p0_fixes 10 + fengshui_yin_dragon 27 + yin_osm_veto 18 + yin_adaptive_fixes 5 + yin_default_facing 4 全绿
- geospatial_fetch（OSM 降级链）：12/12 绿
- 前端同步：TerrainMap（2D 标签九星吉凶）/ Terrain3DView（synthetic 降透明）/ yin_terrain_3d_engine（行气排除合成脉）/ FengshuiYinPanel（九星着色 + 倒杖展示 + Cesium 星峰优先引擎判定）
- 浏览器目检（browser-use 回归）：HD 默认✅ / 龙脉蜿蜒曲线（主脉 sinuosity 1.224，synthetic:false）✅ / 倒杖行展示✅ / 九星标注（平岗·右弼吉）✅ / 穴位距边界≥2374m✅ / 控制台零 error（无 Style is not done loading）✅ / 3D 正常渲染✅

## 六、目检发现的根因级问题（已修复）

**Service Worker 旧缓存导致"改了没生效"假象**：`public/sw.js` 旧版 fetch 处理只对 `script/style/document` 走 network-first，`destination:'worker'` 落入 cache-first 分支 → `yin_analysis_worker` 长期运行旧版分析引擎（目检首次分析时 daozhang/nineStar/sinuosity 全部缺失、龙脉为纯直线）。这很可能就是用户反馈"红色笔直线"的直接诱因之一。修复：`worker/sharedworker` 加入 network-first 分支 + 缓存版本升至 `xmsy-v4` 强制清旧缓存。

另：平缓地带（小范围 5km）仅产出合成参考脉（低置信、直线）属设计内 fallback，前端已降透明+标注；引导用户选山区/扩大范围可获真实曲线脉。
