# 形峦寻龙点穴 — 卫星图线稿识别与绘制（参考图复刻）— 规划 v2

## 背景

用户提供 `222/` 目录 22 张参考图（山龙 16 / 平原龙 5 / 水龙 1），要求新增**形峦寻龙点穴**：基于卫星图识别山龙/平原龙/水龙，找到穴位，绘制参考图风格效果——白/黄脉络线、红/黄穴位点、"来龙/穴/来水/去水/曜"文字标注。要求：① 3D 卫星图紧密贴合显示；② 输出图片（龙穴下方可放大查看）；精度、美观、逻辑、数据准确性要求极高。

## 用户决策（已确认）

| 决策点 | 结论 |
|--------|------|
| Q1 识别主体 | **C 混合**：DEM 几何引擎为主 + AI 视觉辅助校正/补标注（手动触发）|
| Q2 交互 | **半自动兼容全自动**：全自动生成后用户可微调（拖拽穴位/补画线/确认标注）|
| Q3 线稿风格 | **双风格可切换**：手绘线稿风（细黄/白线、红点、半透明）+ 数字矢量风（现有 MapAnnotation）|
| Q4 图片输出 | **双输出**：结果面板内嵌 PNG 卡片（可放大）；底图用 3D Cesium **旋转到最佳视角**截图，**可多张**（穴位/水法/砂法等不同分析维度各一张）|
| Q5 AI 视觉 | **手动触发**：用户点"AI 辅助确认"按钮才调视觉 API（省成本）|

## 已验证的关键结论

### 1. 看图方案（deepseek 不支持图片的答案）
- **实测成功**：项目现有 OpenAI 兼容聚合端点（config.json `llm` 节点 fast.qianxing.pro）支持视觉。用 `gpt-5.4` 发 `image_url`(base64) 成功识别全部 22 张图（背景类型/线色/穴位点/文字标注/水印），**非 OCR、真实视觉理解**。
- dsh-vision-router / codex-deepseek-vision 的本质（主模型推理 + 视觉模型路由看图）项目已天然具备（`server/llm_client.ts`），无需装插件。
- **视觉 API 接入点**：`LLMMessage.content` 目前是 `string`，需扩展支持 OpenAI 视觉消息格式（content 数组 + image_url）或新增 `visionChat()` 专用函数（侵入更小）。

### 2. 现有引擎复用（不重复造轮子）
| 能力 | 现有实现 |
|------|----------|
| 龙脉树/脉络 | `src/engine/fengshui/yin/dragon_vein.ts`（DragonVeinTree/ChainLink/VeinRenderStyle/veinRenderStyle 虚线决策）|
| 穴位评分/类型 | `point_selection.ts`（XueShape 8 类/XueType/ScoreBreakdown）|
| 来去水/水口/四象/明堂/朝案/坐向 | `satellite_annotations.ts` → MapAnnotation |
| 曜星/官砂 | `star_catalog.ts`、`sand_extended.ts` |
| 统一标注 schema | `annotation_schema.ts`（MapAnnotation + FS_COLORS + AnnotationStyle dashArray/opacity/symbol）|
| 2D 渲染 | `annotation_renderer_leaflet.ts`（renderAnnotationsLeaflet）|
| 3D 渲染 | `cesium_integration.ts` drawAnnotations（label/point/polyline）+ drawDragonRoute3D（贴地形）|
| 3D 截图 | `cesium_integration.ts:455` `takeSnapshot()` → `viewer.canvas.toDataURL('image/png')` |
| 3D 视角控制 | `camera.flyTo`（cesium_integration.ts:442）——多角度预设可编程 |
| 手动微调 | `yinOverrideStore.ts`（editMode/editTarget/setOverride/undo/redo）+ `ManualEditControls.tsx`（Ctrl+Z/Y）|
| 卫星指数 | `satellite_index.ts`（NDWI/NDVI）|

### 3. "不同角度"难点解法
- 参考图 = Google Earth 3D 斜视角。Cesium 已支持任意旋转。
- **线稿用地理坐标锚定 + 贴地形**（clampToGround/高程投影）→ 任意角度贴合（drawDragonRoute3D 已验证此通道）。
- 山体走向识别：DEM 山脊线提取 + 坡向/水系约束（已有 terrain/dragon_vein 基础）。

## 方案

### 新增模块 A：形峦线稿生成器 `src/engine/fengshui/yin/xingjia_sketch.ts`（纯函数，可单测）
- **输入**：DEM 栅格 + 龙脉树 + 穴位结果 + 水系 + 四象/明堂/水口 + 曜星（均为现有引擎输出）
- **输出**：`XingjiaSketchLayer`：
  ```typescript
  interface XingjiaSketchLayer {
    /** 线稿几何（参考图风格：细线/虚线/半透明 + 手绘色板） */
    paths: SketchPath[];        // { points: LatLng[]; style: SketchLineStyle; role: 'dragon'|'branch'|'ridge'|'water'|'boundary' }
    marks: SketchMark[];        // { position: LatLng; kind: 'xue'|'water-in'|'water-out'|'yao'|'an'; symbol?: string }
    labels: SketchLabel[];      // { position: LatLng; text: string; color: 'yellow'|'white'|'cyan'|'black'; anchor }
    /** 手绘风渲染参数（与数字矢量风可切换） */
    stylePreset: 'hand-drawn' | 'vector';
  }
  ```
- **山脊线提取**：DEM 梯度/山脊追踪（复用 terrain 高程查询），Douglas-Peucker 简化 → 参考图"白色山脊细线"
- **脉络组织**：龙脉树 → 主脉/支脉分级（复用 veinRenderStyle 的虚线/透明度语义），黄线画脉络
- **穴位圈点**：红圈（正穴）/黄圈（辅穴），可含符号（🏮/⭕）
- **标注布局**：来龙（上）/穴（穴位旁）/来水去水（青/蓝箭头，参考图青色）/曜星（砂体顶部）——碰撞规避（简单网格/避让）

### 新增模块 B：图片输出卡片 `src/components/panels/yin/XingjiaSketchCard.tsx`
- 结果面板"龙穴下方"内嵌 PNG 卡片，点击放大（Modal/全屏）、可下载
- **多张输出**（不同分析维度各一张）：
  1. 穴位总览图（3D 俯视 + 穴位/龙脉/四象）
  2. 来龙侧视图（沿龙脉走向旋转 3D 到最佳视角）
  3. 明堂水法图（水口/来去水/明堂特写）
  4. 手动触发"AI 辅助"后：AI 确认图（标注 AI 校验结果）
- **截图管线**：`useCesiumScene` 暴露 `captureView(params: { center, range, pitch })` → `camera.flyTo` + 等待渲染 → `takeSnapshot()`；渲染完成用 `scene.postRender` 或延时保证线稿已绘制

### 新增模块 C：AI 视觉辅助（手动触发）`server/routes/vision_assist.ts`
- **服务端扩展 `llm_client.ts`**：新增 `visionChat(config, { imageBase64, prompt, system? })` —— openai 路径 content 数组 `[{type:'text'},{type:'image_url'}]`；gemini 路径 `inlineData` base64（两个 provider 都支持）
- **路由** `POST /api/vision/assist`（ADMIN_TOKEN 或登录用户可选；手动触发低频）：
  - 入参：`{ imageBase64, task: 'xue-confirm' | 'luantou-desc' | 'annotate' }`
  - 输出：结构化 JSON（`{ xueOk: boolean; reason: string; suggestedLabels?: {text, position:[lat,lng]}[], corrections?: [...] }`）——视觉模型用 grounding 能力返回相对坐标
  - 前端将 AI 建议转为可编辑标注（进 yinOverrideStore 微调）
- **手动触发 UI**：线稿卡片上"🤖 AI 辅助确认"按钮 → 截当前 3D 视角 → 调路由 → 结果显示在卡片（AI 判定的穴位合理性 + 补标注建议，用户可采纳/忽略）

### 新增模块 D：半自动微调（复用 yinOverrideStore 模式）
- 新增 override 键：`xuePosition`（拖拽穴位）、`sketchPaths`（补画/删线）、`sketchLabels`（增删标注文字）
- 复用现有 `editMode/editTarget` + Ctrl+Z/Y 撤销重做 + ManualEditControls 交互模式
- 微调后触发重新截图（同视角重截，保持一致性）

### 修改：双风格渲染切换
- 手绘风：`annotation_renderer_leaflet.ts` 增加 `SketchAnnotation` 渲染分支（细线 weight 1-1.5、dashArray、低 opacity 0.5-0.7、书法感 label——用现有 FS_COLORS 派生）
- 数字风：现有 MapAnnotation 渲染不动
- 切换开关：YinMapView 图层面板"线稿风格"（手绘/矢量/关闭），3D 侧同步（drawAnnotations 参数化 stylePreset）

### 附带修复（后台 code_review 9 项，map-source 遗留）——见下节

## 文件清单

**新增**
- `src/engine/fengshui/yin/xingjia_sketch.ts`（线稿生成器，纯函数）
- `src/components/panels/yin/XingjiaSketchCard.tsx`（图片卡片 + 放大 + 下载 + AI 触发）
- `server/routes/vision_assist.ts`（AI 视觉辅助路由）
- `tests/engine/xingjia_sketch.test.ts`、`tests/server/vision_assist.test.ts`

**修改**
- `server/llm_client.ts`（visionChat 视觉消息）
- `server.ts`（挂 vision 路由 + rate limit）
- `src/components/visualizations/annotation_renderer_leaflet.ts`（手绘风分支）
- `src/engine/fengshui/yang/cesium_integration.ts`（stylePreset 参数化 + 视角预设 captureView）
- `src/components/panels/yin/useCesiumScene.ts`（暴露 captureView）
- `src/components/panels/yin/FengshuiYinPanel.tsx` / `YinResultsPanel.tsx`（卡片挂载）
- `src/stores/yinOverrideStore.ts`（新 override 键）
- `src/components/panels/yin/ManualEditControls.tsx`（微调入口）

## 附带修复（map-source code_review 9 项）

### P0 功能缺陷
- **F7 死接线**：async `getMapSourceConfig()` 零生产调用者 → 缓存永不填充 → `getMapSourceConfigSync()` 恒 null → 管理员 routeMode 客户端不生效。修：`main.tsx` 或 `network_router` 首次使用时预热 `getMapSourceConfig().catch(()=>{})`（fire-and-forget）。

### P1 维护性
- **F2/F3/F4 单源化**：map 默认对象复制 6 处 → 导出单一 `MAP_SOURCE_DEFAULTS`（server 侧源，client 导入）；server.ts:207 死代码 `??` 移除。
- **F5 限流**：`/api/map-source` 加入 RATE_LIMITS + `Cache-Control: max-age=60`。
- **F6 健壮性**：fetch 加 `AbortSignal.timeout(5000)`；移除 `cache:'no-store'`。

### P2 清理
- **F1 注释**：server.ts 白名单注释补 `/api/map-source`。
- **F8 测试**：新增服务端测试断言白名单含公开端点。
- **F9 sw.js 指纹**：无害，忽略。

## 实施步骤

- [ ] Step 1: 附带修复 P0（F7 预热）+ P1（单源化/限流/超时）——先清理存量债务
- [ ] Step 2: `xingjia_sketch.ts` 线稿生成器（山脊提取/脉络组织/穴位圈点/标注布局）+ 单测
- [ ] Step 3: `llm_client.ts` visionChat + `vision_assist.ts` 路由 + 测试（复用 gpt-5.4 实测链路）
- [ ] Step 4: 渲染——2D 手绘风分支 + 3D stylePreset + 风格切换开关
- [ ] Step 5: `useCesiumScene.captureView` 视角预设（俯视/侧视/特写）+ 多张截图管线
- [ ] Step 6: `XingjiaSketchCard.tsx` 图片卡片（放大/下载/AI 触发）+ 结果面板挂载
- [ ] Step 7: 半自动微调（yinOverrideStore 新键 + ManualEditControls 入口）
- [ ] Step 8: 全量验证——tsc + vitest（--maxWorkers=4）+ build + 实机（2D/3D 双风格、微调、多张截图、AI 辅助）

## 验证

- 单测：线稿生成器（山脊提取/简化/标注避让/双风格输出）、vision_assist（mock 视觉模型返回结构化 JSON）
- 视觉 API 实测：卫星图截图 → 结构化描述（已验证 22 张参考图可识别）
- 实机：① 选点分析 → 自动出线稿图；② 3D 旋转到最佳视角截图多张；③ 双风格切换；④ 拖拽微调穴位 → 重截；⑤ AI 辅助确认按钮 → 结果卡片
