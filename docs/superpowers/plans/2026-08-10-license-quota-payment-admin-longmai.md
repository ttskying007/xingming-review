# 次数授权 · 收款对接 · 后台重构 + 龙脉修复 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 四阶段交付——阶段1 修复龙脉转折过多/主脉泛滥问题；阶段2 新增按模块次数的授权方式（与时间制兑换码并行）；阶段3 对接个人收款（人工确认后补授权或自动发码）；阶段4 重构管理后台（侧边栏分组 + 数据概览大盘 + 各 Tab 深化）。

**Architecture:** 阶段1 双端修复（识别端 dragon_vein.ts 限转折 + 转折惩罚 + DP 抽稀，渲染端 terrain_map_helpers.ts 转折裁剪 + 主脉 top3）；阶段2-3 服务端权威双轨授权（时间/次数并存，quotaGuard 中间件在成功响应后扣次并重签 JWT 写响应头），前端 licenseStore 本地缓存同步；阶段4 零新依赖，统计卡片 + 自绘 SVG 图表。

**Tech Stack:** TypeScript 5.8 / React 19 / Vite / Express / vitest / Zustand / Leaflet。**不引入任何新 npm 依赖。**

---

## 项目总览（所有阶段共用约定）

### 仓库布局
- `src/engine/` — 术数引擎（纯函数，无 React/无 Leaflet 依赖）；`src/engine/fengshui/yin/` 阴宅引擎
- `src/components/visualizations/terrain_map/` — 地形图渲染（Leaflet）；`terrain_map_helpers.ts` 为模块级纯函数库
- `server/` — Express 服务端；`license_core.ts`（授权核心）、`data_store.ts`（JSON 文件存储）、`routes/`（license / admin / auth）、`middleware/`
- `src/stores/` — Zustand 状态；`src/components/AdminPanel.tsx` 后台面板（单文件多 Tab）
- `tests/engine/` — 引擎测试（**平铺目录**，非镜像 src 结构）

### 验证命令
- 全量类型检查：`npm run typecheck`（=`tsc --noEmit`），预期无错误输出
- 全量测试：`npm run test`（=`vitest run`），预期全绿
- 单文件测试：`npx vitest run tests/engine/<file>.test.ts`，预期 PASS
- **每阶段结束必须** `npm run typecheck` + `npm run test` 全绿后才可进入下一阶段

### git 提交约定（重要）
工作区存在 **34 个未提交文件**，**严禁** `git add -A`、`git add .`、裸 `git commit`（会卷入无关文件）。
每次提交必须显式列出 pathspec，例如：
```bash
git add tests/engine/dragon_vein_quality.test.ts src/engine/fengshui/yin/dragon_vein.ts
git commit -m "fix(fengshui): 龙脉限转折与平原龙脉总量上限"
```

### 测试模式约定
- 纯函数直测，**不引入 supertest**；服务端逻辑通过导出纯函数 + 构造 store 数据直测
- 合成 DEM 用 `createDEM(width, height, fill, resolution=30)`（见 Task 1.1 测试辅助）
- 导入用相对路径：`../../src/engine/fengshui/yin/dragon_vein`（从 tests/engine/ 出发）
- 新增测试文件一律放 `tests/engine/` 平铺，命名 `<topic>.test.ts`

---

# 阶段 1：龙脉转折修复（识别端 + 渲染端）

规格依据：spec 3.1-3.4。目标：**每条龙脉转折 ≤10（理想 3-6）**、**平原模式龙脉总数 ≤6**、渲染平滑度提升（smoothFactor 2.5/2 → 3）。

## Task 1.1: 识别端纯函数四件套（limitTurns / isTurningPointPath / countSharpTurns / simplifyPathDP）

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts`（在 `smoothPath` 定义之后、L745 之后插入四个函数）
- Test: `tests/engine/dragon_vein_quality.test.ts`（新建，本任务创建辅助函数与纯函数断言）

- [x] **Step 1: 写失败测试**

创建 `tests/engine/dragon_vein_quality.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { limitTurns, simplifyPathDP, countSharpTurns } from '../../src/engine/fengshui/yin/dragon_vein';

// ═══════════════════════════════════════════
// 辅助（与 dragon_classify.test.ts 同模式）
// ═══════════════════════════════════════════

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 沿网格列/行序列生成经纬度路径 */
function gridPath(dem: DEMGrid, cells: [number, number][]): [number, number][] {
  return cells.map(([c, r]) => gridToCoord(dem, c, r));
}

/** 内联转折计数（与引擎 isTurningPointPath 同角度逻辑，测试独立实现） */
function countTurns(path: [number, number][], thresholdDeg = 30): number {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const prev = path[i - 1], curr = path[i], next = path[i + 1];
    const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
    const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    if (diff > thresholdDeg) turns++;
  }
  return turns;
}

/** 直角折返路径：相邻段 90° 转折，共 n 个转折点 */
function buildZigzagPath(n: number): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    path.push([10 + i, i % 2 === 0 ? 30 : 50]);
  }
  return path;
}

// ═══════════════════════════════════════════
// limitTurns 转折上限
// ═══════════════════════════════════════════

describe('limitTurns 龙脉转折上限', () => {
  it('转折超过 maxTurns 时截断、直连终点并平滑收尾（首尾保留、转折 ≤ maxTurns）', () => {
    const path = buildZigzagPath(20); // 19 个有效转折
    const res = limitTurns(path, 8, 30);
    expect(res.truncated).toBe(true);
    expect(countTurns(res.path, 30)).toBeLessThanOrEqual(8);
    expect(res.path[0]).toEqual(path[0]);
    expect(res.path[res.path.length - 1]).toEqual(path[path.length - 1]);
  });

  it('转折不超过 maxTurns 时原样返回且 truncated=false', () => {
    const path = buildZigzagPath(4); // 3 个转折
    const res = limitTurns(path, 8, 30);
    expect(res.truncated).toBe(false);
    expect(res.path).toEqual(path);
  });

  it('路径过短（<4 点）时原样返回', () => {
    const res = limitTurns([[10, 30], [11, 31]], 8, 30);
    expect(res.truncated).toBe(false);
    expect(res.path).toEqual([[10, 30], [11, 31]]);
  });
});

// ═══════════════════════════════════════════
// simplifyPathDP 抽稀
// ═══════════════════════════════════════════

describe('simplifyPathDP 道格拉斯-普克抽稀', () => {
  it('共线中间点被抽稀为首尾两点', () => {
    const dem = createDEM(40, 40, 100);
    const path = gridPath(dem, [[10, 10], [20, 10], [30, 10], [40, 10]]);
    const out = simplifyPathDP(path, 0.0001);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual(path[0]);
    expect(out[1]).toEqual(path[path.length - 1]);
  });

  it('容差 0 时保留全部点', () => {
    const path = buildZigzagPath(20);
    expect(simplifyPathDP(path, 0)).toHaveLength(path.length);
  });

  it('大容差抽取骨架：点数显著减少且保留首尾', () => {
    const dem = createDEM(60, 60, 100);
    const cells: [number, number][] = [[10, 30]];
    for (let i = 1; i <= 20; i++) cells.push([10 + i, i % 2 === 0 ? 26 : 34]);
    const path = gridPath(dem, cells);
    const out = simplifyPathDP(path, 0.001);
    expect(out.length).toBeLessThan(path.length);
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(out[0]).toEqual(path[0]);
    expect(out[out.length - 1]).toEqual(path[path.length - 1]);
  });
});

// ═══════════════════════════════════════════
// countSharpTurns 转折计数
// ═══════════════════════════════════════════

describe('countSharpTurns 强转折计数', () => {
  it('90° 折返路径：>45° 转折数 = 段数 - 1', () => {
    const path = buildZigzagPath(10);
    expect(countSharpTurns(path, 45)).toBe(9);
  });

  it('直线路径无强转折', () => {
    const dem = createDEM(20, 20, 100);
    const path = gridPath(dem, [[5, 10], [10, 10], [15, 10]]);
    expect(countSharpTurns(path, 45)).toBe(0);
  });
});
```

- [x] **Step 2: 运行测试验证失败**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: FAIL，报错 `Failed to resolve import ... "limitTurns" is not exported by .../dragon_vein.ts`

- [x] **Step 3: 实现四个纯函数**

在 `src/engine/fengshui/yin/dragon_vein.ts` 中、`smoothPath` 函数定义（L708-745）之后插入：

```ts
// ═══════════════════════════════════════════
// D1 转折控制：限转折 / 强转折计数 / DP 抽稀
// ═══════════════════════════════════════════

/** 相邻三点转向角检测（与渲染端 isTurningPoint 同逻辑，>thresholdDeg 视为有效转折） */
function isTurningPointPath(
  path: readonly [number, number][],
  i: number,
  thresholdDeg: number,
): boolean {
  if (i === 0 || i >= path.length - 1) return false;
  const prev = path[i - 1], curr = path[i], next = path[i + 1];
  const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
  const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
  let diff = Math.abs(a2 - a1);
  if (diff > 180) diff = 360 - diff;
  return diff > thresholdDeg;
}

/** 统计路径上转向角超过 thresholdDeg 的转折点数（D1 转折惩罚用） */
export function countSharpTurns(
  path: readonly [number, number][],
  thresholdDeg = 45,
): number {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    if (isTurningPointPath(path, i, thresholdDeg)) turns++;
  }
  return turns;
}

/**
 * 限制龙脉路径转折数（D1 规格：转折 ≤10，理想 3-6）
 * 超限时在第 maxTurns+1 处转折截断，直连终点并用 Catmull-Rom 平滑收尾。
 * @param path        龙脉路径 [lat, lng]
 * @param maxTurns    允许的最大转折数（默认 8，留 2 裕量给后续平滑/抽稀）
 * @param thresholdDeg 转折角度阈值（默认 30°）
 * @returns 截断后路径（始终保留首尾）与是否发生截断
 */
export function limitTurns(
  path: readonly [number, number][],
  maxTurns = 8,
  thresholdDeg = 30,
): { path: [number, number][]; truncated: boolean } {
  if (path.length < 4) return { path: [...path], truncated: false };
  let turns = 0;
  let cutAt = -1;
  for (let i = 1; i < path.length - 1; i++) {
    if (isTurningPointPath(path, i, thresholdDeg)) {
      turns++;
      if (turns > maxTurns) { cutAt = i; break; }
    }
  }
  if (cutAt < 0) return { path: [...path], truncated: false };
  const head = path.slice(0, cutAt + 1);
  const last = path[path.length - 1];
  return { path: smoothPath([...head, last], 0.5, 3), truncated: true };
}

/**
 * Douglas-Peucker 抽稀（引擎层纯函数，替代渲染端 Leaflet simplify 用于水龙路径）
 * @param path      路径坐标 [lat, lng]
 * @param tolerance 容差（度；0.0004° ≈ 45m）
 */
export function simplifyPathDP(
  path: readonly [number, number][],
  tolerance: number,
): [number, number][] {
  if (path.length < 3) return [...path];
  const keep: boolean[] = new Array(path.length).fill(false);
  keep[0] = true;
  keep[path.length - 1] = true;

  const perpDist = (p: [number, number], a: [number, number], b: [number, number]): number => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return Math.sqrt((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2);
    return Math.abs((p[1] - a[1]) * dx - (p[0] - a[0]) * dy) / len;
  };

  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = 0, maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDist(path[i], path[start], path[end]);
      if (d > maxDist) { maxDist = d; maxIdx = i; }
    }
    if (maxIdx >= 0 && maxDist > tolerance) {
      keep[maxIdx] = true;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }
  return path.filter((_, i) => keep[i]);
}
```

- [x] **Step 4: 运行测试验证通过**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: 3 个 describe 全部 PASS

- [x] **Step 5: 提交**

```bash
git add tests/engine/dragon_vein_quality.test.ts src/engine/fengshui/yin/dragon_vein.ts
git commit -m "feat(fengshui): 新增龙脉限转折/强转折计数/DP抽稀纯函数"
```

## Task 1.2: 平原寻龙修复（extractFlatDragonVeins 五处修改）

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts`（`extractFlatDragonVeins` L537-663）
- Test: `tests/engine/dragon_vein_quality.test.ts`（追加平原 describe）

- [x] **Step 1: 写失败测试**

在 `tests/engine/dragon_vein_quality.test.ts` 末尾追加（并补充 import `extractFlatDragonVeins` 与 `WaterFeature` 类型）：

```ts
import { extractFlatDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';
import type { WaterFeature } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// D1 平原龙脉（extractFlatDragonVeins）
// ═══════════════════════════════════════════

describe('D1 平原龙脉总量与短水系过滤', () => {
  it('多条弯曲水系时龙脉总数 ≤6（水系 + 辅助脉合计）', () => {
    // 微起伏平原 DEM：缓坡正弦波纹，保证 micro-relief 判定可过
    const dem = createDEM(80, 80, (c, r) => 50 + Math.sin(c / 8) * 3 + Math.sin(r / 10) * 2);
    const rivers: [number, number][][] = [];
    for (let k = 0; k < 3; k++) {
      const pts: [number, number][] = [];
      const colBase = 20 + k * 20;
      for (let i = 0; i < 40; i++) {
        pts.push(gridToCoord(dem, colBase + Math.round(Math.sin(i / 5) * 6), 10 + i));
      }
      rivers.push(pts);
    }
    const waterFeatures: WaterFeature[] = rivers.map(path => ({
      direction: '南', distance: 500, flowType: '河', path,
    }));
    const veins = extractFlatDragonVeins(dem, waterFeatures);
    expect(veins.length).toBeLessThanOrEqual(6);
  });

  it('短水系（<8 点）不产生水龙（无 strength>40 的龙脉）', () => {
    const dem = createDEM(40, 40, 60);
    const shortRiver: [number, number][] =
      gridPath(dem, [[10, 10], [11, 11], [12, 12], [13, 13], [14, 14], [15, 15]]);
    const veins = extractFlatDragonVeins(dem, [
      { direction: '南', distance: 300, flowType: '溪', path: shortRiver },
    ]);
    // 水龙强度 = 40 + 长度加分 + 环绕加分，必然 >40；辅助脉恒为 30
    expect(veins.filter(v => v.strength > 40)).toHaveLength(0);
  });
});
```

- [x] **Step 2: 运行测试验证失败**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: FAIL —— 第一个用例 `veins.length` > 6（现行为水系 3 + 辅助脉 5 可达 8）；第二个用例存在 strength > 40 的水龙

- [x] **Step 3: 实现五处修改**

全部在 `extractFlatDragonVeins`（L537-663）内：

**修改 a（L546 后）：新增总量常量**
```ts
  const veins: DragonVein[] = [];
  // D1 平原龙脉总数上限：水系 + 辅助脉合计 ≤6（仅保留少量主干，避免密集成网）
  const MAX_FLAT_VEINS = 6;
```

**修改 b（L555）：短水系预过滤 ≥8 点**
```ts
    if (!wf.path || wf.path.length < 8) continue;
```

**修改 c（L579 后）：rawDragonPath 生成后 DP 抽稀，微地形验证遍历抽稀后路径**
```ts
    if (rawDragonPath.length < 3) continue;

    // D1 抽稀：逐点凸岸偏移过密，DP 抽稀去冗余（容差 0.0004° ≈ 45m），
    // 同时避免平滑后转折计数虚高
    const simplifiedRaw = simplifyPathDP(rawDragonPath, 0.0004);
    if (simplifiedRaw.length < 3) continue;

    // 微地形验证：每个点检查是否为局部微高地（相对于水体更高）
    const verifiedPath: [number, number][] = [];
    for (const [lat, lng] of simplifiedRaw) {
```

**修改 d（L622）：平滑前先限转折**
```ts
      // D1 转折上限：水龙亦限 8 处有效转折（规格：转折 ≤10，理想 3-6）
      const limitedFlat = limitTurns(verifiedPath, 8, 30).path;
      const smoothedFlat = smoothPath(limitedFlat, 0.3);
```

**修改 e（水系 veins.push 块之后、水系循环结束 `}` 前，即 L632 后）：总量检查**
```ts
      // D1 总量上限：水系 + 辅助脉合计 ≤6
      if (veins.length >= MAX_FLAT_VEINS) break;
```

**修改 f（L643）：辅助脉改为汇水过滤 + 前 3 个峰值**
```ts
  // D1 辅助脉：仅取汇水达标峰值中的前 3 个（此前 slice(0,5) 无汇水过滤，易堆出密集假龙）
  const helperPeaks = peaks
    .filter(([c, r]) => {
      const idx = r * width + c;
      return idx >= 0 && idx < flowAcc.length && flowAcc[idx] >= flatFlowThreshold;
    })
    .slice(0, 3);
  for (const peak of helperPeaks) {
```

**修改 g（辅助脉 veins.push 块之后、辅助脉循环结束 `}` 前，即 L652 后）：总量检查**
```ts
      if (veins.length >= MAX_FLAT_VEINS) break;
```

- [x] **Step 4: 运行测试验证通过**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: 全部 PASS（含 Task 1.1 既有断言）

- [x] **Step 5: 提交**

```bash
git add tests/engine/dragon_vein_quality.test.ts src/engine/fengshui/yin/dragon_vein.ts
git commit -m "fix(fengshui): 平原寻龙限总量6/短水系过滤/水龙抽稀与限转折"
```

## Task 1.3: 山地龙脉转折惩罚与限转折（extractDragonVeins）

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts`（`extractDragonVeins` L80-153）
- Test: `tests/engine/dragon_vein_quality.test.ts`（追加山地 describe）

- [x] **Step 1: 写失败测试**

在 `tests/engine/dragon_vein_quality.test.ts` 末尾追加（并补充 import `extractDragonVeins`）：

```ts
import { extractDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';

// ═══════════════════════════════════════════
// D1 山地龙脉（extractDragonVeins）
// ═══════════════════════════════════════════

describe('D1 山地龙脉转折上限', () => {
  it('提取的每条龙脉转折 ≤10（规格硬约束）', () => {
    // 合成山地 DEM：主脊 + 支脊 + 微扰（保证 traceRidgeLine 能追踪出多条山脊）
    const dem = createDEM(100, 100, (c, r) => {
      const mainRidge = Math.exp(-((r - 30) ** 2) / 400) * 200;  // 水平主脊（y=30）
      const branchRidge = Math.exp(-((c - 20) ** 2) / 200) * 120; // 垂直支脊（x=20）
      return 100 + mainRidge + branchRidge + Math.sin(c / 3) * 5 + Math.cos(r / 4) * 4;
    });
    const veins = extractDragonVeins(dem);
    expect(veins.length).toBeGreaterThan(0);
    for (const vein of veins) {
      if (vein.path.length >= 4) {
        expect(countTurns(vein.path, 30)).toBeLessThanOrEqual(10);
      }
    }
  });
});
```

- [x] **Step 2: 运行测试验证失败**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: FAIL（现状未限转折，曲折 DEM 追踪路径转折可超过 10）

- [x] **Step 3: 实现两处修改**

**修改 a（L109）：平滑前先限转折**

将 L107-109 的：
```ts
    const path = traceRidgeLine(dem, slope, flowAcc, peak, flowThreshold, maxFlatSteps, terrainType);
    if (path.length >= minPathLength) { // 自适应最小龙脉长度
      const smoothed = smoothPath(path);
```
替换为：
```ts
    const path = traceRidgeLine(dem, slope, flowAcc, peak, flowThreshold, maxFlatSteps, terrainType);
    if (path.length >= minPathLength) { // 自适应最小龙脉长度
      // D1 转折上限：第 9 处 >30° 转折起截断并直连终点，再用 Catmull-Rom 平滑收尾
      const limitedPath = limitTurns(path, 8, 30).path;
      const smoothed = smoothPath(limitedPath);
```
（注意：L112 的 `gridPath` 与强度计算仍用原始 `path`，保证长度/高程差评分不受截断影响。）

**修改 b（L125 后）：转折惩罚**

在 L125 `if (truncated) strength = Math.max(0, strength - 15);` 之后追加：
```ts
      // D1 转折惩罚：每处 >45° 强转折扣 5 分（扣减下限为原强度一半），
      // 折返过密的"之字形"龙脉降权（《撼龙经》：行龙贵曲忌急折）
      const sharpTurns = countSharpTurns(limitedPath, 45);
      if (sharpTurns > 0) {
        strength = Math.max(Math.round(strength * 0.5), strength - sharpTurns * 5);
      }
```

- [x] **Step 4: 运行测试验证通过**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: 全部 PASS

- [x] **Step 5: 提交**

```bash
git add tests/engine/dragon_vein_quality.test.ts src/engine/fengshui/yin/dragon_vein.ts
git commit -m "fix(fengshui): 山地龙脉限转折与强转折惩罚"
```

## Task 1.4: 渲染端转折裁剪与主脉 top3（terrain_map_helpers.ts）

**Files:**
- Modify: `src/components/visualizations/terrain_map/terrain_map_helpers.ts`（`isTurningPoint` 后新增 `limitVeinTurns`；`drawVeinPolylines` L146-226；导出清单 L599-623）
- Test: `tests/engine/dragon_vein_quality.test.ts`（追加 limitVeinTurns describe）

- [x] **Step 1: 写失败测试**

在 `tests/engine/dragon_vein_quality.test.ts` 末尾追加（并补充 import）：

```ts
import { limitVeinTurns } from '../../src/components/visualizations/terrain_map/terrain_map_helpers';

// ═══════════════════════════════════════════
// D1 渲染端转折裁剪（limitVeinTurns）
// ═══════════════════════════════════════════

describe('limitVeinTurns 渲染端转折裁剪', () => {
  it('19 转折路径裁剪到 ≤10 且保留首尾', () => {
    const path = buildZigzagPath(20);
    const limited = limitVeinTurns(path, 6, 10, 30);
    expect(countTurns(limited, 30)).toBeLessThanOrEqual(10);
    expect(limited[0]).toEqual(path[0]);
    expect(limited[limited.length - 1]).toEqual(path[path.length - 1]);
  });

  it('转折数在允许范围内时原样返回', () => {
    const path = buildZigzagPath(4);
    const limited = limitVeinTurns(path, 6, 10, 30);
    expect(limited).toEqual(path);
  });

  it('路径过短时原样返回', () => {
    const path: [number, number][] = [[10, 30], [11, 31], [12, 32]];
    expect(limitVeinTurns(path, 6, 10, 30)).toEqual(path);
  });
});
```

- [x] **Step 2: 运行测试验证失败**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts`
Expected: FAIL，报错 `"limitVeinTurns" is not exported`

- [x] **Step 3: 实现修改**

**修改 a：新增 `limitVeinTurns`（`isTurningPoint` 定义 L115-123 之后插入）**

```ts
/**
 * 渲染端转折裁剪（D1 规格）：保留前 maxTurns 个有效转折 + 首尾点，其余转折删除（前后直连）。
 * 仅用于 main/branch 路径；水法（sand）不裁剪。
 * @param path 简化后的龙脉路径 [lat, lng]
 * @param maxTurns 保留转折上限（默认 6，规格理想值）
 * @param hardMax 硬上限（默认 10，规格硬约束）
 * @param thresholdDeg 转折角度阈值（默认 30°）
 */
export function limitVeinTurns(
  path: [number, number][],
  maxTurns = 6,
  hardMax = 10,
  thresholdDeg = 30,
): [number, number][] {
  if (path.length < 4) return path;
  const keepCount = Math.min(maxTurns, hardMax);
  const turnIdx: number[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    if (isTurningPoint(path, i, thresholdDeg)) turnIdx.push(i);
  }
  if (turnIdx.length <= keepCount) return path;
  const keep = new Set<number>([0, path.length - 1]);
  for (let i = 0; i < keepCount; i++) keep.add(turnIdx[i]);
  return path.filter((_, i) => keep.has(i));
}
```

**修改 b：`drawVeinPolylines` 主脉 top3 + 支脉 3 条（替换 L152-155）**

```ts
  // D1 主脉上限：仅 strength top3 以主脉样式渲染，其余降级为支脉样式（防多主脉红网）
  const mains = dragonVeins.filter(v => v.level === 'main')
    .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const topMains = mains.slice(0, Math.min(3, mains.length));
  const downgradedMains = mains.slice(Math.min(3, mains.length))
    .map(v => ({ ...v, level: 'branch' as const }));
  const branchesAll = [...dragonVeins.filter(v => v.level === 'branch'), ...downgradedMains]
    .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const branches = showSubBranches ? branchesAll : branchesAll.slice(0, 3);
```

**修改 c：渲染循环限转折（替换 L158-160 三行）**

```ts
  for (const vein of [...topMains, ...branches, ...sands]) {
    if (!vein.path || vein.path.length < 2) continue;
    const simplified = simplifyVeinPath(L, vein.path, zoom);
    // D1 转折裁剪：main/branch 限 6 个有效转折（硬上限 10），sand 不裁剪
    const limited = vein.level === 'main' || vein.level === 'branch'
      ? limitVeinTurns(simplified, 6, 10, 30)
      : simplified;
```

**修改 d：渲染分支用 `limited`（替换 L162-172 的 main/branch 分支；sand 仍用 simplified）**

```ts
    if (vein.level === 'main') {
      renderMainVein(L, dragonLayer, limited, 3);
    } else if (vein.level === 'branch') {
      L.polyline(limited as L.LatLngExpression[], {
        color: BRANCH_VEIN_COLOR, weight: 1.5, dashArray: '8,4', opacity: 0.55, smoothFactor: 3,
      }).addTo(dragonLayer);
    } else {
      L.polyline(simplified as L.LatLngExpression[], {
        color: SAND_VEIN_COLOR, weight: 1, dashArray: '5,5', opacity: 0.3,
      }).addTo(dragonLayer);
    }
```

**修改 e：主脉平滑度提升（L96）**

```ts
    color: MAIN_VEIN_COLOR, weight, opacity: 0.92, lineCap: 'round', lineJoin: 'round', smoothFactor: 3,
```

**修改 f：箭头循环用 topMains（L203）**

```ts
    for (const vein of topMains) {
```

**修改 g：导出清单（L599-623）加入 `limitVeinTurns`**

```ts
export {
  ...
  limitVeinTurns,
  ...
};
```

- [x] **Step 4: 运行测试验证通过 + 类型检查**

Run: `npx vitest run tests/engine/dragon_vein_quality.test.ts && npm run typecheck`
Expected: 测试全部 PASS；typecheck 无错误输出

- [x] **Step 5: 提交**

```bash
git add tests/engine/dragon_vein_quality.test.ts src/components/visualizations/terrain_map/terrain_map_helpers.ts
git commit -m "fix(fengshui): 渲染端转折裁剪/主脉top3降级/平滑度提升"
```

## Task 1.5: 阶段 1 全量验证

**Files:** 无新增修改（仅验证 + 修复失败项）

- [x] **Step 1: 全量验证**

Run: `npm run typecheck`
Expected: 无错误输出

Run: `npm run test`
Expected: 全部测试 PASS（含既有 fengshui 测试，无回归）

- [x] **Step 2: 若有失败，定位并修复**

若既有测试因转折限制/总量上限产生断言变化（例如某测试断言主脉数量或路径点数），调整**既有测试的断言**以匹配新行为——但仅限与 D1 目标直接冲突的断言，禁止放宽 D1 新增断言。

- [x] **Step 3: 提交（仅当 Step 2 有修改）**

```bash
git add <被修改的文件>
git commit -m "test(fengshui): 适配 D1 龙脉转折限制的既有断言"
```

---

# 阶段 2：按模块次数授权引擎

规格依据：spec 4.1-4.6。目标：次数码 `XM-<MODS>-<N>N-<NONCE8>-<SIG10>` 与时间码并行；`quotaGuard` 中间件按 MODULE_MOUNTS 权威扣减；前端双轨展示与本地缓存。

## Task 2.1: license_core 双轨——isGrantActive / 次数码生成解析 / mergeGrantLists

**Files:**
- Modify: `server/license_core.ts`
- Test: `tests/engine/license_core.test.ts`

- [x] **Step 1: 写失败测试（D2 次数码双轨）**

对 `tests/engine/license_core.test.ts` 做两处追加：

**① import 块（L9-21）追加两个符号**——在 `parseRedeemCode,` 之后、`expandModules,` 之前插入：

```ts
  generateQuotaCode,
  isGrantActive,
```

**② 文件末尾追加一个 describe 块**（最后一个 `});` 之后）：

```ts
describe('D2 次数码双轨（quota 轨道）', () => {
  it('生成→解析往返：次数码携带 quota，days=0', () => {
    const code = generateQuotaCode(['fs_yang'], 100, SECRET);
    expect(code).toMatch(/^XM-FS_YANG-100N-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).not.toBeNull();
    expect(info!.modules).toEqual(['fs_yang']);
    expect(info!.quota).toBe(100);
    expect(info!.days).toBe(0);
  });

  it('quota 越界/非整数 → 抛错（合法区间 1-100000）', () => {
    expect(() => generateQuotaCode(['bazi'], 0, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], -1, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 100001, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 1.5, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 100000, SECRET)).not.toThrow();
  });

  it('组合次数码：XM-BAZI+ZIWEI-500N', () => {
    const code = generateQuotaCode(['bazi', 'ziwei'], 500, SECRET);
    expect(code).toMatch(/^XM-BAZI\+ZIWEI-500N-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).not.toBeNull();
    expect(info!.modules).toEqual(['bazi', 'ziwei']);
    expect(info!.quota).toBe(500);
  });

  it('时间码旧格式逐字节不变（quota 为 undefined）', () => {
    const code = generateRedeemCode(['bazi'], 30, SECRET);
    expect(code).toMatch(/^XM-BAZI-30D-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info!.days).toBe(30);
    expect(info!.quota).toBeUndefined();
  });

  it('篡改次数码任一段 → 解析 null', () => {
    const code = generateQuotaCode(['bazi'], 100, SECRET);
    const [head, mod, , nonce, sig] = code.split('-');
    const tampered = [head, mod, '101N', nonce, sig].join('-');
    expect(parseRedeemCode(tampered, SECRET)).toBeNull();
    const last = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A');
    expect(parseRedeemCode(last, SECRET)).toBeNull();
  });

  it('isGrantActive：次数轨按剩余次数、时间轨按到期时刻', () => {
    const now = Date.now();
    const timeGrant: LicenseGrant = { module: 'bazi', expiresAt: now + DAY_MS };
    const quotaGrant: LicenseGrant = { module: 'bazi', expiresAt: 0, quota: 5, used: 2 };
    expect(isGrantActive(timeGrant, now)).toBe(true);
    expect(isGrantActive(timeGrant, now + 2 * DAY_MS)).toBe(false);
    expect(isGrantActive(quotaGrant, now)).toBe(true);
    expect(isGrantActive({ ...quotaGrant, used: 5 }, now)).toBe(false);
  });

  it('hasModuleGrant：次数轨未用完即算有效，用完即失效', () => {
    const now = Date.now();
    const payloadExhausted = verifyToken(
      signToken({ deviceId: 'd12345678', grants: [{ module: 'fs_yin', expiresAt: 0, quota: 5, used: 5 }] }, SECRET),
      SECRET,
    )!;
    expect(hasModuleGrant(payloadExhausted, 'fs_yin', now)).toBe(false);
    const payloadRemaining = verifyToken(
      signToken({ deviceId: 'd12345678', grants: [{ module: 'fs_yin', expiresAt: 0, quota: 5, used: 3 }] }, SECRET),
      SECRET,
    )!;
    expect(hasModuleGrant(payloadRemaining, 'fs_yin', now)).toBe(true);
  });
});
```

- [x] **Step 2: 跑测试验证失败**

Run: `npx vitest run tests/engine/license_core.test.ts`
Expected: 新 describe 内 7 条全部 FAIL（`generateQuotaCode is not defined` / `isGrantActive is not defined`）

- [x] **Step 3: 实现 license_core 双轨**

对 `server/license_core.ts` 做 7 处修改：

**① LicenseGrant（L78-82）加次数轨字段：**

```ts
export interface LicenseGrant {
  module: LicenseModuleId;
  /** 授权到期时刻（epoch ms）；次数轨恒为 0（不参与时间判定，有效判定走 quota/used） */
  expiresAt: number;
  /** D2 次数轨：总次数；时间轨无此字段（quota == null 即为时间轨） */
  quota?: number;
  /** D2 次数轨：已用次数 */
  used?: number;
}
```

**② 新增 isGrantActive**（插在 grantCoversModule 之后、hasModuleGrant 之前）：

```ts
/** D2 双轨有效性：时间轨看到期时刻，次数轨看剩余次数（quota == null 视为时间轨） */
export function isGrantActive(g: LicenseGrant, now = Date.now()): boolean {
  return g.quota == null ? g.expiresAt > now : (g.used ?? 0) < g.quota;
}
```

**③ hasModuleGrant 判定改走 isGrantActive**（L146 一行替换）：

```ts
  return payload.grants.some(g => grantCoversModule(g.module, module) && isGrantActive(g, now));
```

**④ RedeemCodeInfo（L194-201）加 quota 字段：**

```ts
export interface RedeemCodeInfo {
  /** 组合码模块列表（≥1）；单模块码为 [module] */
  modules: LicenseModuleId[];
  /** 兼容旧调用点：modules[0] */
  module: LicenseModuleId;
  days: number;
  /** D2 次数码：总次数；时间码无此字段 */
  quota?: number;
  nonce: string;
}
```

**⑤ 新增 generateQuotaCode / batchGenerateQuotaCodes**（插在 batchGenerateRedeemCodes 之后、parseRedeemCode 之前）：

```ts
/** D2 生成单个次数码：XM-FS_YANG-100N-XXXXXXXX-SSSSSSSSSS；组合码模块段 + 连接（签名值段为 quota） */
export function generateQuotaCode(modules: readonly LicenseModuleId[], quota: number, secret: string): string {
  if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) {
    throw new Error(`非法次数 quota: ${quota}`);
  }
  if (modules.length === 0) {
    throw new Error('至少需要一个授权模块');
  }
  const nonce = toCodeChars(randomBytes(8), 8);
  const sig = codeSignature(modules, quota, nonce, secret);
  return `XM-${modules.map((m) => m.toUpperCase()).join('+')}-${quota}N-${nonce}-${sig}`;
}

/** D2 批量生成次数码（导出至兑换码平台寄售用）；nonce 随机保证互不相同 */
export function batchGenerateQuotaCodes(
  modules: readonly LicenseModuleId[],
  quota: number,
  count: number,
  secret: string,
): string[] {
  const n = Math.min(Math.max(1, count), 1000);
  const out = new Set<string>();
  while (out.size < n) out.add(generateQuotaCode(modules, quota, secret));
  return [...out];
}
```

**⑥ parseRedeemCode 双轨整段替换**（L230-243 原实现整体替换；时间码分支逐字节保留旧逻辑）：

```ts
/** 解析并验签兑换码（D 时间码 / N 次数码双轨）；无效返回 null（是否已核销由 data_store 另判） */
export function parseRedeemCode(code: string, secret: string): RedeemCodeInfo | null {
  const input = code.trim().toUpperCase();
  // D2 次数码优先：XM-<MODS>-<N>N-<NONCE8>-<SIG10>（quota 1-100000，\d{1,6} 兼容 100000 六位）
  const quotaMatch = /^XM-([A-Z_+]+)-(\d{1,6})N-([A-Z2-9]{8})-([A-Z2-9]{10})$/.exec(input);
  if (quotaMatch) {
    const modules = quotaMatch[1].toLowerCase().split('+');
    if (modules.length === 0 || modules.some((mod) => !isLicenseModule(mod))) return null;
    const quota = parseInt(quotaMatch[2], 10);
    if (quota <= 0 || quota > 100000) return null;
    const nonce = quotaMatch[3];
    const expected = codeSignature(modules, quota, nonce, secret);
    const a = Buffer.from(quotaMatch[4]);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const typed = modules as LicenseModuleId[];
    return { modules: typed, module: typed[0], days: 0, quota, nonce };
  }
  // 时间码旧格式（正则与签名校验逐字节不变，存量旧码零影响）
  const m = /^XM-([A-Z_+]+)-(\d{1,4})D-([A-Z2-9]{8})-([A-Z2-9]{10})$/.exec(input);
  if (!m) return null;
  const modules = m[1].toLowerCase().split('+');
  if (modules.length === 0 || modules.some((mod) => !isLicenseModule(mod))) return null;
  const days = parseInt(m[2], 10);
  const nonce = m[3];
  const expected = codeSignature(modules, days, nonce, secret);
  const a = Buffer.from(m[4]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const typed = modules as LicenseModuleId[];
  return { modules: typed, module: typed[0], days, nonce };
}
```

**⑦ 新增 mergeGrantLists**（插在 expandModules 之后、RedeemCodeInfo 之前）：

```ts
/**
 * D2 合并两组授权列表（用户轨 + 设备轨）：
 * 时间轨同 module 取较大 expiresAt；次数轨同 module 合并为一条（quota/used 各自累加）。
 * 时间制与次数制同 module 可并存两条轨。auth.ts mergedGrants / quotaGuard 重签共用此口径。
 */
export function mergeGrantLists(userGrants: LicenseGrant[], deviceGrants: LicenseGrant[]): LicenseGrant[] {
  const merged = userGrants.map(g => ({ ...g }));
  for (const dg of deviceGrants) {
    if (dg.quota != null) {
      const existing = merged.find(g => g.module === dg.module && g.quota != null);
      if (existing) {
        existing.quota = (existing.quota ?? 0) + (dg.quota ?? 0);
        existing.used = (existing.used ?? 0) + (dg.used ?? 0);
      } else {
        merged.push({ ...dg });
      }
    } else {
      const existing = merged.find(g => g.module === dg.module && g.quota == null);
      if (existing) existing.expiresAt = Math.max(existing.expiresAt, dg.expiresAt);
      else merged.push({ ...dg });
    }
  }
  return merged;
}
```

- [x] **Step 4: 跑测试验证通过**

Run: `npx vitest run tests/engine/license_core.test.ts`
Expected: 全部 PASS（既有用例 + 新增 7 条）

- [x] **Step 5: 全量类型检查**

Run: `npm run typecheck`
Expected: 无错误输出

- [x] **Step 6: 提交**

```bash
git add server/license_core.ts tests/engine/license_core.test.ts
git commit -m "feat(license): 次数码双轨——isGrantActive/generateQuotaCode/parseRedeemCode 双轨/mergeGrantLists"
```

---

## Task 2.2: data_store 双轨合并与扣次 + auth.ts 适配

规格依据：spec 4.2（mergeGrants 双轨/台账 quota/claimDeviceGrants 双轨）+ spec 4.1（redeem 响应 quota）。目标：data_store 全部授权表操作双轨化——`mergeGrants` 导出并支持次数轨累加、`applyRedemption` 透传 quota、新增 `consumeModuleCount` 服务端权威扣次、`claimDeviceGrants` 双轨迁移、`getActive*` 改 `isGrantActive`；auth.ts 合并口径委托 `mergeGrantLists`、redeem 响应带 quota、register/claim-device 过滤改 `isGrantActive`。

**Files:**
- Modify: `server/data_store.ts`
- Modify: `server/routes/auth.ts`
- Test: `tests/engine/license_core.test.ts`

- [x] **Step 1: 写失败测试（D2 双轨合并与扣次）**

对 `tests/engine/license_core.test.ts` 做两处追加：

**① import 块扩展**——license_core 块（L9-21）在 `isGrantActive,` 之后插入 `mergeGrantLists,`；data_store 块（L23-29）整体替换（追加 4 个符号）：

```ts
import {
  signToken,
  verifyToken,
  hasModuleGrant,
  grantCoversModule,
  MODULE_FAMILY,
  generateRedeemCode,
  batchGenerateRedeemCodes,
  parseRedeemCode,
  generateQuotaCode,
  isGrantActive,
  mergeGrantLists,
  expandModules,
  isLicenseModule,
  type LicenseGrant,
} from '../../server/license_core.ts';
import { evaluateAuthDecision, isEnforceEnabled, isUserEnforceEnabled, jwtSecret } from '../../server/middleware/authGuard.ts';
import {
  applyRedemption,
  isRedeemed,
  getActiveGrants,
  getActiveUserGrants,
  ensureDevice,
  batchGrant,
  claimDeviceGrants,
  consumeModuleCount,
  type LicenseStoreData,
} from '../../server/data_store.ts';
```

**② 文件末尾追加一个 describe 块**（Task 2.1 追加的 describe 块最后一个 `});` 之后）：

```ts
describe('D2 双轨合并与扣次（data_store 语义）', () => {
  it('mergeGrantLists：时间轨取 max、次数轨累加，双轨并存', () => {
    const a: LicenseGrant[] = [
      { module: 'bazi', expiresAt: 1000 },
      { module: 'fs_yin', expiresAt: 0, quota: 10, used: 2 },
    ];
    const b: LicenseGrant[] = [
      { module: 'bazi', expiresAt: 2000 },
      { module: 'fs_yin', expiresAt: 0, quota: 5, used: 1 },
    ];
    const merged = mergeGrantLists(a, b);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ module: 'bazi', expiresAt: 2000 });
    expect(merged[1]).toEqual({ module: 'fs_yin', expiresAt: 0, quota: 15, used: 3 });
  });

  it('applyRedemption 次数码：写入 quota 轨（expiresAt=0）与台账 quota', () => {
    const store = emptyStore();
    const deviceId = 'dev-quota-0001';
    const code = generateQuotaCode(['bazi'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    const grants = store.grants[deviceId]!;
    expect(grants).toHaveLength(1);
    expect(grants[0]).toEqual({ module: 'bazi', expiresAt: 0, quota: 30, used: 0 });
    expect(store.redemptions[info.nonce].quota).toBe(30);
  });

  it('applyRedemption 时间码：不产生 quota 字段，expiresAt 为未来时刻', () => {
    const store = emptyStore();
    const deviceId = 'dev-time-0001';
    const code = generateRedeemCode(['ziwei'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    const grants = store.grants[deviceId]!;
    expect(grants[0].quota).toBeUndefined();
    expect(grants[0].expiresAt).toBeGreaterThan(Date.now());
    expect(store.redemptions[info.nonce].quota).toBeUndefined();
  });

  it('consumeModuleCount：精确模块扣次、耗尽与跨模块未命中', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-0001';
    const code = generateQuotaCode(['bazi'], 5, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(consumeModuleCount(store, deviceId, 'bazi')).toEqual({ remaining: 4, total: 5, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'bazi')).toEqual({ remaining: 3, total: 5, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'ziwei')).toEqual({ remaining: 0 });
  });

  it('consumeModuleCount：家族大包轨覆盖子模块扣次（持 fengshui 扣 fs_yang/fs_yin）', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-fam-0001';
    const code = generateQuotaCode(['fengshui'], 10, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(consumeModuleCount(store, deviceId, 'fs_yang')).toEqual({ remaining: 9, total: 10, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'fs_yin')).toEqual({ remaining: 8, total: 10, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'fs_yang')).toEqual({ remaining: 7, total: 10, target: deviceId });
  });

  it('consumeModuleCount：登录态扣账号轨（含 userId），不触碰设备轨', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 0 }];
    expect(consumeModuleCount(store, 'user-0001', 'bazi', 'user-0001')).toEqual({
      remaining: 4,
      total: 5,
      target: 'user-0001',
      userId: 'user-0001',
    });
    expect(store.grants['user-0001']).toBeUndefined();
  });

  it('claimDeviceGrants：时间轨取 max、次数轨累加，迁移后清空设备轨', () => {
    const store = emptyStore();
    store.grants['dev-migrate-0001'] = [
      { module: 'bazi', expiresAt: 1000 },
      { module: 'fs_yin', expiresAt: 0, quota: 10, used: 2 },
    ];
    store.userGrants['user-0001'] = [
      { module: 'bazi', expiresAt: 2000 },
      { module: 'fs_yin', expiresAt: 0, quota: 5, used: 1 },
    ];
    const merged = claimDeviceGrants(store, 'dev-migrate-0001', 'user-0001');
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ module: 'bazi', expiresAt: 2000 });
    expect(merged[1]).toEqual({ module: 'fs_yin', expiresAt: 0, quota: 15, used: 3 });
    expect(store.grants['dev-migrate-0001']).toBeUndefined();
  });

  it('getActiveGrants：次数轨不滤（expiresAt=0 仍返回），时间轨照滤', () => {
    const store = emptyStore();
    const now = Date.now();
    store.grants['dev-active-0001'] = [
      { module: 'bazi', expiresAt: 0, quota: 5, used: 1 },
      { module: 'ziwei', expiresAt: now - 1000 },
      { module: 'fs_yang', expiresAt: now + DAY_MS },
    ];
    const active = getActiveGrants(store, 'dev-active-0001', now);
    expect(active.map(g => g.module)).toEqual(['bazi', 'fs_yang']);
  });

  it('batchGrant：quota 参数写入次数轨', () => {
    const store = emptyStore();
    const results = batchGrant(store, ['dev-batch-0001'], ['fs_tools'], 0, 50);
    expect(results[0].grants).toEqual([{ module: 'fs_tools', expiresAt: 0, quota: 50, used: 0 }]);
  });
});
```

- [x] **Step 2: 跑测试验证失败**

Run: `npx vitest run tests/engine/license_core.test.ts`
Expected: 新 describe 内 8 条全部 FAIL（`mergeGrantLists is not defined` / `consumeModuleCount is not defined` 等；Task 2.1 的 7 条应仍 PASS）

- [x] **Step 3: 实现 data_store 双轨 + auth.ts 适配**

对 `server/data_store.ts` 做 11 处修改：

**① import 块（L22-25）整体替换**（expandModules 保留；追加 grantCoversModule / isGrantActive）：

```ts
import { atomicWriteJson, readJsonWithFallback } from './atomic_file.ts';
import type { LicenseGrant, LicenseModuleId } from './license_core.ts';
import { expandModules, grantCoversModule, isGrantActive } from './license_core.ts';
import { normalizeIdentifier } from './password_core.ts';
```

**② RedemptionRow（L40 days 行之后）加台账 quota 字段：**

```ts
  days: number;
  /** D2 次数码：总次数（时间码行无此字段） */
  quota?: number;
```

**③ LicenseStoreData（L88 userGrants 行之后）加收款单占位：**

```ts
  /** R8：userId → 模块授权列表（登录态核销/设备迁移写入） */
  userGrants: Record<string, LicenseGrant[]>;
  /** 阶段3 收款单（Task 3.2 补 PaymentOrder 类型标注） */
  payOrders?: Record<string, unknown>;
```

**④ loadStore sanitize（L128-129 之间，moduleFlags 行之前）追加：**

```ts
    payOrders: raw.payOrders && typeof raw.payOrders === 'object' ? raw.payOrders : {},
```

**⑤ mergeGrants（L155-171）改为导出版双轨**（原第四参 `now` 改为第五参；时间轨 find 加 `g.quota == null` 防误中次数轨——次数轨 expiresAt 恒 0，不判时间）：

```ts
/**
 * 对单条授权表逐模块合并（纯函数）：
 * 时间轨（quota == null）同模块未过期授权在剩余期上顺延，已过期/首次授权从当前时刻起算；
 * 次数轨（quota != null）同模块次数累加（expiresAt 恒 0，不参与时间判定）。
 * 组合码核销与批量授权共用此语义，保证与旧单模块路径行为逐字节一致。
 */
export function mergeGrants(
  grants: LicenseGrant[],
  modules: readonly LicenseModuleId[],
  days: number,
  quota?: number,
  now = Date.now(),
): LicenseGrant[] {
  const addMs = days * 24 * 3600 * 1000;
  for (const mod of modules) {
    if (quota != null) {
      const existing = grants.find(g => g.module === mod && g.quota != null);
      if (existing) existing.quota = (existing.quota ?? 0) + quota;
      else grants.push({ module: mod, expiresAt: 0, quota, used: 0 });
    } else {
      const existing = grants.find(g => g.module === mod && g.quota == null);
      if (existing) {
        existing.expiresAt = Math.max(existing.expiresAt, now) + addMs;
      } else {
        grants.push({ module: mod, expiresAt: now + addMs });
      }
    }
  }
  return grants;
}
```

**⑥ applyRedemption（L179-203）三处：info 类型加 quota、台账行写 quota、mergeGrants 透传 quota：**

```ts
export function applyRedemption(
  data: LicenseStoreData,
  deviceId: string,
  info: { modules: readonly LicenseModuleId[]; days: number; nonce: string; quota?: number },
  rawCode: string,
  userId?: string,
): LicenseGrant[] {
  ensureDevice(data, deviceId);
  const modules = [...info.modules];
  data.redemptions[info.nonce] = {
    nonce: info.nonce,
    code: rawCode,
    modules,
    module: modules[0],
    days: info.days,
    ...(info.quota != null ? { quota: info.quota } : {}),
    deviceId,
    redeemedAt: Date.now(),
    ...(userId ? { userId } : {}),
  };
  const table = userId ? data.userGrants : data.grants;
  const key = userId ?? deviceId;
  const grants = mergeGrants(table[key] ?? [], modules, info.days, info.quota);
  table[key] = grants;
  return grants;
}
```

**⑦ batchGrant（L211-235）加 quota 参数透传：**

```ts
export function batchGrant(
  data: LicenseStoreData,
  targets: readonly string[],
  modules: readonly LicenseModuleId[],
  days: number,
  quota?: number,
): Array<{ target: string; userId?: string; deviceId?: string; grants: LicenseGrant[] }> {
```

内部 L230 调用改为：

```ts
    const grants = mergeGrants(table[key] ?? [], mods, days, quota);
```

**⑧ getActiveGrants（L238-240）判定改 isGrantActive：**

```ts
/** 查询设备的活动授权（时间轨看到期、次数轨看剩余次数） */
export function getActiveGrants(data: LicenseStoreData, deviceId: string, now = Date.now()): LicenseGrant[] {
  return (data.grants[deviceId] ?? []).filter(g => isGrantActive(g, now));
}
```

**⑨ 新增 consumeModuleCount**（插在 getActiveGrants 之后、R8 账号操作分隔线之前）：

```ts
/**
 * D2 次数轨扣次（服务端权威）：对目标（设备/账号）授权表扣减一次，返回剩余/总数。
 * 家族大包覆盖判定与时间轨一致（持 fengshui 轨可扣 fs_yang 次数）；仅扣次数轨。
 * 无可用次数返回 { remaining: 0 }。调用方负责 saveStore。
 */
export function consumeModuleCount(
  data: LicenseStoreData,
  target: string,
  module: LicenseModuleId,
  userId?: string,
): { remaining: number; total: number; target: string; userId?: string } | { remaining: 0 } {
  const key = userId ?? target;
  const table = userId ? data.userGrants : data.grants;
  const list = table[key] ?? [];
  const idx = list.findIndex(
    g => g.quota != null && grantCoversModule(g.module, module) && (g.used ?? 0) < g.quota,
  );
  if (idx === -1) return { remaining: 0 };
  const g = list[idx];
  g.used = (g.used ?? 0) + 1;
  return { remaining: g.quota! - g.used, total: g.quota!, target: key, ...(userId ? { userId } : {}) };
}
```

**⑩ getActiveUserGrants（L266-268）判定改 isGrantActive：**

```ts
/** 查询账号的活动授权（时间轨看到期、次数轨看剩余次数） */
export function getActiveUserGrants(data: LicenseStoreData, userId: string, now = Date.now()): LicenseGrant[] {
  return (data.userGrants[userId] ?? []).filter(g => isGrantActive(g, now));
}
```

**⑪ claimDeviceGrants（L274-288）双轨化**（时间轨取 max、次数轨累加，同 module 双轨并存，末尾清空设备轨不变）：

```ts
/**
 * 设备授权迁移入账号（老设备用户登录后 claim）：
 * 时间轨同模块取到期时间较大者；次数轨同模块合并为一条（quota/used 各自累加）。
 * 时间制与次数制同 module 可并存两条轨；迁移后清空设备轨道防双轨重复计费。
 */
export function claimDeviceGrants(data: LicenseStoreData, deviceId: string, userId: string): LicenseGrant[] {
  const deviceGrants = data.grants[deviceId] ?? [];
  const userGrants = data.userGrants[userId] ?? [];
  for (const dg of deviceGrants) {
    if (dg.quota != null) {
      const existing = userGrants.find(g => g.module === dg.module && g.quota != null);
      if (existing) {
        existing.quota = (existing.quota ?? 0) + (dg.quota ?? 0);
        existing.used = (existing.used ?? 0) + (dg.used ?? 0);
      } else {
        userGrants.push({ ...dg });
      }
    } else {
      const existing = userGrants.find(g => g.module === dg.module && g.quota == null);
      if (existing) {
        existing.expiresAt = Math.max(existing.expiresAt, dg.expiresAt);
      } else {
        userGrants.push({ ...dg });
      }
    }
  }
  data.userGrants[userId] = userGrants;
  delete data.grants[deviceId];
  return userGrants;
}
```

对 `server/routes/auth.ts` 做 5 处适配：

**⑫ import 块（L13-19）追加 mergeGrantLists / isGrantActive：**

```ts
import {
  parseRedeemCode,
  signToken,
  verifyToken,
  LICENSE_MODULES,
  isGrantActive,
  mergeGrantLists,
  type LicenseGrant,
} from '../license_core.ts';
```

**⑬ mergedGrants（L63-72）删除手写实现，改为委托**（调用点 L119/L254 名称与语义不变）：

```ts
/** 账号授权 ∪ 设备授权（双轨合并口径统一走 license_core.mergeGrantLists） */
function mergedGrants(userGrants: LicenseGrant[], deviceGrants: LicenseGrant[]): LicenseGrant[] {
  return mergeGrantLists(userGrants, deviceGrants);
}
```

**⑭ redeem 日志与响应（L122-123）带 quota：**

```ts
  const track = info.quota != null ? `${info.quota}次` : `${info.days}天`;
  console.log(`[license] 兑换成功: device=${deviceId}${userId ? ` user=${userId}` : ''} module=${info.module} +${track}`);
  return res.json({ token, grants, redeemed: { module: info.module, days: info.days, ...(info.quota != null ? { quota: info.quota } : {}) } });
```

**⑮ register（L224-225）与 claim-device（L271-272）过滤改 isGrantActive**（两处都同时删掉不再使用的 `const now = Date.now();`）：

```ts
  const active = grants.filter(g => isGrantActive(g));
```

- [x] **Step 4: 跑测试验证通过**

Run: `npx vitest run tests/engine/license_core.test.ts`
Expected: 全部 PASS（既有用例 + Task 2.1 的 7 条 + 本次 8 条）

- [x] **Step 5: 全量类型检查**

Run: `npm run typecheck`
Expected: 无错误输出（注意：删除 register/claim-device 的 `const now` 后若残留未使用变量，tsc 会报——按 ⑮ 两行一起删即无残留）

- [x] **Step 6: 提交**

```bash
git add server/data_store.ts server/routes/auth.ts tests/engine/license_core.test.ts
git commit -m "feat(license): data_store 双轨合并与扣次——mergeGrants 双轨/consumeModuleCount/claimDeviceGrants 双轨 + auth.ts 适配"
```

---

## Task 2.3: quotaGuard 中间件——服务端权威扣次 + server.ts 挂载

规格依据：spec 4.3。目标：新建 `server/middleware/quotaGuard.ts`——与 `createAuthGuard` 同路径挂载，请求进入时校验次数轨（耗尽 403），响应成功后按 `MODULE_MOUNTS` 权威扣次并重签 JWT 写 `X-License-Token` 头；判定/扣次抽为纯函数（延续 authGuard `evaluateAuthDecision` 直测模式，不引 supertest、不落盘、不碰 env）。

**Files:**
- Create: `server/middleware/quotaGuard.ts`
- Modify: `server.ts`（import + L169 后挂载循环）
- Test: `tests/engine/quota_guard.test.ts`

- [x] **Step 1: 写失败测试（D2 次数扣减判定与扣次）**

新建 `tests/engine/quota_guard.test.ts`（全文）：

```ts
/**
 * D2 次数授权 — quotaGuard 纯函数直测
 *
 * 延续 authGuard 测试约定：不引 supertest、不触碰 process.env（env 以参数注入）、
 * 不落盘（不调 loadStore/saveStore——evaluateQuotaDecision/applyQuotaConsume 均以内存 store 注入）。
 */
import { describe, it, expect } from 'vitest';
import { signToken, generateRedeemCode, generateQuotaCode, parseRedeemCode, type LicenseGrant } from '../../server/license_core.ts';
import { evaluateQuotaDecision, applyQuotaConsume } from '../../server/middleware/quotaGuard.ts';
import { applyRedemption, ensureDevice, type LicenseStoreData } from '../../server/data_store.ts';

const SECRET = 'test-secret-for-vitest';
const DAY_MS = 24 * 3600 * 1000;

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

function tokenFor(deviceId: string, grants: LicenseGrant[]): string {
  return signToken({ deviceId, grants }, SECRET);
}

describe('quotaGuard: evaluateQuotaDecision', () => {
  it('无 Authorization 头 / 非法令牌 → 放行', () => {
    const store = emptyStore();
    expect(evaluateQuotaDecision('bazi', undefined, store, SECRET)).toEqual({ ok: true });
    expect(evaluateQuotaDecision('bazi', 'Bearer not-a-token', store, SECRET)).toEqual({ ok: true });
  });

  it('时间轨会话（无次数轨）→ 放行', () => {
    const store = emptyStore();
    const token = tokenFor('dev-time-0001', [{ module: 'bazi', expiresAt: Date.now() + DAY_MS }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({ ok: true });
  });

  it('次数轨剩余 > 0 → 放行', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'bazi', expiresAt: 0, quota: 5, used: 2 }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({ ok: true });
  });

  it('次数轨全部耗尽 → 403（quotaExhausted）', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'bazi', expiresAt: 0, quota: 5, used: 5 }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });

  it('家族大包轨覆盖：持 fengshui 次数轨被 fs_yang 查询命中', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'fengshui', expiresAt: 0, quota: 5, used: 5 }]);
    expect(evaluateQuotaDecision('fs_yang', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });

  it('登录态：次数轨在账号轨判定', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 5 }];
    const token = signToken({ deviceId: 'dev-login-0001', userId: 'user-0001', grants: [] }, SECRET);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });
});

describe('quotaGuard: applyQuotaConsume', () => {
  it('次数轨逐次扣减：扣成功 true，耗尽后 false', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-0001';
    const code = generateQuotaCode(['bazi'], 3, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(store.grants[deviceId]![0].used).toBe(1);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(store.grants[deviceId]![0].used).toBe(3);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(false);
  });

  it('时间轨会话 → 返回 false（不扣不重签）', () => {
    const store = emptyStore();
    const deviceId = 'dev-time-0001';
    const code = generateRedeemCode(['ziwei'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(applyQuotaConsume(store, deviceId, 'ziwei')).toBe(false);
    expect(store.grants[deviceId]![0].used).toBeUndefined();
  });

  it('登录态扣账号轨', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 0 }];
    expect(applyQuotaConsume(store, 'user-0001', 'bazi', 'user-0001')).toBe(true);
    expect(store.userGrants['user-0001']![0].used).toBe(1);
  });
});
```

- [x] **Step 2: 跑测试验证失败**

Run: `npx vitest run tests/engine/quota_guard.test.ts`
Expected: 全部 FAIL（`evaluateQuotaDecision is not defined` / `applyQuotaConsume is not defined`）

- [x] **Step 3: 实现 quotaGuard.ts + server.ts 挂载**

**① 新建 `server/middleware/quotaGuard.ts`（全文）：**

```ts
/**
 * D2 按次数授权——服务端权威扣次中间件
 *
 * 与 createAuthGuard 同路径挂载（鉴权之后）：
 *  - 请求进入：verifyToken 失败放行；目标含次数轨且全部耗尽 → 403（quotaExhausted）；
 *  - 响应成功（statusCode < 400）后经 consumeModuleCount 扣 1 次并持久化；
 *  - 仅「次数轨扣减成功」才重签 JWT 写 X-License-Token 头（前端续期本地缓存）；
 *  - 时间轨会话/无次数轨：applyQuotaConsume 返回 false → 不扣不重签。
 *
 * 实现说明：扣次与回写须在响应体发送前完成——res.end 包装内先 setHeader 再 super.end()，
 * 避免 res.on('finish') 后 setHeader 抛 ERR_HTTP_HEADERS_SENT。
 * 判定/扣次抽为纯函数（测试不引 supertest、不落盘，直测纯函数）。
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { verifyToken, signToken, grantCoversModule, type LicenseModuleId } from '../license_core.ts';
import {
  loadStore, saveStore, getActiveGrants, getActiveUserGrants, consumeModuleCount,
  type LicenseStoreData,
} from '../data_store.ts';
import { jwtSecret } from './authGuard.ts';

export interface QuotaDecision {
  ok: boolean;
  status?: 403;
  error?: string;
  quotaExhausted?: boolean;
}

/**
 * 纯函数判定：令牌无效/无令牌放行；目标含次数轨且全部耗尽 → 403；其余放行。
 * store 为外部注入（测试传内存对象），secret 为 JWT 密钥。
 */
export function evaluateQuotaDecision(
  moduleId: LicenseModuleId,
  authHeader: string | undefined,
  store: LicenseStoreData,
  secret: string,
): QuotaDecision {
  if (!authHeader?.startsWith('Bearer ')) return { ok: true };
  const payload = verifyToken(authHeader.slice(7), secret);
  if (!payload) return { ok: true };
  const target = payload.userId ?? payload.deviceId;
  if (!target) return { ok: true };
  const table = payload.userId ? store.userGrants : store.grants;
  const list = table[target] ?? [];
  const quotaTracks = list.filter(g => g.quota != null && grantCoversModule(g.module, moduleId));
  if (quotaTracks.length > 0 && quotaTracks.every(g => (g.used ?? 0) >= g.quota!)) {
    return { ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true };
  }
  return { ok: true };
}

/** 纯函数扣次：次数轨扣减成功返回 true（需重签令牌）；无次数轨/已耗尽返回 false */
export function applyQuotaConsume(
  store: LicenseStoreData,
  target: string,
  moduleId: LicenseModuleId,
  userId?: string,
): boolean {
  const result = consumeModuleCount(store, target, moduleId, userId);
  return 'total' in result;
}

/** Express 中间件工厂：consumeQuota('bazi') 挂 /api/analyze/bazi（须在 createAuthGuard 之后注册） */
export function consumeQuota(moduleId: LicenseModuleId): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const decision = evaluateQuotaDecision(moduleId, req.headers.authorization, loadStore(), jwtSecret());
    if (!decision.ok) {
      return res.status(decision.status!).json({
        error: decision.error, quotaExhausted: decision.quotaExhausted, module: moduleId,
      });
    }
    const header = req.headers.authorization;
    const payload = header?.startsWith('Bearer ') ? verifyToken(header.slice(7), jwtSecret()) : null;
    if (!payload) return next();
    const target = payload.userId ?? payload.deviceId ?? '';

    // 响应成功扣次：end 包装内先写头再 super.end（finish 后 setHeader 会抛 ERR_HTTP_HEADERS_SENT）
    const superEnd = res.end.bind(res) as (chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => Response;
    res.end = ((chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => {
      try {
        if (res.statusCode < 400) {
          const fresh = loadStore();
          const consumed = applyQuotaConsume(fresh, target, moduleId, payload.userId ?? undefined);
          if (consumed) {
            saveStore(fresh);
            const grants = payload.userId
              ? getActiveUserGrants(fresh, payload.userId)
              : getActiveGrants(fresh, payload.deviceId);
            const token = signToken(
              { deviceId: payload.deviceId, grants, ...(payload.userId ? { userId: payload.userId } : {}) },
              jwtSecret(),
            );
            res.setHeader('X-License-Token', token);
          }
        }
      } catch (err) {
        // 扣次失败不阻断业务响应（下次请求 pre-check 仍按服务端剩余次数拦截）
        console.warn(`[quota] 扣次失败 module=${moduleId} target=${target}`, err);
      }
      return superEnd(chunk, encoding, cb);
    }) as Response['end'];
    return next();
  };
}
```

**② `server.ts` 三处修改：**

import 块（L42 后加一行、L45 扩展）：

```ts
import { createAuthGuard, isEnforceEnabled, isUserEnforceEnabled, jwtSecret } from "./server/middleware/authGuard.ts";
import { consumeQuota } from "./server/middleware/quotaGuard.ts";
```

```ts
import { verifyToken, MODULE_MOUNTS, type LicenseModuleId } from "./server/license_core.ts";
```

挂载（L169 `app.use("/api/fengshui", createAuthGuard(["fs_yang", "fs_yin", "fs_tools"]));` 之后、L170 `if (isEnforceEnabled() ...)` 警告之前插入）：

```ts
// D2 次数授权：与模块鉴权同路径注册（鉴权之后按模块扣减）。
// 家族键 mingli/fengshui 跳过（聚合路径由子模块路径扣次覆盖，避免双扣）；
// 聚合守卫路径（/api/analyze、/api/calculate、/api/fengshui）不含在 MODULE_MOUNTS 内，天然不挂。
for (const [moduleId, paths] of Object.entries(MODULE_MOUNTS)) {
  if (moduleId === 'mingli' || moduleId === 'fengshui') continue;
  for (const p of paths) {
    app.use(p, consumeQuota(moduleId as LicenseModuleId));
  }
}
```

- [x] **Step 4: 跑测试验证通过**

Run: `npx vitest run tests/engine/quota_guard.test.ts`
Expected: 全部 PASS（9 条；同时 `npx vitest run tests/engine/license_core.test.ts` 应仍全绿）

- [x] **Step 5: 全量类型检查**

Run: `npm run typecheck`
Expected: 无错误输出（server.ts 的 MODULE_MOUNTS/LicenseModuleId import 若与既有 import 冲突会在此暴露）

- [x] **Step 6: 提交**

```bash
git add server/middleware/quotaGuard.ts server.ts tests/engine/quota_guard.test.ts
git commit -m "feat(license): quotaGuard 次数扣减中间件——evaluateQuotaDecision/applyQuotaConsume + server.ts 按 MODULE_MOUNTS 挂载"
```

### Task 2.4: 前端双轨展示与本地扣次缓存

**规格依据：** spec 4.4（D5 扣次同步）+ 设计决策 D2/D5

**Files:**
- Create: `src/utils/licenseDualTrack.ts`（双轨判定 + 本地缓存纯逻辑，node 直测）
- Modify: `src/stores/licenseStore.ts`（LicenseGrant 双轨字段、hasModule 双轨判定、applyRemoteToken/bumpLocalQuotaForModule action、各 grants set 点缓存同步、导出 findQuotaGrant）
- Modify: `src/services/analysis_gateway.ts`（postJson 捕获 X-License-Token、403 quotaExhausted 映射、本地兜底 bump 映射）
- Modify: `src/components/panels/ModuleGate.tsx`（锁定卡剩余次数提示 + grants 列表双轨展示）
- Modify: `src/components/panels/AccountPanel.tsx`（L94 双轨过滤 + L137 双轨展示）
- Test: `tests/utils/license_dual_track.test.ts`

**背景（为什么抽 utils）：** 项目 vitest 环境为 `node`（无 jsdom，见 vitest.config.ts），组件不可直测，故双轨判定/缓存逻辑抽为纯函数 `src/utils/licenseDualTrack.ts` 供 node 直测（沿用 tests/utils/webgl_detect.test.ts 注入 mock 全局的惯例）。licenseStore 不能 import server 的 license_core.ts（依赖 node:crypto，前端不可用），故判定语义在前端复制一份。

**本地扣次缓存语义（D5）：** localStorage key `xmsy_local_quota_<deviceId>` → `{ [module]: { used, quota, ts } }`。服务端 quotaGuard 扣次后重签 JWT 写响应头 `X-License-Token`（头先于 body 到达，联网时权威同步必然成功）；响应头缺失（代理剥离等极端场景）时本地 `bumpLocalQuota` 兜底 used+1——仅单模块链路（/api/fengshui/yang、/api/fengshui/yin）可确定命中模块；/api/calculate 聚合端点跳过兜底（依赖服务端头）。

- [x] **Step 1: 写失败测试** — Create `tests/utils/license_dual_track.test.ts`

```ts
/**
 * D5 次数授权双轨 — 双轨判定与本地扣次缓存纯逻辑（node 直测）
 * 断言：双轨激活判定、缓存 key/读写往返、损坏丢弃、grants 权威重建、本地 bump 兜底。
 * 注：项目测试环境为 node（无 jsdom），按 webgl_detect.test 惯例注入 mock localStorage。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isGrantActive,
  quotaCacheKey,
  readQuotaCache,
  writeQuotaCache,
  syncQuotaCache,
  bumpLocalQuota,
  type QuotaCache,
} from '../../src/utils/licenseDualTrack';

/** 构造假 localStorage（仅实现本模块用到的三个方法） */
function installFakeStorage(): {
  getItem: (k: string) => string | null;
  setItem: (k: string, v: string) => void;
  removeItem: (k: string) => void;
  store: Map<string, string>;
} {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  (globalThis as any).localStorage = storage;
  return { ...storage, store };
}

describe('isGrantActive（D2 双轨激活判定）', () => {
  const NOW = 1_752_000_000_000;

  it('时间轨：未过期 → true', () => {
    expect(isGrantActive({ expiresAt: NOW + 86_400_000 }, NOW)).toBe(true);
  });

  it('时间轨：已过期 → false', () => {
    expect(isGrantActive({ expiresAt: NOW - 1 }, NOW)).toBe(false);
  });

  it('次数轨：剩余 > 0 → true（expiresAt 为 0 不参与时间判定）', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 10, used: 3 }, NOW)).toBe(true);
  });

  it('次数轨：次数耗尽（used === quota）→ false', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 10, used: 10 }, NOW)).toBe(false);
  });

  it('次数轨：used 缺省按 0 计（新发次数码未使用）', () => {
    expect(isGrantActive({ expiresAt: 0, quota: 5 }, NOW)).toBe(true);
  });

  it('双轨并存：时间未到期或次数未用完任一有效（D2）', () => {
    expect(isGrantActive({ expiresAt: NOW + 1000, quota: 1, used: 1 }, NOW)).toBe(true);
    expect(isGrantActive({ expiresAt: NOW - 1, quota: 3, used: 1 }, NOW)).toBe(true);
  });
});

describe('quotaCacheKey / read / write（xmsy_local_quota_<deviceId>）', () => {
  const DEVICE = 'device-abc-123';
  const origStorage = (globalThis as any).localStorage;

  beforeEach(() => {
    installFakeStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (origStorage === undefined) delete (globalThis as any).localStorage;
    else (globalThis as any).localStorage = origStorage;
  });

  it('key 命名：xmsy_local_quota_<deviceId>', () => {
    expect(quotaCacheKey(DEVICE)).toBe(`xmsy_local_quota_${DEVICE}`);
  });

  it('读写往返：写后读回同构', () => {
    const cache: QuotaCache = { bazi: { used: 2, quota: 10, ts: 1_752_000_000_000 } };
    writeQuotaCache(DEVICE, cache, (globalThis as any).localStorage);
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual(cache);
  });

  it('无 storage（node 原生无 localStorage）→ read 返回空、write 静默 no-op', () => {
    delete (globalThis as any).localStorage;
    expect(readQuotaCache(DEVICE, null)).toEqual({});
    expect(() => writeQuotaCache(DEVICE, { bazi: { used: 1, quota: 5, ts: 1 } }, null)).not.toThrow();
  });

  it('损坏 JSON → 返回空（静默丢弃）', () => {
    (globalThis as any).localStorage.setItem(quotaCacheKey(DEVICE), '{not-json');
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual({});
  });

  it('结构非法（缺 used/quota 数字）→ 该条丢弃', () => {
    (globalThis as any).localStorage.setItem(
      quotaCacheKey(DEVICE),
      JSON.stringify({ bazi: { used: 'x', quota: 10 }, ziwei: { used: 1, quota: 5, ts: 9 } }),
    );
    expect(readQuotaCache(DEVICE, (globalThis as any).localStorage)).toEqual({
      ziwei: { used: 1, quota: 5, ts: 9 },
    });
  });
});

describe('syncQuotaCache（服务端权威重建）', () => {
  afterEach(() => {
    delete (globalThis as any).localStorage;
  });

  it('从 grants 次数轨重建：时间轨跳过、旧缓存被覆盖、ts 刷新', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 9, quota: 10, ts: 111 } }, (globalThis as any).localStorage);
    syncQuotaCache(
      [
        { module: 'bazi', expiresAt: 0, quota: 10, used: 2 },
        { module: 'ziwei', expiresAt: 1_752_000_000_000 },
      ],
      'dev1',
      (globalThis as any).localStorage,
    );
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({
      bazi: { used: 2, quota: 10, ts: expect.any(Number) },
    });
  });

  it('grants 无次数轨 → 清空缓存', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 1, quota: 5, ts: 1 } }, (globalThis as any).localStorage);
    syncQuotaCache([{ module: 'bazi', expiresAt: 1_752_000_000_000 }], 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({});
  });
});

describe('bumpLocalQuota（核心 API 成功后本地兜底 used+1）', () => {
  const FAMILY: Record<string, readonly string[]> = { fengshui: ['fs_yang', 'fs_yin', 'fs_tools'] };

  afterEach(() => {
    delete (globalThis as any).localStorage;
  });

  it('缓存存在该模块次数轨记录 → used+1 且更新 ts', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 3, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).bazi).toMatchObject({ used: 4, quota: 10 });
  });

  it('家族轨覆盖：请求 fs_yang 命中 fengshui 轨（缓存键为授权轨模块名）', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { fengshui: { used: 3, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('fs_yang', 'dev1', (globalThis as any).localStorage, FAMILY);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).fengshui).toMatchObject({ used: 4 });
  });

  it('多轨并存只扣第一个可用（与服务端 consumeModuleCount findIndex 一致）', () => {
    installFakeStorage();
    writeQuotaCache(
      'dev1',
      { fengshui: { used: 5, quota: 10, ts: 100 }, fs_yang: { used: 1, quota: 5, ts: 100 } },
      (globalThis as any).localStorage,
    );
    bumpLocalQuota('fs_yang', 'dev1', (globalThis as any).localStorage, FAMILY);
    const cache = readQuotaCache('dev1', (globalThis as any).localStorage);
    expect(cache.fengshui.used).toBe(6);
    expect(cache.fs_yang.used).toBe(1);
  });

  it('缓存无覆盖记录 → no-op', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { ziwei: { used: 1, quota: 5, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage)).toEqual({
      ziwei: { used: 1, quota: 5, ts: 100 },
    });
  });

  it('次数已耗尽 → 不再上溢（保持 used === quota）', () => {
    installFakeStorage();
    writeQuotaCache('dev1', { bazi: { used: 10, quota: 10, ts: 100 } }, (globalThis as any).localStorage);
    bumpLocalQuota('bazi', 'dev1', (globalThis as any).localStorage);
    expect(readQuotaCache('dev1', (globalThis as any).localStorage).bazi).toMatchObject({ used: 10 });
  });
});
```

- [x] **Step 2: 跑测试验证失败**

Run: `npx vitest run tests/utils/license_dual_track.test.ts`
Expected: FAIL——`Cannot find module '../../src/utils/licenseDualTrack'`（模块尚不存在）

- [x] **Step 3: 实现纯逻辑** — Create `src/utils/licenseDualTrack.ts`

```ts
/**
 * D5 次数授权双轨 — 前端纯逻辑（node 直测）
 *
 * 双轨语义（与 server/license_core.ts isGrantActive 对齐；前端不可 import 服务端
 * license_core：其依赖 node:crypto）：
 *   时间轨：expiresAt 未到期即有效（quota == null）；
 *   次数轨：expiresAt 固定为 0（不参与时间判定），used < quota 即有效。
 *
 * 本地扣次缓存（离线兜底，服务端权威）：localStorage key
 *   `xmsy_local_quota_<deviceId>` → { [module]: { used, quota, ts } }
 *   每次核心 API 响应头 X-License-Token 到达即 syncQuotaCache 重建（权威）；
 *   响应头缺失（代理剥离/异常）时 bumpLocalQuota 本地 used+1 兜底展示。
 */

export interface QuotaCacheEntry {
  /** 已用次数 */
  used: number;
  /** 总次数 */
  quota: number;
  /** 更新时间（epoch ms） */
  ts: number;
}

export type QuotaCache = Record<string, QuotaCacheEntry>;

/** 单条授权双轨激活判定（时间未到期 OR 次数未用完） */
export function isGrantActive(
  g: { expiresAt: number; quota?: number; used?: number },
  now = Date.now(),
): boolean {
  if (g.quota == null) return g.expiresAt > now;
  return (g.used ?? 0) < g.quota;
}

/** 本地扣次缓存 key：xmsy_local_quota_<deviceId> */
export function quotaCacheKey(deviceId: string): string {
  return `xmsy_local_quota_${deviceId}`;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 读取缓存（损坏/不可用一律返回空，静默降级） */
export function readQuotaCache(deviceId: string, storage: Storage | null = defaultStorage()): QuotaCache {
  try {
    if (!storage) return {};
    const raw = storage.getItem(quotaCacheKey(deviceId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: QuotaCache = {};
    for (const [module, v] of Object.entries(parsed)) {
      const e = v as QuotaCacheEntry;
      if (typeof e?.used === 'number' && typeof e?.quota === 'number' && typeof e?.ts === 'number') {
        out[module] = e;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 写入缓存（storage 不可用时静默 no-op） */
export function writeQuotaCache(deviceId: string, cache: QuotaCache, storage: Storage | null = defaultStorage()): void {
  try {
    storage?.setItem(quotaCacheKey(deviceId), JSON.stringify(cache));
  } catch {
    // 静默降级为纯内存
  }
}

/**
 * 服务端权威同步：从 grants 次数轨重建缓存（时间轨跳过；旧值整体覆盖）。
 * 在 token/grants 每次更新处调用（session/redeem/register/login/claim/响应头同步）。
 */
export function syncQuotaCache(
  grants: ReadonlyArray<{ module: string; quota?: number; used?: number }>,
  deviceId: string,
  storage: Storage | null = defaultStorage(),
): void {
  const cache: QuotaCache = {};
  const now = Date.now();
  for (const g of grants) {
    if (g.quota == null) continue;
    cache[g.module] = { used: g.used ?? 0, quota: g.quota, ts: now };
  }
  writeQuotaCache(deviceId, cache, storage);
}

/**
 * 本地兜底：核心 API 成功后 used+1（仅缓存有覆盖该请求模块的次数轨时；无记录/已耗尽 no-op）。
 * family 可选（licenseStore 传 MODULE_FAMILY）：家族授权轨（如 fengshui）覆盖子模块请求（如 fs_yang）。
 * 与服务端 consumeModuleCount 一致：只扣第一个可用轨（break），不双扣。
 */
export function bumpLocalQuota(
  module: string,
  deviceId: string,
  storage: Storage | null = defaultStorage(),
  family?: Record<string, readonly string[]>,
): void {
  const cache = readQuotaCache(deviceId, storage);
  for (const [grantModule, e] of Object.entries(cache)) {
    if (e.used >= e.quota) continue;
    const covers = grantModule === module || (family && family[grantModule]?.includes(module));
    if (!covers) continue;
    cache[grantModule] = { ...e, used: e.used + 1, ts: Date.now() };
    break;
  }
  writeQuotaCache(deviceId, cache, storage);
}
```

- [x] **Step 4: 跑测试验证通过**

Run: `npx vitest run tests/utils/license_dual_track.test.ts`
Expected: 全部 PASS（17 条）

- [x] **Step 5: licenseStore 双轨适配** — Modify `src/stores/licenseStore.ts`（9 处，行号按当前文件）

5a. L12 import 块追加：

```ts
import { create } from 'zustand';
import { isGrantActive, syncQuotaCache, bumpLocalQuota } from '../utils/licenseDualTrack.ts';
```

5b. LicenseGrant 接口（L14-18）补双轨字段：

```ts
export interface LicenseGrant {
  module: string;
  /** 授权到期时刻（epoch ms）；次数轨固定为 0（不参与时间判定） */
  expiresAt: number;
  /** D2 次数轨：总次数（时间码授权无此字段） */
  quota?: number;
  /** D2 次数轨：已用次数（时间码授权无此字段） */
  used?: number;
}
```

5c. LicenseState 接口（L108 `hasModule: ...` 之后）加两个 action：

```ts
  hasModule: (module: string) => boolean;
  /** D5 响应头同步：X-License-Token 覆盖本地令牌与授权（服务端权威） */
  applyRemoteToken: (token: string) => void;
  /** D5 本地兜底：核心 API 成功后缓存 used+1（仅响应头缺失时调用） */
  bumpLocalQuotaForModule: (module: string) => void;
```

5d. init 恢复登录态分支（L172 `set({ enforce: true, grants: payload.grants ?? [], initializing: false });` 之后）加缓存同步：

```ts
          set({ enforce: true, grants: payload.grants ?? [], initializing: false });
          syncQuotaCache(payload.grants ?? [], get().deviceId);
          return;
```

5e. init 设备会话分支（L187 `set({ enforce: true, token: session.token, grants: session.grants ?? [], initializing: false });` 之后）加缓存同步：

```ts
        set({ enforce: true, token: session.token, grants: session.grants ?? [], initializing: false });
        syncQuotaCache(session.grants ?? [], get().deviceId);
```

5f. 各 grants set 点追加缓存同步（redeem L214 / register L232 / login L265 / claim L276 / logout 后 session L301 共 5 处，均为 `set({ ... grants: X.grants ?? [] })` 之后加一行 `syncQuotaCache(X.grants ?? [], get().deviceId);`）；logout 清空（L289）加清缓存：

```ts
  logout: () => {
    writeStorage(TOKEN_KEY, '');
    writeStorage(USER_KEY, '');
    set({ user: null, token: null, grants: [] });
    syncQuotaCache([], get().deviceId);
```

5g. hasModule 双轨判定（L308-313）：

```ts
  hasModule: (module: string) => {
    const { enforce, grants } = get();
    if (enforce !== true) return true; // 未开启或未探测完成 → 不阻塞
    const now = Date.now();
    return grants.some(g => grantCoversModule(g.module, module) && isGrantActive(g, now));
  },
```

5h. 新增两个 action 实现（hasModule 之后、isModuleDisabled 之前）：

```ts
  applyRemoteToken: (token: string) => {
    const payload = decodeTokenPayload(token);
    if (!payload) return; // 结构非法不覆盖（权威同步以合法令牌为准）
    writeStorage(TOKEN_KEY, token);
    const grants = payload.grants ?? [];
    set({ token, grants });
    syncQuotaCache(grants, get().deviceId);
  },

  bumpLocalQuotaForModule: (module: string) => {
    bumpLocalQuota(module, get().deviceId, undefined, MODULE_FAMILY);
  },
```

5i. 文件尾部（`}));` 之后）导出展示辅助：

```ts
/** D5 展示辅助：命中模块的次数轨授权（无则 null；时间轨不返回） */
export function findQuotaGrant(grants: LicenseGrant[], module: string): LicenseGrant | null {
  return grants.find(g => g.quota != null && grantCoversModule(g.module, module)) ?? null;
}
```

- [x] **Step 6: analysis_gateway 响应头捕获** — Modify `src/services/analysis_gateway.ts`（3 处）

6a. `shouldUseRemoteAnalysis`（L24）之后加兜底映射：

```ts
/** D5 本地兜底扣次映射：仅单模块链路可确定命中模块；/api/calculate 聚合端点跳过（依赖服务端响应头） */
const URL_TO_MODULE: Record<string, string> = {
  '/api/fengshui/yang': 'fs_yang',
  '/api/fengshui/yin': 'fs_yin',
};
```

6b. parseApiError 403 分支（L44-46）补 quotaExhausted 映射：

```ts
  if (res.status === 403) {
    return new Error(
      data?.quotaExhausted
        ? '次数已用完，请购买新的次数码'
        : serverError || '未持有该模块授权，请前往「账户」页兑换激活',
    );
  }
```

6c. postJson（L61 `if (!res.ok) throw await parseApiError(res, fallback);` 之后）捕获响应头：

```ts
  if (!res.ok) throw await parseApiError(res, fallback);
  // D5 扣次同步：quotaGuard 重签令牌随响应头返回（头先于 body 到达）→ 权威同步覆盖本地
  const xToken = res.headers.get('X-License-Token');
  if (xToken) {
    useLicenseStore.getState().applyRemoteToken(xToken);
  } else {
    // 响应头缺失（代理剥离等）：本地兜底 used+1（仅单模块链路；聚合端点跳过）
    const m = URL_TO_MODULE[url];
    if (m) useLicenseStore.getState().bumpLocalQuotaForModule(m);
  }
  return (await res.json()) as T;
```

- [x] **Step 7: ModuleGate + AccountPanel 双轨展示**

7a. Modify `src/components/panels/ModuleGate.tsx`（4 处）：

import（L13）扩展：

```ts
import { useLicenseStore, findQuotaGrant } from '../../stores/licenseStore.ts';
```

组件内计算（L44-45 `const label = ...` 之后）加次数轨查询：

```ts
  const modules = Array.isArray(module) ? module : [module];
  const label = modules.map(m => MODULE_LABELS[m] ?? m).join(' / ');
  // D5 双轨展示：命中模块的次数轨授权（锁定卡剩余次数提示用；时间轨不返回）
  const quotaGrant = modules.map(m => findQuotaGrant(grants, m)).find(Boolean) ?? null;
  const remaining = quotaGrant ? quotaGrant.quota! - (quotaGrant.used ?? 0) : 0;
```

锁定卡标题（L107 `「{label}」模块需要激活` 之后）加剩余次数提示：

```tsx
        <div className="flex items-center gap-2 text-amber-400">
          <Lock className="w-5 h-5" />
          <h2 className="text-base font-bold">「{label}」模块需要激活</h2>
        </div>
        {quotaGrant && (
          <p className="text-[11px] text-amber-300/90">
            本模块为次数授权，剩余 {remaining} 次
            {remaining <= 0 && '，次数已用完，请购买新的次数码'}
          </p>
        )}
```

grants 列表（L144-149）双轨展示（次数轨显示剩余次数而非"至 1970-01-01"）：

```tsx
        {grants.length > 0 && (
          <div className="text-[10px] text-slate-500 space-y-0.5">
            <div>当前设备已激活：</div>
            {grants.map(g => (
              <div key={g.module}>
                {MODULE_LABELS[g.module] ?? g.module}
                {g.quota != null
                  ? `（剩余 ${g.quota - (g.used ?? 0)} 次）`
                  : `（至 ${new Date(g.expiresAt).toLocaleDateString()}）`}
              </div>
            ))}
          </div>
        )}
```

7b. Modify `src/components/panels/AccountPanel.tsx`（3 处）：

import（L14 `import { MODULE_LABELS } from './ModuleGate.tsx';` 之后）追加：

```ts
import { isGrantActive } from '../../utils/licenseDualTrack.ts';
```

授权过滤（L93-94）改双轨（原 `grants.filter(g => g.expiresAt > now)` 会滤掉次数轨——其 expiresAt 恒为 0）：

```ts
  const now = Date.now();
  const activeGrants = grants.filter(g => isGrantActive(g, now));
```

授权展示（L137）双轨：

```tsx
                      <span className="text-slate-500">
                        {g.quota != null
                          ? `剩余 ${g.quota - (g.used ?? 0)} 次`
                          : `至 ${new Date(g.expiresAt).toLocaleDateString()}`}
                      </span>
```

- [x] **Step 8: 全量类型检查 + lint + 回归**

Run: `npm run typecheck`
Expected: 无错误输出（findQuotaGrant 导出、applyRemoteToken/bumpLocalQuotaForModule action 类型、utils import 路径均在此校验）

Run: `npx eslint src/stores/licenseStore.ts src/services/analysis_gateway.ts src/components/panels/ModuleGate.tsx src/components/panels/AccountPanel.tsx src/utils/licenseDualTrack.ts`
Expected: 无错误输出

Run: `npx vitest run tests/utils/license_dual_track.test.ts tests/engine/license_core.test.ts tests/engine/quota_guard.test.ts`
Expected: 全部 PASS（17 + license_core 全绿 + quota_guard 9 条）

- [x] **Step 9: 提交**

```bash
git add src/utils/licenseDualTrack.ts src/stores/licenseStore.ts src/services/analysis_gateway.ts src/components/panels/ModuleGate.tsx src/components/panels/AccountPanel.tsx tests/utils/license_dual_track.test.ts
git commit -m "feat(license): 前端双轨展示与本地扣次缓存——licenseDualTrack 纯逻辑/hasModule 双轨/响应头 X-License-Token 同步/ModuleGate+AccountPanel 双轨展示"
```

---

## Task 2.5: admin 发码支持次数档 + CodesTab 类型切换

规格依据：spec 4.5（`generate-codes` 入参扩展 `{ module, days?, quota?, count }`——days 与 quota 二选一、两者都空默认 30D、quota 范围 1-100000、count ≤ 1000 现状保持；CodesTab 发码表单类型切换「时间码（默认 30 天）/次数码（10/50/100/自定义）」+ 台账「类型」列 D/N 标签）。目标：后台发码双轨——`generateCodes` 增加 quota 参数复用 Task 2.1 的 `batchGenerateQuotaCodes` 生成次数码（时间码路径逐字节不变），端点解析 quota 并写双轨审计文案；CodesTab 提供时间/次数类型切换、doGenerate 按类型发参、台账新增「类型」列与「期限」列（天数/次数统一展示）。

**Files:**
- Modify: `server/routes/admin.ts:36-40`（import 加 batchGenerateQuotaCodes）
- Modify: `server/routes/admin.ts:289-302`（generateCodes 加 quota 参数 + 双轨分支）
- Modify: `server/routes/admin.ts:444`（API 清单描述更新）
- Modify: `server/routes/admin.ts:775-786`（端点解析 quota + 双轨审计）
- Modify: `src/components/admin/shared.ts:65-74`（RedemptionRow 加 quota 字段）
- Modify: `src/components/admin/CodesTab.tsx`（类型切换 + doGenerate body + 台账类型列）
- Test: `tests/server/admin.test.ts:438-465`（「兑换码生成」describe 追加次数码用例）

- [x] **Step 1: 写失败测试**（在 tests/server/admin.test.ts L465 现有 it 的 `});` 之后、L466 describe 的 `});` 之前，追加两个 it）

```ts
  it('次数码：quota 入参生成 N 码并验签（days 同时传入被忽略）；quota 边界 → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/generate-codes`, {
            method: 'POST',
            headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const ok = await post({ module: 'fs_yang', quota: 100, days: 30, count: 5 });
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.codes.length).toBe(5);
        expect(body.quota).toBe(100);
        expect(body.days).toBeUndefined(); // 次数码响应不带 days
        for (const code of body.codes) {
          const info = parseRedeemCode(code, SECRET);
          expect(info).not.toBeNull();
          expect(info!.module).toBe('fs_yang');
          expect(info!.quota).toBe(100);
          expect(info!.days).toBe(0); // 次数码 days=0（spec 4.1 RedeemInfo）
        }
        const zero = await post({ module: 'fs_yang', quota: 0, count: 1 });
        expect(zero.status).toBe(400);
        const over = await post({ module: 'fs_yang', quota: 100001, count: 1 });
        expect(over.status).toBe(400);
      }),
    );
  });

  it('时间码缺省天数（days 与 quota 都未传）→ 默认 30D', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/generate-codes`, {
            method: 'POST',
            headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const ok = await post({ module: 'fs_yang', count: 2 });
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.days).toBe(30);
        expect(body.quota).toBeUndefined();
        const info = parseRedeemCode(body.codes[0], SECRET);
        expect(info).not.toBeNull();
        expect(info!.days).toBe(30);
        expect(info!.quota).toBeUndefined();
      }),
    );
  });
```

- [x] **Step 2: 跑测试验证失败**

Run: `npx vitest run tests/server/admin.test.ts`
Expected: 两个新用例 FAIL——
- 「次数码」用例：现有 `generateCodes` 签名无 quota 参数（第 4 参被忽略）→ 走时间码路径生成 D 码，`expect(body.quota).toBe(100)` 得 undefined 失败；quota 0/100001 也被当作时间码请求返回 200（`expect(zero.status).toBe(400)` 失败）
- 「缺省天数」用例：days=NaN 触发现有 400「天数需为 1-3650 的整数」（`expect(ok.status).toBe(200)` 失败）
- 现有「生成成功且可验签」用例仍 PASS（不受影响）

- [x] **Step 3: admin.ts 四处实现**

**③a import 块（L36-40）加 batchGenerateQuotaCodes：**

```ts
import {
  isLicenseModule, LICENSE_MODULES, MODULE_FAMILY, MODULE_LABELS, MODULE_MOUNTS,
  batchGenerateRedeemCodes, batchGenerateQuotaCodes, expandModules,
  type LicenseGrant, type LicenseModuleId,
} from '../license_core.ts';
```

**③b generateCodes（L289-302 整函数替换；时间码路径语义不变，仅 days 缺省改为默认 30D）：**

```ts
/** 批量生成兑换码（复用 license_core，上限 1000 与 CLI 一致；兑换码不入库，核销时才入库；组合码一码多模块）
 *  D2 双轨：quota 已传（非 undefined）→ 次数码（days 忽略）；否则时间码——days 缺省默认 30D，显式非法（≤0/非整数/>3650）→ 400 */
export function generateCodes(modules: readonly string[], days: number, count: number, quota?: number): AdminResult {
  const expanded = normalizeModuleArgs(modules);
  if (!expanded) {
    return { ok: false, status: 400, error: `模块非法（模块: ${LICENSE_MODULES.join(' | ')}）` };
  }
  if (!Number.isInteger(count) || count <= 0 || count > 1000) {
    return { ok: false, status: 400, error: '数量需为 1-1000 的整数' };
  }
  // D2 次数码分支：quota 已传即视为次数码请求（days 一并忽略）
  if (quota !== undefined) {
    if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) {
      return { ok: false, status: 400, error: '次数需为 1-100000 的整数' };
    }
    const codes = batchGenerateQuotaCodes(expanded, quota, count, jwtSecret());
    return { ok: true, status: 200, data: { modules: expanded, quota, count: codes.length, codes } };
  }
  // 时间码分支：缺省（NaN，即 body 未传 days）默认 30D；显式非法 → 400
  if (Number.isNaN(days)) days = 30;
  if (!Number.isInteger(days) || days <= 0 || days > 3650) {
    return { ok: false, status: 400, error: '天数需为 1-3650 的整数' };
  }
  const codes = batchGenerateRedeemCodes(expanded, days, count, jwtSecret());
  return { ok: true, status: 200, data: { modules: expanded, days, count: codes.length, codes } };
}
```

注意：`quota` 判定用 `!== undefined` 而非 `!Number.isNaN(quota)`——`Number.isNaN(undefined)` 返回 false（不做类型转换），若用后者会把缺省 quota 误判进次数码分支。

**③c API 清单描述（L444）更新：**

```ts
{ method: 'POST', path: '/api/admin/generate-codes', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '批量生成兑换码（modules 数组或单 module；组合码一码多模块，≤1000；days 或 quota 二选一，都空默认 30D）' },
```

**③d 端点（L775-786 整块替换；审计 detail 基于 result.data 构造，保证与生成结果一致——缺省 30D 时 detail 不显示 NaN）：**

```ts
adminRouter.post('/api/admin/generate-codes', (req, res) => {
  const store = loadStore();
  const modules = parseModuleArg(req.body);
  const days = Number(req.body?.days);
  const count = Number(req.body?.count);
  const rawQuota = req.body?.quota;
  const quota = rawQuota === undefined || rawQuota === null || rawQuota === '' ? undefined : Number(rawQuota);
  const result = generateCodes(modules, days, count, quota);
  if (result.ok) {
    const data = result.data as { modules?: string[]; days?: number; quota?: number; count: number };
    const isQuota = data.quota != null;
    appendAudit(store, {
      action: 'generate-codes',
      target: modules.join('+'),
      detail: isQuota
        ? `生成 ${modules.join('+')} ${data.quota} 次 × ${data.count} 个次数码`
        : `生成 ${modules.join('+')} ${data.days} 天 × ${data.count} 个兑换码`,
    });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});
```

- [x] **Step 4: 跑测试验证通过**

Run: `npx vitest run tests/server/admin.test.ts`
Expected: 全部 PASS——
- 两个新用例通过（次数码验签 quota=100/days=0、边界 400；缺省 days → 30）
- 现有「生成成功且可验签」用例不受影响（`{ module: 'fs_yang', days: 30, count: 5 }` quota 未传 → 时间码路径；count 1001/模块 hack 仍 400）

- [x] **Step 5: shared.ts RedemptionRow 加 quota 字段**（L65-74，在 days 行后插入；后端 Task 2.2 已透传台账 quota，前端声明同步）

```ts
export interface RedemptionRow {
  code: string;
  module: string;
  /** 组合码模块列表（后端已按旧行兼容归一：modules ?? [module]） */
  modules: string[];
  days: number;
  /** D2 次数码：总次数（时间码行无此字段） */
  quota?: number;
  deviceId: string;
  redeemedAt: number;
  userId?: string;
}
```

- [x] **Step 6: CodesTab.tsx 类型切换 + 双轨发参 + 台账类型列**

**⑥a 常量（L17 GRANT_MODULE_IDS 后）加次数快捷档：**

```ts
/** D2 次数码快捷档位（可自定义输入覆盖） */
const QUOTA_PRESETS = [10, 50, 100];
```

**⑥b state（L26-27 后）加类型与次数状态：**

```ts
  const [genType, setGenType] = useState<'days' | 'quota'>('days');
  const [genQuota, setGenQuota] = useState(100);
```

**⑥c doGenerate（L53-61 替换 body 构造；undefined 字段被 JSON.stringify 丢弃，等价于不传——天然满足「二选一」）：**

```ts
  const doGenerate = useCallback(() => wrap(async () => {
    if (genModules.length === 0) return;
    const b = await adminFetch('/api/admin/generate-codes', token, {
      method: 'POST',
      body: JSON.stringify({
        modules: genModules,
        // D2 双轨：类型二选一（未选类型的字段序列化后不存在）
        days: genType === 'days' ? genDays : undefined,
        quota: genType === 'quota' ? genQuota : undefined,
        count: genCount,
      }),
    });
    setCodes(b.codes ?? []);
    setCopied(false);
  }, `已生成 ${genCount} 个兑换码`), [token, genModules, genDays, genCount, genType, genQuota, wrap]);
```

注意依赖数组加 `genType, genQuota`。

**⑥d 表单输入区（L100-114 整块替换：类型切换按钮 + 条件渲染天数/次数输入）：**

```tsx
          <div className="flex flex-wrap gap-2 items-center">
            {/* D2 类型切换：时间码（天数）/ 次数码（次数）二选一 */}
            <div className="flex rounded-lg border border-theme/60 overflow-hidden">
              <button
                onClick={() => setGenType('days')}
                className={`px-2.5 py-1.5 text-[11px] cursor-pointer ${genType === 'days' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'}`}
              >
                时间码
              </button>
              <button
                onClick={() => setGenType('quota')}
                className={`px-2.5 py-1.5 text-[11px] cursor-pointer ${genType === 'quota' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'}`}
              >
                次数码
              </button>
            </div>
            {genType === 'days' ? (
              <>
                <input type="number" min={1} max={3650} value={genDays} onChange={e => setGenDays(+e.target.value)} className={`${inputCls} w-20`} title="天数" />
                <span className="text-[10px] text-slate-500">天（缺省 30）</span>
              </>
            ) : (
              <>
                {QUOTA_PRESETS.map(p => (
                  <button
                    key={p}
                    onClick={() => setGenQuota(p)}
                    className={`px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${genQuota === p ? 'bg-amber-500/20 border-amber-500/60 text-amber-200' : 'border-theme/60 text-slate-400 hover:border-amber-500/40'}`}
                  >
                    {p}
                  </button>
                ))}
                <input type="number" min={1} max={100000} value={genQuota} onChange={e => setGenQuota(+e.target.value)} className={`${inputCls} w-24`} title="自定义次数（1-100000）" />
                <span className="text-[10px] text-slate-500">次（≤100000）</span>
              </>
            )}
            <input type="number" min={1} max={1000} value={genCount} onChange={e => setGenCount(+e.target.value)} className={`${inputCls} w-24`} title="数量" />
            <span className="text-[10px] text-slate-500">个（≤1000）</span>
            <button onClick={doGenerate} disabled={busy || genModules.length === 0} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ticket className="w-3.5 h-3.5" />} 生成
            </button>
            {codes.length > 0 && (
              <button onClick={copyAll} className={btnCls}>
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '全部复制'}
              </button>
            )}
          </div>
```

**⑥e 说明文案（L124-126）更新双轨提示：**

```tsx
        <p className="text-[10px] text-slate-500">
          每码解锁全部勾选模块（组合码，一码多模块）；已签名（与核销侧同密钥），可直接导出至兑换码平台寄售；核销前不入库。
          时间码按天计、次数码按次计（二选一，缺省时间码 30 天）。
        </p>
```

**⑥f 台账表头（L157-163）加「类型」列、「天数」列改「期限」列：**

```tsx
                <tr className="text-slate-500 border-b border-theme/50 text-left">
                  <th className="py-1 pr-2 font-normal">时间</th>
                  <th className="py-1 pr-2 font-normal">类型</th>
                  <th className="py-1 pr-2 font-normal">模块</th>
                  <th className="py-1 pr-2 font-normal">期限</th>
                  <th className="py-1 pr-2 font-normal">目标（设备/账号）</th>
                  <th className="py-1 font-normal">兑换码</th>
                </tr>
```

**⑥g 台账行（L166-174）插入类型列（D=时间码绿标 / N=次数码琥珀标）+ 期限列双轨（`{r.quota} 次` / `{r.days} 天`）：**

```tsx
                {redemptions.map((r, i) => (
                  <tr key={`${r.code}_${i}`} className="text-slate-300 border-b border-theme/30">
                    <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">{new Date(r.redeemedAt).toLocaleString('zh-CN', { hour12: false })}</td>
                    <td className="py-1 pr-2">
                      {r.quota != null ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">N</span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">D</span>
                      )}
                    </td>
                    <td className="py-1 pr-2 text-amber-300">{(r.modules ?? [r.module]).map(m => MODULE_LABELS[m] ?? m).join(' + ')}</td>
                    <td className="py-1 pr-2">{r.quota != null ? `${r.quota} 次` : `${r.days} 天`}</td>
                    <td className="py-1 pr-2 text-slate-400 truncate max-w-[140px]">{r.userId || r.deviceId}</td>
                    <td className="py-1 font-mono text-slate-400 truncate max-w-[160px]">{r.code}</td>
                  </tr>
                ))}
```

- [x] **Step 7: 全量类型检查 + lint + 回归**

Run: `npm run typecheck`
Expected: 无错误输出（generateCodes 签名、RedemptionRow quota 可选字段、CodesTab state/body 类型均在此校验）

Run: `npx eslint src/components/admin/CodesTab.tsx src/components/admin/shared.ts`
Expected: 无错误输出（hooks 依赖数组 genType/genQuota 已加入，无 exhaustive-deps 告警）

Run: `npx vitest run tests/server/admin.test.ts tests/engine/license_core.test.ts`
Expected: 全部 PASS（admin 双轨用例 + license_core Task 2.1 次数码用例回归）

- [x] **Step 8: 提交**

```bash
git add server/routes/admin.ts src/components/admin/CodesTab.tsx src/components/admin/shared.ts tests/server/admin.test.ts
git commit -m "feat(admin): 发码支持次数档——generate-codes 入参 quota 双轨生成（1-100000，缺省 30D）/CodesTab 类型切换+台账 D/N 类型列"
```

---

## Task 2.6: 阶段 2 全量验证与双轨验收

规格依据：spec 4.6（三层测试）+ spec 7（阶段 2 验收：发次数码 → 兑换 → 调用核心 API 扣次 → 耗尽 403 → 前端显示剩余/已用完；旧时间码回归）。目标：阶段 2 五个任务（2.1-2.5）改动全量回归，双轨特性逐条验收，确保进入阶段 3 前零回归。

**Files:** 无新增修改（仅验证 + 修复失败项）

- [x] **Step 1: 全量类型检查 + 全量测试**

Run: `npm run typecheck`
Expected: 无错误输出（license_core 双轨签名、data_store/quotaGuard/licenseStore 类型、admin 双轨发码、CodesTab/ModuleGate/AccountPanel 双轨展示全部通过）

Run: `npm run test`
Expected: 全部测试 PASS——既有 license/auth/admin/fengshui 等测试零回归；新增用例全绿（license_core 次数码解析/合并/扣次、quota_guard 9 条、license_dual_track 17 条、admin 双轨发码）

- [x] **Step 2: 双轨特性验收清单**（逐条核对，任一失败即回到对应 Task 修复）

| spec | 验收项 | 验证位置 |
|---|---|---|
| 4.1 | LicenseGrant quota/used 字段；isGrantActive 双轨（次数轨不看 expiresAt） | tests/engine/license_core.test.ts（Task 2.1） |
| 4.1 | parseRedeemCode 双轨验签：N 码优先、旧 D 码逐字节零影响、quota 边界（0/负数/100001） | tests/engine/license_core.test.ts（Task 2.1） |
| 4.1 | generateQuotaCode/batchGenerateQuotaCodes 格式 `XM-<MODS>-<N>N-<NONCE8>-<SIG10>` | tests/engine/license_core.test.ts（Task 2.1） |
| 4.2 | mergeGrants 双轨：同模块时间+次数并存、次数累加 used 累计 | tests/engine/license_core.test.ts（Task 2.2） |
| 4.2 | consumeModuleCount：精确/家族轨/登录态账号轨扣减、耗尽归零、只扣次数轨（D2） | tests/engine/license_core.test.ts（Task 2.2） |
| 4.2 | applyRedemption 透传 quota 到台账；getActiveGrants/getActiveUserGrants 用 isGrantActive | tests/engine/license_core.test.ts（Task 2.2） |
| 4.3 | quotaGuard：次数耗尽 403、成功扣减、X-License-Token 响应头重签、纯时间轨不扣 | tests/engine/quota_guard.test.ts（Task 2.3） |
| 4.4 | licenseDualTrack 17 条纯逻辑（isGrantActive/cache/bump family 轨） | tests/utils/license_dual_track.test.ts（Task 2.4） |
| 4.4 | licenseStore hasModule 双轨 + applyRemoteToken/bumpLocalQuotaForModule action；analysis_gateway 捕获 X-License-Token | typecheck + eslint（Task 2.4） |
| 4.4 | ModuleGate 锁定卡「剩余 N 次/次数已用完」；AccountPanel 次数轨不过滤不显示 1970 | typecheck + eslint（Task 2.4） |
| 4.5 | generate-codes：quota 与 days 二选一、都空默认 30D、quota 1-100000、count ≤ 1000 | tests/server/admin.test.ts（Task 2.5） |
| 4.5 | CodesTab 类型切换（时间码/次数码 10/50/100/自定义）+ 台账 D/N 类型列 | typecheck + eslint（Task 2.5） |

- [x] **Step 3: 人工端到端验收**（spec 7 阶段 2；开发服起服务后执行）

1. 后台发码：`POST /api/admin/generate-codes` body `{ module: 'fs_yang', quota: 5, count: 1 }` → 得到一个 N 码；`{ module: 'fs_yang', count: 1 }` → 得到一个 30D 码（缺省验证）
2. 兑换：`POST /api/auth/redeem`（未登录设备轨）→ grants 出现次数轨 `{ module: 'fs_yang', expiresAt: 0, quota: 5, used: 0 }`
3. 调核心 API：连续调用 `POST /api/fengshui/yang`（quotaGuard 挂载路径）5 次 → 每次响应头 `X-License-Token` 重签且前端 token 同步；第 6 次 403 `次数已用完`
4. 前端 ModuleGate：锁定卡显示「剩余 N 次」→ 耗尽后「次数已用完，请购买新的次数码」；AccountPanel 授权列表显示「剩余 N 次」
5. 旧时间码回归：`XM-...-30D-...` 旧码照常兑换、到期判定不变

- [x] **Step 4: 提交（仅当 Step 1/2 有修复）**

```bash
git add <修复涉及的文件>
git commit -m "fix(license): 阶段2 验证修复"
```

---

## Task 3.1: 收款数据层——PaymentOrder + PaymentConfig

规格依据：spec 5.1（PaymentOrder 结构）+ spec 5.2（PaymentConfig 配置）。目标：data_store 增加收款单"表"（PaymentOrder 接口 + createPayOrder/listPayOrders/getPayOrder/setPayOrderStatus 四个辅助函数，将 Task 2.2 在 LicenseStoreData 中预留的 `payOrders?: Record<string, unknown>` 占位升级为具体类型）；config_store 增加 payment 配置节（PaymentConfig 接口 + sanitizeConfigPatch 白名单 + mergeConfig pick + paymentConfig 兜底读取）。此任务纯数据层、无 API/UI 改动，全部可单测直验。

**Files:**
- Modify: `server/data_store.ts`（import 块 L9-25 加 `import { randomBytes } from 'node:crypto'`；AuditLogRow L78 后加 PaymentOrder 接口；LicenseStoreData L80-93 加 `payOrders?: Record<string, PaymentOrder>`（升级 Task 2.2 占位）；loadStore L121-130 加 payOrders sanitize 行（替换 Task 2.2 占位行）；文件尾部追加 4 个辅助函数）
- Modify: `server/config_store.ts`（LlmConfig L95 后加 PaymentConfig 接口；AppConfig L97-111 加 `payment?: PaymentConfig`；DEFAULT_CONFIG L113-124 加 `payment: {}`；loadConfig L137-161 加 payment 透传；mergeConfig L178-205 加 payment pick；sanitizeConfigPatch L312-412 加 intOrUndef 辅助 + payment 分支；文件尾部 L413 后新增导出 paymentConfig）
- Test: `tests/engine/data_store_batch.test.ts`（末尾 L101 后追加收款单 describe；import 块 L10-13 补 4 个函数）
- Test: `tests/server/config_store.test.ts`（import 块 L8-13 补 paymentConfig；末尾 L235 后追加 payment 白名单 describe）

- [x] **Step 1: 写失败测试——data_store 收款单辅助函数（tests/engine/data_store_batch.test.ts）**

import 块（L10-13）改为：

```ts
import {
  applyRedemption, batchGrant, isRedeemed, createUser,
  createPayOrder, listPayOrders, getPayOrder, setPayOrderStatus,
  type LicenseStoreData,
} from '../../server/data_store.ts';
```

文件末尾（最后一个 describe 结束后 L101）追加：

```ts
describe('data_store: 收款单（PaymentOrder）', () => {
  it('createPayOrder：生成 P-<ts>-<rand4> 单号，字段落库，初始 pending', () => {
    const store = emptyStore();
    const before = Date.now();
    const order = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '微信-20260810-001' });
    expect(order.id).toMatch(/^P-\d{13}-[0-9a-f]{4}$/);
    expect(order.deviceId).toBe('dev-P0000001');
    expect(order.module).toBe('bazi');
    expect(order.note).toBe('微信-20260810-001');
    expect(order.status).toBe('pending');
    expect(order.payChannel).toBe('personal');
    expect(order.submittedAt).toBeGreaterThanOrEqual(before);
    expect(store.payOrders?.[order.id]).toBe(order);
  });

  it('createPayOrder：amount/userId 可选透传；listPayOrders 按 submittedAt 倒序', () => {
    const store = emptyStore();
    const a = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '旧单', amount: 9.9 });
    const b = createPayOrder(store, 'dev-P0000002', { module: 'ziwei', note: '新单', userId: 'user-0001' });
    a.submittedAt = b.submittedAt - 1000; // 手动错开时间戳，保证排序确定性
    expect(a.amount).toBe(9.9);
    expect(b.userId).toBe('user-0001');
    expect(listPayOrders(store).map(o => o.id)).toEqual([b.id, a.id]); // 新单在前
  });

  it('listPayOrders(status?) 过滤 + getPayOrder 精确读取/不存在 undefined', () => {
    const store = emptyStore();
    const a = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '单A' });
    const b = createPayOrder(store, 'dev-P0000002', { module: 'ziwei', note: '单B' });
    setPayOrderStatus(store, a.id, 'rejected', { adminNote: '用户撤单' });
    expect(listPayOrders(store, 'pending').map(o => o.id)).toEqual([b.id]);
    expect(listPayOrders(store, 'rejected').map(o => o.id)).toEqual([a.id]);
    expect(getPayOrder(store, b.id)!.status).toBe('pending');
    expect(getPayOrder(store, 'P-nope')).toBeUndefined();
  });

  it('setPayOrderStatus：仅写 patch 字段并落 confirmedAt，原字段不被覆盖', () => {
    const store = emptyStore();
    const order = createPayOrder(store, 'dev-P0000001', { module: 'fengshui', note: '测单', amount: 19.9 });
    const confirmed = setPayOrderStatus(store, order.id, 'confirmed', { grantedCode: 'XM-ABC-30D' })!;
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.grantedCode).toBe('XM-ABC-30D');
    expect(confirmed.adminNote).toBeUndefined();
    expect(confirmed.confirmedAt).toBeGreaterThanOrEqual(Date.now() - 1000);
    expect(confirmed.module).toBe('fengshui'); // 原字段保留
    expect(confirmed.amount).toBe(19.9);
    expect(store.payOrders?.[order.id]).toBe(confirmed); // 原地更新同一对象
  });
});
```

- [x] **Step 2: 写失败测试——config_store payment 白名单（tests/server/config_store.test.ts）**

import 块（L8-13）改为：

```ts
import {
  loadConfig, saveConfig, mergeConfig, configFilePath,
  adminCredentialConfigured, registerVerifyPublic, requiredVerifyChannels,
  configPublicView, sanitizeConfigPatch, paymentConfig,
  type AppConfig,
} from '../../server/config_store';
```

文件末尾（L235 后）追加：

```ts
describe('payment 收款配置白名单（spec 5.2）', () => {
  it('合法 payment patch：二维码/文案/模式/默认值全部接受', () => {
    const r = sanitizeConfigPatch({
      payment: {
        personalQrImage: 'data:image/png;base64,AAAA',
        personalQrText: '转账后请在系统内提交交易单号',
        confirmMode: 'code',
        defaultDays: 7,
        defaultQuota: 50,
      },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.payment).toEqual({
      personalQrImage: 'data:image/png;base64,AAAA',
      personalQrText: '转账后请在系统内提交交易单号',
      confirmMode: 'code',
      defaultDays: 7,
      defaultQuota: 50,
    });
  });

  it('confirmMode 非法 / 数字越界非整数 / 文案超长 → ok:false', () => {
    expect(sanitizeConfigPatch({ payment: { confirmMode: 'hack' } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 0 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 3651 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 1.5 } }).ok).toBe(false); // 非整数
    expect(sanitizeConfigPatch({ payment: { defaultQuota: 0 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultQuota: 100001 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { personalQrImage: 'x'.repeat(2001) } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { personalQrText: 'x'.repeat(201) } }).ok).toBe(false);
  });

  it('空串语义：personalQrImage/personalQrText 空串可清空（可编辑字段）', () => {
    const r = sanitizeConfigPatch({ payment: { personalQrImage: '', personalQrText: '' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.payment?.personalQrImage).toBe('');
    expect(r.patch.payment?.personalQrText).toBe('');
    expect(r.patch.payment?.confirmMode).toBeUndefined(); // 未触碰字段不写入
  });

  it('mergeConfig：payment pick 合并，未触碰字段保留', () => {
    const base: AppConfig = {
      payment: { personalQrImage: 'img://old', personalQrText: '旧说明', confirmMode: 'grant', defaultDays: 30, defaultQuota: 100 },
    };
    const merged = mergeConfig(base, { payment: { confirmMode: 'code', defaultDays: 7 } });
    expect(merged.payment?.confirmMode).toBe('code');
    expect(merged.payment?.defaultDays).toBe(7);
    expect(merged.payment?.defaultQuota).toBe(100); // 未触碰字段保留
    expect(merged.payment?.personalQrImage).toBe('img://old');
    expect(merged.payment?.personalQrText).toBe('旧说明');
  });

  it('configPublicView 不含 payment（仅后台可见，spec 5.2）', () => {
    const view = configPublicView({
      payment: { personalQrImage: 'img://qr', personalQrText: '说明', confirmMode: 'grant', defaultDays: 30, defaultQuota: 100 },
    });
    expect(JSON.stringify(view)).not.toContain('personalQrImage');
    expect(JSON.stringify(view)).not.toContain('confirmMode');
  });

  it('paymentConfig：逐字段兜底（grant/30/100），接受 cfg 对象不读文件', () => {
    expect(paymentConfig({}).confirmMode).toBe('grant');
    expect(paymentConfig({}).defaultDays).toBe(30);
    expect(paymentConfig({}).defaultQuota).toBe(100);
    expect(paymentConfig({ payment: { confirmMode: 'code', defaultDays: 7, defaultQuota: 50 } }))
      .toEqual({ confirmMode: 'code', defaultDays: 7, defaultQuota: 50 });
    const half = paymentConfig({ payment: { confirmMode: 'code' } }); // 半填兜底
    expect(half.defaultDays).toBe(30);
    expect(half.defaultQuota).toBe(100);
  });
});
```

- [x] **Step 3: 运行验证失败**

Run: `npx vitest run tests/engine/data_store_batch.test.ts tests/server/config_store.test.ts`
Expected: FAIL——data_store_batch 报 `createPayOrder is not defined`；config_store 报 `paymentConfig is not defined`

- [x] **Step 4: 实现 data_store（PaymentOrder + 4 辅助函数）**

4a. import 块（`import path from 'node:path';` 前 L21）加：

```ts
import { randomBytes } from 'node:crypto';
```

4b. PaymentOrder 接口（AuditLogRow L78 后、LicenseStoreData 前）加：

```ts
/** P3 收款单（个人收款码模式；P-<ts>-<rand4> 主键，status 推进 pending→confirmed/rejected） */
export interface PaymentOrder {
  id: string;              // P-<ts>-<rand4>
  deviceId: string;
  userId?: string;
  module: string;          // 目标模块（含家族大包）
  amount?: number;         // 用户自填金额（可选）
  payChannel: 'personal';
  status: 'pending' | 'confirmed' | 'rejected';
  submittedAt: number;
  confirmedAt?: number;
  note: string;            // 用户填写的交易单号（必填，≤64 字符）
  adminNote?: string;
  grantedCode?: string;    // code 模式确认时生成的兑换码
}
```

4c. LicenseStoreData（auditLogs L92 后）加：

```ts
  /** P3：收款单表（id → 订单；确认/拒绝推进状态） */
  payOrders?: Record<string, PaymentOrder>;
```

4d. loadStore（auditLogs sanitize 行 L129 后）加（替换 Task 2.2 占位行）：

```ts
    payOrders: sanitizeRows<PaymentOrder>(raw.payOrders, (v) =>
      typeof v.id === 'string' && typeof v.status === 'string'),
```

4e. 文件尾部（L830 后）追加：

```ts
// ═══════════════════════════════════════
// P3 收款单
// ═══════════════════════════════════════

/** 创建待确认收款单（个人收款码模式；单号 P-<ts>-<rand4> 防同毫秒碰撞） */
export function createPayOrder(
  data: LicenseStoreData,
  deviceId: string,
  input: { module: string; note: string; amount?: number; userId?: string },
): PaymentOrder {
  const order: PaymentOrder = {
    id: `P-${Date.now()}-${randomBytes(2).toString('hex')}`,
    deviceId,
    userId: input.userId,
    module: input.module,
    amount: input.amount,
    payChannel: 'personal',
    status: 'pending',
    submittedAt: Date.now(),
    note: input.note,
  };
  data.payOrders = data.payOrders ?? {};
  data.payOrders[order.id] = order;
  return order;
}

/** 订单列表：按 submittedAt 倒序（新单在前）；status 缺省返回全部 */
export function listPayOrders(data: LicenseStoreData, status?: PaymentOrder['status']): PaymentOrder[] {
  const all = Object.values(data.payOrders ?? {});
  return (status ? all.filter(o => o.status === status) : all)
    .sort((x, y) => y.submittedAt - x.submittedAt);
}

/** 精确读取单笔订单；不存在返回 undefined */
export function getPayOrder(data: LicenseStoreData, id: string): PaymentOrder | undefined {
  return data.payOrders?.[id];
}

/** 状态推进：pending → confirmed/rejected；patch 仅写目标字段（grantedCode/adminNote），confirmed 落 confirmedAt */
export function setPayOrderStatus(
  data: LicenseStoreData,
  id: string,
  status: 'confirmed' | 'rejected',
  patch: { grantedCode?: string; adminNote?: string } = {},
): PaymentOrder | undefined {
  const order = data.payOrders?.[id];
  if (!order) return undefined;
  order.status = status;
  if (patch.grantedCode !== undefined) order.grantedCode = patch.grantedCode;
  if (patch.adminNote !== undefined) order.adminNote = patch.adminNote;
  if (status === 'confirmed') order.confirmedAt = Date.now();
  return order;
}
```

- [x] **Step 5: 实现 config_store（PaymentConfig + payment 节）**

5a. PaymentConfig 接口（LlmConfig L95 后、AppConfig 前）加：

```ts
/** P3 收款配置：个人收款码 + 确认模式（grant 补授权 / code 自动发码） */
export interface PaymentConfig {
  personalQrImage?: string;   // 收款码图片（URL 或 dataURI）
  personalQrText?: string;    // 收款码说明文案
  confirmMode: 'grant' | 'code';  // 默认 'grant'（D3）
  defaultDays: number;        // grant 模式授权时长，默认 30
  defaultQuota: number;       // code 模式次数码配额，默认 100
}
```

5b. AppConfig（content L110 后）加：

```ts
  /** P3 收款配置（仅后台可见，configPublicView 不暴露；消费方一律用 paymentConfig() 兜底读取） */
  payment?: PaymentConfig;
```

5c. DEFAULT_CONFIG（content: {} L123 后）加：

```ts
  payment: {},
```

5d. loadConfig（content 行 L155 后）加：

```ts
      payment: { ...(raw.payment ?? {}) },
```

5e. mergeConfig（content 行 L203 后）加：

```ts
    payment: pick(base.payment ?? {}, patch.payment, ['personalQrImage', 'personalQrText', 'confirmMode', 'defaultDays', 'defaultQuota'] as const),
```

5f. sanitizeConfigPatch：strOrUndef 定义（L327 后）加 intOrUndef 辅助：

```ts
  const intOrUndef = (v: unknown, min: number, max: number, label: string): number | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
      throw new Error(`${label} 必须是 ${min}-${max} 的整数`);
    }
    return v;
  };
```

5g. payment 分支（llm 分支 L407 后、`return { ok: true, patch }` L408 前）加：

```ts
    if (b.payment !== undefined) {
      const p = b.payment as Record<string, unknown>;
      const personalQrImage = strOrUndef(p.personalQrImage, 2000, 'payment.personalQrImage');
      const personalQrText = strOrUndef(p.personalQrText, 200, 'payment.personalQrText');
      const confirmMode = p.confirmMode !== undefined ? p.confirmMode : undefined;
      if (confirmMode !== undefined && confirmMode !== 'grant' && confirmMode !== 'code') {
        return { ok: false, error: 'payment.confirmMode 必须是 grant / code' };
      }
      const defaultDays = intOrUndef(p.defaultDays, 1, 3650, 'payment.defaultDays');
      const defaultQuota = intOrUndef(p.defaultQuota, 1, 100000, 'payment.defaultQuota');
      const entry: PaymentConfig = {};
      if (personalQrImage !== undefined) entry.personalQrImage = personalQrImage;
      if (personalQrText !== undefined) entry.personalQrText = personalQrText;
      if (confirmMode !== undefined) entry.confirmMode = confirmMode as PaymentConfig['confirmMode'];
      if (defaultDays !== undefined) entry.defaultDays = defaultDays;
      if (defaultQuota !== undefined) entry.defaultQuota = defaultQuota;
      patch.payment = entry;
    }
```

5h. 文件尾部（L413 后）追加：

```ts
/** P3 收款配置读取：逐字段兜底（confirmMode='grant' / defaultDays=30 / defaultQuota=100）；接受 cfg 对象便于测试免文件 IO */
export function paymentConfig(cfg: AppConfig = loadConfig()): PaymentConfig {
  const p = cfg.payment ?? {};
  return {
    confirmMode: p.confirmMode ?? 'grant',
    defaultDays: p.defaultDays ?? 30,
    defaultQuota: p.defaultQuota ?? 100,
    ...(p.personalQrImage !== undefined ? { personalQrImage: p.personalQrImage } : {}),
    ...(p.personalQrText !== undefined ? { personalQrText: p.personalQrText } : {}),
  };
}
```

- [x] **Step 6: 运行验证通过**

Run: `npx vitest run tests/engine/data_store_batch.test.ts tests/server/config_store.test.ts`
Expected: 全部 PASS（data_store 收款单 4 组 + config_store payment 6 组用例全绿）

Run: `npm run typecheck`
Expected: 无错误输出（PaymentOrder/PaymentConfig 类型、mergeConfig pick 泛型推断、paymentConfig 签名均通过）

- [x] **Step 7: 提交**

```bash
git add server/data_store.ts server/config_store.ts tests/engine/data_store_batch.test.ts tests/server/config_store.test.ts
git commit -m "feat(pay): 收款数据层——PaymentOrder 单表 + create/list/get/setStatus 辅助 + payment 配置白名单（pick 合并 + paymentConfig 兜底）"
```

---

## Task 3.2: 用户收款 API——pay/info + pay/orders（license.ts）

规格依据：spec 5.2（pay/info 脱敏下发）+ spec 5.3（pay/orders 提交与查询）。目标：license.ts 新增三个用户端点——`GET /api/license/pay/info`（收款码配置脱敏下发，判定 enabled）、`POST /api/license/pay/orders`（校验后创建 pending 订单）、`GET /api/license/pay/orders?deviceId=`（设备订单列表）。现有 `/pay/wechat`、`/pay/alipay` 501 占位不动（spec 5.3）。复用 auth.ts 的 normalizeDeviceId/loggedInUserId（为它们加 export，仅此两处改动零行为变化）。

**Files:**
- Modify: `server/routes/auth.ts`（L49 `function normalizeDeviceId` → `export function normalizeDeviceId`；L57 `function loggedInUserId` → `export function loggedInUserId`）
- Modify: `server/routes/license.ts`（import 块 L13-14 追加；L40 后追加 3 个端点）
- Test: `tests/server/license_pay.test.ts`（新建；模式沿用 tests/server/license.test.ts：withEnv 快照还原 + withServer 壳 + fetch 直测）

- [x] **Step 1: 写失败测试——tests/server/license_pay.test.ts（新建）**

```ts
/**
 * P3 用户收款 API — pay/info 脱敏 + pay/orders 提交/校验/列表
 *
 * 模式沿用 tests/server/license.test.ts：withEnv 快照还原 + withServer 壳 + fetch 直测。
 * 写操作数据经 LICENSE_DATA_FILE 隔离到 os.tmpdir() 临时文件，测试后清理（不污染真实库）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { licenseRouter } from '../../server/routes/license';
import { saveConfig } from '../../server/config_store';

let tmpFile = '';
let tmpConfig = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `pay_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `pay_cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
});

const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'NODE_ENV', 'CONFIG_FILE'] as const;

/** 快照并还原 process.env 相关变量，防跨用例污染 */
function withEnv(patch: NodeJS.ProcessEnv, fn: () => Promise<void>): Promise<void> {
  const saved = new Map<string, string | undefined>();
  for (const k of ENV_KEYS) saved.set(k, process.env[k]);
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return fn().finally(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(licenseRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

describe('P3 pay/info 收款码配置下发', () => {
  it('未配置 → enabled:false，不暴露后台参数', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/info`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.enabled).toBe(false);
        expect(JSON.stringify(body)).not.toContain('confirmMode');
        expect(JSON.stringify(body)).not.toContain('defaultDays');
        expect(JSON.stringify(body)).not.toContain('defaultQuota');
      }),
    );
  });

  it('配置收款码 → enabled:true 含图与文案；仍不暴露后台参数', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, async () => {
      saveConfig({
        payment: {
          personalQrImage: 'data:image/png;base64,AAAA',
          personalQrText: '转账后提交单号',
          confirmMode: 'grant',
          defaultDays: 30,
          defaultQuota: 100,
        },
      }, tmpConfig);
      await withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/info`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.enabled).toBe(true);
        expect(body.personalQrImage).toBe('data:image/png;base64,AAAA');
        expect(body.personalQrText).toBe('转账后提交单号');
        expect(JSON.stringify(body)).not.toContain('confirmMode');
        expect(JSON.stringify(body)).not.toContain('defaultDays');
        expect(JSON.stringify(body)).not.toContain('defaultQuota');
      });
    });
  });
});

describe('P3 pay/orders 提交与查询', () => {
  it('提交成功 → 201 返回 pending 订单，落库可查', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '微信-20260810-001', amount: 9.9 }),
        });
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.order.id).toMatch(/^P-\d{13}-[0-9a-f]{4}$/);
        expect(body.order.status).toBe('pending');
        expect(body.order.module).toBe('bazi');
        expect(body.order.amount).toBe(9.9);
        expect(body.order.payChannel).toBe('personal');
        const list = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(list.orders).toHaveLength(1);
        expect(list.orders[0].id).toBe(body.order.id);
      }),
    );
  });

  it('校验失败 → 400：缺 deviceId / 未知模块 / 空 note / 超长 note / 金额非法，且不落库', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const post = (payload: unknown) =>
          fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        expect((await post({ module: 'bazi', note: 'x' })).status).toBe(400); // 缺 deviceId
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'nope', note: 'x' })).status).toBe(400); // 未知模块
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '  ' })).status).toBe(400); // 空 note
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x'.repeat(65) })).status).toBe(400); // 超长
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x', amount: -1 })).status).toBe(400);
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x', amount: 100001 })).status).toBe(400);
        const list = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(list.orders).toHaveLength(0);
      }),
    );
  });

  it('列表按设备过滤；其他设备订单不可见', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const post = (deviceId: string, note: string) =>
          fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deviceId, module: 'ziwei', note }),
          });
        await post('dev-PAY0000001', '单A');
        await post('dev-PAY0000002', '单B');
        const listA = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(listA.orders.map((o: { note: string }) => o.note)).toEqual(['单A']);
      }),
    );
  });
});
```

- [x] **Step 2: 运行验证失败**

Run: `npx vitest run tests/server/license_pay.test.ts`
Expected: FAIL——`/api/license/pay/info` 404（端点未实现）、`/api/license/pay/orders` 404

- [x] **Step 3: 实现——auth.ts 导出两个私有辅助**

auth.ts L49 与 L57 各改一个关键字：

```ts
/** deviceId 合法性（前端 licenseStore 生成的 uuid/随机串，限长防滥用） */
export function normalizeDeviceId(v: unknown): string | null {
```

```ts
/** 从 Authorization 头解析登录态（无/非法/匿名令牌返回 null） */
export function loggedInUserId(authHeader: string | undefined): string | null {
```

- [x] **Step 4: 实现——license.ts 追加 import 与 3 个端点**

import 块（L13-14 后）追加：

```ts
import { loadStore, createPayOrder, listPayOrders, saveStore } from '../data_store.ts';
import { paymentConfig } from '../config_store.ts';
import { LICENSE_MODULES, type LicenseModuleId } from '../license_core.ts';
import { normalizeDeviceId, loggedInUserId } from './auth.ts';
```

文件末尾（L40 后）追加：

```ts
// P3 个人收款码：pay/info 脱敏下发（不暴露 confirmMode/defaultDays/defaultQuota 等后台参数）
licenseRouter.get('/api/license/pay/info', (_req, res) => {
  const cfg = paymentConfig();
  const enabled = !!(cfg.personalQrImage || cfg.personalQrText);
  return res.json({
    enabled,
    ...(cfg.personalQrImage ? { personalQrImage: cfg.personalQrImage } : {}),
    ...(cfg.personalQrText ? { personalQrText: cfg.personalQrText } : {}),
  });
});

// P3 提交收款凭证（个人收款码模式）：校验 → 创建 pending 订单
licenseRouter.post('/api/license/pay/orders', (req, res) => {
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  const module = typeof req.body?.module === 'string' ? req.body.module.trim() : '';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  const amount = req.body?.amount;
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  if (!LICENSE_MODULES.includes(module as LicenseModuleId)) {
    return res.status(400).json({ error: '未知模块: ' + module });
  }
  if (!note) return res.status(400).json({ error: '缺少交易单号(note)' });
  if (note.length > 64) return res.status(400).json({ error: '交易单号过长（≤64 字符）' });
  if (amount !== undefined && (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 100000)) {
    return res.status(400).json({ error: '金额非法（可选，正数且 ≤100000）' });
  }
  const userId = loggedInUserId(req.headers.authorization);
  const store = loadStore();
  const order = createPayOrder(store, deviceId, {
    module,
    note,
    ...(amount !== undefined ? { amount } : {}),
    ...(userId ? { userId } : {}),
  });
  saveStore(store);
  return res.status(201).json({ order });
});

// P3 查询本人订单（按 deviceId 过滤，含状态）
licenseRouter.get('/api/license/pay/orders', (req, res) => {
  const deviceId = normalizeDeviceId(req.query?.deviceId);
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  const orders = listPayOrders(loadStore()).filter(o => o.deviceId === deviceId);
  return res.json({ orders });
});
```

- [x] **Step 5: 运行验证通过**

Run: `npx vitest run tests/server/license_pay.test.ts`
Expected: 全部 PASS（pay/info 2 组 + pay/orders 3 组用例全绿）

Run: `npm run typecheck`
Expected: 无错误输出（license.ts 新增端点、auth.ts export、data_store import 均通过）

- [x] **Step 6: 提交**

```bash
git add server/routes/auth.ts server/routes/license.ts tests/server/license_pay.test.ts
git commit -m "feat(pay): 用户收款 API——pay/info 脱敏下发 + pay/orders 提交校验与设备列表（复用 auth normalizeDeviceId/loggedInUserId）"
```

---

### Task 3.3: 后台收款 API（admin.ts——pay-orders 列表/确认/拒绝 + getStats 双轨）

规格依据：spec 5.4（后台 pay-orders 三端点：列表 join 用户信息 / confirm 按 confirmMode 分派 / reject 备注审计；getStats 加 pendingPayOrders）+ spec 6.2（有效授权数双轨计数：次数轨按剩余次数）+ spec 5.7（流转断言口径）。目标：admin.ts 增加收款订单管理能力——getStats 的 activeGrants 判定改 `isGrantActive`（Task 2.1 导出，阶段2 完成后现成可用）并新增 pendingPayOrders 计数；三个端点复用 Task 3.1 的 getPayOrder/setPayOrderStatus 与 Task 2.2 导出的 mergeGrants；confirm 按 `paymentConfig().confirmMode` 分派「直接授权落轨」/「生成兑换码存 grantedCode」；API_CATALOG 补 3 条。纯后端实现；端点级 HTTP 集成测试集中在 Task 3.6，本任务含 getStats 双轨单测（TDD 闭环）。

**Files:**
- Modify: `server/routes/admin.ts`（data_store import 块 L24-29 加 `mergeGrants, getPayOrder, setPayOrderStatus`；license_core import 块 L36-40 加 `batchGenerateQuotaCodes, isGrantActive`；config_store import 块 L43 加 `paymentConfig`；L590 verifyAdminToken 之后插私有辅助 `adminActorFromAuth`；getStats L390-404 整体替换；API_CATALOG L460 stats 条目后加 3 条；文件末尾 L985 后追加 3 端点）
- Test: `tests/server/admin.test.ts`（'API 清单与统计' describe 内 L762 现有 stats 用例后追加双轨/pendingPayOrders 用例）

- [x] **Step 1: 写失败测试——getStats 双轨计数 + pendingPayOrders（tests/server/admin.test.ts）**

'API 清单与统计' describe（L749-762 的 `stats 统计数值正确` 用例）之后追加：

```ts
  it('stats：次数轨授权双轨计数 + pendingPayOrders 统计（spec 6.2 / 5.4）', async () => {
    const store = seedStore();
    store.grants.dev_seed_0001.push({ module: 'ziwei', expiresAt: 0, quota: 100, used: 30 }); // 次数轨有效
    store.grants.dev_seed_0001.push({ module: 'fs_yin', expiresAt: 0, quota: 10, used: 10 }); // 次数轨耗尽
    store.payOrders = {
      P_test_001: { id: 'P_test_001', deviceId: 'dev_seed_0001', module: 'bazi', payChannel: 'personal', status: 'pending', submittedAt: Date.now() - 2000, note: '微信-001' },
      P_test_002: { id: 'P_test_002', deviceId: 'dev_seed_0001', module: 'ziwei', payChannel: 'personal', status: 'confirmed', submittedAt: Date.now() - 3000, confirmedAt: Date.now() - 1000, note: '微信-002' },
    };
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.activeGrants).toBe(2); // 设备 fs_yang 时间轨 + ziwei 次数轨；fs_yin 耗尽不计、用户 bazi 已过期不计
        expect(body.pendingPayOrders).toBe(1);
      }),
    );
  });
```

- [x] **Step 2: 运行测试验证失败**

Run: `npx vitest run tests/server/admin.test.ts -t "次数轨授权双轨计数"`
Expected: FAIL——`expect(received).toBe(2)` 实际 received=1（旧实现 L393-394 仅 `expiresAt > now` 双循环：fs_yang 时间轨 1 条，ziwei 次数轨 expiresAt=0 被漏计）；`expect(received).toBe(1)` 实际 received=undefined（pendingPayOrders 字段不存在）

- [x] **Step 3: 实现——import 块 3 处 + adminActorFromAuth + getStats 修复（server/routes/admin.ts）**

**3a. data_store import 块（L24-29）改为：**

```ts
import {
  loadStore, saveStore, findUserByIdentifier, getActiveUserGrants,
  isUserDisabled, appendAudit, createUser, deleteUser, batchGrant,
  getUserProfile, listUserProfiles, readRecentActivity, deleteUserActivity,
  mergeGrants, getPayOrder, setPayOrderStatus,
  type LicenseStoreData, type AuditLogRow,
} from '../data_store.ts';
```

**3b. license_core import 块（L36-40）改为：**

```ts
import {
  isLicenseModule, LICENSE_MODULES, MODULE_FAMILY, MODULE_LABELS, MODULE_MOUNTS,
  batchGenerateRedeemCodes, batchGenerateQuotaCodes, expandModules,
  isGrantActive,
  type LicenseGrant, type LicenseModuleId,
} from '../license_core.ts';
```

**3c. config_store import 块（L43）改为：**

```ts
import { loadConfig, saveConfig, configPublicView, sanitizeConfigPatch, adminCredentialConfigured, paymentConfig, type AppConfig } from '../config_store.ts';
```

**3d. 私有辅助 adminActorFromAuth**（L590 verifyAdminToken 结束 `}` 之后插入；审计操作人——会话令牌取 sub 管理员账号，直配令牌识别为 admin-token）：

```ts
/** 管理操作人（审计用）：会话令牌取 sub（管理员账号），直配令牌识别为 admin-token，无法解析为 unknown */
function adminActorFromAuth(auth: string | undefined): string {
  if (!auth?.startsWith('Bearer ')) return 'unknown';
  const session = verifyAdminToken(auth.slice(7), jwtSecret());
  return session ? session.sub : 'admin-token';
}
```

**3e. getStats 整体替换（L390-404 原实现整体替换）：**

```ts
/** 统计概览：用户/设备/兑换/有效授权/禁用用户/禁用模块/待确认收款单（有效授权双轨计数：时间轨看到期、次数轨看剩余次数） */
export function getStats(store: LicenseStoreData) {
  const now = Date.now();
  let activeGrants = 0;
  for (const list of Object.values(store.grants)) activeGrants += list.filter(g => isGrantActive(g, now)).length;
  for (const list of Object.values(store.userGrants)) activeGrants += list.filter(g => isGrantActive(g, now)).length;
  const users = Object.values(store.users);
  const payOrders = Object.values(store.payOrders ?? {});
  return {
    users: users.length,
    disabledUsers: users.filter(u => isUserDisabled(u)).length,
    devices: Object.keys(store.devices).length,
    redemptions: Object.keys(store.redemptions).length,
    activeGrants,
    pendingPayOrders: payOrders.filter(o => o.status === 'pending').length,
    disabledModules: Object.values(store.moduleFlags ?? {}).filter(f => !f.enabled).length,
  };
}
```

- [x] **Step 4: 实现——API_CATALOG 补 3 条（server/routes/admin.ts）**

L460 `{ method: 'GET', path: '/api/admin/stats', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '统计概览' },` 条目之后插入：

```ts
  { method: 'GET', path: '/api/admin/pay-orders', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '收款订单列表（?status=pending|confirmed|rejected|all；join 用户信息）' },
  { method: 'POST', path: '/api/admin/pay-orders/:id/confirm', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '确认收款订单（按 confirmMode 直接授权落轨或生成兑换码；grantDays/grantQuota 二选一）' },
  { method: 'POST', path: '/api/admin/pay-orders/:id/reject', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '拒绝收款订单（填备注）' },
```

- [x] **Step 5: 实现——三个端点（server/routes/admin.ts 文件末尾 L985 put content 端点结束 `});` 之后追加）**

```ts
// P3 收款订单列表（join 用户信息：注册时间/来源/邮箱手机；status 缺省 all）
adminRouter.get('/api/admin/pay-orders', (req, res) => {
  const store = loadStore();
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  if (!['pending', 'confirmed', 'rejected', 'all'].includes(status)) {
    return res.status(400).json({ error: 'status 须为 pending|confirmed|rejected|all' });
  }
  const orders = Object.values(store.payOrders ?? {})
    .filter(o => status === 'all' || o.status === status)
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map(o => {
      const user = o.userId ? store.users[o.userId] : undefined;
      return {
        ...o,
        ...(user
          ? { user: { userId: user.userId, name: user.name, phone: user.phone, email: user.email, source: user.source, createdAt: user.createdAt } }
          : {}),
      };
    });
  return res.json({ orders });
});

// P3 确认收款订单：按 config.payment.confirmMode 分派——grant=直接 mergeGrants 落轨（不经 applyRedemption、不写 redemptions 台账）；
// code=生成兑换码存 grantedCode 并返回。grantDays/grantQuota 二选一，皆空按默认（grant 30 天 / code 时间码 defaultDays）。
adminRouter.post('/api/admin/pay-orders/:id/confirm', (req, res) => {
  const store = loadStore();
  const order = getPayOrder(store, req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  if (order.status !== 'pending') return res.status(409).json({ error: '订单已处理（非待确认状态）' });

  const grantDays = req.body?.grantDays;
  const grantQuota = req.body?.grantQuota;
  const daysGiven = grantDays !== undefined && grantDays !== null && grantDays !== '';
  const quotaGiven = grantQuota !== undefined && grantQuota !== null && grantQuota !== '';
  if (daysGiven && quotaGiven) return res.status(400).json({ error: 'grantDays 与 grantQuota 只能指定其一' });

  let days: number | undefined;
  let quota: number | undefined;
  if (daysGiven) {
    days = Number(grantDays);
    if (!Number.isInteger(days) || days <= 0 || days > 3650) return res.status(400).json({ error: 'grantDays 须为 1-3650 的整数' });
  }
  if (quotaGiven) {
    quota = Number(grantQuota);
    if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) return res.status(400).json({ error: 'grantQuota 须为 1-100000 的整数' });
  }

  const cfg = paymentConfig();
  const isCodeMode = cfg.confirmMode === 'code';
  if (days == null && quota == null) days = cfg.defaultDays; // 两者皆空按默认

  const modules = [order.module as LicenseModuleId];
  let grantedCode: string | undefined;
  if (isCodeMode) {
    grantedCode = quota != null
      ? batchGenerateQuotaCodes(modules, quota, 1, jwtSecret())[0]
      : batchGenerateRedeemCodes(modules, days!, 1, jwtSecret())[0];
  } else {
    const table = order.userId ? store.userGrants : store.grants;
    const key = order.userId ?? order.deviceId;
    table[key] = mergeGrants(table[key] ?? [], modules, quota != null ? 0 : days!, quota);
  }

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : undefined;
  const confirmed = setPayOrderStatus(store, order.id, 'confirmed', {
    ...(adminNote ? { adminNote } : {}),
    ...(grantedCode ? { grantedCode } : {}),
  })!;

  const grantDesc = quota != null ? `+${quota} 次` : `+${days} 天`;
  appendAudit(store, {
    action: 'pay-confirm',
    target: order.id,
    detail: `确认收款订单 ${order.id}（${order.module}，${grantDesc}，${isCodeMode ? `生成码 ${grantedCode}` : '直接授权'}）操作人：${adminActorFromAuth(req.headers.authorization)}`,
  });
  saveStore(store);
  return res.json({ order: confirmed, ...(grantedCode ? { code: grantedCode } : {}) });
});

// P3 拒绝收款订单（填备注；无授权落库、无码生成）
adminRouter.post('/api/admin/pay-orders/:id/reject', (req, res) => {
  const store = loadStore();
  const order = getPayOrder(store, req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  if (order.status !== 'pending') return res.status(409).json({ error: '订单已处理（非待确认状态）' });

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : undefined;
  const rejected = setPayOrderStatus(store, order.id, 'rejected', adminNote ? { adminNote } : {})!;

  appendAudit(store, {
    action: 'pay-reject',
    target: order.id,
    detail: `拒绝收款订单 ${order.id}（${order.module}${adminNote ? `，备注：${adminNote}` : ''}）操作人：${adminActorFromAuth(req.headers.authorization)}`,
  });
  saveStore(store);
  return res.json({ order: rejected });
});
```

- [x] **Step 6: 运行验证通过**

Run: `npx vitest run tests/server/admin.test.ts -t "次数轨授权双轨计数"`
Expected: PASS（activeGrants=2、pendingPayOrders=1）

Run: `npx vitest run tests/server/admin.test.ts`
Expected: 全部 PASS（既有 9 个 describe 零回归——L757 现有 stats 断言 activeGrants=1 不受双轨改造影响：seedStore 无次数轨授权）

Run: `npm run typecheck`
Expected: 无错误输出（admin.ts 新增 import/端点、admin.test.ts 种子对象字段均通过）

- [x] **Step 7: 提交**

```bash
git add server/routes/admin.ts tests/server/admin.test.ts
git commit -m "feat(pay): 后台收款 API——pay-orders 列表/确认/拒绝 + getStats 双轨计数与 pendingPayOrders"
```

---

## Task 3.4: 前端三段式购买——licenseStore pay 三 action + ModuleGatePay 子组件

规格依据：spec 5.5。目标：licenseStore 新增 `payInfo` / `submitPayOrder` / `listPayOrders` 三个 action；ModuleGate 锁定卡内购买流程改为三段式（① 查看收款码 → ② 提交凭证 → ③ 查询状态）。三段式 UI 拆为独立子组件 `src/components/panels/ModuleGatePay.tsx`（新建，ModuleGate 单文件保持聚焦）；展示纯逻辑（状态徽标映射 / 提交预校验 / 列表排序）抽为 `src/utils/payOrders.ts` 纯函数供 node 直测——vitest 环境为 node 无 jsdom（见 vitest.config.ts），组件不可直测，沿用 Task 2.6 licenseDualTrack 的纯函数直测惯例。

**Files:**
- Create: `src/utils/payOrders.ts`（payStatusMeta / validatePaySubmit / sortPayOrdersDesc）
- Create: `src/components/panels/ModuleGatePay.tsx`（三段式购买子组件）
- Modify: `src/stores/licenseStore.ts`（PayOrderView 接口 L18 后；LicenseState 签名 L111 后；实现插 isModuleDisabled 之后）
- Modify: `src/components/panels/ModuleGate.tsx`（import + 锁定卡"购买渠道"说明区替换为 ModuleGatePay 挂载）
- Test: `tests/utils/pay_orders.test.ts`（新建）

- [x] **Step 1: 写失败测试——tests/utils/pay_orders.test.ts（新建）**

```ts
/**
 * P3 收款订单展示纯逻辑（ModuleGatePay 三段式依赖；vitest node 环境直测，
 * 组件本身不可测，沿用 tests/utils/license_dual_track.test.ts 模式）
 */
import { describe, it, expect } from 'vitest';
import { payStatusMeta, validatePaySubmit, sortPayOrdersDesc } from '../../src/utils/payOrders';

describe('payStatusMeta 状态徽标映射', () => {
  it('三态映射：待确认/已确认/已拒绝', () => {
    expect(payStatusMeta('pending')).toEqual({ label: '待确认', tone: 'amber' });
    expect(payStatusMeta('confirmed')).toEqual({ label: '已确认', tone: 'green' });
    expect(payStatusMeta('rejected')).toEqual({ label: '已拒绝', tone: 'red' });
  });
  it('未知状态兜底（label 原样返回，红色警示）', () => {
    expect(payStatusMeta('unknown')).toEqual({ label: 'unknown', tone: 'red' });
  });
});

describe('validatePaySubmit 提交预校验（与服务端 license.ts 校验对齐）', () => {
  it('交易单号必填且 ≤64', () => {
    expect(validatePaySubmit('  ', undefined)).toBe('请输入交易单号');
    expect(validatePaySubmit('x'.repeat(65), undefined)).toBe('交易单号过长（≤64 字符）');
    expect(validatePaySubmit('微信-20260810-001', undefined)).toBeNull();
  });
  it('金额可选：正数且 ≤100000，非法（负数/超限/NaN）报错', () => {
    expect(validatePaySubmit('x', -1)).toContain('金额');
    expect(validatePaySubmit('x', 100001)).toContain('金额');
    expect(validatePaySubmit('x', NaN)).toContain('金额');
    expect(validatePaySubmit('x', 9.9)).toBeNull();
    expect(validatePaySubmit('x', undefined)).toBeNull();
  });
});

describe('sortPayOrdersDesc 列表按提交时间倒序', () => {
  it('倒序排列且不改变原数组', () => {
    const input = [
      { id: 'a', submittedAt: 100 },
      { id: 'b', submittedAt: 300 },
      { id: 'c', submittedAt: 200 },
    ];
    expect(sortPayOrdersDesc(input).map(o => o.id)).toEqual(['b', 'c', 'a']);
    expect(input.map(o => o.id)).toEqual(['a', 'b', 'c']); // 原数组不变（浅拷贝）
  });
});
```

- [x] **Step 2: 运行验证失败**

Run: `npx vitest run tests/utils/pay_orders.test.ts`
Expected: FAIL——`Cannot find module '../../src/utils/payOrders'`

- [x] **Step 3: 实现——src/utils/payOrders.ts（新建）**

```ts
/**
 * P3 收款订单展示纯逻辑（ModuleGatePay 三段式依赖；无 React 依赖可 node 直测）
 */

export type PayOrderStatus = 'pending' | 'confirmed' | 'rejected';

/** 状态徽标元数据：label 文案 + tone 色调（amber=待确认 / green=已确认 / red=已拒绝） */
export const PAY_STATUS_META: Record<PayOrderStatus, { label: string; tone: 'amber' | 'green' | 'red' }> = {
  pending: { label: '待确认', tone: 'amber' },
  confirmed: { label: '已确认', tone: 'green' },
  rejected: { label: '已拒绝', tone: 'red' },
};

/** 状态 → 徽标元数据（未知状态兜底：label 原样返回、红色警示） */
export function payStatusMeta(status: string): { label: string; tone: 'amber' | 'green' | 'red' } {
  return PAY_STATUS_META[status as PayOrderStatus] ?? { label: status, tone: 'red' };
}

/**
 * 提交预校验（与服务端 license.ts POST /api/license/pay/orders 校验对齐：
 * note 必填 ≤64、amount 可选正数 ≤100000）。返回错误文案；null=通过。
 */
export function validatePaySubmit(note: string, amount: number | undefined): string | null {
  const trimmed = note.trim();
  if (!trimmed) return '请输入交易单号';
  if (trimmed.length > 64) return '交易单号过长（≤64 字符）';
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0 || amount > 100000)) {
    return '金额非法（可选，正数且 ≤100000）';
  }
  return null;
}

/** 订单列表按提交时间倒序（服务端已倒序，前端兜底；不改变原数组） */
export function sortPayOrdersDesc<T extends { submittedAt: number }>(orders: T[]): T[] {
  return [...orders].sort((a, b) => b.submittedAt - a.submittedAt);
}
```

- [x] **Step 4: 运行验证通过**

Run: `npx vitest run tests/utils/pay_orders.test.ts`
Expected: 全部 PASS（3 组用例）

- [x] **Step 5: licenseStore 三 action** — Modify `src/stores/licenseStore.ts`

5a. PayOrderView 接口（L18 LicenseGrant `}` 之后）加：

```ts
/** P3 收款单视图（服务端 PaymentOrder 的返回结构，前端不可 import server 类型故本地声明） */
export interface PayOrderView {
  id: string;
  deviceId: string;
  userId?: string;
  module: string;
  amount?: number;
  payChannel: string;
  status: 'pending' | 'confirmed' | 'rejected';
  submittedAt: number;
  confirmedAt?: number;
  note: string;
  adminNote?: string;
  grantedCode?: string;
}
```

5b. LicenseState 接口（L111 `isModuleDisabled: (module: string) => boolean;` 之后）加三个 action 签名：

```ts
  isModuleDisabled: (module: string) => boolean;
  /** P3 收款码配置（脱敏：enabled + 图/文案；未配置 enabled=false） */
  payInfo: () => Promise<{ enabled: boolean; personalQrImage?: string; personalQrText?: string }>;
  /** P3 提交收款凭证（登录态自动带 Authorization 关联账号） */
  submitPayOrder: (input: {
    module: string;
    note: string;
    amount?: number;
  }) => Promise<{ ok: boolean; error?: string; order?: PayOrderView }>;
  /** P3 本设备订单列表（按 submittedAt 倒序） */
  listPayOrders: () => Promise<{ ok: boolean; error?: string; orders?: PayOrderView[] }>;
```

5c. 实现（L317 `isModuleDisabled: (module) => ...` 之后、`}));` 之前）加：

```ts
  isModuleDisabled: (module: string) => {
    return get().moduleFlags[module]?.enabled === false;
  },

  payInfo: async () => {
    try {
      const res = await fetch('/api/license/pay/info');
      if (!res.ok) return { enabled: false };
      const data = await res.json();
      return { enabled: !!data.enabled, ...(data.personalQrImage ? { personalQrImage: data.personalQrImage } : {}), ...(data.personalQrText ? { personalQrText: data.personalQrText } : {}) };
    } catch {
      return { enabled: false }; // 服务不可达视为渠道未开通，不阻塞锁定卡
    }
  },

  submitPayOrder: async ({ module, note, amount }) => {
    try {
      const { token, deviceId } = get();
      const res = await fetch('/api/license/pay/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // 登录态提交 → 服务端关联账号（授权入账号轨道可跨设备）
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ deviceId, module, note, ...(amount !== undefined ? { amount } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `提交失败(${res.status})` };
      return { ok: true, order: data.order };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },

  listPayOrders: async () => {
    try {
      const res = await fetch(`/api/license/pay/orders?deviceId=${encodeURIComponent(get().deviceId)}`);
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || `查询失败(${res.status})` };
      return { ok: true, orders: data.orders ?? [] };
    } catch {
      return { ok: false, error: '网络异常，请稍后重试' };
    }
  },
}));
```

- [x] **Step 6: 新建 src/components/panels/ModuleGatePay.tsx（三段式购买子组件）**

```tsx
/**
 * P3 个人收款购买流程（ModuleGate 锁定卡内三段式）
 *
 * ① 查看收款码（GET /api/license/pay/info：收款码图 + 说明；未配置则提示渠道未开通）
 * ② 提交凭证（模块选择 + 交易单号 + 可选金额 → POST /api/license/pay/orders，前端预校验）
 * ③ 查询状态（GET /api/license/pay/orders：订单列表 + 状态徽标）
 *
 * 登录态提交自动关联账号（授权入账号轨道）；匿名提交绑定当前设备。
 */
import React, { useEffect, useState } from 'react';
import { QrCode, Send, ListChecks, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { MODULE_LABELS } from './ModuleGate.tsx';
import { useLicenseStore, type LicenseUser, type PayOrderView } from '../../stores/licenseStore.ts';
import { payStatusMeta, validatePaySubmit, sortPayOrdersDesc } from '../../utils/payOrders.ts';

interface ModuleGatePayProps {
  /** 本门可购模块（ModuleGate 传入；单一=固定展示，多选=下拉切换） */
  modules: string[];
  /** 当前登录用户（null=匿名；登录态提交关联账号可跨设备） */
  user: LicenseUser | null;
}

const ModuleGatePay: React.FC<ModuleGatePayProps> = ({ modules, user }) => {
  const { payInfo, submitPayOrder, listPayOrders } = useLicenseStore();
  const [step, setStep] = useState<'info' | 'submit' | 'list'>('info');
  const [pay, setPay] = useState<{ enabled: boolean; personalQrImage?: string; personalQrText?: string } | null>(null);
  const [orders, setOrders] = useState<PayOrderView[]>([]);
  const [module, setModule] = useState(modules[0]);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // ① 进入组件/切回第一步时拉取收款码配置
  useEffect(() => {
    if (step === 'info') void payInfo().then(setPay);
  }, [step, payInfo]);

  const loadOrders = async () => {
    setBusy(true);
    const r = await listPayOrders();
    setBusy(false);
    if (r.ok) setOrders(sortPayOrdersDesc(r.orders ?? []));
    else setMessage({ ok: false, text: r.error ?? '查询失败' });
  };

  // ③ 切入列表步骤时自动拉取
  useEffect(() => {
    if (step === 'list') void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handleSubmit = async () => {
    if (busy) return;
    const parsedAmount = amount.trim() ? Number(amount) : undefined;
    const err = validatePaySubmit(note, parsedAmount);
    if (err) {
      setMessage({ ok: false, text: err });
      return;
    }
    setBusy(true);
    setMessage(null);
    const r = await submitPayOrder({ module, note: note.trim(), ...(parsedAmount !== undefined ? { amount: parsedAmount } : {}) });
    setBusy(false);
    if (r.ok) {
      setMessage({ ok: true, text: '凭证已提交，等待人工确认' });
      setNote('');
      setAmount('');
      setStep('list');
    } else {
      setMessage({ ok: false, text: r.error ?? '提交失败' });
    }
  };

  // 渠道未开通（未配置收款码）→ 只提示，不展示表单
  if (pay && !pay.enabled) {
    return (
      <div className="text-[11px] text-slate-400 leading-relaxed border-t border-[#2a2a4e] pt-3">
        个人收款渠道未开通，请通过兑换码平台购买激活。
      </div>
    );
  }

  return (
    <div className="border-t border-[#2a2a4e] pt-3 space-y-3">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        {[
          { id: 'info' as const, label: '① 查看收款码', icon: QrCode },
          { id: 'submit' as const, label: '② 提交凭证', icon: Send },
          { id: 'list' as const, label: '③ 查询状态', icon: ListChecks },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setStep(t.id)}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${step === t.id ? 'bg-amber-500/15 text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {step === 'info' && (
        <div className="space-y-2">
          {pay?.personalQrImage && (
            <img
              src={pay.personalQrImage}
              alt="收款码"
              className="w-40 h-40 rounded-lg border border-[#2a2a4e] mx-auto block object-contain"
            />
          )}
          {pay?.personalQrText && <p className="text-[11px] text-slate-400 leading-relaxed">{pay.personalQrText}</p>}
          <Button
            variant="outline"
            onClick={() => setStep('submit')}
            className="w-full h-auto py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 border-transparent"
          >
            我已完成转账，去提交凭证
          </Button>
        </div>
      )}

      {step === 'submit' && (
        <div className="space-y-2">
          {modules.length > 1 ? (
            <select
              value={module}
              onChange={e => setModule(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
            >
              {modules.map(m => (
                <option key={m} value={m}>{MODULE_LABELS[m] ?? m}</option>
              ))}
            </select>
          ) : (
            <div className="text-xs text-slate-300">{MODULE_LABELS[module] ?? module}</div>
          )}
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="交易单号（必填，≤64 字符）"
            spellCheck={false}
            className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
          />
          <input
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="金额（可选）"
            inputMode="decimal"
            className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#141432] border border-[#2a2a4e] text-slate-200 outline-none focus:border-amber-500"
          />
          <Button
            variant="outline"
            onClick={handleSubmit}
            disabled={busy || !note.trim()}
            className="w-full h-auto py-2 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 hover:text-slate-900 disabled:opacity-40 border-transparent"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : '提交凭证'}
          </Button>
          {!user && (
            <p className="text-[10px] text-amber-400/80">未登录提交的订单将绑定当前设备；登录后授权可跨设备。</p>
          )}
        </div>
      )}

      {step === 'list' && (
        <div className="space-y-2">
          {orders.length === 0 && !busy && <div className="text-[11px] text-slate-500">暂无订单记录</div>}
          {orders.map(o => {
            const meta = payStatusMeta(o.status);
            const toneCls =
              meta.tone === 'green'
                ? 'text-green-400 border-green-500/40'
                : meta.tone === 'red'
                  ? 'text-red-400 border-red-500/40'
                  : 'text-amber-400 border-amber-500/40';
            return (
              <div key={o.id} className="text-[11px] text-slate-300 bg-[#141432] rounded-lg p-2 space-y-1 border border-[#2a2a4e]">
                <div className="flex items-center justify-between gap-2">
                  <span>{MODULE_LABELS[o.module] ?? o.module}</span>
                  <span className={`px-1.5 py-0.5 rounded border shrink-0 ${toneCls}`}>{meta.label}</span>
                </div>
                <div className="text-slate-500 break-all">
                  单号：{o.note}
                  {o.amount != null ? ` · ${o.amount} 元` : ''}
                </div>
                <div className="text-slate-500">
                  {new Date(o.submittedAt).toLocaleString()}
                  {o.confirmedAt ? ` · 确认于 ${new Date(o.confirmedAt).toLocaleString()}` : ''}
                </div>
                {o.grantedCode && <div className="text-green-400/90 break-all">兑换码：{o.grantedCode}</div>}
                {o.adminNote && <div className="text-slate-500">备注：{o.adminNote}</div>}
              </div>
            );
          })}
          <Button
            variant="outline"
            onClick={loadOrders}
            disabled={busy}
            className="w-full h-auto py-1.5 rounded-lg text-[11px] text-slate-300 bg-transparent border border-[#2a2a4e]"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '重新查询'}
          </Button>
        </div>
      )}

      {message && (
        <div className={`flex items-center gap-1.5 text-[11px] ${message.ok ? 'text-green-400' : 'text-red-400'}`}>
          {message.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {message.text}
        </div>
      )}
    </div>
  );
};

export default ModuleGatePay;
```

- [x] **Step 7: ModuleGate 挂载** — Modify `src/components/panels/ModuleGate.tsx`

7a. import（L13 `import { useLicenseStore, findQuotaGrant } from '../../stores/licenseStore.ts';` 之后）追加：

```ts
import ModuleGatePay from './ModuleGatePay.tsx';
```

7b. 锁定卡"购买渠道"说明区（当前文本 `购买渠道：① 兑换码平台在线自动发码（推荐）；② 个人收款码转账后凭订单口令人工发码。官方微信/支付宝支付通道筹备中。` 整块 div，位于 grants 列表之后）替换为：

```tsx
        <ModuleGatePay modules={modules} user={user} />

        <div className="text-[10px] text-slate-500 leading-relaxed border-t border-[#2a2a4e] pt-3">
          兑换码平台购买：catfk.com 云猫寄售在线自动发码（推荐，即时激活）。
          {!user && (
            <span className="block mt-1 text-amber-400/80">
              提示：先在「账户」页登录后再兑换，授权将绑定账号，可跨设备使用。
            </span>
          )}
        </div>
```

- [x] **Step 8: 运行验证通过**

Run: `npx vitest run tests/utils/pay_orders.test.ts`
Expected: 全部 PASS

Run: `npx eslint src/utils/payOrders.ts src/stores/licenseStore.ts src/components/panels/ModuleGate.tsx src/components/panels/ModuleGatePay.tsx`
Expected: 无错误（ModuleGatePay 三态嵌套三元 eslint 通过；listPayOrders 的 fetch URL 模板串不触发 no-template-curly-in-string）

Run: `npm run typecheck`
Expected: 无错误输出（PayOrderView/三 action 签名与实现、ModuleGatePay props、ModuleGate 挂载均通过）

- [x] **Step 9: 提交**

```bash
git add src/utils/payOrders.ts src/components/panels/ModuleGatePay.tsx src/stores/licenseStore.ts src/components/panels/ModuleGate.tsx tests/utils/pay_orders.test.ts
git commit -m "feat(pay): 前端三段式购买——licenseStore pay 三 action + ModuleGatePay 子组件 + payOrders 纯逻辑"
```

---

## Task 3.5: 后台收款确认 Tab——PaymentsTab 新建 + AdminPanel 挂载（徽标复用 stats.pendingPayOrders）

规格依据：spec 5.6（待确认列表 + **手动刷新按钮** + 确认弹窗【补授权——输入天数或次数；或自动发码——生成码展示复制】+ 拒绝填备注 + 历史列表含 grantedCode 展示）+ spec 5.4（GET /api/admin/pay-orders 返回 `{ orders }`，每单 = PaymentOrder 全字段 + 可选 join `user { userId,name,phone?,email?,source?,createdAt }`）。目标：后台新增「收款确认」Tab——挂载即拉取一次全部订单（`?status=all`），前端 `useMemo` 分「待确认 / 历史」两区（零额外请求，切 Tab 不自动刷新，符合 spec 5.6）；确认弹窗两选项卡与 Task 3.3 confirm 端点四象限完全兼容（补授权 = 传 `grantDays`/`grantQuota` 二选一，自动发码 = 不传参数走服务端默认）；拒绝弹窗备注必填（对齐 reject 端点 `adminNote`）；状态徽标复用 Task 3.4 `payStatusMeta`（不重复定义）；Tab 按钮红色数字徽标**直接复用 AdminPanel 已加载的 `stats.pendingPayOrders`**（Task 3.3 getStats 已含该字段，loadStats 挂载时已拉取一次，零额外请求）。

前端组件不可直测（vitest 为 node 环境无 jsdom，沿用 Task 3.4 结论），本任务以 typecheck + eslint + 全量测试回归验证；端点级 HTTP 流转测试集中在 Task 3.6。

**Files:**
- Create: `src/components/admin/PaymentsTab.tsx`
- Modify: `src/components/admin/shared.ts`（StatsView L99 `disabledModules: number;` 之后加 `pendingPayOrders: number;`）
- Modify: `src/components/admin/AdminPanel.tsx`（lucide import L12 加 Wallet、TabId L26、TABS L28-38、lazy import L18 后、渲染分支 L117-125、Tab 按钮 L103-113 加徽标）

- [x] **Step 1: shared.ts StatsView 加 pendingPayOrders 字段** — Modify `src/components/admin/shared.ts`

L99 行：

```ts
  disabledModules: number;
```

改为：

```ts
  disabledModules: number;
  /** P3 待确认收款订单数（getStats 返回，AdminPanel 徽标与 OverviewTab 共用） */
  pendingPayOrders: number;
```

- [x] **Step 2: 新建 PaymentsTab.tsx** — Create `src/components/admin/PaymentsTab.tsx`

完整组件（模式参照 CodesTab：wrap/useCallback + adminFetch + 共享样式常量；列表数据契约对齐 Task 3.3 `GET /api/admin/pay-orders`）：

```tsx
/**
 * R10 后台管理 — 收款确认 Tab
 *
 * 待确认列表（status=pending）+ 手动刷新 + 确认弹窗（「补授权」grantDays/grantQuota 互斥二选一
 * 或「自动发码」不传参数走服务端默认）+ 拒绝（备注必填）+ 历史列表（confirmed/rejected，含 grantedCode）。
 * 数据契约对齐 server/routes/admin.ts P3 三端点（GET pay-orders join 用户信息 / confirm / reject）。
 * 挂载拉取一次 ?status=all，前端 useMemo 分两区，切 Tab 不自动刷新。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Wallet, RefreshCw, Loader2, CheckCircle2, XCircle, Copy, Check } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls, dangerBtnCls } from './shared';
import { MODULE_LABELS } from '../panels/ModuleGate.tsx';
import { payStatusMeta } from '../../utils/payOrders.ts';
import { type PayOrderView } from '../../stores/licenseStore.ts';

/** 后台列表视图 = 用户端 PayOrderView + join 用户信息（GET /api/admin/pay-orders 返回结构） */
interface PayOrderAdminView extends PayOrderView {
  user?: { userId: string; name: string; phone?: string; email?: string; source?: string; createdAt: number };
}

/** 确认弹窗模式：补授权（传 grantDays/grantQuota 二选一）/ 自动发码（不传参数走服务端默认） */
type ConfirmMode = 'grant' | 'code';

const PAY_CHANNEL_LABELS: Record<string, string> = {
  wx: '微信',
  alipay: '支付宝',
  card: '银行卡',
};

const shortId = (id: string): string => (id.length > 12 ? `${id.slice(0, 10)}…` : id);

const PaymentsTab: React.FC = () => {
  const token = useAdminToken();
  const [orders, setOrders] = useState<PayOrderAdminView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // 确认弹窗状态
  const [confirmTarget, setConfirmTarget] = useState<PayOrderAdminView | null>(null);
  const [confirmMode, setConfirmMode] = useState<ConfirmMode>('grant');
  const [grantDays, setGrantDays] = useState('');
  const [grantQuota, setGrantQuota] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [copied, setCopied] = useState(false);
  // 拒绝弹窗状态
  const [rejectTarget, setRejectTarget] = useState<PayOrderAdminView | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const loadOrders = useCallback(() => wrap(async () => {
    const b = await adminFetch('/api/admin/pay-orders?status=all', token);
    setOrders(b.orders ?? []);
  }), [token, wrap]);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  // 挂载时拉取一次；前端分两区（零额外请求）
  const pending = useMemo(() => orders.filter(o => o.status === 'pending'), [orders]);
  const done = useMemo(() => orders.filter(o => o.status !== 'pending'), [orders]);

  const openConfirm = useCallback((o: PayOrderAdminView) => {
    setConfirmTarget(o);
    setConfirmMode('grant');
    setGrantDays('');
    setGrantQuota('');
    setCopiedCode('');
  }, []);

  const doConfirm = useCallback(() => wrap(async () => {
    if (!confirmTarget) return;
    const days = grantDays.trim();
    const quota = grantQuota.trim();
    const body: Record<string, string> = {};
    if (days) body.grantDays = days;
    if (quota) body.grantQuota = quota;
    const b = await adminFetch(`/api/admin/pay-orders/${confirmTarget.id}/confirm`, token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (b.code) {
      // 自动发码（或服务端 code 模式）：展示码待复制，弹窗保持打开
      setCopiedCode(b.code);
    } else {
      setConfirmTarget(null);
      setMsg({ ok: true, text: `订单 ${shortId(confirmTarget.id)} 已确认并授权` });
      await loadOrders();
    }
  }), [confirmTarget, grantDays, grantQuota, token, wrap, loadOrders]);

  const doReject = useCallback(() => wrap(async () => {
    if (!rejectTarget) return;
    const note = rejectNote.trim();
    if (!note) { setMsg({ ok: false, text: '请填写拒绝备注' }); return; }
    await adminFetch(`/api/admin/pay-orders/${rejectTarget.id}/reject`, token, {
      method: 'POST',
      body: JSON.stringify({ adminNote: note }),
    });
    setRejectTarget(null);
    setRejectNote('');
    setMsg({ ok: true, text: `订单 ${shortId(rejectTarget.id)} 已拒绝` });
    await loadOrders();
  }), [rejectTarget, rejectNote, token, wrap, loadOrders]);

  const copyCode = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 剪贴板不可用（非 https/权限）：提示手动选择
      setMsg({ ok: false, text: '复制失败，请手动选择文本复制' });
    }
  }, []);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 待确认列表 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Wallet className="w-3.5 h-3.5 text-amber-400" /> 待确认订单
            <span className="text-[10px] text-slate-500">（{pending.length}）挂载自动拉取，切 Tab 不自动刷新</span>
          </div>
          <button onClick={loadOrders} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>
        {pending.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无待确认订单。</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {pending.map(o => (
              <div key={o.id} className="rounded-lg bg-theme-inset/60 border border-amber-500/20 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-medium text-amber-200">{MODULE_LABELS[o.module] ?? o.module}</span>
                    <span className="text-[10px] text-slate-500">
                      {PAY_CHANNEL_LABELS[o.payChannel] ?? o.payChannel}
                      {o.amount ? ` · ¥${o.amount}` : ''}
                    </span>
                    <span className="text-[10px] text-slate-500 whitespace-nowrap">
                      {new Date(o.submittedAt).toLocaleString('zh-CN', { hour12: false })}
                    </span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button onClick={() => openConfirm(o)} disabled={busy} className={btnCls}>
                      <CheckCircle2 className="w-3 h-3" /> 确认
                    </button>
                    <button onClick={() => setRejectTarget(o)} disabled={busy} className={dangerBtnCls}>
                      <XCircle className="w-3 h-3" /> 拒绝
                    </button>
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  目标：{o.user ? `${o.user.name}（${o.user.phone ?? o.user.email ?? o.user.userId}）` : o.deviceId}
                  {o.note ? ` · 口令：${o.note}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 历史列表 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> 历史订单（{done.length}）
        </div>
        {done.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无已处理订单。</div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-theme/50 text-left">
                  <th className="py-1 pr-2 font-normal">时间</th>
                  <th className="py-1 pr-2 font-normal">模块</th>
                  <th className="py-1 pr-2 font-normal">状态</th>
                  <th className="py-1 pr-2 font-normal">目标</th>
                  <th className="py-1 pr-2 font-normal">授权码</th>
                  <th className="py-1 font-normal">备注</th>
                </tr>
              </thead>
              <tbody>
                {done.map(o => {
                  const meta = payStatusMeta(o.status);
                  const toneCls = meta.tone === 'green'
                    ? 'bg-green-500/15 text-green-400'
                    : meta.tone === 'amber'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-red-500/15 text-red-400';
                  return (
                    <tr key={o.id} className="text-slate-300 border-b border-theme/30">
                      <td className="py-1 pr-2 text-slate-500 whitespace-nowrap">
                        {new Date(o.confirmedAt ?? o.submittedAt).toLocaleString('zh-CN', { hour12: false })}
                      </td>
                      <td className="py-1 pr-2 text-amber-300">{MODULE_LABELS[o.module] ?? o.module}</td>
                      <td className="py-1 pr-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${toneCls}`}>{meta.label}</span>
                      </td>
                      <td className="py-1 pr-2 text-slate-400 truncate max-w-[120px]">
                        {o.user ? o.user.name : o.deviceId}
                      </td>
                      <td className="py-1 pr-2">
                        {o.grantedCode ? (
                          <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                            <span className="truncate max-w-[110px]">{o.grantedCode}</span>
                            <button onClick={() => copyCode(o.grantedCode!)} className="text-slate-500 hover:text-slate-300 cursor-pointer shrink-0" title="复制授权码">
                              {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-1 text-slate-500 truncate max-w-[140px]">{o.adminNote ?? o.note ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 确认弹窗 */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center" onClick={() => setConfirmTarget(null)}>
          <div className="bg-[#141432] border border-[#2a2a4e] rounded-xl p-4 w-[440px] max-w-[90vw] space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-slate-200">
                <Wallet className="w-3.5 h-3.5 inline mr-1 text-amber-400" /> 确认订单 {shortId(confirmTarget.id)}
              </div>
              <button onClick={() => setConfirmTarget(null)} className="text-slate-500 hover:text-slate-300 text-xs cursor-pointer">✕</button>
            </div>
            <div className="text-[11px] text-slate-400">
              {MODULE_LABELS[confirmTarget.module] ?? confirmTarget.module} · {PAY_CHANNEL_LABELS[confirmTarget.payChannel] ?? confirmTarget.payChannel}
              {confirmTarget.amount ? ` · ¥${confirmTarget.amount}` : ''} · {new Date(confirmTarget.submittedAt).toLocaleString('zh-CN', { hour12: false })}
            </div>
            {confirmTarget.note && <div className="text-[11px] text-slate-400">订单口令：{confirmTarget.note}</div>}

            <div className="flex gap-1 p-1 rounded-lg bg-[#0d0d24]">
              <button
                onClick={() => setConfirmMode('grant')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${confirmMode === 'grant' ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
              >补授权</button>
              <button
                onClick={() => setConfirmMode('code')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${confirmMode === 'code' ? 'bg-amber-500/90 text-slate-900' : 'text-slate-400 hover:text-slate-200'}`}
              >自动发码</button>
            </div>

            {confirmMode === 'grant' ? (
              <div className="space-y-2">
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min={1} max={3650} value={grantDays}
                    onChange={e => { setGrantDays(e.target.value); if (e.target.value) setGrantQuota(''); }}
                    placeholder="天数（1-3650）" className={`${inputCls} flex-1`}
                  />
                </div>
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min={1} max={100000} value={grantQuota}
                    onChange={e => { setGrantQuota(e.target.value); if (e.target.value) setGrantDays(''); }}
                    placeholder="次数（1-100000）" className={`${inputCls} flex-1`}
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  天数与次数二选一，互斥；都留空按系统默认（30 天）。次数轨授权按剩余次数判定，到期视为已用完。落轨方式（直接授权/生成码）由服务端收款模式配置决定。
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                不手动指定授权参数，完全按服务端默认执行：直接授权模式按默认 30 天落轨；发码模式生成默认时间码。若生成码，确认后在此展示并复制，由用户在前台核销激活（不入台账）。
              </p>
            )}

            {copiedCode && (
              <div className="rounded-lg bg-[#0d0d24] border border-amber-500/40 p-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-amber-300 break-all">{copiedCode}</span>
                <button onClick={() => copyCode(copiedCode)} className={btnCls}>
                  {copied ? <Check className="w-3 h-3 text-green-300" /> : <Copy className="w-3 h-3" />}
                  {copied ? '已复制' : '复制'}
                </button>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmTarget(null)} className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer">取消</button>
              <button onClick={doConfirm} disabled={busy} className={btnCls}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} 确认收款
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 拒绝弹窗 */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center" onClick={() => setRejectTarget(null)}>
          <div className="bg-[#141432] border border-[#2a2a4e] rounded-xl p-4 w-[440px] max-w-[90vw] space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-slate-200">
                <XCircle className="w-3.5 h-3.5 inline mr-1 text-red-400" /> 拒绝订单 {shortId(rejectTarget.id)}
              </div>
              <button onClick={() => setRejectTarget(null)} className="text-slate-500 hover:text-slate-300 text-xs cursor-pointer">✕</button>
            </div>
            <div className="text-[11px] text-slate-400">
              {MODULE_LABELS[rejectTarget.module] ?? rejectTarget.module} · {PAY_CHANNEL_LABELS[rejectTarget.payChannel] ?? rejectTarget.payChannel}
              {rejectTarget.amount ? ` · ¥${rejectTarget.amount}` : ''} · {new Date(rejectTarget.submittedAt).toLocaleString('zh-CN', { hour12: false })}
            </div>
            <textarea
              value={rejectNote}
              onChange={e => setRejectNote(e.target.value)}
              rows={3}
              placeholder="拒绝备注（必填，≤200 字，写入操作日志）"
              className={`${inputCls} w-full resize-none`}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectTarget(null)} className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 cursor-pointer">取消</button>
              <button onClick={doReject} disabled={busy} className={dangerBtnCls}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />} 确认拒绝
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsTab;
```

- [x] **Step 3: AdminPanel 挂载** — Modify `src/components/admin/AdminPanel.tsx`

3a. lucide import（L11-13 块）加 Wallet：

```tsx
import {
  ShieldAlert, LayoutDashboard, Users, Ticket, Boxes, Braces, ScrollText, Settings2, Loader2, UserSearch, Database, Wallet,
} from 'lucide-react';
```

3b. lazy import（L18 `const CodesTab = React.lazy(() => import('./CodesTab'));` 之后）加：

```tsx
const PaymentsTab = React.lazy(() => import('./PaymentsTab'));
```

3c. TabId（L26）加 'payments'（codes 之后）：

```ts
type TabId = 'overview' | 'users' | 'codes' | 'payments' | 'modules' | 'caches' | 'api' | 'logs' | 'settings' | 'profile';
```

3d. TABS（L31 `{ id: 'codes', ... }` 之后）加：

```tsx
  { id: 'payments', label: '收款确认', icon: <Wallet className="w-3.5 h-3.5" /> },
```

3e. Tab 按钮（L103-113 map 内 `{t.icon} {t.label}` 之后）加徽标——直接复用 loadStats 已加载的 stats.pendingPayOrders（getStats 已含该字段，零额外请求）：

```tsx
            {t.icon} {t.label}
            {t.id === 'payments' && !!stats?.pendingPayOrders && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
                {stats.pendingPayOrders}
              </span>
            )}
```

3f. 渲染分支（L119 `{tab === 'codes' && <CodesTab />}` 之后）加：

```tsx
        {tab === 'payments' && <PaymentsTab />}
```

- [x] **Step 4: 运行验证通过**

Run: `npm run typecheck`
Expected: 无错误输出（StatsView 加字段后 AdminPanel/OverviewTab 引用不破坏；PaymentsTab 的 PayOrderAdminView extends PayOrderView、adminFetch 返回 any、lucide Wallet 存在）

Run: `npx eslint src/components/admin/PaymentsTab.tsx src/components/admin/AdminPanel.tsx src/components/admin/shared.ts`
Expected: 无错误（PaymentsTab 三态嵌套三元 eslint 通过；hooks 依赖数组完整）

Run: `npm run test`
Expected: 全部 PASS（回归：Task 3.4 pay_orders.test.ts、阶段2 license 双轨测试、Task 3.3 admin.test.ts 均不受影响——前端类型改动不影响服务端测试）

- [x] **Step 5: 提交**

```bash
git add src/components/admin/PaymentsTab.tsx src/components/admin/shared.ts src/components/admin/AdminPanel.tsx
git commit -m "feat(pay): 后台收款确认 Tab——PaymentsTab 新建挂载 + 确认/拒绝弹窗 + 待确认/历史列表 + Tab 徽标复用 stats"
```

---

## Task 3.6: 后台收款端点集成测试——admin.test.ts pay 流转（license 提交→admin 确认/拒绝→用户端查询）

规格依据：spec 5.4（pay-orders 三端点契约）+ spec 5.6（确认/拒绝操作语义）+ spec 5.7（流转断言口径："提交 → pending → confirm/reject → 状态流转 + 落轨/台账/审计"）。目标：admin.test.ts 补齐 P3 收款端点的 HTTP 级集成测试——种子订单列表（all 倒序 + join 用户信息）、confirm 四象限（grant+grantDays 直接落轨 / grant+grantQuota 次数轨 / code+默认生成码存 grantedCode / 参数校验）、reject 备注审计、以及**端到端流转闭环**（license 侧提交 → admin 待确认可见 → confirm → 用户端查询状态 confirmed）。端点已在 Task 3.1（license.ts 用户端）与 Task 3.3（admin.ts 后台）实现，本任务是契约级补测——测试运行时端点已存在，预期直接 PASS；若 FAIL 则按 systematic-debugging 定位端点契约偏差（多为 Task 3.3/3.1 实现与规格不一致），修复端点后重跑。

**Files:**
- Modify: `tests/server/admin.test.ts`（import L13 后加 `licenseRouter`；withServer L64-77 加挂载；文件末尾 L861 后追加 P3 describe）

- [x] **Step 1: 写集成测试——P3 收款订单 describe（tests/server/admin.test.ts）**

1a. import 块（L13 `import { adminRouter } from '../../server/routes/admin';` 之后）加：

```ts
import { licenseRouter } from '../../server/routes/license';
```

1b. withServer（L64-77，`app.use(authRouter);` 之后）加挂载（P3 流转闭环用例需 license 用户端点；加挂载不影响现有用例——现有用例不访问 license 路径）：

```ts
  app.use(licenseRouter); // P3 收款流转：用户端提交/查询（Task 3.1/3.2 端点）
```

1c. 文件末尾（L861 `});` 之后）追加：

```ts
// ─── P3 收款订单管理（spec 5.4/5.6/5.7） ───

/** P3 收款订单种子：1 用户待确认单 + 1 设备待确认单 + 1 已确认历史单（含 grantedCode） */
function seedPayOrders(): LicenseStoreData {
  const store = seedStore();
  const now = Date.now();
  store.payOrders = {
    P_u001: { id: 'P_u001', deviceId: 'dev_seed_0001', userId: 'u_test_001', module: 'bazi', amount: 98, payChannel: 'personal', status: 'pending', submittedAt: now - 2000, note: '微信-001' },
    P_dev001: { id: 'P_dev001', deviceId: 'dev_seed_0001', module: 'ziwei', payChannel: 'personal', status: 'pending', submittedAt: now - 3000, note: '支付宝-002' },
    P_hist001: { id: 'P_hist001', deviceId: 'dev_seed_0001', module: 'fs_yang', payChannel: 'personal', status: 'confirmed', submittedAt: now - 4000, confirmedAt: now - 1000, note: '历史-003', grantedCode: 'XM-FS_YANG-30D-AAAA-BBBBBBBBBB' },
  };
  return store;
}

/** P3 收款环境：payment.confirmMode 可配（grant 直接落轨 / code 生成码） */
const payEnv = (confirmMode: 'grant' | 'code') => {
  saveConfig(
    { admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET, enforce: false }, payment: { confirmMode, defaultDays: 30, defaultQuota: 100 } },
    tmpConfig,
  );
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('P3 收款订单管理（admin pay-orders）', () => {
  const H = { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' };
  const AH = { Authorization: 'Bearer test-admin-token-123' };

  it('列表：all 倒序 + join 用户信息；pending 过滤；非法 status 400', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const all = await (await fetch(`${base}/api/admin/pay-orders`, { headers: AH })).json();
        expect(all.orders.length).toBe(3);
        expect(all.orders[0].id).toBe('P_u001'); // 按 submittedAt 倒序
        expect(all.orders[0].user).toEqual(expect.objectContaining({ userId: 'u_test_001', name: '张三', source: '小红书' }));
        expect(all.orders[1].user).toBeUndefined(); // 设备单无 join
        const pend = await (await fetch(`${base}/api/admin/pay-orders?status=pending`, { headers: AH })).json();
        expect(pend.orders.length).toBe(2);
        const bad = await fetch(`${base}/api/admin/pay-orders?status=hack`, { headers: AH });
        expect(bad.status).toBe(400);
      }),
    );
  });

  it('confirm：grant 模式 + grantDays 直接落轨（userGrants 叠加、台账不变、pendingPayOrders 递减、审计）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    const t0 = Date.now();
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 15 }) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.order.status).toBe('confirmed');
        expect(body.code).toBeUndefined(); // grant 模式无码
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const g = disk.userGrants.u_test_001.find((x: { module: string }) => x.module === 'bazi');
        expect(g).toBeDefined();
        // mergeGrants 叠加：旧过期授权 → expiresAt = max(旧, now) + 15 天 ≈ now + 15 天
        expect(g.expiresAt).toBeGreaterThanOrEqual(t0 + 15 * DAY_MS);
        expect(g.expiresAt).toBeLessThan(t0 + 16 * DAY_MS);
        expect(Object.keys(disk.redemptions).length).toBe(1); // grant 不经 applyRedemption，台账不变
        // 统计递减：2 pending → 1
        const stats = await (await fetch(`${base}/api/admin/stats`, { headers: AH })).json();
        expect(stats.pendingPayOrders).toBe(1);
        // 审计留痕
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: AH })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'pay-confirm')).toBe(true);
      }),
    );
  });

  it('confirm：grant 模式 + grantQuota 次数轨（设备单落 grants，expiresAt=0）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_dev001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantQuota: 50 }) });
        expect(resp.status).toBe(200);
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const g = disk.grants.dev_seed_0001.find((x: { module: string }) => x.module === 'ziwei');
        expect(g).toEqual(expect.objectContaining({ module: 'ziwei', expiresAt: 0, quota: 50, used: 0 }));
      }),
    );
  });

  it('confirm：参数校验（双传 400 / 非法 400）+ 非 pending 409 + 不存在 404', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const r1 = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 15, grantQuota: 10 }) });
        expect(r1.status).toBe(400);
        const r2 = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 'abc' }) });
        expect(r2.status).toBe(400);
        const r3 = await fetch(`${base}/api/admin/pay-orders/P_hist001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(r3.status).toBe(409); // 已处理订单不可再确认
        const r4 = await fetch(`${base}/api/admin/pay-orders/P_ghost/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(r4.status).toBe(404);
      }),
    );
  });

  it('confirm：code 模式 + 不传参数 → 默认时间码返回 code 存 grantedCode（不入台账不落轨）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('code'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(typeof body.code).toBe('string');
        expect(body.code.length).toBeGreaterThan(10);
        expect(body.order.grantedCode).toBe(body.code);
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        expect(Object.keys(disk.redemptions).length).toBe(1); // 不入台账（未核销）
        expect(disk.userGrants.u_test_001.length).toBe(1); // 不落轨（仍只有旧过期 bazi 授权）
      }),
    );
  });

  it('reject：填备注 → rejected + adminNote 存储 + 审计 + 无授权落库', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_dev001/reject`, { method: 'POST', headers: H, body: JSON.stringify({ adminNote: '收款码截图模糊，请重新提交' }) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.order.status).toBe('rejected');
        expect(body.order.adminNote).toBe('收款码截图模糊，请重新提交');
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        expect(disk.payOrders.P_dev001.status).toBe('rejected');
        expect(disk.grants.dev_seed_0001.find((x: { module: string }) => x.module === 'ziwei')).toBeUndefined(); // 无授权落库
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: AH })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'pay-reject')).toBe(true);
      }),
    );
  });

  it('流转闭环（spec 5.7）：license 提交 → admin 待确认可见 → confirm 次数轨 → 用户端查询 confirmed', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedStore()), 'utf8'); // 无预置订单
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        // 1. 用户端提交（Task 3.2 license.ts 端点）
        const sub = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'dev_seed_0001', module: 'bazi', note: '微信-流转-001', amount: 98 }),
        });
        expect(sub.status).toBe(201);
        const orderId = (await sub.json()).order.id;
        // 2. admin 待确认列表可见
        const pend = await (await fetch(`${base}/api/admin/pay-orders?status=pending`, { headers: AH })).json();
        expect(pend.orders.some((o: { id: string }) => o.id === orderId)).toBe(true);
        // 3. admin confirm 次数轨
        const conf = await fetch(`${base}/api/admin/pay-orders/${orderId}/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantQuota: 30 }) });
        expect(conf.status).toBe(200);
        // 4. 用户端查询状态流转为 confirmed
        const mine = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev_seed_0001`)).json();
        const mineOrder = mine.orders.find((o: { id: string }) => o.id === orderId);
        expect(mineOrder.status).toBe('confirmed');
      }),
    );
  });
});
```

- [x] **Step 2: 运行测试验证通过**

Run: `npx vitest run tests/server/admin.test.ts -t "P3 收款订单管理"`
Expected: 全部 PASS（6 用例；端点已在 Task 3.3/3.2 实现，此为 HTTP 级契约补测）。若 FAIL——按 systematic-debugging 定位：多为 Task 3.3/3.1 端点契约与规格偏差（如 join 键名、状态码、mergeGrants 落轨参数），修复端点实现后重跑至全绿。

- [x] **Step 3: 全量回归 + 类型检查**

Run: `npx vitest run tests/server/admin.test.ts tests/server/license_pay.test.ts`
Expected: 全部 PASS（admin 既有用例不受 withServer 加挂载影响；license_pay 流转测试并行通过）

Run: `npm run typecheck`
Expected: 无错误输出（seedPayOrders 种子对象字段与 PaymentOrder 类型一致；import licenseRouter 无未用告警）

- [x] **Step 4: 提交**

```bash
git add tests/server/admin.test.ts
git commit -m "test(pay): 后台收款端点集成测试——pay-orders 列表/确认四象限/拒绝/流转闭环（spec 5.7）"
```
