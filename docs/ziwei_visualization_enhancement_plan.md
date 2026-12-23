# 紫微可视化增强技术方案

## 一、现状分析

### 1.1 引擎层接口（已完善，无需修改）

三个分析引擎均已导出完整的 TypeScript 接口和计算函数：

| 引擎文件 | 核心接口 | 核心函数 |
|---------|---------|---------|
| `ziwei_xiantian_houtian.ts` | `XiantianHoutianComparison`、`PalaceInfo` | `compareXiantianHoutian()`、`getXiantianHoutianSummary()` |
| `ziwei_palace_flying.ts` | `PalaceFlyingHua`、`PalaceInteraction` | `analyzePalaceFlyings()`、`getKeyPalaceFlyings()`、`getPalaceFlyingSummary()` |
| `ziwei_zihua.ts` | `ZiHuaResult`、`ZiHuaType` | `detectZiHua()`、`getZiHuaSummary()`、`getHighSeverityZiHua()` |

### 1.2 面板层现状（ZiweiPanel.tsx，789行）

`ZiweiPanel` 已在深度模式（`isDeep`）下调用上述引擎，但三个分析区块均为纯文本卡片：

- **先天/后天对比**（第412-469行）：左右两栏 div，显示宫名、主星标签、分数、文字分析
- **宫位飞化互涉**（第471-530行）：列表式卡片，每条显示"宫A -> 宫B + 化类型标签 + 分析文本"
- **自化/互化/交驰**（第532-611行）：分三个子列表（自化/互化/交驰），纯文字 + 圆点标记

### 1.3 可视化层现状

- `src/components/visualizations/` 下已有 8 个可视化组件（八字雷达图、八字神煞图、七政四余SVG 等），均采用纯 SVG + React 模式，无第三方图表库
- `src/components/ziwei/ZiweiChartSVG.tsx`（984行）为紫微命盘主 SVG，风格为暗色系（背景 `#0a0a1a`，文字 `#a0a0b0`，金/蓝/紫/红四色体系）
- 现有可视化组件编码规范：`SPDX-License-Identifier` 头部、`useMemo` 缓存计算、SVG viewBox 自适应、Tailwind CSS 类名

---

## 二、新增组件设计

### 2.1 ZiweiXiantianHoutianCompare.tsx — 先天后天对比图

**文件路径**：`src/components/visualizations/ZiweiXiantianHoutianCompare.tsx`

**Props 接口**：

```tsx
interface Props {
  comparison: XiantianHoutianComparison;
  compact?: boolean;
}
```

**视觉方案**（纯 SVG，viewBox `0 0 600 280`）：

```
+-----------------------------------------------------------+
|  命宫(先天)                     身宫(后天)                 |
|  +----------------+              +----------------+       |
|  | 宫名 . 地支     |  --虚线--   | 宫名 . 地支     |       |
|  | [主星标签]      |  --虚线--   | [主星标签]      |       |
|  | [辅星标签]      |  --虚线--   | [辅星标签]      |       |
|  | 亮度分: XX      |              | 亮度分: XX      |       |
|  +----------------+              +----------------+       |
|        ^                                ^                 |
|        |          中间区域               |                 |
|        |   共有星: *  *                 |                 |
|        |   先天独有: +                   |                 |
|        |   后天独有: -                   |                 |
|        |                                |                 |
|  +---------------------------------------------------+    |
|  | 评分条: 先天 [========..] 后天 [=======...]        |    |
|  | 平衡度 [=========.]                                 |    |
|  +---------------------------------------------------+    |
|  底部摘要: 提升宫位(绿) / 下降宫位(红) / 持平(灰)         |
+-----------------------------------------------------------+
```

**关键实现细节**：

- 左右两个迷你宫格使用 `<rect>` + `<text>` 绘制，尺寸约 180x120
- 中间虚线连接：使用 `<line strokeDasharray="4,4">` 连接对应元素
- 颜色编码：共有星 `#8a8aaa`（灰）、先天独有 `#ffd700`（金）、后天独有 `#4a9eff`（蓝）
- 评分条：`<rect>` 填充宽度按比例计算，先天色 `#ffd700`，后天色 `#4a9eff`，平衡度色 `#9b59b6`
- compact 模式隐藏中间虚线连接，仅保留左右卡片 + 底部评分条

### 2.2 ZiweiFlyingNetwork.tsx — 飞化互涉网络图

**文件路径**：`src/components/visualizations/ZiweiFlyingNetwork.tsx`

**Props 接口**：

```tsx
interface Props {
  interactions: PalaceInteraction[];
  keyFlyings: PalaceInteraction[];
  summary: string;
}
```

**视觉方案**（纯 SVG，viewBox `0 0 500 500`）：

12个宫位节点均匀分布在圆周上（半径 180px），排列为圆形布局：

```
              [命宫]
           /    |    \
      [父母]    |     [兄弟]
       |    \   |    /    |
       |     [夫妻]       |
  [福德]---弧线---[子女]
       |   (颜色=化类型)   |
  [田宅]---弧线---[疾厄]
       |          |
  [官禄]--------[迁移]
       |          |
      [财帛]----[交友]
```

**关键实现细节**：

- 12个宫位节点均匀分布在圆周上（半径 180px），每个节点为 `<circle r="22">` + `<text>`
- 节点颜色：命宫 `#ffd700`，身宫 `#4a9eff`，其余 `rgba(255,255,255,0.15)` 边框
- 飞化弧线：使用 SVG `<path>` 的二次贝塞尔曲线（Q 控制点偏移圆心），避免直线穿越
- 四化颜色：化禄 `#2ECC71`、化权 `#F39C12`、化科 `#3498DB`、化忌 `#E74C3C`
- 关键飞化（keyFlyings）使用 `strokeWidth=3`，普通飞化 `strokeWidth=1.5`
- 悬停交互：`<path>` 上绑定 `onMouseEnter/onMouseLeave`，显示 `<foreignObject>` 内的详情浮层（宫A->宫B、化类型、星曜、效果文本）
- 图例区域：SVG 底部 4 个小色块 + 文字标注四化类型
- 底部摘要文本：使用 HTML `<div>` 在 SVG 外部渲染 `summary`

### 2.3 ZiweiZihuaDiagram.tsx — 自化/互化/交驰关系图

**文件路径**：`src/components/visualizations/ZiweiZihuaDiagram.tsx`

**Props 接口**：

```tsx
interface Props {
  results: ZiHuaResult[];
}
```

**视觉方案**（纯 SVG，viewBox `0 0 500 420`）：

```
        +--12宫格缩略图（4x3网格）--+
        | [命] [兄] [夫] [子]        |
        | [财] [疾] [迁] [交]        |
        | [官] [田] [福] [父]        |
        +-----------------------------+

        自化: 宫格内循环箭头 (红色高亮)
        互化: 两宫间双向箭头
        交驰: 多宫连线 (多边形边框)
```

**关键实现细节**：

- 12宫格使用 `<rect>` 4x3 网格排列，每格约 100x80px
- 自化标记：在对应宫格内绘制循环箭头 `<path>` 形状，颜色按化类型（禄=绿、权=橙、科=蓝、忌=红）
- 互化标记：两宫格间绘制双向箭头 `<line>` + `<polygon>` 箭头，线型按化类型着色
- 交驰标记：涉及的多个宫格间用虚线多边形连接 `<polygon strokeDasharray="6,3">`
- 高严重度（`severity === "high"`）的自化宫格增加红色脉冲边框动画（CSS `@keyframes`）
- 右侧/底部列表区：HTML `<div>` 渲染所有自化/互化/交驰的文字描述

---

## 三、ZiweiPanel 集成方案

### 3.1 导入新增组件

在 `ZiweiPanel.tsx` 顶部新增三个 import：

```tsx
import ZiweiXiantianHoutianCompare from "../visualizations/ZiweiXiantianHoutianCompare.tsx";
import ZiweiFlyingNetwork from "../visualizations/ZiweiFlyingNetwork.tsx";
import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";
```

### 3.2 视图切换状态

在 `ZiweiPanel` 组件内新增一个 `useState`：

```tsx
const [viewMode, setViewMode] = useState<"chart" | "text">("chart");
```

注意：当前 React import 仅有 `useMemo`，需追加 `useState`：

```tsx
import React, { useMemo, useState } from "react";
```

在三个分析区块上方添加一个切换按钮组（只需一个，控制所有三个区块）：

```tsx
<div className="flex gap-1 mb-2">
  <button onClick={() => setViewMode("chart")}
    className={`text-[10px] px-2 py-0.5 rounded border ${
      viewMode === "chart"
        ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
        : "border-slate-700 text-slate-500"
    }`}>
    图形
  </button>
  <button onClick={() => setViewMode("text")}
    className={`text-[10px] px-2 py-0.5 rounded border ${
      viewMode === "text"
        ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
        : "border-slate-700 text-slate-500"
    }`}>
    文本
  </button>
</div>
```

### 3.3 条件渲染改造

三个区块的改造模式相同——在 `isDeep` 条件块内用 `viewMode` 分支：

**先天/后天对比（替换第412-469行内容）**：

```tsx
{isDeep && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>先天/后天对比分析</h4>
    {viewMode === "chart" ? (
      <ZiweiXiantianHoutianCompare comparison={xiantianHoutian} />
    ) : (
      /* 保留原有文本卡片 JSX（当前第425-467行的内容） */
    )}
  </div>
)}
```

**宫位飞化互涉（替换第471-530行内容）**：

```tsx
{isDeep && modeConfig.usePalaceFlying && keyFlyings.length > 0 && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>宫位飞化互涉</h4>
    {viewMode === "chart" ? (
      <ZiweiFlyingNetwork
        interactions={palaceFlyings}
        keyFlyings={keyFlyings}
        summary={flyingSummary}
      />
    ) : (
      /* 保留原有文本卡片 JSX（当前第484-528行的内容） */
    )}
  </div>
)}
```

**自化/互化/交驰（替换第532-611行内容）**：

```tsx
{isDeep && modeConfig.useZiHua && ziHuaResults.length > 0 && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>自化/互化/交驰判定</h4>
    {viewMode === "chart" ? (
      <ZiweiZihuaDiagram results={ziHuaResults} />
    ) : (
      /* 保留原有文本卡片 JSX（当前第546-609行的内容） */
    )}
  </div>
)}
```

---

## 四、文件变更清单

| 操作 | 文件路径 | 说明 |
|------|---------|------|
| **新建** | `src/components/visualizations/ZiweiXiantianHoutianCompare.tsx` | 先天后天对比 SVG 组件（约200行） |
| **新建** | `src/components/visualizations/ZiweiFlyingNetwork.tsx` | 飞化互涉网络 SVG 组件（约300行） |
| **新建** | `src/components/visualizations/ZiweiZihuaDiagram.tsx` | 自化/互化/交驰关系 SVG 组件（约250行） |
| **修改** | `src/components/panels/ZiweiPanel.tsx` | 新增 3 个 import + useState + 切换按钮 + 3处条件渲染分支 |
| **不改** | 引擎层文件（`ziwei_xiantian_houtian.ts`、`ziwei_palace_flying.ts`、`ziwei_zihua.ts`） | 接口已完善，无需变动 |

---

## 五、TypeScript 验证

完成后执行 `npx tsc --noEmit` 确保零错误。关键检查点：

1. 三个新组件的 Props 接口引用的引擎类型（`XiantianHoutianComparison`、`PalaceInteraction`、`ZiHuaResult`）均从引擎文件正确 import
2. `ZiweiPanel.tsx` 新增的 `useState` 需要从 React import（当前仅 import 了 `useMemo`，需追加 `useState`）
3. SVG 内的 `<foreignObject>` 需注意 `xmlns="http://www.w3.org/1999/xhtml"` 属性
4. 所有 Tailwind CSS 类名需与项目已有风格一致（暗色系 + border-opacity 模式）

---

## 六、编码规范要点

- 文件头：`SPDX-License-Identifier: Apache-2.0`
- 组件导出：`export default function ComponentName(...)`
- 计算缓存：SVG 路径/坐标计算使用 `useMemo`
- 颜色体系：沿用项目暗色系（背景透明/`rgba(255,255,255,0.02)`、文字 `#a0a0b0` / `slate-400`、四化色 `禄=#2ECC71 权=#F39C12 科=#3498DB 忌=#E74C3C`）
- SVG 自适应：`viewBox` + `width="100%"` + `preserveAspectRatio="xMidYMid meet"`
- 不引入任何第三方图表库，与现有 `BaziRadarChart`、`QizhengChartSVG` 等组件保持一致的技术选型
# 紫微可视化增强技术方案

## 一、现状分析

### 1.1 引擎层接口（已完善，无需修改）

三个分析引擎均已导出完整的 TypeScript 接口和计算函数：

| 引擎文件 | 核心接口 | 核心函数 |
|---------|---------|---------|
| `ziwei_xiantian_houtian.ts` | `XiantianHoutianComparison`、`PalaceInfo` | `compareXiantianHoutian()`、`getXiantianHoutianSummary()` |
| `ziwei_palace_flying.ts` | `PalaceFlyingHua`、`PalaceInteraction` | `analyzePalaceFlyings()`、`getKeyPalaceFlyings()`、`getPalaceFlyingSummary()` |
| `ziwei_zihua.ts` | `ZiHuaResult`、`ZiHuaType` | `detectZiHua()`、`getZiHuaSummary()`、`getHighSeverityZiHua()` |

### 1.2 面板层现状（ZiweiPanel.tsx，789行）

`ZiweiPanel` 已在深度模式（`isDeep`）下调用上述引擎，但三个分析区块均为纯文本卡片：
- **先天/后天对比**（第412–469行）：左右两栏 div，显示宫名、主星标签、分数、文字分析
- **宫位飞化互涉**（第471–530行）：列表式卡片，每条显示"宫A → 宫B + 化类型标签 + 分析文本"
- **自化/互化/交驰**（第532–611行）：分三个子列表（自化/互化/交驰），纯文字 + 圆点标记

### 1.3 可视化层现状

- `src/components/visualizations/` 下已有 8 个可视化组件（八字雷达图、八字神煞图、七政四余SVG 等），均采用纯 SVG + React 模式，无第三方图表库
- `src/components/ziwei/ZiweiChartSVG.tsx`（984行）为紫微命盘主 SVG，风格为暗色系（背景 `#0a0a1a`，文字 `#a0a0b0`，金/蓝/紫/红四色体系）
- 现有可视化组件编码规范：`SPDX-License-Identifier` 头部、`useMemo` 缓存计算、SVG viewBox 自适应、Tailwind CSS 类名

---

## 二、新增组件设计

### 2.1 ZiweiXiantianHoutianCompare.tsx — 先天后天对比图

**文件路径**：`src/components/visualizations/ZiweiXiantianHoutianCompare.tsx`

**Props 接口**：
```tsx
interface Props {
  comparison: XiantianHoutianComparison;
  compact?: boolean;
}
```

**视觉方案**（纯 SVG，viewBox `0 0 600 280`）：

```
┌─────────────────────────────────────────────────────────┐
│  命宫(先天)                     身宫(后天)               │
│  ┌──────────────┐              ┌──────────────┐         │
│  │ 宫名 · 地支   │  ──虚线──   │ 宫名 · 地支   │         │
│  │ [主星标签]    │  ──虚线──   │ [主星标签]    │         │
│  │ [辅星标签]    │  ──虚线──   │ [辅星标签]    │         │
│  │ 亮度分: XX    │              │ 亮度分: XX    │         │
│  └──────────────┘              └──────────────┘         │
│        ▲                              ▲                 │
│        │          中间区域             │                 │
│        │   共有星: ●  ●              │                 │
│        │   先天独有: ◆                │                 │
│        │   后天独有: ◇                │                 │
│        │                              │                 │
│  ┌─────────────────────────────────────────────┐        │
│  │ 评分条: 先天 [████████░░] 后天 [███████░░░] │        │
│  │ 平衡度 [█████████░]                          │        │
│  └─────────────────────────────────────────────┘        │
│  底部摘要: 提升宫位(绿) / 下降宫位(红) / 持平(灰)       │
└─────────────────────────────────────────────────────────┘
```

**关键实现细节**：
- 左右两个迷你宫格使用 `<rect>` + `<text>` 绘制，尺寸约 180×120
- 中间虚线连接：使用 `<line strokeDasharray="4,4">` 连接对应元素
- 颜色编码：共有星 `#8a8aaa`（灰）、先天独有 `#ffd700`（金）、后天独有 `#4a9eff`（蓝）
- 评分条：`<rect>` 填充宽度按比例计算，先天色 `#ffd700`，后天色 `#4a9eff`，平衡度色 `#9b59b6`
- compact 模式隐藏中间虚线连接，仅保留左右卡片 + 底部评分条

### 2.2 ZiweiFlyingNetwork.tsx — 飞化互涉网络图

**文件路径**：`src/components/visualizations/ZiweiFlyingNetwork.tsx`

**Props 接口**：
```tsx
interface Props {
  interactions: PalaceInteraction[];
  keyFlyings: PalaceInteraction[];
  summary: string;
}
```

**视觉方案**（纯 SVG，viewBox `0 0 500 500`）：

```
              [命宫]
           ╱    │    ╲
      [父母]     │     [兄弟]
       │    ╲    │    ╱    │
       │     [夫妻]       │
  [福德]───弧线───[子女]
       │   (颜色=化类型)  │
  [田宅]───弧线───[疾厄]
       │         │
  [官禄]───────[迁移]
       │         │
      [财帛]────[交友]
```

**关键实现细节**：
- 12个宫位节点均匀分布在圆周上（半径 180px），每个节点为 `<circle r="22">` + `<text>`
- 节点颜色：命宫 `#ffd700`，身宫 `#4a9eff`，其余 `rgba(255,255,255,0.15)` 边框
- 飞化弧线：使用 SVG `<path>` 的二次贝塞尔曲线（Q 控制点偏移圆心），避免直线穿越
- 四化颜色：化禄 `#2ECC71`、化权 `#F39C12`、化科 `#3498DB`、化忌 `#E74C3C`
- 关键飞化（keyFlyings）使用 `strokeWidth=3`，普通飞化 `strokeWidth=1.5`
- 悬停交互：`<path>` 上绑定 `onMouseEnter/onMouseLeave`，显示 `<foreignObject>` 内的详情浮层（宫A→宫B、化类型、星曜、效果文本）
- 图例区域：SVG 底部 4 个小色块 + 文字标注四化类型
- 底部摘要文本：使用 HTML `<div>` 在 SVG 外部渲染 `summary`

### 2.3 ZiweiZihuaDiagram.tsx — 自化/互化/交驰关系图

**文件路径**：`src/components/visualizations/ZiweiZihuaDiagram.tsx`

**Props 接口**：
```tsx
interface Props {
  results: ZiHuaResult[];
}
```

**视觉方案**（纯 SVG，viewBox `0 0 500 420`）：

```
        ┌──12宫格缩略图（4×3网格）──┐
        │ [命] [兄] [夫] [子]       │
        │ [财] [疾] [迁] [交]       │
        │ [官] [田] [福] [父]       │
        └──────────────────────────┘
        
        自化: 宫格内循环箭头 ↻ (红色高亮)
        互化: 两宫间双向箭头 ↔
        交驰: 多宫连线 (多边形边框)
```

**关键实现细节**：
- 12宫格使用 `<rect>` 4×3 网格排列，每格约 100×80px
- 自化标记：在对应宫格内绘制循环箭头 `<path>`（`↻` 形状），颜色按化类型（禄=绿、权=橙、科=蓝、忌=红）
- 互化标记：两宫格间绘制双向箭头 `<line>` + `<polygon>` 箭头，线型按化类型着色
- 交驰标记：涉及的多个宫格间用虚线多边形连接 `<polygon strokeDasharray="6,3">`
- 高严重度（`severity === "high"`）的自化宫格增加红色脉冲边框动画（CSS `@keyframes`）
- 右侧/底部列表区：HTML `<div>` 渲染所有自化/互化/交驰的文字描述

---

## 三、ZiweiPanel 集成方案

### 3.1 导入新增组件

在 `ZiweiPanel.tsx` 顶部新增三个 import：

```tsx
import ZiweiXiantianHoutianCompare from "../visualizations/ZiweiXiantianHoutianCompare.tsx";
import ZiweiFlyingNetwork from "../visualizations/ZiweiFlyingNetwork.tsx";
import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";
```

### 3.2 视图切换状态

在 `ZiweiPanel` 组件内新增一个 `useState`：

```tsx
const [viewMode, setViewMode] = useState<"chart" | "text">("chart");
```

在三个分析区块上方添加一个切换按钮组：

```tsx
<div className="flex gap-1 mb-2">
  <button onClick={() => setViewMode("chart")}
    className={`text-[10px] px-2 py-0.5 rounded border ${viewMode === "chart" ? "border-amber-500/40 text-amber-400 bg-amber-950/30" : "border-slate-700 text-slate-500"}`}>
    图形
  </button>
  <button onClick={() => setViewMode("text")}
    className={`text-[10px] px-2 py-0.5 rounded border ${viewMode === "text" ? "border-amber-500/40 text-amber-400 bg-amber-950/30" : "border-slate-700 text-slate-500"}`}>
    文本
  </button>
</div>
```

### 3.3 条件渲染改造

三个区块的改造模式相同——在 `isDeep` 条件块内用 `viewMode` 分支：

**先天/后天对比（替换第412–469行内容）**：
```tsx
{isDeep && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>先天/后天对比分析</h4>
    {viewMode === "chart" ? (
      <ZiweiXiantianHoutianCompare comparison={xiantianHoutian} />
    ) : (
      /* 保留原有文本卡片 JSX */
    )}
  </div>
)}
```

**宫位飞化互涉（替换第471–530行内容）**：
```tsx
{isDeep && modeConfig.usePalaceFlying && keyFlyings.length > 0 && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>宫位飞化互涉</h4>
    {viewMode === "chart" ? (
      <ZiweiFlyingNetwork interactions={palaceFlyings} keyFlyings={keyFlyings} summary={flyingSummary} />
    ) : (
      /* 保留原有文本卡片 JSX */
    )}
  </div>
)}
```

**自化/互化/交驰（替换第532–611行内容）**：
```tsx
{isDeep && modeConfig.useZiHua && ziHuaResults.length > 0 && (
  <div className="rounded-xl border p-4" style={...}>
    <h4>自化/互化/交驰判定</h4>
    {viewMode === "chart" ? (
      <ZiweiZihuaDiagram results={ziHuaResults} />
    ) : (
      /* 保留原有文本卡片 JSX */
    )}
  </div>
)}
```

---

## 四、文件变更清单

| 操作 | 文件路径 | 说明 |
|------|---------|------|
| **新建** | `src/components/visualizations/ZiweiXiantianHoutianCompare.tsx` | 先天后天对比 SVG 组件 |
| **新建** | `src/components/visualizations/ZiweiFlyingNetwork.tsx` | 飞化互涉网络 SVG 组件 |
| **新建** | `src/components/visualizations/ZiweiZihuaDiagram.tsx` | 自化/互化/交驰关系 SVG 组件 |
| **修改** | `src/components/panels/ZiweiPanel.tsx` | 新增 3 个 import + useState + 切换按钮 + 条件渲染 |
| **不改** | 引擎层文件（`ziwei_xiantian_houtian.ts`、`ziwei_palace_flying.ts`、`ziwei_zihua.ts`） | 接口已完善 |

---

## 五、TypeScript 验证

完成后执行 `npx tsc --noEmit` 确保零错误。关键检查点：
1. 三个新组件的 Props 接口引用的引擎类型（`XiantianHoutianComparison`、`PalaceInteraction`、`ZiHuaResult`）均从引擎文件正确 import
2. `ZiweiPanel.tsx` 新增的 `useState` 需要从 React import（当前仅 import 了 `useMemo`，需追加 `useState`）
3. SVG 内的 `<foreignObject>` 需注意 `xmlns` 属性
4. 所有 Tailwind CSS 类名需与项目已有风格一致（暗色系 + `border-opacity` 模式）

---

## 六、编码规范要点

- 文件头：`SPDX-License-Identifier: Apache-2.0`
- 组件导出：`export default function ComponentName(...)`
- 计算缓存：SVG 路径/坐标计算使用 `useMemo`
- 颜色体系：沿用项目暗色系（背景透明/`rgba(255,255,255,0.02)`、文字 `#a0a0b0` / `slate-400`、四化色 `禄=#2ECC71 权=#F39C12 科=#3498DB 忌=#E74C3C`）
- SVG 自适应：`viewBox` + `width="100%"` + `preserveAspectRatio="xMidYMid meet"`
- 不引入任何第三方图表库
