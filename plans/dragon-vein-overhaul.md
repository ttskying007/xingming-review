# 龙脉系统全量重构方案（主脉唯一连续 · 跨谷禁绝 · 支脉强度剪枝 · 前后端契约统一）

> 状态：**已执行完成**（commits 3ebd437 + c9205ce，2025-XX）
> 验收：vitest 3494/3494（299 文件）· tsc 0 错 · build ✓ · 工作树干净
> 决策已确认：① 免费源升级+多源融合（不做商业）② 光学影像/AI 视觉本期实现 ③ 半自动人工校正本期实现 ④ 默认 6 条支脉（3-8 自适应、手工调整不设上限但防过多/过少）⑤ 一次性全量交付

---

## 一、Context：审计结论

### 1.1 问题根因排序（P0→P2）

**P0-1 · 跨谷主因（`dragon_vein_trace.ts traceRidgeLine`）**
- 跳步过峡机制（jumpDist 2~3 像素）：仅检查 `nElev > currentElev - jumpTolerance*2 && flowAcc<=flowThreshold`，**不验证目标点两侧是否为脊** → 高分辨率下 2-3 像素=60-90m，可直接跳过窄河谷
- P1-1 下降宽限窗口（DESCENT_GRACE_STEPS）：允许连续超限下降后"等待回升"→ 跌入谷底爬上对岸山坡被误续为同一条龙 → **跨河谷红线直接成因**
- 贪心评分 = 高程 + 脊线奖励(+10)：高程项主导，脊线验证可被压过，允许沿陡坡直下穿等高线
- 终止条件只看 flowAcc 阈值；低精度 DEM 下汇水阈值放宽到下限 5，小河沟检不出

**P0-2 · 主脉不唯一 / 支脉爆炸（`dragon_vein.ts extractDragonVeins`）**
- 每个局部峰独立 chainTraceDragon，仅 visitedGlobal 标记起点峰；路径重叠不去重合并（肩峰各自成条）
- 无支脉数量上限、无最终 TopN 剪枝（用户实测 26+ 条）；branch 门槛 strength>25 且 length>150m 偏宽

**P1-3 · 节点偏差传导**
- findAncestorMountain / findParentMountain / buildDragonVeinHierarchy 全基于 veins 几何近邻（branch 距主脉 <2km 挂 main）；主脉一错，太祖/少祖/父母全链错
- 无段级"跨谷可信度"输出；pathFidelity 语义是平滑保真而非地形可信度，渲染端无法区分可信段

**P1-4 · 前后端契约缺失**
- 后端输出平铺 `veins[]`（level: main/branch/sand 字符串），无唯一 mainVein 字段、无顶层 nodes 结构
- 前端 `useYinDerived.ts` 自行 filter（dragonVeinsFiltered 按距穴距离分级）——**违反"前端只渲染"原则**，后端改动必然脱节

**P2-5 · DEM 单源**
- 主源 Copernicus GLO-30(30m)，dem_client.ts 已有多源降级链（opentopo-srtm30 → mapzen → terrarium → open-meteo）但为"失败降级"而非"精度提升融合"
- OSM 水系已可获取（dem_client.ts OSMWaterBody + fetchOSMWaterBodies）但**未用作脊线追踪禁区**——现成能力未接入

### 1.2 影响范围
- 引擎：dragon_vein.ts(3385行)/dragon_vein_trace.ts(757行)/point_selection.ts(2454行)/terrain.ts/dragon_classify.ts
- 前端：YinMapView / useCesiumScene(3D) / useYinDerived / VeinListPanel / annotation_renderer_leaflet / satellite_annotations / YinResultsPanel
- 数据流：useYinAnalysis → yin_analysis_worker → analysisStore

### 1.3 现有可复用资产
| 资产 | 位置 | 复用方式 |
|---|---|---|
| 多源 DEM 降级链 | dem_client.ts fetchTerrainData | 扩展为精度分级融合（ALOS 12.5m 优先） |
| OSM 水体获取 | dem_client.ts fetchOSMWaterBodies | 直接接入脊线追踪禁区 |
| 脊线验证 | dragon_vein_trace.ts isRidgePoint | 过峡跳步目标点强制验证 |
| 链式追溯 | dragon_vein.ts chainTraceDragon | 主脉提取保留，增加唯一化 |
| 骨架化/平滑/重采样 | extractDragonSkeleton/smoothPath/resamplePathByDistance | 原样复用 |
| 过峡/开帐/束气检测 | detectMultipleGorges/detectKaizhang/detectConstriction | 迁移到主脉确定后执行 |
| 形家标注体系 | xingjia_*.ts | 节点输出复用其类型 |
| worker 并行 | yin_analysis_worker.ts | 新算法继续在 worker 内跑 |

---

## 二、Approach（总体优化方向）

三支柱，一次交付：

1. **后端算法改造**：主脉 = 全图候选链路中的唯一最大综合成本路径（跨谷惩罚硬约束 + 过峡显式两端验证取代盲跳）；支脉从主脉中段节点开枝 + 强度评分 + 自适应 TopN 剪枝；传统节点全部在主脉锁定后沿线计算；每段输出 crossConfidence
2. **标准数据契约 v1**：`DragonVeinStandardOutput` 单一出口（mainVein 唯一 + branchVeins 排序剪枝 + nodes + xueWei + labels + legend + meta），前端零重算
3. **DEM 质量增强**：ALOS 12.5m 优先 + GLO-30 保底 + OSM 水系禁区融合 + Sentinel-2 光学影像辅助验证 + 半自动人工校正闭环

---

## 三、标准数据契约（v1 · 后端唯一输出）

```ts
// src/engine/fengshui/yin/vein_contract.ts
export interface DragonVeinStandardOutput {
  contractVersion: 1;
  mainVein: MainVein;                    // 唯一，绝无第二条
  branchVeins: BranchVein[];             // 已按 strength 降序 + 自适应剪枝
  nodes: VeinNode[];                     // 太祖/少祖/父母/帐/峡/护砂/四相/朝/案/明堂
  xueWei: XueWeiResult;                  // 穴位（基于主脉+支脉格局）
  labels: MapLabel[];                    // 全部地图标注（前端禁止自造文字）
  legend: LegendItem[];                  // 图例（渲染样式+语义，由后端定义）
  meta: {
    engineVersion: string;               // 如 'v3-vein-contract'
    demSources: { name: string; resolutionM: number; weight: number }[];
    demQuality: { score: number; warnings: string[] };  // 低精度告警
    maxDisplayBranches: number;          // 本次实际剪枝上限
    branchCountTotal: number;            // 剪枝前总数（供"防过少"提示）
    crossConfidenceMin: number;          // 全脉最低段可信度
    generatedAt: string;
    warnings: string[];                  // 诚实化：截断/低可信/数据缺失
  };
}
interface MainVein {
  id: 'main';
  path: [number, number][];              // 展示骨架
  pathFull: [number, number][];          // 全路径（过峡等分析用）
  segments: { fromIdx: number; toIdx: number; crossConfidence: number }[];
  strength: number; sinuosity: number; ridgeContinuity: number;
  truncated: boolean; pathSynthetic?: boolean;
  direction: { bearing: number; text: string };  // 立向参考
}
interface BranchVein extends Omit<MainVein,'id'> {
  id: string;                            // 'branch-01'...
  rank: number;                          // 强度排名 1..N
  strengthScore: {                       // 强度评分明细（列表可解释展示）
    total: number; ridge: number; length: number; continuity: number;
    sinuosityFit: number; gorgePenalty: number; edgePenalty: number;
  };
  attachIdx: number;                     // 开枝点在主脉 pathFull 上的索引
  parentId: 'main';
}
interface VeinNode {
  kind: 'taizu'|'shaozu'|'fumu'|'zhang'|'xia'|'husa'|'sixiang'|'chao'|'an'|'mingtang'|'rushou';
  coord: [number, number]; name: string; confidence: number;
  evidence: string[];                    // 古籍依据/地形证据（诚实化）
  onMainIdx?: number;                    // 挂接主脉索引
}
```

**前端红线**：只读 `mainVein/branchVeins/nodes/labels/legend`，禁止出现对 veins 的 filter/sort/坐标计算（验收时 grep 断言）；手工调整通过调用后端校正 API 产生新 output，不在前端改数据。

---

## 四、后端算法优化详细方案

### 4.1 DEM 预处理与多源融合（免费源）
1. **ALOS 12.5m 优先**：dem_client.ts 源列表头部插入 `alos-palsar-12m5`（OpenTopoData 托管，免费）；GLO-30 保底；失败降级链保留
2. **双源融合**：当 ALOS 与 GLO-30 同时可得时，逐像素高程融合 `h = 0.65*h_alos(12.5m重采样到工作网格) + 0.35*h_glo30`，边界区域（海岸/湖边）GLO-30 权重升高（其对水体更准）
3. **水系禁区**：fetchOSMWaterBodies 结果栅格化（缓冲 30-60m）为 `waterMask`；追踪步进与跳步一律禁入 waterMask 单元——**取代单纯 flowAcc 阈值判断**
4. **DEM 质量评估**：相邻像素噪声方差 + 有效值覆盖率 + 源分辨率 → demQuality.score(0-1) + warnings；score<0.5 时 meta 警告并在 UI 顶栏提示

### 4.2 主脉提取（唯一连续脊线，禁止跨谷）
1. **跨谷惩罚硬约束**：每步候选点需通过"横向剖面验证"——沿行进法线方向采样 ±3 像素高程剖面，候选点须为剖面极大值（两侧均低）；不通过则该方向禁选
2. **废除盲跳步**：原 jumpDist 2-3 盲跳改为**显式过峡两端验证**——仅当 (a) 跳出点与跳入点均通过 isRidgePoint 且法线剖面均为极大值 (b) 中间谷底 flowAcc>阈值或 waterMask 命中（证明是真峡谷而非盲跳穿谷）(c) 谷宽 ≤ 2.5×网格分辨率×跳距，才允许过峡；过峡段 crossConfidence 降为 0.6
3. **下降宽限窗口收紧**：DESCENT_GRACE_STEPS 仅在过峡显式验证通过时可用；普通连续下降超限立即终止
4. **主脉唯一化**：所有候选链路（从各峰 chainTraceDragon 输出）按 `综合分 = strength×0.5 + 长度分×0.2 + 脊线连续性×0.3` 排序取第 1 为 main；其余候选转为支脉生成输入（不直接丢弃）
5. **主脉完整性**：main 的 chainLinks 逆向追溯（祖山方向）继续用现有 chainTraceDragon，但每段同样过跨谷验证

### 4.3 支脉生成、强度评分、剪枝
1. **开枝生成**：对落选候选链路，计算其与主脉 pathFull 最近点 attachIdx（<2km 才可挂枝，复用 buildDragonVeinHierarchy 的距离逻辑）；无 attach 的独立短链按 strength 决定归为支脉或砂脉
2. **强度评分公式（可解释六因子）**：
   `total = ridge(0-30) + length(0-20) + continuity(0-15) + sinuosityFit(0-15) - gorgePenalty(0-10) - edgePenalty(0-10)`
   每因子明细写入 strengthScore，列表展示（用户可理解为何被剪）
3. **自适应剪枝（防过多/防过少）**：
   - 默认保留 `N = clamp(round(总分中位数以上的条数), 3, 8)`，且硬上限 15
   - **防过少**：若剪后 branchVeins.length < 3 且 branchCountTotal ≥ 3，回补到 3（meta 提示降级原因）
   - **防过多**：总分 < 30 的支脉强制不展示（归 sand，不出现在 branchVeins）
   - **手工调整不设上限**：用户可在 VeinListPanel 手动勾选显示任意支脉（UI 层显示开关，不重算数据）；上限仅约束"默认自动展示数"，手动全开时 meta 提示"当前展示 X 条，超过推荐上限"
4. **支脉骨架**：沿用 maxPoints 12 骨架化 + pathFull 保留

### 4.4 传统节点识别（全部基于正确主脉）
1. **太祖/少祖/父母**：在主脉 pathFull 上逆向分层——太祖=主脉链式追溯终点区域最高峰；少祖=主脉上距穴 1/3~1/2 处主峰；父母=入首前最后一峰；每个节点输出 confidence 与地形证据（峰顶凸出度/三面坡降）
2. **帐/峡**：detectKaizhang/detectMultipleGorges/detectConstriction 全部改输入 main.pathFull（此前部分用骨架线导致漏检）
3. **护砂/四相**：基于主脉法线方向两侧支脉+砂脉分布判定（左龙右虎/前朱雀后玄武），复用 four_symbols.ts
4. **朝山/案山/明堂**：穴点确定后，沿主脉立向（direction.bearing）前方搜索近案（<1km 低丘）远朝（>1km 独立峰），明堂=穴前汇水平坦区（复用 detectWaterConfluenceXue + computeWaterEncirclement）
5. **立向**：主脉入首段方位 + 周围砂水格局输出 direction（含 traditionalText）

### 4.5 光学卫星影像辅助 + AI 视觉路线（本期实现）
1. **Sentinel-2 光学辅助验证**：卫星瓦片（tile_proxy 已有通道）NDVI/纹理分析——山脊两侧 NDVI 低值带（裸岩/陡坡阴影）辅助验证脊线；水体 NDWI 与 waterMask 交叉确认
2. **纯视觉大模型辅助（受控接入）**：将遥感影像切片送 LLM 视觉接口（server/llm_client.ts 已有统一客户端），提示词仅做"可见山脊走向描述"→ 输出为 `visualHints`（建议性参考线，confidence 自标），**不直接改变几何**，只在 DEM 质量差（score<0.5）时作为纠偏参考 + 在 xingjia_sketch 卡片标注"AI 影像辅助"；诚实化标注 simulated 属性
3. 该路线失败/无 key 时完全降级为纯 DEM 流程（llm_client configured=false 既有机制）

### 4.6 半自动人工校正闭环（本期实现）
1. **前端**：YinMapView 增加校正模式——用户拖拽主脉节点/支脉开枝点/穴位标记 → 生成 `CorrectionPatch { type: 'moveNode'|'moveXue'|'rerouteSegment', payload }`
2. **API**：`POST /api/fengshui/yin/correct`（server 端新增，走 yin worker 重算）：patch 融入引擎输入（拖拽点作为 anchor 强约束 reroute 局部路径），输出新 DragonVeinStandardOutput（meta.corrections[] 记录历史）
3. **持久化**：校正随命例存 server/data（复用 case_library 通道），下次分析同地块自动应用
4. **诚实化**：人工校正段 crossConfidence 标 1.0 并加 `manual: true`，渲染为实线金色，与自动段区分

---

## 五、前端同步修改详细方案（强制与后端联动）

| # | 文件 | 修改 | 依赖契约字段 |
|---|---|---|---|
| F1 | useYinAnalysis.ts | 接收 StandardOutput 替代平铺 veins；旧结构兼容适配层（contractVersion<1 走 legacy） | 全部 |
| F2 | useYinDerived.ts | **删除 dragonVeinsFiltered 前端过滤**（P1-4 违规点）；改为直接消费 branchVeins 排序结果 | branchVeins |
| F3 | YinMapView.tsx | 主脉金色粗线 + 段级 crossConfidence 低段虚线；支脉按 rank 渐变透明度；热区与 nodes 绑定 | mainVein.segments |
| F4 | annotation_renderer_leaflet.ts | labels 图层统一渲染（后端 labels 直接投图）；legend 图层新增 | labels/legend |
| F5 | VeinListPanel.tsx | 列表显示 rank+strengthScore 明细；手动勾选显示开关（不重算）；"剪枝 X 条"提示 | branchVeins.strengthScore/meta |
| F6 | useCesiumScene.ts | 3D 同步：mainVein 高亮/支脉弱化/节点标记；DEM 质量差时地表贴图告警 | 同 F3 |
| F7 | YinResultsPanel.tsx | 节点（太祖…明堂）结果区改为读 nodes[]；展示 evidence 与 confidence | nodes |
| F8 | satellite_annotations.ts | 光学辅助结果渲染 visualHints（虚线参考，注明 AI 辅助） | meta/visualHints |
| F9 | **新增 CorrectionLayer.tsx** | 校正模式交互（拖拽/吸附/确认/撤销），发 patch 到 correct API | CorrectionPatch |
| F10 | version 校验 | 渲染前检查 contractVersion/engineVersion，不匹配显示"数据引擎版本不一致"兜底提示而非错绘 | meta |

---

## 六、评估：修改内容与影响

| 模块 | 技术影响 | 业务影响 | 风险 | 工作量 |
|---|---|---|---|---|
| 4.1 DEM 多源融合 | 中（新增源+融合，网格对齐需仔细） | 精度提升显著（30m→12.5m 源） | ALOS 服务不稳（保留降级链）；融合引入轻微平滑 | 2-3d |
| 4.2 主脉算法 | 高（剖面验证 O(n×k)，500 步×8 向×7 采样可接受） | **核心：跨谷消除** | 过峡更严格→真过峡可能断链；需 fixtures 调参 | 4-5d |
| 4.3 支脉评分剪枝 | 低（纯计算） | 26+→6 条，体验大幅改善 | 剪枝阈值不当漏好脉（六因子可解释缓解） | 2d |
| 4.4 节点识别 | 中 | 风水专业性核心提升 | 依赖主脉正确（4.2 前置）；古籍口径需人工校验 | 3-4d |
| 4.5 光学+AI 视觉 | 中（tile_proxy 通道复用；LLM 视觉提示词工程） | 差 DEM 场景兜底 | LLM 幻觉（hints 不改几何+confidence 自标缓解）；无 key 降级 | 3d |
| 4.6 人工校正 | 中（新 API+状态管理） | 用户掌控感，兜底一切自动误差 | patch 与重算结果冲突（anchor 约束解决） | 3-4d |
| 三、契约层 | 低（类型+组装器） | 前后端同步根基 | 无 | 1-2d |
| 五、前端 10 项 | 中 | 显示一致性 | **强制依赖：S3 契约落地后才能做 S4**；旧用例需更新 | 4-5d |

**强制依赖链**：4.1/4.2（并行）→ 4.3/4.4（依赖主脉）→ 契约层 → 前端 F1-F10（依赖契约）→ 校正闭环（最后）。

---

## 七、分阶段执行步骤与任务清单

### 阶段一：审计验证与数据准备（0.5 周）
- T1.1 构造 3 组跨谷复现 fixtures（已知窄谷地块 DEM 快照）+ 26 支脉复现地块
- T1.2 量化基线：现行算法在 fixtures 上的跨谷段数/支脉数/节点偏差（写入测试注释）
- T1.3 ALOS 12.5m 源连通性验证（OpenTopoData 限额/覆盖测试）
- 负责人：算法工程师｜验收：fixtures 可复现缺陷且基线可自动断言｜风险：服务限额 → 提前缓存样本

### 阶段二：后端核心算法改造（1.5 周）
- T2.1 横向剖面验证 + 废除盲跳步改显式过峡（4.2.1/4.2.2）
- T2.2 DESCENT_GRACE 收紧（4.2.3）
- T2.3 主脉唯一化排序（4.2.4）
- T2.4 DEM 多源融合 + waterMask（4.1）
- T2.5 支脉评分+自适应剪枝（4.3）
- T2.6 节点识别迁移（4.4）
- 负责人：算法工程师｜验收：fixtures 跨谷段=0、主脉唯一、支脉 3-8（总≤15）、节点偏差较基线下降｜风险：过峡过严断链 → 参数 fixtures 驱动调优

### 阶段三：标准契约落地（0.5 周）
- T3.1 vein_contract.ts 类型 + 组装器 + meta（version/warnings/demQuality/maxDisplayBranches）
- T3.2 yin_analysis_worker / 服务端出口切换；旧输出保留一版兼容字段
- 负责人：全栈｜验收：契约 schema 单测 + 现有 dragon_vein 测试全绿｜风险：序列化体积 → 骨架线已稀疏，可控

### 阶段四：前端全面同步（1 周）
- T4.1-T4.10 按 F1-F10 清单执行（顺序：F1→F2→F3/F4/F5/F7→F6/F8→F10）
- 负责人：前端工程师｜验收：grep 无前端 veins 重算；主脉唯一高亮；支脉≤上限；节点标注齐全；legend 渲染｜风险：3D 组件改动大 → F6 独立分支验证

### 阶段五：AI 辅助 + 校正闭环 + 联调（1 周）
- T5.1 Sentinel-2 NDVI 辅助 + visualHints（4.5.1/4.5.2）
- T5.2 CorrectionPatch 前端交互 + correct API + 持久化（4.6）
- T5.3 全量回归：vitest + tsc + build 三绿；低精度 DEM 专项（90m 降采样 fixtures 验证 demQuality 告警与降级路径）
- T5.4 端到端实测：真实山区地块人工复核主脉/节点/支脉数
- 负责人：全栈+用户实测｜验收：校正后重算结果含 manual 标记；低精度不崩溃且告警诚实｜风险：LLM 不可用 → 降级路径已内建

---

## 八、测试检查点与回归验证清单

- [x] 跨谷零容忍：tests/engine/vein_overhaul.test.ts — 陡崖不贯穿（deepestElev>300）/ validateGorgeJump 无汇水拒绝 / waterMask 覆盖单元零命中
- [x] 主脉唯一：extractDragonVeins 兜底复检 + assembleStandardOutput mainVein.id='main' 断言
- [x] 支脉受控：30 候选→≤8 展示；降序断言；六因子界断言；恒 ≤BRANCH_HARD_CAP(15) 且 ≥3
- [x] 防过少/防过多：<30 分归砂；合格<3 条诚实警示不凑数（死代码已修正）；veinHidden 显示开关零重算
- [x] 节点完备：taizu/shaozu/fumu/xia/zhang/sixiang/husa/chao/an/mingtang/rushou 全种类（c9205ce 补齐朝案明堂），confidence+evidence 非空断言
- [x] 前端零重算：frontend_zero_recompute.test.ts 4 断言（distM 重算清除 / 契约消费 / version 兜底回退旧管线 + YinMapView 告警条）
- [x] 校正闭环：POST /api/fengshui/yin/correct + yin_corrections_store（0.001° 地块键 / YIN_CORRECTIONS_FILE 隔离 / 同类型替换）+ YinCorrectionLayer UI + buildSegments manual:true 金色段
- [x] 低精度专项：assessDemQuality 三维评分（覆盖率/噪声/分辨率）；90m 网格 warnings 含「分辨率偏低」非空断言
- [x] 回归三绿：vitest **3494/3494**（299 文件，+23 新用例）· tsc 0 错 · build ✓（2m07s）

## 执行结果（补充记录）
- 后端：`src/engine/fengshui/yin/{dragon_vein,dragon_vein_trace}.ts` strict 跨谷验证；新增 `vein_contract.ts`（契约 v1+组装器+DEM质量评估+水体栅格化）；`index.ts` OSM 水系禁区前置+strict 追踪+降级诚实标注+details.veinStandard 注入
- 前端：useYinDerived 删除距穴过滤（零重算）+契约消费+version 兜底；YinMapView 告警条+YinCorrectionLayer 接线；VeinListPanel rank/六因子明细；useCesiumScene 上限契约驱动
- 服务端：POST /api/fengshui/yin/correct + `server/yin_corrections_store.ts` 持久化
- 测试：tests/engine/{vein_overhaul,frontend_zero_recompute}.test.ts + tests/server/yin_corrections.test.ts

## 九、后续迭代建议
- 商业高分 DEM（2m）接入位已预留（DEMSourcePreference 扩展）
- 视觉大模型微调（山脊分割专用小模型，替代通用 LLM hints）
- 校正数据积累 → 用户偏好学习（自动校正建议）
- 龙脉走向历史案例库比对验证（case_library 复用）

## Files to modify（汇总）
后端：`src/engine/fengshui/yin/{dragon_vein,dragon_vein_trace,vein_contract(新),point_selection,four_symbols,xingjia_sketch}.ts`、`src/engine/fengshui/dem_client.ts`、`server/routes/*`(correct API)、`src/engine/fengshui/yin/yin_analysis_worker.ts`
前端：`src/components/panels/yin/{useYinAnalysis,useYinDerived,YinMapView,VeinListPanel,YinResultsPanel,useCesiumScene}.ts(x)`、`src/components/visualizations/annotation_renderer_leaflet.ts`、`src/engine/fengshui/yin/satellite_annotations.ts`、新增 `CorrectionLayer.tsx`
测试：`tests/engine/dragon_vein_*` 新增 fixtures 回归、契约 schema 测试、跨谷断言、低精度专项

## Reuse（关键复用）
dem_client 多源链/OSM 水系、isRidgePoint、chainTraceDragon、extractDragonSkeleton/smoothPath/resamplePathByDistance、detectKaizhang/detectMultipleGorges/detectConstriction、four_symbols、computeWaterEncirclement、llm_client、tile_proxy、yin_analysis_worker、case_library


---

## 附：决策项落地实录（计划批准后补充，2025-02）

### 决策①：多源 DEM 融合 —— ALOS 源实测不可用，改为通用反方差双源融合

**实测结论（红线4：不引入无据改动）**：原计划假设"ALOS 12.5m 由 OpenTopoData 托管免费可用"经 API 实测探测**不成立**：

- OpenTopoData 公共数据集仅有 `srtm30m / srtm90m / aster30m / mapzen / etopo1 / ned10m（仅美区）/ test-dataset`；
  `alos / aw3d30 / alos-palsar / palsar / glo30 / cop-dem-30 / nasadem / gmted2010 / eudem` 等全部返回 "Dataset not in config"
- AWS Open Data 候选桶（alos-palsar-rtc / asf-alos-palsar-rtc / palsar-yearly-mosaics 等）均 NoSuchBucket；
  ASF Vertex 与 JAXA AW3D30 均需登录注册，不符合免登录免费约束
- 结论：**当前无免注册免费的 ALOS DEM 公开端点**。ALOS 留作未来插件（用户自配端点时启用）

**替代实现（已交付）**：

- `dem_client.ts` 新增 `fuse?: boolean` 选项（默认 false 不破坏 early-exit 性能）与
  `opentopodataDataset?: string` 自定义源注入点（未来接入 ALOS 私有镜像时无需改码）
- 融合算法：逐像素 **inverse-variance 加权**（w_i ∝ 1/σ²），σ 取 SOURCE_ACCURACY 标注精度
  （copernicus-gl30 σ≈4m 自动获得高权重，等效实现原计划"海岸/水体 GLO-30 权重升高"意图）；
  bilinear 地理坐标对齐（非索引堆叠）；合成数据不参与融合（诚实化）
- 已知简化记录：水体区域差异化加权未实现（水系栅格在 index.ts 后置处理阶段才可用），
  采用统一权重 + metadata.warning 说明
- 接线：engine `yin/index.ts` 阴宅 HD/standard 两条 fetch 均 fuse:true；
  前端 useYinAnalysis 仅 demSource∈{auto, highres} 时融合（钉死源尊重用户选择）
- 测试：tests/engine/dem_fusion.test.ts（权重比例、同精度跳过、合成拒绝、自定义源默认σ、bbox 对齐边界钳制）

### 决策②：LLM 视觉辅助 visualHints —— 已交付

- 服务端：`server/routes/vision_assist.ts` 新增 task `'vein-ridge'`
  （山脊走向判读 prompt；输出相对坐标脊线；sanitize 过滤 <2 点/越界/低置信<0.3，最多 3 条；
   context.bbox 存在时 relativeRidgelinesToLatLng 转为经纬度；result.simulated=true + disclaimer）
- 契约：`vein_contract.ts` AssembleInput.visualHints 输入 + meta.visualHints 输出；
  **门控**：仅 meta.demQuality.score <0.5 时保留为参考线并产生告警；质量达标时诚实丢弃并告警"AI 视觉参考线已忽略"
- 前端：FengshuiYinPanel 仅在 demQuality.score<0.5 时显示"🛰 AI 影像辅助（DEM 低质量纠偏）"按钮
  （复用 handleSketchCapture 截图 → POST /api/vision/assist）；YinMapView 将 hints 转 MapAnnotation
  （'dragon' 类别、金色 #d97706 虚线 dashArray '10,6'、标签带置信度、popup 含免责说明）——纯展示层，不改几何不参与评分
- 测试：vision_assist.test.ts vein-ridge 三例（y 翻转/过滤/端到端 simulated 标注）+ vein_overhaul.test.ts 门控两例

### 附二：评审循环实录（2 轮，2025-02）

**第 1 轮（3 个独立 fresh-context reviewer：算法/正确性/契约）**：P0=0；P1×2 + 11 项 P2。
- P1-1 cacheKey 不含 fuse/dataset 段 → 融合/非融合网格双向污染缓存（融合网格泄漏给阳宅/地势/迁坟；旧缓存使 fuse 30 天内静默 no-op）
- P1-2 vein-ridge 截图用 overview 斜视预设（pitch-60+旋转180°）却被服务端按正射全 bbox 线性映射 → AI 脊线落点系统性错位
- 重点 P2：synthetic 偏好 sources=[] 竞速永不 resolve（分析挂 5%，先于基线遗留）；融合 NaN 扩散入缓存；固定 5s 白等；融合后 quality 未重算；σ 表无溯源；vein-ridge 点数无上限/confidence 缺省 0.4 越门；handleVeinRidgeAi 缺 catch；cesium3d 下"已叠加"提示不实；达标丢弃用例两世界皆绿；两处注释矛盾
- 诚实评估结论：融合对"龙脉跨山脉/节点不准"仅边际缓解（σ 4m→3.77m，水平分辨率仍是 30m 量级，DSM 冠层偏差 15-30m 是主导误差源）；根因方案排序：FABDEM（去植被 DTM，最高性价比）> GLO-30 服务端管线升级 > 12.5m 源（PALSAR 须冠层校正）> priority-flood 水文约束 > 局部自适应权重 > 光学交叉验证 > 半自动人工校正（长期）

**第 2 轮（针对性复审，2 reviewer 三问格式）**：Fix verdict: RESOLVED ×2；Merge verdict OK / OK with notes；无 P0/P1 新缺陷。

**修复落地（8 文件，+240/−51，未超出综合清单）**：
- dem_client.ts：cacheKey 增 `_F`/`_D<dataset>` 段；synthetic 空源立即合成降级（修复遗留挂起）；fuse 等待 250ms 轮询提前退出（单源链跳过）；胜者先缓存融合后覆写；fuseDEMGrids NaN/覆盖外回退 primary（covered 掩膜）+ copernicus⊕open-meteo 同族黑名单 + σ_fused 写 quality + degraded:false（融合是增强）；SOURCE_ACCURACY 逐条溯源注释（GLO-30 LE90<4m / SRTM ±16m / terrarium 工程估值 / PALSAR SAR 冠层偏差占位死键）
- vision_assist.ts：脊线单线 ≤12 点截断；confidence 缺省 0.4→0.25（低于 0.3 采纳门，缺省不再被采纳）
- cesium_integration.ts：新增 getCameraViewRectangle()（computeViewRectangle → WGS84 bbox，弧度换算+safeViewer 兜底）
- FengshuiYinPanel.tsx：预设 overview→satellite-plan（正射朝北 pitch-90，与映射假设自洽）；优先传截图视域矩形 context.bbox（根治 P1-2 落点错位；引擎不可用回退全 bbox + disclaimer 降级"仅形态参考"）；补 catch 诚实报错；成功文案改"请切换到 2D 地图/地形视图查看"
- vein_contract.ts：visualHints 门控 JSDoc 补充（前端展示层消费 + 报告链路预留）
- 测试：dem_fusion 4 例新增（σ_fused/覆盖外回退/NaN 防御/黑名单）；vision_assist 3 例新增（>12 截断/缺省被滤/端到端）；vein_overhaul 达标丢弃用例先验断言消除两世界皆绿

**残余 P2（informational，不阻塞，已记录）**：①primary NaN 像素不采纳有效 secondary（非回归，yin 链 fillDEMNaN 兜底）；②同 key 并发调用融合被拒时缓存回落单源（质量回退非数据错误）；③getDEMCacheStatus 键与 fetchTerrainData 默认键不一致（pre-existing）；④viewBbox 与 fullDemData 双空时提示文案语义略误导（实际不可达）；⑤computeViewRectangle 线性映射为已诚实标注的近似。

**回归**：vitest 3510/3510（300 文件）· tsc 0 错 · build ✓（2025-02 评审修复轮后）
