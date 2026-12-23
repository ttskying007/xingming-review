# 十条新需求扩展实施计划（2026-08-14）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 承接用户新增的 10 条需求：八字神煞全盘批算可视化、存盘缓存性能、收款码前台、阴宅龙脉水法线修复、计算缓存服务端化、缓存数据详细化、去版权化改名"星命易学平台"、三大神数推算修复、门店外煞与六亲反推恢复、阴宅形家量化架构设计。

**Architecture:** 纯函数引擎（src/engine/）+ React 组件（src/components/）+ Express 服务端（server/）三层。10 条需求按"用户可见 BUG 修复优先 → 缓存性能 → 前端功能 → 品牌 → 大引擎增强 → 架构设计先行"分为 7 个 Phase，每 Phase 内任务相互独立，逐任务 TDD + 双段评审。

**Tech Stack:** TypeScript 5.8 / React 19 / Vite / vitest / Express / Zustand / Leaflet。不引入新 npm 依赖。

**调研结论固话（实现前必读）：**

| 需求 | 根因/现状 | 关键文件:行号 |
|---|---|---|
| ①神煞全盘批算 | 详批引擎 `generateAnnualReadings` 已产出 300-500 字 reading，但前端 LiunianPredictionSection 只用 `yearlyOverview.summary` 简断；原局/大运神煞已展示，流年神煞引擎已算未全量展示；五行生克图已有 hover/入场动画/五行本体环 | `bazi_runner.ts:118` `bazi_annual_reading.ts:246` `BaziPanel.tsx:1038-1148` `BaziRelationGraph.tsx:391-513` |
| ②存盘卡慢 | FullXMSYReport 全量同步序列化 + O(n²) cleanupOldest + 无防抖 + 启动全量预载；服务端零参与 | `useSavedCharts.ts:382-405,224-305` |
| ③收款码前台 | 前台账户区 = `AccountPanel.tsx`；`ModuleGatePay.tsx:79` 提示"个人收款渠道未开通"；需后台配置 + 前台展示 | `AccountPanel.tsx` `ModuleGatePay.tsx:79` |
| ④龙脉水法线 | 2c51449 降噪：主脉 top3/支脉 top3/砂脉隐藏 + zoom 门槛（龙脉10/水法13 vs 初始 zoom9）+ 手工建盘骨架空数据 | `terrain_map_helpers.ts:179-268` `TerrainMap.tsx:1039-1042` |
| ⑤⑥计算缓存服务端化 | /api/calculate 缓存 key 缺 lng/lat/tz/config 指纹；`buildYinAnalysisCacheKey` 已定义未接线；画像 `getUserProfileView` 缺 ip/ipRegion 字段 | `server.ts:208-213` `cache_service.ts:490-499` `admin.ts:374-387` `ProfileTab.tsx:163-176` |
| ⑦去版权化 | "星命溯源" 25+ 处（App.tsx 顶栏/加载页/报告/AI对话/星盘/导出）；index.html title；manifest.json；"大汉易经"在龙门八局 UI 与条文库 source | `App.tsx:530,569,585` `SummaryReportPanel.tsx:488,820` `ReportLayout.tsx:215` 等 |
| ⑧神数推算 | 铁板子女属相条文**全量 12 生肖**（注释"考刻未完善，全量覆盖"）；父/母/配偶精确过滤但 children 0.5 confidence 全量；gender 字段存在未确认过滤 | `tieban_engine.ts:939-956,850-904` |
| ⑨门店外煞+六亲反推 | 门店外煞手动触发 + failCache 60s 冷却 + 默认坐标 (0,0) 拦截；大定 RetroTab 是占位从未实现；铁板 kaoKeMethod2 六亲反推真实存在；VerificationPanel 时辰反推仍在但需 knownEvents | `FengshuiStoreLayoutPanel.tsx:439,571-575,847-849` `DadingPanel.tsx:701-703` |
| ⑩形家量化 | 文档大量图片/形家资料未量化；需先架构设计（山/峰/脉/水/卫星/3D卫星识别） | 文档 `docs/` + 补充资料/ |

---

## Phase 0：BUG 修复（需求④⑨）— 用户可见性最高，先行

### Task 0.1: 龙脉/水法线恢复显示（需求④）

**Files:**
- Modify: `src/components/visualizations/terrain_map/terrain_map_helpers.ts:179-268`（drawVeinPolylines）
- Modify: `src/components/visualizations/TerrainMap.tsx:1039-1042`（zoom 门槛）

- [ ] **Step 1: 写失败测试**：`tests/engine/terrain_map_helpers.test.ts` 断言 drawVeinPolylines 对 3 条主脉/3 条支脉不截断；zoom 门槛常量断言龙脉 ≤9
- [ ] **Step 2: 跑测试确认失败**
- [ ] **Step 3: 实现**：drawVeinPolylines 移除 top3 截断（主脉全显、支脉全显、砂脉由 showSubBranches 控制）；zoom 门槛改为 龙脉 9 / 水法 9 / 穴位 12；骨架建盘场景补渲染（manual_merge.ts 空数据 → 提供合成脉数据或容错提示）
- [ ] **Step 4: 跑测试确认通过**
- [ ] **Step 5: tsc + commit**（pathspsc 显式列出）

### Task 0.2: 门店外煞自动评估 + 触发恢复（需求⑨）

**Files:**
- Modify: `src/components/panels/FengshuiStoreLayoutPanel.tsx:439,571-575,847-849`
- Modify: `src/engine/fengshui/yang/external_sha.ts`（若需）

- [ ] **Step 1: 写失败测试**：断言 assessExternalSha 对 (0,0) 坐标给出"需设置真实坐标"提示而非静默空结果
- [ ] **Step 2: 跑测试确认失败**
- [ ] **Step 3: 实现**：门店面板改为与居家一致——useMemo 依赖 address/coords 自动评估；移除/缩短 failCache 60s 冷却；(0,0) 坐标缺省时提示引导输入
- [ ] **Step 4: 跑测试确认通过**
- [ ] **Step 5: tsc + commit**

### Task 0.3: 六亲时辰反推/推算逆向确认（需求⑨）

**Files:**
- Inspect: `src/engine/tieban/tieban_engine.ts:326-400`（kaoKeMethod2）
- Inspect: VerificationPanel 时辰反推

- [ ] **Step 1: 调研确认**：kaoKeMethod2 六亲反推的 UI 入口是否可达；VerificationPanel 需 knownEvents 才产报告 → 提供无事件时基于六亲的推算逆向
- [ ] **Step 2: 补 UI 入口**：若入口缺失，在铁板面板加"六亲反推考刻"按钮
- [ ] **Step 3: 测试 + commit**

## Phase 1：缓存与性能（需求②⑤⑥）

### Task 1.1: 存盘/加载卡慢修复（需求②）

**Files:**
- Modify: `src/hooks/useSavedCharts.ts:382-405`（全量写盘→防抖+增量）、`:224-305`（O(n²) cleanup→O(n)）
- Modify: `src/hooks/useSavedCharts.ts:346-379`（启动串行读→惰性/并行）

- [ ] **Step 1: 写失败测试**：模拟 500 条存盘，断言 cleanupOldest 时间复杂度/防抖合并写入次数
- [ ] **Step 2: 跑测试确认失败**
- [ ] **Step 3: 实现**：防抖 500ms 合并写盘；cleanup 用容量计数一次扫描；启动改为仅读当前盘元信息+按需载入
- [ ] **Step 4: 跑测试 + tsc + commit**

### Task 1.2: /api/calculate 缓存 key 指纹补全（需求⑤）

**Files:**
- Modify: `server/server.ts:208-213`

- [ ] **Step 1: 写失败测试**：断言缓存 key 含 lng/lat/tz/config 指纹，不同参数不命中
- [ ] **Step 2: 实现**：key = `full_{birthDateTime}_{g}_{lng}_{lat}_{tz}_{configHash}`
- [ ] **Step 3: 测试 + tsc + commit**

### Task 1.3: 阴宅缓存接线 + 风水四模块缓存（需求⑥）

**Files:**
- Modify: `src/utils/cache_service.ts:490-499`（buildYinAnalysisCacheKey 接线）
- 调研：阳宅/门店/居家风水数据缓存落点

- [ ] **Step 1: 写失败测试**：buildYinAnalysisCacheKey 调用后返回稳定 key
- [ ] **Step 2: 实现**：阴宅分析结果写缓存；阳宅/门店/居家复用 cache_service 通用层
- [ ] **Step 3: 测试 + commit**

### Task 1.4: 画像 IP/地域字段补全（需求⑤）

**Files:**
- Modify: `server/routes/admin.ts:374-387`（getUserProfileView 返回 ip/ipRegion）
- Modify: `src/components/admin/ProfileTab.tsx:163-176`（渲染 IP/地域）

- [ ] **Step 1: 写失败测试**：断言 getUserProfileView 含 ip/ipRegion
- [ ] **Step 2: 实现**：返回体补字段 + 前端详情卡渲染
- [ ] **Step 3: 测试 + commit**

### Task 1.5: 缓存数据归纳分类（需求⑥）

**Files:**
- Modify: `src/utils/cache_service.ts`（新增缓存总览统计：引擎推算/基础命盘/审计快照/风水四模块/地图数据）
- Modify: admin 缓存 Tab（AdminPanel.tsx 已有"缓存与存储"入口）

- [ ] **Step 1: 写失败测试**：断言 cacheService 能按类别统计条数/大小
- [ ] **Step 2: 实现** + 前端展示分类汇总
- [ ] **Step 3: 测试 + commit**

## Phase 2：八字神煞全盘批算（需求①）

### Task 2.1: 流年详批 reading 全文展示（需求①）

**Files:**
- Modify: `src/components/panels/BaziPanel.tsx:1038-1148`（LiunianPredictionSection）
- Modify: `src/components/panels/ComprehensiveReportPanel.tsx:901`（历史流年详批已有 generateHistoricalReadings）

- [ ] **Step 1: 写失败测试**：断言 annualReadings.reading 通过 bazi_runner 进入 report，且长度 > 200 字
- [ ] **Step 2: 实现**：BaziPanel 消费 `report.bazi.annualReadings`，逐年展示 reading 全文（折叠展开），保留 score/十神/神煞标签
- [ ] **Step 3: 测试 + tsc + commit**

### Task 2.2: 流年神煞/格局影响矩阵展示（需求①）

**Files:**
- Modify: `src/components/panels/BaziPanel.tsx`（LiunianPredictionSection 增强）
- 引擎已有：`geju_dayun_interaction.ts` analyzeGejuDayunImpact/analyzeDayunLiunianInteraction/analyzeAllDayunLiunian

- [ ] **Step 1: 写失败测试**：断言 analyzeAllDayunLiunian 输出含 格局强弱/神煞强弱/影响领域
- [ ] **Step 2: 实现**：逐年卡片展示 流年神煞（shenshaActive）+ 格局影响（成格/破格/引动）+ 十神强弱对比（composite.shishenConduction）
- [ ] **Step 3: 测试 + commit**

### Task 2.3: 流年多视角（日主/月柱）展示（需求①）

**Files:**
- Modify: `src/engine/bazi/bazi_annual_reading.ts`（generateSingleAnnualReading 增加月柱视角）
- Modify: `src/components/panels/BaziPanel.tsx`

- [ ] **Step 1: 写失败测试**：断言 reading 同时含"日主视角"与"月柱视角"段落
- [ ] **Step 2: 实现**：以月柱为基准的十神/强弱/神煞分析段落（身宫/格局体用），前端分段渲染
- [ ] **Step 3: 测试 + commit**

### Task 2.4: 五行生克图动态增强（需求①）

**Files:**
- Modify: `src/components/BaziRelationGraph.tsx`

- [ ] **Step 1: 写失败测试**：断言五行环支持选中某元素高亮其生克链
- [ ] **Step 2: 实现**：点击五行节点高亮生/克链路 + 大运流年切换联动动画 + 强弱数值显示
- [ ] **Step 3: 测试 + commit**

## Phase 3：收款码前台展示（需求③）

### Task 3.1: 后台收款码配置

**Files:**
- Modify: `server/data_store.ts`（config 增加 payment 字段：qrUrl/qrImage/link/note）
- Modify: `server/routes/admin.ts`（config 更新端点）
- Modify: `src/components/admin/SettingsTab.tsx`

- [ ] **Step 1: 写失败测试**：断言 config.payment 可读写
- [ ] **Step 2: 实现** + 前端配置表单
- [ ] **Step 3: 测试 + commit**

### Task 3.2: 前台账户区收款码/兑换码展示

**Files:**
- Modify: `src/components/panels/AccountPanel.tsx`
- Modify: `src/components/panels/ModuleGatePay.tsx:79`（"个人收款渠道未开通"→读配置）

- [ ] **Step 1: 写失败测试**：断言 config.payment 传入 AccountPanel 后渲染二维码/链接
- [ ] **Step 2: 实现**：账户下方展示收款码（图片或链接）+ 兑换码说明
- [ ] **Step 3: 测试 + commit**

## Phase 4：去版权化 + 平台更名（需求⑦）

### Task 4.1: 平台名替换（星命溯源 → 星命易学平台）

**Files（25+ 处）:**
- Modify: `src/App.tsx:530,569,585,688,755`
- Modify: `src/components/panels/SummaryReportPanel.tsx:488,820`
- Modify: `src/components/panels/ExportPanel.tsx:172,225`
- Modify: `src/components/panels/AIChatPanel.tsx:208-257`
- Modify: `src/components/astro/AstroChartSVG.tsx:760`
- Modify: `src/components/panels/AiInterpretationPanel.tsx:33,52,62`
- Modify: `src/components/report/ReportLayout.tsx:214-215`
- Modify: `src/components/ziwei/ZiweiChartSVG.tsx:1121`
- Modify: `src/engine/ai_chat_engine.ts:208`
- Modify: `src/engine/processor.ts:391,438-450`（sourceEditionText 保留书名但平台名替换）
- Modify: `index.html:9`（title）、`public/manifest.json`

- [ ] **Step 1: Grep 全量清单**（含"星命"变体）确保无遗漏
- [ ] **Step 2: 逐文件替换**为"星命易学平台"；`《星命溯源》` 书名保留（古籍出处），`星命溯源系统/平台` 字样替换
- [ ] **Step 3: "大汉易经"替换**：`FengshuiStoreLayoutPanel.tsx:2543` UI 文案改"龙门八局（乾坤国宝体系）"；`dahan_shop_rules.ts:51` SRC 常量改"乾坤国宝·龙门八大局（三元水法，公开传承）"；`shop_site_extended.ts:4` 注释清理；`source_registry.ts` 书名保留
- [ ] **Step 4: tsc + 全量 vitest + commit**

### Task 4.2: 报告内容补充（百年擬/综合/导出）

**Files:**
- 调研：`ComprehensiveReportPanel.tsx`、百年擬（Grep 定位）、ExportPanel.tsx 导出链路
- Modify: 报告模板补全新增强内容（神煞/格局/结构判定/催动方法）

- [ ] **Step 1: 调研**百年擬/综合报告当前包含项
- [ ] **Step 2: 补全**：综合报告纳入结构判定/流年详批摘要；导出报告同步
- [ ] **Step 3: tsc + commit**

## Phase 5：三大神数推算修复（需求⑧）

### Task 5.1: 铁板子女属相全量 12 生肖修复

**Files:**
- Modify: `src/engine/tieban/tieban_engine.ts:939-956`

- [ ] **Step 1: 写失败测试**：给定 knownKinship.childrenZodiac='虎'，断言 children 域条文不含其他 11 生肖
- [ ] **Step 2: 实现**：childrenZodiacSet 移除 `ALL_ZODIACS` 全量；按 推断 top-3 + 四柱相关 + 用户输入；confidence 提升
- [ ] **Step 3: 跑全量 tieban 测试确认无回归 + commit**

### Task 5.2: 铁板性别过滤

**Files:**
- Modify: `src/engine/tieban/tieban_engine.ts`（gender 字段接线条文匹配）

- [ ] **Step 1: 写失败测试**：gender='male' 时男命条文命中、女命条文不命中
- [ ] **Step 2: 实现** + commit

### Task 5.3: 邵子生肖/六亲匹配修复

**Files:**
- 调研后确定：`src/engine/shaozi/` 条文匹配逻辑

- [ ] **Step 1: 调研**邵子条文生成/匹配（定位类似全量生肖问题）
- [ ] **Step 2: 修复** + 测试 + commit

### Task 5.4: 大定神数数理推流年（RetroTab 真实化）

**Files:**
- Modify: `src/components/panels/DadingPanel.tsx:701-703`（占位→真实）

- [ ] **Step 1: 调研**大定数理推流年资料（`767391730-马川-正宗大定神数函授讲义下册` 提取文本）
- [ ] **Step 2: 实现**数理推流年引擎 + UI
- [ ] **Step 3: 测试 + commit**

## Phase 6：阴宅形家量化架构设计（需求⑩）— 设计先行

### Task 6.1: 形家量化架构设计文档

**Files:**
- Create: `docs/superpowers/specs/2026-08-14-yinxing-xingjia-quantify-design.md`

- [ ] **Step 1: 盘点资料**：`docs/` 中形家文档、`补充资料/` 图片与文本层清单（`补充资料_清单.txt`）
- [ ] **Step 2: 设计**：
  - 形家要素结构化：山形（五星/九星）、峰（尖圆方直曲）、脉（来龙起伏/过峡/束气）、水（水法/水口/明堂）、穴（窝钳乳突）
  - 量化规则引擎（src/engine/fengshui/yin/xingjia_*）：从 DEM 高程/坡度/曲率提取山形参数 → 形家判定
  - 卫星/3D 卫星识别：图层叠加（当前 TerrainMap 已有卫星图能力）→ 人工标注辅助
  - 与现有寻龙链（manual_merge/longmai）集成点
- [ ] **Step 3: 评审**（CodeReview subagent）→ 修订
- [ ] **Step 4: 用户确认后再拆分执行任务**

## Assumptions

- 需求④⑨为用户可见 BUG，优先级最高；需求⑩明确"先设计再执行"
- 铁板"全量 12 生肖"为已实证根因；邵子问题需 Task 5.3 调研确认后对症修复
- "大汉易经"在条文库 source（`source_registry.ts`/`dahan_shop_rules.ts` 数据来源）保留为古籍出处引用，UI 文案替换
- 平台更名记忆已写入（04ce1365），任务 4.1 完成后需同步更新该记忆状态
