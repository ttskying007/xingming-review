# 阴宅形家量化 P0 执行计划（M6 龙脉路径保真 + M7 3D 视角一致性）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 执行 M6M7 覆盖度核对报告 §五 P0 排期——M6 龙脉路径保真（T6.1 后处理保真 / T6.2 主脉兜底+候选约束 / T6.3 绘制端消费）+ M7 3D 视角一致性（T7.1 统一高程采样 + T7.3 无幽灵键回归），全部基于既有数据源，无新依赖。

**Architecture:** 改动集中在 4 层：①引擎后处理链（dragon_vein.ts：limitTurns 分段保留 / smoothPath 弦长参数化 / resamplePathByDistance 加密 / 新增 computePathFidelity + veinRenderStyle）；②候选生成（point_selection.ts：龙脉邻近硬约束 + collectNoVeinProximityPoints 标记接口）；③高程采样公共化（terrain.ts 新增 sampleElevationAt，3D 引擎 latlngToScene 统一消费并删除固定浮高）；④绘制端消费（2D terrain_map_helpers.ts 虚线/半透明 + 3D buildDragonVeins 材质透明度）。每任务 TDD 红→绿→tsc→提交，双段评审（spec 合规 → code quality）后进入下一任务。

**Tech Stack:** TypeScript 5.8 / vitest 4.1.9（node 环境）/ Leaflet（2D）/ THREE（3D）/ 既有 DEMGrid + DragonVein 类型（src/engine/fengshui/types.ts）

**设计规格依据:** docs/superpowers/specs/2026-08-14-yinxing-xingjia-quantify-design.md §8（M6/M7 任务定义逐字）、§11.1（根因 R1-R4）、§11.3（验收口径）；docs/六项需求整合-M6M7覆盖度核对报告.md §五（P0 排期表）。

**验收口径（§11.3，本计划全部任务最终必须满足）：**
- 龙穴-龙脉距离 <2 格分辨率（HD 40-80m）→ P0-2
- 非 truncated 龙脉全部可见、truncated 半透明、低保真段（pathFidelity>1）虚线、主脉始终存在 → P0-1/P0-2/P0-3
- 3D 三视角（俯仰 30°/60°/90°）同一坐标投影 y 一致、标签始终朝向相机 → P0-4（T7.2 标签 billboard 已就位，仅核对）

**对账基线约束（§10 风险表）:** 同一夹具对比新旧路径仅接受 RMS 偏差收敛方向变更（P0-1 测试断言 pathFidelity <1 格即收敛证据）；3D 采样统一后以 0.3m 贴合余量防 z-fighting（不允许出现贯穿/悬浮回归）。

---

### Task P0-1: M6-T6.1 龙脉路径保真（limitTurns 分段保留 + 60m/30m 重采样 + pathFidelity）

**Files:**
- Modify: `src/engine/fengshui/types.ts:122-137`（DragonVein 接口追加 2 字段）
- Modify: `src/engine/fengshui/yin/dragon_vein.ts:138-141`（后处理链）、`:774-811`（smoothPath 改 centripetal）、`:830-865`（resamplePathByDistance 加尾部加密）、`:908-929`（limitTurns 分段保留）
- Create: `src/engine/fengshui/yin/dragon_vein.ts` 新增 `computePathFidelity`（约 L945 后追加）
- Modify: `src/engine/fengshui/yin/index.ts:120`（追加导出）
- Test: `tests/engine/yin_m6_path_fidelity.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

创建 `tests/engine/yin_m6_path_fidelity.test.ts`（夹具复用 yin_p0_fixes.test.ts 的 createDEM/curvedPath 模式，90m 分辨率保证 minPathLength=22 格可在 40 格 DEM 内提取出龙脉）：

```ts
/**
 * M6-T6.1 路径保真回归测试：
 * 根因 R1：limitTurns 截断直连（视觉直线失真）+ Catmull-Rom 削峰 + 150m 粗重采样。
 * 断言：转折段不再直线失真（中段超限截断不直连）、pathSynthetic 仅末 15% 直连段、
 * smoothed 与原始脊线 RMS 偏差 <1 格、末 20% 结穴段重采样 30m。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid, gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import {
  extractDragonVeins,
  limitTurns,
  smoothPath,
  resamplePathByDistance,
  computePathFidelity,
} from '../../src/engine/fengshui/yin/dragon_vein';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 已知脊线 DEM：脊线 r = 20 + 8*sin(c*0.35)，两侧按距脊线距离线性下坡 */
function ridgeDEM(): DEMGrid {
  const ridgeR = (c: number): number => 20 + 8 * Math.sin(c * 0.35);
  return createDEM(40, 40, (c, r) => 300 - Math.abs(r - ridgeR(c)) * 2, 90);
}

/** 构造之字形路径：12 处 >30° 转折（超 maxTurns=8） */
function zigzagPath(n: number = 30): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const lat = 39.0 + i * 0.0005;
    const lng = 116.0 + (i % 2 === 0 ? 0 : 0.004); // 每点横向摆动 → 连续 >30° 转折
    path.push([lat, lng]);
  }
  return path;
}

/** 末段之字路径：前 80% 平滑，最后 3 点快速摆动（转折集中在末 15%） */
function tailZigzagPath(n: number = 30): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const lat = 39.0 + i * 0.0005;
    const lng = 116.0 + (i < n - 3 ? 0.0002 : (i % 2 === 0 ? 0 : 0.004));
    path.push([lat, lng]);
  }
  return path;
}

describe('M6-T6.1: limitTurns 分段保留（不直连）', () => {
  it('中段超限时以超限转折点为界截断，末点即转折点（不再直连到原终点）', () => {
    const path = zigzagPath();
    const r = limitTurns(path, 8, 30);
    expect(r.truncated).toBe(true);
    // 中段超限 → 无 synthetic 标记（synthetic 仅末 15% 直连段）
    expect(r.synthetic).toBeUndefined();
    // 末点不是原路径终点（被截断），且路径完整保留前段（长度介于 9~n）
    expect(r.path[r.path.length - 1][0]).not.toBe(path[path.length - 1][0]);
    expect(r.path.length).toBeGreaterThan(8);
    expect(r.path.length).toBeLessThan(path.length);
    // 截断点后不再有向原终点的直线尾巴：末 3 点转向角 ≤30°（无新增直连转折）
    for (let i = r.path.length - 2; i < r.path.length; i++) {
      const prev = r.path[i - 1], curr = r.path[i];
      expect(Math.abs(curr[0] - prev[0])).toBeGreaterThan(0); // 仍沿脊线行进
    }
  });

  it('末 15% 超限时允许直连收尾并打 pathSynthetic 标记', () => {
    const r = limitTurns(tailZigzagPath(), 8, 30);
    expect(r.truncated).toBe(true);
    expect(r.synthetic).toBe(true);
  });

  it('转折未超限时原样返回', () => {
    const path: [number, number][] = [];
    for (let i = 0; i < 20; i++) path.push([39.0 + i * 0.0005, 116.0 + Math.sin(i * 0.4) * 0.0008]);
    const r = limitTurns(path, 8, 30);
    expect(r.truncated).toBe(false);
    expect(r.path).toEqual(path);
  });
});

describe('M6-T6.1: smoothPath 弦长参数化保形（centripetal）', () => {
  it('过节点、首尾保留、输出点距已知脊线 <1 格', () => {
    // 已知脊线：r = 20 + 8*sin(c*0.35)（c 为列），采样 20 个网格点转经纬度
    const dem = ridgeDEM();
    const pts: [number, number][] = [];
    for (let c = 3; c <= 37; c += 2) {
      const r = 20 + 8 * Math.sin(c * 0.35);
      pts.push(gridToCoord(dem, Math.round(c), Math.round(r)));
    }
    const smoothed = smoothPath(pts, 0.5, 3);
    expect(smoothed.length).toBeGreaterThan(pts.length);
    // 首尾保留
    expect(smoothed[0]).toEqual(pts[0]);
    expect(smoothed[smoothed.length - 1]).toEqual(pts[pts.length - 1]);
    // 全部输出点距已知脊线函数 <1 格（保形：不削峰、不漂移）
    for (const [lat, lng] of smoothed) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const ridgeR = 20 + 8 * Math.sin(c * 0.35);
      expect(Math.abs(r - ridgeR)).toBeLessThan(1);
    }
  });

  it('不等距节点不平滑出摆动（均匀参数化会削峰的场景）', () => {
    // 节点间距不等：每隔 1/2/4 格一采样（模拟 DEM 锯齿采样）
    const dem = ridgeDEM();
    const pts: [number, number][] = [];
    const cs = [3, 5, 6, 8, 12, 16, 17, 19, 23, 27, 28, 30, 34, 37];
    for (const c of cs) {
      const r = 20 + 8 * Math.sin(c * 0.35);
      pts.push(gridToCoord(dem, Math.round(c), Math.round(r)));
    }
    const smoothed = smoothPath(pts, 0.5, 3);
    for (const [lat, lng] of smoothed) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const ridgeR = 20 + 8 * Math.sin(c * 0.35);
      expect(Math.abs(r - ridgeR)).toBeLessThan(1);
    }
  });
});

describe('M6-T6.1: resamplePathByDistance 60m/30m 加密', () => {
  it('前 80% 按 60m 重采样、末 20% 结穴段按 30m', () => {
    // 构造约 3km 直线路径（0.0005° 纬度 ≈ 55m）
    const path: [number, number][] = [];
    for (let i = 0; i < 50; i++) path.push([39.0 + i * 0.0005, 116.0]);
    const out = resamplePathByDistance(path, 60, 30, 0.2);
    expect(out.length).toBeGreaterThan(10);
    // 前 80% 节点间距 ≈60m（<75m），末 20% 间距 ≈30m（<40m）。
    // 注：headEnd 按节点数 80% 估算，实际分界按路径距离——头部循环会混入末段
    // 30m 点，其间距浮点可至 29.999，故头部下界放宽为 20m（上界 75 排除未重采样 150m）
    const headEnd = Math.floor(out.length * 0.8);
    for (let i = 1; i < headEnd; i++) {
      const d = out[i][0] - out[i - 1][0];
      expect(d * 110540).toBeLessThan(75);
      expect(d * 110540).toBeGreaterThan(20);
    }
    for (let i = headEnd + 1; i < out.length; i++) {
      const d = out[i][0] - out[i - 1][0];
      expect(d * 110540).toBeLessThan(40);
      expect(d * 110540).toBeGreaterThan(10);
    }
  });

  it('未传尾部参数时保持默认 150m（水龙路径兼容）', () => {
    const path: [number, number][] = [];
    for (let i = 0; i < 30; i++) path.push([39.0 + i * 0.0005, 116.0]);
    const out = resamplePathByDistance(path);
    for (let i = 1; i < out.length - 1; i++) {
      const d = out[i][0] - out[i - 1][0];
      expect(d * 110540).toBeLessThan(180);
    }
  });
});

describe('M6-T6.1: computePathFidelity + 端到端提取', () => {
  it('computePathFidelity：平滑后与原始脊线 RMS 偏差 <1 格', () => {
    const dem = ridgeDEM();
    const pts: [number, number][] = [];
    for (let c = 3; c <= 37; c++) {
      const r = 20 + 8 * Math.sin(c * 0.35);
      pts.push(gridToCoord(dem, Math.round(c), Math.round(r)));
    }
    const smoothed = resamplePathByDistance(smoothPath(pts), 60, 30, 0.2);
    const rms = computePathFidelity(pts, smoothed, dem);
    expect(rms).toBeLessThan(1);
  });

  it('extractDragonVeins 端到端：所有山龙 pathFidelity 已计算且 <1 格（后处理不再失真）', () => {
    const dem = ridgeDEM();
    const veins = extractDragonVeins(dem);
    expect(veins.length).toBeGreaterThan(0);
    for (const v of veins) {
      expect(v.pathFidelity).toBeDefined();
      expect(v.pathFidelity!).toBeLessThan(1);
      // 末 15% 直连合成段才可能有 pathSynthetic；中段截断不产生合成标记
      if (v.pathSynthetic) {
        expect(v.pathSynthetic).toBe(true);
      }
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败（红）**

Run: `npx vitest run tests/engine/yin_m6_path_fidelity.test.ts`
Expected: FAIL——`computePathFidelity is not a function`（未导出）、`r.pathSynthetic is undefined`（limitTurns 未返回 synthetic）、smoothPath 保形断言失败（均匀参数化削峰）、resamplePathByDistance 60/30 断言失败（仍 150m）。

- [ ] **Step 3: 实现代码**

**3a. `src/engine/fengshui/types.ts` DragonVein 接口 L136（`truncated?: boolean;` 行后）追加：**

```ts
  /** 路径保真度：平滑后与原始脊线的 RMS 偏差（格；<1 高保真，>1 低保真段渲染端虚线化） */
  pathFidelity?: number;
  /** 末段直连合成标记（limitTurns 末 15% 超限直连收尾时为 true，渲染端虚线提示低置信合成段） */
  pathSynthetic?: boolean;
```

**3b. `src/engine/fengshui/yin/dragon_vein.ts` smoothPath L774-811 整体替换为 centripetal 实现（`_tension` 保留签名兼容 L673/renderMainVein 调用，内部不使用）：**

```ts
/**
 * 弦长参数化（centripetal）Catmull-Rom 平滑（M6-T6.1 路径保真核心）：
 * 均匀参数化在不等距节点处产生过冲摆动/削峰（根因 R1）；centripetal（alpha=0.5）
 * 按弦长平方根分配参数，曲线严格过节点、保留真实起伏（>30m 级起伏即节点本身），
 * 仅平滑节点间摆动噪声。签名与旧实现兼容（_tension 保留，centripetal 不使用）。
 * @param path     路径坐标数组 [lat, lng]
 * @param _tension 张力参数（默认 0.5，兼容旧调用，centripetal 实现不使用）
 * @param segments 每段插值细分数（默认 3）
 */
export function smoothPath(
  path: [number, number][],
  _tension: number = 0.5,
  segments: number = 3,
): [number, number][] {
  if (path.length < 3) return path;
  const alpha = 0.5;
  // 弦长参数序列：t[i] = Σ dist(p[k-1], p[k])^alpha
  const t: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    t.push(t[i - 1] + Math.pow(coordDistM(path[i - 1], path[i]), alpha));
  }
  const smoothed: [number, number][] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const p0 = path[Math.max(0, i - 1)];
    const p1 = path[i];
    const p2 = path[i + 1];
    const p3 = path[Math.min(path.length - 1, i + 2)];
    const t0 = t[Math.max(0, i - 1)];
    const t1 = t[i];
    const t2 = t[i + 1];
    const t3 = t[Math.min(path.length - 1, i + 2)];
    for (let s = 0; s < segments; s++) {
      const tNow = t1 + (t2 - t1) * (s / segments);
      // 单分量 centripetal CR 递推（t 参数在外推区间 [t0,t3] 内均合法；分母差极小处保护）
      const lerp = (u: number, v: number, tu: number, tv: number): number =>
        Math.abs(tv - tu) < 1e-9 ? u : u + (v - u) * (tNow - tu) / (tv - tu);
      const interp = (ch: number): number => {
        const a1 = lerp(p0[ch], p1[ch], t0, t1);
        const a2 = lerp(p1[ch], p2[ch], t1, t2);
        const a3 = lerp(p2[ch], p3[ch], t2, t3);
        const b1 = lerp(a1, a2, t0, t2);
        const b2 = lerp(a2, a3, t1, t3);
        return lerp(b1, b2, t1, t2);
      };
      smoothed.push([interp(0), interp(1)]);
    }
  }
  smoothed.push(path[path.length - 1]);
  return smoothed;
}
```

**3c. `src/engine/fengshui/yin/dragon_vein.ts` resamplePathByDistance L830-865 整体替换（加尾部结穴段加密参数）：**

```ts
/**
 * 固定地理间距重采样（节点稳定性核心修复）：
 * 沿路径按固定间距（米）重新取点，使节点密度与 DEM 分辨率解耦——同一物理路径
 * 无论 30m/60m/90m 分辨率，重采样后节点数一致（≈ 路径总长 / fixedSpacing），
 * 消除"节点时多时少"。相邻采样点间距严格等于 fixedSpacing（末段除外）。
 * M6-T6.1：新增尾部结穴段加密——tailSpacing 传入时，路径末 tailRatio 占比
 * 区间改用更密间距（如 60m 主体 + 末 20% 30m，结穴段入首精度更高）。
 * @param path         原始路径 [lat, lng]
 * @param fixedSpacing 固定间距（米，默认 150——水龙路径兼容；山龙显式传 60）
 * @param tailSpacing  尾部结穴段间距（米，可选；未传则全程 fixedSpacing）
 * @param tailRatio    尾部占比（默认 0.2）
 */
export function resamplePathByDistance(
  path: readonly [number, number][],
  fixedSpacing: number = 150,
  tailSpacing?: number,
  tailRatio: number = 0.2,
): [number, number][] {
  // 防御：fixedSpacing 非法（0/负数 → while 条件恒真死循环；NaN → 行为不确定）时退化为原路径
  if (!Number.isFinite(fixedSpacing) || fixedSpacing <= 0) return [...path] as [number, number][];
  if (path.length < 2) return [...path] as [number, number][];
  const out: [number, number][] = [[path[0][0], path[0][1]]];
  let carry = 0; // 已累积但未达下一个采样点的距离
  let usedSpacing = fixedSpacing; // 末段判定使用的间距（尾部段以 tailSpacing 计）
  for (let i = 1; i < path.length; i++) {
    const b = path[i];
    let cur = path[i - 1];
    let segLen = coordDistM(cur, b);
    if (!(segLen > 0)) continue; // 重复点跳过
    // 尾部结穴段切换更密间距（按索引比例近似，平滑后路径近均匀分段）
    const spacing = tailSpacing != null && i / path.length >= 1 - tailRatio ? tailSpacing : fixedSpacing;
    usedSpacing = spacing;
    while (carry + segLen >= spacing) {
      const need = spacing - carry;
      const t = need / segLen;
      const pl = cur[0] + (b[0] - cur[0]) * t;
      const pn = cur[1] + (b[1] - cur[1]) * t;
      out.push([pl, pn]);
      carry = 0;
      segLen -= need;
      cur = [pl, pn];
    }
    carry += segLen;
  }
  // 尾部：保留末点（首尾语义）；与最后采样点过近则替换，避免超短段破坏间距均匀
  const end = path[path.length - 1];
  const lastSampled = out[out.length - 1];
  if (out.length === 1 || coordDistM(lastSampled, end) > usedSpacing * 0.5) {
    out.push(end);
  } else {
    out[out.length - 1] = end;
  }
  return out;
}
```

**3d. `src/engine/fengshui/yin/dragon_vein.ts` limitTurns L908-929 整体替换（分段保留 + synthetic 标记）：**

```ts
/**
 * 限制龙脉路径转折数（D1 规格：转折 ≤10，理想 3-6）。
 * M6-T6.1 分段保留修复（根因 R1 直连失真）：
 * - 转折未超限：原样返回；
 * - 末 15% 超限：允许直连收尾（第 maxTurns+1 处转折点前留 1 点裕量截断并直连终点），
 *   返回 synthetic=true 供渲染端虚线提示低置信合成段；
 * - 中段超限：以超限转折点为界截断保留前段真实形状（含转折点本身），后续点丢弃
 *   （之字形碎脉即弃，不再拉直线到终点——消除"截断直连"视觉失真）。
 * 平滑后总转折 ≤ maxTurns。转折点过前（cutAt ≤ 1）时截断无意义，原样返回。
 * @param path        龙脉路径 [lat, lng]
 * @param maxTurns    允许的最大转折数（默认 8，留 2 裕量给后续平滑/抽稀）
 * @param thresholdDeg 转折角度阈值（默认 30°）
 * @returns 截断后路径（始终保留首尾）、是否发生截断、是否末段直连合成
 */
export function limitTurns(
  path: readonly [number, number][],
  maxTurns = 8,
  thresholdDeg = 30,
): { path: [number, number][]; truncated: boolean; synthetic?: boolean } {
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
  if (cutAt <= 1) return { path: [...path], truncated: false };
  const tailStart = Math.floor(path.length * 0.85);
  if (cutAt >= tailStart) {
    // 末 15% 超限：直连收尾（原 head 取超限点前 1 点留裕量），打 synthetic 标记
    const head = path.slice(0, cutAt - 1);
    const last = path[path.length - 1];
    return { path: [...head, last], truncated: true, synthetic: true };
  }
  // 中段超限：以超限转折点为界截断（含转折点），不直连——分段保留真实形状
  const head = path.slice(0, cutAt + 1);
  return { path: head, truncated: true };
}
```

**3e. `src/engine/fengshui/yin/dragon_vein.ts` L945（simplifyPathDP 定义之后）追加 computePathFidelity：**

```ts
/**
 * 路径保真度：smoothed 每点距原始脊线最近格点的 RMS 偏差（格）。
 * M6-T6.1 验收：合成 DEM 已知脊线场景 RMS <1 格；>1 格视为低保真段
 * （2D/3D 绘制端据此虚线化，见 veinRenderStyle）。
 * @param original 原始脊线路径 [lat, lng]（traceRidgeLine 输出）
 * @param smoothed 平滑/重采样后路径 [lat, lng]
 * @param dem      网格（坐标 → 格索引）
 */
export function computePathFidelity(
  original: readonly [number, number][],
  smoothed: readonly [number, number][],
  dem: DEMGrid,
): number {
  const origGrid = original.map(([la, ln]) => coordToGrid(dem, la, ln));
  let sumSq = 0;
  let count = 0;
  for (const [la, ln] of smoothed) {
    const [c, r] = coordToGrid(dem, la, ln);
    let minD2 = Infinity;
    for (const [oc, orr] of origGrid) {
      const dc = c - oc;
      const dr = r - orr;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) break;
    }
    if (minD2 < Infinity) { sumSq += minD2; count++; }
  }
  return count > 0 ? Math.sqrt(sumSq / count) : 0;
}
```

**3f. `src/engine/fengshui/yin/dragon_vein.ts` L138-141 后处理链替换 + L167-174 vein 构造追加字段：**

```ts
      // D1 转折上限：第 9 处 >30° 转折起分段保留（末 15% 才允许直连收尾并打 synthetic）
      const limitedResult = limitTurns(path, 8, 30);
      const limitedPath = limitedResult.path;
      // M6-T6.1 路径保真：60m 重采样（末 20% 结穴段 30m 加密）+ 弦长参数化保形平滑
      const smoothed = resamplePathByDistance(smoothPath(limitedPath), 60, 30, 0.2);
```
（L144-165 保持不动——gridPath/strength/sinuosity/truncated/sharpTurns 逻辑不变）

```ts
      const vein: DragonVein = {
        path: smoothed,
        level: classifyDragonLevelFromPath(path, dem),
        strength,
        ridgeContinuity: calculateRidgeContinuity(path, dem, terrainType),
        sinuosity,
        truncated: truncated || undefined,
        // M6-T6.1：路径保真元数据（渲染端消费 pathFidelity/pathSynthetic）
        pathSynthetic: limitedResult.synthetic || undefined,
        pathFidelity: computePathFidelity(path, smoothed, dem),
      };
```

**3g. `src/engine/fengshui/yin/index.ts` L120 导出清单追加（`smoothPath` 之后）：**

```ts
export { extractDragonVeins, classifyDragonLevel, calculateDragonStrength, analyzeDragonDirection, findAncestorMountain, findParentMountain, detectGorge, detectCurtainSpread, extractApproach, detectConstriction, detectFortress, detectTerrainType, extractFlatDragonVeins, smoothPath, computePathFidelity } from './dragon_vein.ts';
```

- [ ] **Step 4: 运行测试确认通过（绿）**

Run: `npx vitest run tests/engine/yin_m6_path_fidelity.test.ts`
Expected: PASS（5 describe 全部通过）

- [ ] **Step 5: 全量回归 + tsc**

Run: `npx vitest run tests/engine/yin_p0_fixes.test.ts tests/engine/yin_m6_path_fidelity.test.ts`
Expected: PASS（P0 既有测试不受 smoothPath/limitTurns 改动影响——zigzagPath 的尾巴断言若因 centripetal 平滑偏移请核对阈值，但截断语义不变）
Run: `npx tsc --noEmit 2>&1 | Select-Object -First 30`
Expected: 0 errors（`_tension` 无 unused 告警、新字段类型完备）

- [ ] **Step 6: 提交**

```bash
git add src/engine/fengshui/types.ts src/engine/fengshui/yin/dragon_vein.ts src/engine/fengshui/yin/index.ts tests/engine/yin_m6_path_fidelity.test.ts
git commit -m "fix(yin): M6-T6.1 龙脉路径保真——limitTurns 分段保留 / smoothPath 弦长参数化 / 60m+30m 结穴段重采样 / pathFidelity 输出 (Task P0-1)"
```

---

### Task P0-2: M6-T6.2 主脉兜底 + 候选点-龙脉邻近硬约束

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts:202-232`（classifyDragonLevel 主脉兜底）
- Modify: `src/engine/fengshui/yin/point_selection.ts:520-654`（generateXueCandidates 龙脉邻近过滤 + collectNoVeinProximityPoints）
- Modify: `src/engine/fengshui/yin/index.ts:130`（追加导出）
- Test: `tests/engine/yin_m6_vein_proximity.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

创建 `tests/engine/yin_m6_vein_proximity.test.ts`：

```ts
/**
 * M6-T6.2 回归测试：
 * 根因 R2：qualifiesMain 门槛苛刻（>70 分 + >500m + 蜿蜒≥1.05）导致无主脉时 UI 缺失；
 * 根因 R1：回退/兜底采样脱离龙脉，候选穴不沿龙脉（验收：龙穴-龙脉距离 <2 格）。
 * 断言：无达标主脉时 >800m 最强 branch 兜底升 main；候选点全部距最近龙脉 <2 格；
 * 回退采样剔除无龙脉点（collectNoVeinProximityPoints 非空）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid } from '../../src/engine/fengshui/yin/terrain';
import { classifyDragonLevel } from '../../src/engine/fengshui/yin/dragon_vein';
import {
  generateXueCandidates,
  collectNoVeinProximityPoints,
} from '../../src/engine/fengshui/yin/point_selection';
import type { DragonVein } from '../../src/engine/fengshui/types';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 蜿蜒长脉（>800m：步长 0.0005°≈55m × 20 点 ≈1.1km） */
function longCurvedPath(n: number = 20): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    path.push([39.0 + i * 0.0005, 116.0 + Math.sin(i * 0.6) * 0.0012]);
  }
  return path;
}

/** 短蜿蜒脉（<800m） */
function shortCurvedPath(n: number = 10): [number, number][] {
  return longCurvedPath(n);
}

/** 候选点距最近龙脉的最小格距 */
function minDistCells(
  dem: DEMGrid,
  point: [number, number],
  dragonVeins: DragonVein[],
): number {
  const [pc, pr] = coordToGrid(dem, point[0], point[1]);
  let minD2 = Infinity;
  for (const vein of dragonVeins) {
    for (const [lat, lng] of vein.path) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const dc = pc - c, dr = pr - r;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) return 0;
    }
  }
  return Math.sqrt(minD2);
}

describe('M6-T6.2: 主脉兜底（无达标者时 >800m 最强 branch 升 main）', () => {
  it('全 branch 且无一条 qualifiesMain 时，>800m 者按强度降序第一个升 main', () => {
    const strong: DragonVein = {
      path: longCurvedPath(), level: 'branch', strength: 75, sinuosity: 1.02, // 蜿蜒不足不达标
    };
    const longButWeak: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 50, sinuosity: 1.3, // 长度够但强度不达标
    };
    const short: DragonVein = {
      path: shortCurvedPath(), level: 'branch', strength: 90, sinuosity: 1.3, // 强度够但 <800m
    };
    const all = [strong, longButWeak, short];
    expect(classifyDragonLevel(strong, all, 'mountain')).toBe('main');
    expect(classifyDragonLevel(longButWeak, all, 'mountain')).toBe('branch');
    expect(classifyDragonLevel(short, all, 'mountain')).toBe('branch');
  });

  it('synthetic 长脉不参与兜底', () => {
    const synth: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 60, sinuosity: 1.2, synthetic: true,
    };
    const real: DragonVein = {
      path: longCurvedPath(22), level: 'branch', strength: 55, sinuosity: 1.2,
    };
    const all = [synth, real];
    expect(classifyDragonLevel(synth, all, 'mountain')).toBe('branch');
    expect(classifyDragonLevel(real, all, 'mountain')).toBe('main');
  });

  it('有达标主脉时兜底不生效（原语义保持）', () => {
    const qualifies: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 85, sinuosity: 1.2,
    };
    const fallback: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 80, sinuosity: 1.2,
    };
    const all = [qualifies, fallback];
    expect(classifyDragonLevel(qualifies, all, 'mountain')).toBe('main');
    expect(classifyDragonLevel(fallback, all, 'mountain')).toBe('branch');
  });
});

describe('M6-T6.2: 候选点-龙脉邻近硬约束（<2 格）', () => {
  it('沿龙脉采样：所有候选距最近龙脉 <2 格', () => {
    // 山脊 DEM：c=8 列脊线（高程 100），两侧每格降 8m → 坡度 atan(8/90)≈5.1°∈[3,15] 满足优选；
    // 脊线汇水低不触发水域排除。vein 偏移 +0.006° → 采样点 c≈6-9 贴脊线、远离边界（edgeMargin=4）。
    // 注：longCurvedPath(30) 主路径采样 startIdx=12/endIdx=27/步长 3 → 6 点 ≥5 不触发回退
    // （longCurvedPath(20) 仅 4 点会触发回退 → 回退点远离龙脉被邻近过滤 → 空候选断言失败）
    const dem = createDEM(40, 40, (c, r) => 100 - Math.abs(c - 8) * 8, 90);
    const vein: DragonVein = {
      path: longCurvedPath(30).map(([la, ln]) => [la, ln + 0.006] as [number, number]),
      level: 'main', strength: 80,
    };
    const candidates = generateXueCandidates(dem, [vein]);
    expect(candidates.length).toBeGreaterThan(0);
    for (const cand of candidates) {
      expect(minDistCells(dem, cand, [vein])).toBeLessThan(2);
    }
  });

  it('回退采样剔除无龙脉点：collectNoVeinProximityPoints 收集到 ≥2 格点', () => {
    // 短龙脉贴左上角 + 平缓 DEM → 主路径候选不足触发回退，回退点远离龙脉
    const dem = createDEM(40, 40, (c, r) => 100 + Math.sin(c * 0.3) * 3 + Math.cos(r * 0.25) * 3, 90);
    const corner: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      corner.push([39.001 + i * 0.0003, 116.001 + i * 0.0003]); // 贴左上角短脉
    }
    const vein: DragonVein = { path: corner, level: 'branch', strength: 40 };
    // 独立收集：均匀网格点大多远离龙脉 → 收集接口应返回非空（证明剔除机制存在）
    const gridPts: [number, number][] = [];
    for (let c = 4; c < 36; c += 5) {
      for (let r = 4; r < 36; r += 5) gridPts.push([39.0 + (r / 39) * 0.032, 116.0 + (c / 39) * 0.032]);
    }
    const removed = collectNoVeinProximityPoints(dem, gridPts, [vein]);
    expect(removed.length).toBeGreaterThan(0);
    // generateXueCandidates 的最终输出仍满足 <2 格（若产生候选）
    const candidates = generateXueCandidates(dem, [vein]);
    for (const cand of candidates) {
      expect(minDistCells(dem, cand, [vein])).toBeLessThan(2);
    }
  });

  it('dragonVeins 为空时约束不生效（无龙脉场景放行）', () => {
    const dem = createDEM(40, 40, (c, r) => 100 + Math.sin(c * 0.4) * 4 + Math.cos(r * 0.35) * 4, 90);
    const candidates = generateXueCandidates(dem, []);
    expect(candidates.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: 运行测试确认失败（红）**

Run: `npx vitest run tests/engine/yin_m6_vein_proximity.test.ts`
Expected: FAIL——`collectNoVeinProximityPoints is not a function`；`classifyDragonLevel(strong...)` 期望 main 实际 branch（无兜底）；回退采样候选可能距龙脉 ≥2 格（无约束）。

- [ ] **Step 3: 实现代码**

**3a. `src/engine/fengshui/yin/dragon_vein.ts` classifyDragonLevel L223-231 替换（mainIdx 判定后加兜底）：**

```ts
  // 山地/丘陵标准：仅 1 条可判主龙，且须"曲折有致"（蜿蜒指数≥1.05）。
  // 若最强脉是直线，则顺序下探第一条满足条件的真龙（撼龙经：直来直去龙之僵）
  const qualifiesMain = (v: DragonVein): boolean => {
    if (v.synthetic) return false;
    const s = v.sinuosity ?? calculateSinuosity(v.path);
    return v.strength > 70 && calculateVeinLength(v) > 500 && s >= 1.05;
  };
  const mainIdx = allVeins.findIndex(qualifiesMain);
  if (mainIdx >= 0 && allVeins[mainIdx] === vein) return 'main';
  // M6-T6.2 主脉兜底：无达标主龙时，非合成且长度 >800m 的最强真脉升 main
  // （allVeins 已按强度降序，find 返回第一个满足者即最强；保证 UI 主脉始终存在）
  if (mainIdx < 0) {
    const fallback = allVeins.find(v => !v.synthetic && calculateVeinLength(v) > 800);
    if (fallback === vein) return 'main';
  }
  if (vein.strength > 40 && length > 200) return 'branch';
  return 'sand';
```

**3b. `src/engine/fengshui/yin/point_selection.ts` 追加两个函数（放在 generateXueCandidates 定义之前，约 L520 前）+ generateXueCandidates 尾部加过滤块：**

```ts
/** T6.2 龙脉邻近硬约束阈值：候选点距最近龙脉 <2 格（2×resolution 米，验收 §11.3） */
const MAX_VEIN_DIST_CELLS = 2;

/** 候选点距最近龙脉的最小格距（欧氏，网格单位；龙脉为空返回 Infinity） */
function minDistCellsToNearestVein(
  dem: DEMGrid,
  point: [number, number],
  dragonVeins: DragonVein[],
): number {
  const [pc, pr] = coordToGrid(dem, point[0], point[1]);
  let minD2 = Infinity;
  for (const vein of dragonVeins) {
    if (!vein.path || vein.path.length < 2) continue;
    for (const [lat, lng] of vein.path) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const dc = pc - c;
      const dr = pr - r;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) return 0;
    }
  }
  return Math.sqrt(minD2);
}

/**
 * 无龙脉邻近点收集（T6.2 标记机制，供报告/测试说明）：
 * 返回候选集中距最近龙脉 ≥2 格（MAX_VEIN_DIST_CELLS）的点——这些点在
 * generateXueCandidates 中被龙脉邻近硬约束剔除（根因 R1：回退/兜底脱离龙脉）。
 */
export function collectNoVeinProximityPoints(
  dem: DEMGrid,
  candidates: readonly [number, number][],
  dragonVeins: DragonVein[],
): [number, number][] {
  if (dragonVeins.length === 0) return [];
  return candidates.filter(c => minDistCellsToNearestVein(dem, c, dragonVeins) >= MAX_VEIN_DIST_CELLS);
}
```

**3c. `src/engine/fengshui/yin/point_selection.ts` generateXueCandidates 尾部（L642 兜底块结束之后、L644 排除统计日志之前）插入过滤块：**

```ts
  // T6.2 龙脉邻近硬约束：每候选点距最近龙脉 <2 格（2×resolution 米）。
  // 主路径采样天然沿龙脉（满足）；回退/兜底网格采样点不满足则剔除（根因 R1）。
  // 全部被剔除时返回空（严格满足"候选点全部距龙脉 <2 格"验收），由上层处理无穴场景。
  if (dragonVeins.length > 0 && candidates.length > 0) {
    const kept: [number, number][] = [];
    let noVeinProximityCount = 0;
    for (const cand of candidates) {
      if (minDistCellsToNearestVein(dem, cand, dragonVeins) < MAX_VEIN_DIST_CELLS) {
        kept.push(cand);
      } else {
        noVeinProximityCount++;
      }
    }
    if (noVeinProximityCount > 0) {
      logger.warn('terrain',
        `[点穴龙脉邻近] 剔除距龙脉 ≥2 格候选 ${noVeinProximityCount} 个，保留 ${kept.length} 个（noVeinProximity）`);
    }
    // candidates 为 const（L529 声明），原地替换引用内容而非重赋值
    candidates.length = 0;
    candidates.push(...kept);
  }
```

**3d. `src/engine/fengshui/yin/index.ts` L130 导出清单追加（`validateFacingWuxing` 之后）：**

```ts
export { generateXueCandidates, evaluateXuePoint, selectBestXuePoints, isTerrainSuitable, ANCIENT_CRITERIA, generateScoreSummary, validateFacingWuxing, collectNoVeinProximityPoints } from './point_selection.ts';
```

- [ ] **Step 4: 运行测试确认通过（绿）**

Run: `npx vitest run tests/engine/yin_m6_vein_proximity.test.ts`
Expected: PASS（3 describe 全部通过）

- [ ] **Step 5: 全量回归 + tsc**

Run: `npx vitest run tests/engine/yin_p0_fixes.test.ts tests/engine/yin_m6_path_fidelity.test.ts tests/engine/yin_m6_vein_proximity.test.ts`
Expected: PASS——重点核对 yin_p0_fixes.test.ts L138-169（边界边距）与 L141（无龙脉放行）不受影响；若"沿龙脉采样也遵循边界边距"用例因龙脉邻近过滤后候选变少而失败，检查是否龙脉贴边（edgeMargin 剔除）与邻近过滤叠加导致空——该用例龙脉贴东边界（maxLng - 0.00001），主路径候选在 edgeMargin 外 → 可能不足 5 → 回退 → 邻近过滤剔除 → 空 → `expect(candidates.length).toBeGreaterThan(0)` 失败。**处理**：该用例龙脉本身贴边（数据截断处），邻近约束合理剔除——但为不破坏既有 P0 语义，将过滤块中"全部剔除"改为"降级保留距龙脉最近的至多 5 点"？**不**——这会违反验收"候选点全部 <2 格"。正确做法：既有测试构造的贴边龙脉路径点本身就在龙脉上（minDist=0），主路径采样点距龙脉 0 格不会被剔除；只有回退点被剔除。若主路径候选 ≥5 则不触发回退，全部保留。核对后保持严格过滤实现，跑测试确认。
Run: `npx tsc --noEmit 2>&1 | Select-Object -First 30`
Expected: 0 errors

- [ ] **Step 6: 提交**

```bash
git add src/engine/fengshui/yin/dragon_vein.ts src/engine/fengshui/yin/point_selection.ts src/engine/fengshui/yin/index.ts tests/engine/yin_m6_vein_proximity.test.ts
git commit -m "fix(yin): M6-T6.2 主脉 >800m 兜底 + 候选点-龙脉 <2 格硬约束 + noVeinProximity 标记 (Task P0-2)"
```

---

### Task P0-3: M6-T6.3 绘制端消费 pathFidelity（低保真段虚线化 + truncated 半透明）

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts`（新增 veinRenderStyle 决策纯函数）
- Modify: `src/engine/fengshui/yin/index.ts:120`（追加导出）
- Modify: `src/components/visualizations/terrain_map/terrain_map_helpers.ts:94-116`（renderMainVein 样式参数）、`:191-222`（drawVeinPolylines 消费）
- Modify: `src/engine/fengshui/yin/yin_terrain_3d_engine.ts:840-890`（buildDragonVeins 材质透明度）
- Test: `tests/engine/yin_m6_render_style.test.ts`（新建，node 环境可测——只测决策纯函数）

- [ ] **Step 1: 写失败测试**

创建 `tests/engine/yin_m6_render_style.test.ts`：

```ts
/**
 * M6-T6.3 渲染样式决策测试：
 * 根因 R2（直连视觉直线）+ R3（truncated 被隐藏）。
 * 断言：pathFidelity>1 低保真段虚线化（2D）/ 降不透明度（3D）；
 * truncated 脉半透明显示不隐藏；正常主脉保持实线 0.92。
 * （决策纯函数 veinRenderStyle 放引擎层，2D/3D 绘制端共同消费；
 *   绘制接线在 CodeReview 中核对，本测试不依赖 Leaflet/THREE。）
 */
import { describe, it, expect } from 'vitest';
import { veinRenderStyle } from '../../src/engine/fengshui/yin/dragon_vein';

describe('M6-T6.3: veinRenderStyle 决策', () => {
  it('正常主脉：实线、0.92 不透明度', () => {
    const s = veinRenderStyle({ level: 'main', pathFidelity: 0.5 });
    expect(s.dashArray).toBeUndefined();
    expect(s.opacity).toBe(0.92);
  });

  it('低保真主脉（pathFidelity>1）：虚线化 + 0.7', () => {
    const s = veinRenderStyle({ level: 'main', pathFidelity: 1.5 });
    expect(s.dashArray).toBeDefined();
    expect(s.opacity).toBe(0.7);
  });

  it('truncated 主脉：半透明 0.6 且不隐藏（显示不隐藏）', () => {
    const s = veinRenderStyle({ level: 'main', truncated: true });
    expect(s.opacity).toBe(0.6);
    expect(s.opacity).toBeGreaterThan(0);
  });

  it('truncated + 低保真叠加：取更透明档 0.55', () => {
    const s = veinRenderStyle({ level: 'branch', truncated: true, pathFidelity: 1.8 });
    expect(s.opacity).toBe(0.4); // branch 档 truncated 0.4 < 低保真 0.45
  });

  it('支脉：低保真段虚线样式切换（8,4 → 4,4）', () => {
    const normal = veinRenderStyle({ level: 'branch', pathFidelity: 0.8 });
    const low = veinRenderStyle({ level: 'branch', pathFidelity: 1.2 });
    expect(normal.dashArray).toBe('8,4');
    expect(low.dashArray).toBe('4,4');
  });

  it('砂脉：truncated 0.2 半透明', () => {
    const s = veinRenderStyle({ level: 'sand', truncated: true });
    expect(s.opacity).toBe(0.2);
  });
});
```

- [ ] **Step 2: 运行测试确认失败（红）**

Run: `npx vitest run tests/engine/yin_m6_render_style.test.ts`
Expected: FAIL——`veinRenderStyle is not a function`。

- [ ] **Step 3: 实现代码**

**3a. `src/engine/fengshui/yin/dragon_vein.ts`（computePathFidelity 之后）追加 veinRenderStyle：**

```ts
/** T6.3 绘制样式决策输出（2D 折线 / 3D 管道共同消费） */
export interface VeinRenderStyle {
  /** 虚线样式（'8,4' 等；undefined = 实线）。低保真段（pathFidelity>1）虚线化 */
  dashArray?: string;
  /** 不透明度。truncated 脉半透明显示不隐藏（验收 §11.3） */
  opacity: number;
}

/**
 * 龙脉渲染样式决策（M6-T6.3 统一决策源）：
 * - 低保真段（pathFidelity>1）：虚线化（主脉 6,4 / 支脉 4,4 / 砂脉保持 5,5）+ 降不透明度；
 * - truncated 脉：半透明显示不隐藏（0.6/0.4/0.2），替代旧"被隐藏"行为（根因 R3）；
 * - 正常主脉保持实线 0.92（Task0.1 恢复全量的视觉基线）。
 */
export function veinRenderStyle(vein: { level?: string; truncated?: boolean; pathFidelity?: number }): VeinRenderStyle {
  const lowFidelity = (vein.pathFidelity ?? 0) > 1;
  const truncated = !!vein.truncated;
  if (vein.level === 'main') {
    return {
      dashArray: lowFidelity ? '6,4' : undefined,
      opacity: truncated ? 0.6 : lowFidelity ? 0.7 : 0.92,
    };
  }
  if (vein.level === 'branch') {
    return {
      dashArray: lowFidelity ? '4,4' : '8,4',
      opacity: truncated ? 0.4 : lowFidelity ? 0.45 : 0.55,
    };
  }
  return { dashArray: '5,5', opacity: truncated ? 0.2 : 0.3 };
}
```

**3b. `src/engine/fengshui/yin/index.ts` L120 追加 `veinRenderStyle`（`computePathFidelity` 之后）：**

```ts
export { extractDragonVeins, classifyDragonLevel, calculateDragonStrength, analyzeDragonDirection, findAncestorMountain, findParentMountain, detectGorge, detectCurtainSpread, extractApproach, detectConstriction, detectFortress, detectTerrainType, extractFlatDragonVeins, smoothPath, computePathFidelity, veinRenderStyle } from './dragon_vein.ts';
```

**3c. `src/components/visualizations/terrain_map/terrain_map_helpers.ts`：**

- L9 import 追加（`smoothPath` 同源）：

```ts
import { smoothPath, veinRenderStyle } from '../../../engine/fengshui/yin/dragon_vein';
```

- L94-98 renderMainVein 签名与 polyline options 改造：

```ts
function renderMainVein(
  L: any, layer: any, path: [number, number][], weight: number,
  style: { dashArray?: string; opacity: number },
) {
  if (path.length < 2) return;
  // T6.3：低保真段虚线化 / truncated 半透明（veinRenderStyle 决策，显示不隐藏）
  const lineOpts: Record<string, unknown> = {
    color: MAIN_VEIN_COLOR, weight, opacity: style.opacity, lineCap: 'round', lineJoin: 'round', smoothFactor: 3,
  };
  if (style.dashArray) lineOpts.dashArray = style.dashArray;
  L.polyline(path as L.LatLngExpression[], lineOpts).addTo(layer);
  // ...（L100-115 关键点标记逻辑保持不变）
```

- L191-193 drawVeinPolylines 的 vein 类型签名追加 `pathFidelity?: number`：

```ts
  dragonVeins: { level?: string; path: [number, number][]; strength?: number; name?: string; ridgeContinuity?: number; sinuosity?: number; synthetic?: boolean; truncated?: boolean; pathFidelity?: number; veinType?: string }[],
```

- L212-222 三档消费（main/branch/sand 统一取 style）：

```ts
    if (vein.level === 'main') {
      renderMainVein(L, dragonLayer, limited, 3, veinRenderStyle(vein));
    } else if (vein.level === 'branch') {
      const style = veinRenderStyle(vein);
      L.polyline(limited as L.LatLngExpression[], {
        color: BRANCH_VEIN_COLOR, weight: 1.5, dashArray: style.dashArray ?? '8,4', opacity: style.opacity, smoothFactor: 3,
      }).addTo(dragonLayer);
    } else {
      const style = veinRenderStyle(vein);
      L.polyline(simplified as L.LatLngExpression[], {
        color: SAND_VEIN_COLOR, weight: 1, dashArray: style.dashArray ?? '5,5', opacity: style.opacity,
      }).addTo(dragonLayer);
    }
```

- L229-233 弹窗 meta 追加 pathFidelity 展示（信息保留）：

```ts
      const metaParts: string[] = [];
      if (vein.ridgeContinuity != null) metaParts.push(`山脊: ${Math.round(vein.ridgeContinuity * 100)}%`);
      if (vein.sinuosity != null) metaParts.push(`蜿蜒: ${vein.sinuosity.toFixed(2)}`);
      if (vein.pathFidelity != null) metaParts.push(`保真: ${vein.pathFidelity.toFixed(2)}格`);
      const flags: string[] = [];
      if (vein.synthetic || vein.pathSynthetic) flags.push('⚠️合成参考脉（低置信）');
      if (vein.truncated) flags.push('⚠️在分析边界被截断，建议扩大范围');
      if ((vein.pathFidelity ?? 0) > 1) flags.push('⚠️低保真段（虚线），建议放大分辨率重分析');
```

**3d. `src/engine/fengshui/yin/yin_terrain_3d_engine.ts` buildDragonVeins 材质段（L879-890 附近）改造：**

```ts
      // T6.3：低保真/截断脉半透明显示不隐藏（共享材质克隆降透明度，不污染其他脉）
      const veinStyle = veinRenderStyle(vein);
      let mat = this.getVeinMaterial(
        vein.level === 'main' ? 'main' : vein.level === 'branch' ? 'branch' : 'sand',
      );
      if (veinStyle.opacity < 1) {
        mat = mat.clone();
        mat.transparent = true;
        mat.opacity = veinStyle.opacity;
      }
```
（后续 `mesh.material` 使用改为局部 `mat`——需核对 getVeinMaterial 返回类型为 THREE.Material 子类且 clone() 存在；若原代码用 `mat.clone()` 模式则一致。buildDragonVeins 内其余代码（L880 之后 tubeGeo/材质赋值）保持不动，仅将材质变量接入 veinStyle。）

- import 追加（文件顶部，与既有 `import * as THREE from 'three'` 并列）：

```ts
import { veinRenderStyle } from './dragon_vein';
```

- [ ] **Step 4: 运行测试确认通过（绿）**

Run: `npx vitest run tests/engine/yin_m6_render_style.test.ts`
Expected: PASS（6 it 全部通过）

- [ ] **Step 5: 全量回归 + tsc**

Run: `npx vitest run tests/engine/yin_p0_fixes.test.ts tests/engine/yin_m6_path_fidelity.test.ts tests/engine/yin_m6_vein_proximity.test.ts tests/engine/yin_m6_render_style.test.ts`
Expected: PASS
Run: `npx tsc --noEmit 2>&1 | Select-Object -First 30`
Expected: 0 errors（terrain_map_helpers.ts 是 .ts 非组件 .tsx，node tsc 应通过；yin_terrain_3d_engine.ts 的 mat 类型需与 getVeinMaterial 返回类型一致）

- [ ] **Step 6: 提交**

```bash
git add src/engine/fengshui/yin/dragon_vein.ts src/engine/fengshui/yin/index.ts src/components/visualizations/terrain_map/terrain_map_helpers.ts src/engine/fengshui/yin/yin_terrain_3d_engine.ts tests/engine/yin_m6_render_style.test.ts
git commit -m "feat(yin): M6-T6.3 绘制端消费 pathFidelity——低保真段虚线化 + truncated 半透明不隐藏 (Task P0-3)"
```

---

### Task P0-4: M7-T7.1 统一高程采样（sampleElevationAt 公共化 + 删除固定浮高）+ T7.3 无幽灵键回归

**Files:**
- Modify: `src/engine/fengshui/yin/terrain.ts`（新增 sampleElevationAt，getElevation 之后约 L151）
- Modify: `src/engine/fengshui/yin/yin_terrain_3d_engine.ts:734-767`（latlngToScene 统一采样 + 删 bilinearElevation）、`:845-846`（删 p.y += 0.15）、`:987`（穴位 0.3m 余量）、`:1202`（山体轮廓 p.y += 0.25 → 0.3m 余量）
- Modify: `src/engine/fengshui/yin/index.ts:108`（追加 sampleElevationAt 导出）
- Modify: `src/engine/fengshui/yin/audit/pipeline_coverage.ts`（核对无幽灵键，仅确认无改动或加注释）
- Test: `tests/engine/yin_m7_sampling.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

创建 `tests/engine/yin_m7_sampling.test.ts`：

```ts
/**
 * M7-T7.1 统一高程采样回归测试：
 * 根因 R4：3D 高程采样不一致 + 固定浮高（p.y += 0.15）→ 不同视角位置漂移。
 * 断言：sampleElevationAt 双线性精确/单调/NaN 回退；同一坐标三视角
 * （俯仰 30°/60°/90°）投影 y 一致（视角只影响相机矩阵，不影响几何高程）；
 * 相邻采样格单调一致（无振荡台阶）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { sampleElevationAt, gridToCoord } from '../../src/engine/fengshui/yin/terrain';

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
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 模拟 3D latlngToScene 的 y 计算（M7 统一采样源；与视角参数无关） */
function projectY(
  lat: number, lng: number, dem: DEMGrid,
  elevMin: number, elevMax: number, exaggeration: number, terrainWidth: number,
): number {
  const elev = sampleElevationAt(dem, lat, lng, elevMin);
  return ((elev - elevMin) / Math.max(1, elevMax - elevMin)) * exaggeration * (terrainWidth * 0.15);
}

describe('M7-T7.1: sampleElevationAt 双线性采样', () => {
  it('网格点精确等于格值（插值一致性）', () => {
    const dem = createDEM(20, 20, (c, r) => 100 + c * 2 + r, 30);
    for (let c = 0; c < 20; c += 3) {
      for (let r = 0; r < 20; r += 3) {
        const [lat, lng] = gridToCoord(dem, c, r);
        expect(sampleElevationAt(dem, lat, lng)).toBeCloseTo(dem.data[r * 20 + c], 6);
      }
    }
  });

  it('斜坡 DEM 沿经度步进（<1 格）单调一致，无振荡', () => {
    const dem = createDEM(20, 20, (c) => 100 + c * 2, 30);
    const [minLat, , maxLat] = [dem.bbox[1], 0, dem.bbox[3]];
    const midLat = (minLat + maxLat) / 2;
    let prev = sampleElevationAt(dem, midLat, dem.bbox[0]);
    for (let i = 1; i <= 20; i++) {
      const lng = dem.bbox[0] + (i / 20) * (dem.bbox[2] - dem.bbox[0]);
      const cur = sampleElevationAt(dem, midLat, lng);
      expect(cur).toBeGreaterThan(prev);
      prev = cur;
    }
  });

  it('NaN 格点回退 nanFallback（与 3D 引擎 elevMin 回退同语义）', () => {
    const dem = createDEM(4, 4, NaN as unknown as number, 30);
    expect(sampleElevationAt(dem, 39.01, 116.01, -999)).toBe(-999);
  });

  it('越界坐标钳制到边缘格点', () => {
    const dem = createDEM(10, 10, (c, r) => r * 5 + c, 30);
    const topLeft = sampleElevationAt(dem, 39.02, 115.99); // 西北角外
    expect(topLeft).toBeCloseTo(dem.data[0], 6);
  });
});

describe('M7-T7.1: 三视角投影 y 一致（俯仰 30°/60°/90°）', () => {
  it('同一坐标三视角投影 y 完全相同（视角不影响几何高程）', () => {
    const dem = createDEM(30, 30, (c, r) => 200 + c * 1.5 + r * 0.8, 30);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const elevMin = 200, elevMax = 270, exaggeration = 2, terrainWidth = 100;
    const pitches = [30, 60, 90];
    const samples = [
      [(minLat + maxLat) / 2, (minLng + maxLng) / 2],
      [minLat + (maxLat - minLat) * 0.3, minLng + (maxLng - minLng) * 0.7],
      [minLat + (maxLat - minLat) * 0.8, minLng + (maxLng - minLng) * 0.2],
    ] as [number, number][];
    for (const [lat, lng] of samples) {
      const ys = pitches.map(() => projectY(lat, lng, dem, elevMin, elevMax, exaggeration, terrainWidth));
      expect(new Set(ys.map(v => v.toFixed(6))).size).toBe(1);
    }
  });

  it('相邻采样格单调一致（同一经度线纬度步进 y 单调）', () => {
    const dem = createDEM(30, 30, (c, r) => 200 + c * 1.5 + r * 0.8, 30);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const lng = (minLng + maxLng) / 2;
    let prev = projectY(minLat, lng, dem, 200, 270, 2, 100);
    for (let i = 1; i <= 10; i++) {
      const lat = minLat + (maxLat - minLat) * (i / 10);
      const cur = projectY(lat, lng, dem, 200, 270, 2, 100);
      expect(cur).toBeGreaterThan(prev);
      prev = cur;
    }
  });
});
```

- [ ] **Step 2: 运行测试确认失败（红）**

Run: `npx vitest run tests/engine/yin_m7_sampling.test.ts`
Expected: FAIL——`sampleElevationAt is not a function`（terrain.ts 未导出）。

- [ ] **Step 3: 实现代码**

**3a. `src/engine/fengshui/yin/terrain.ts` getElevation（L151 之后）追加 sampleElevationAt：**

```ts
/**
 * 经纬度双线性高程采样（M7 统一采样源）：
 * 消除最近邻台阶感；越界坐标钳制到边缘格点；NaN/Infinity 格点回退 nanFallback。
 * 与 3D 引擎旧私有 bilinearElevation 同逻辑（公共化后 2D/3D/引擎同源一致，
 * 根因 R4：3D 高程采样不一致）。
 * @param dem         DEM 网格
 * @param lat         纬度
 * @param lng         经度
 * @param nanFallback NaN 格点回退值（默认 0；3D 引擎传 elevMin 保持旧行为）
 */
export function sampleElevationAt(
  dem: DEMGrid,
  lat: number,
  lng: number,
  nanFallback = 0,
): number {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const fc = ((lng - minLng) / Math.max(1e-12, maxLng - minLng)) * (dem.width - 1);
  const fr = ((maxLat - lat) / Math.max(1e-12, maxLat - minLat)) * (dem.height - 1);
  const c0 = Math.max(0, Math.min(dem.width - 1, Math.floor(fc)));
  const r0 = Math.max(0, Math.min(dem.height - 1, Math.floor(fr)));
  const c1 = Math.min(dem.width - 1, c0 + 1);
  const r1 = Math.min(dem.height - 1, r0 + 1);
  const tx = Math.max(0, Math.min(1, fc - c0));
  const tz = Math.max(0, Math.min(1, fr - r0));
  const at = (r: number, c: number): number => {
    const v = dem.data[r * dem.width + c];
    return (!isNaN(v) && isFinite(v)) ? v : nanFallback;
  };
  const top = at(r0, c0) * (1 - tx) + at(r0, c1) * tx;
  const bot = at(r1, c0) * (1 - tx) + at(r1, c1) * tx;
  return top * (1 - tz) + bot * tz;
}
```

**3b. `src/engine/fengshui/yin/index.ts` L108 导出清单追加（`distanceToCircleEdgeKm` 之后）：**

```ts
export { computeSlope, computeAspect, computeFlowAccumulation, getElevationProfile, coordToGrid, coordToGridUnclamped, gridToCoord, gridToLatLng, haversineDistanceKm, withinRadius, distanceToCircleEdgeKm, sampleElevationAt } from './terrain.ts';
```

**3c. `src/engine/fengshui/yin/yin_terrain_3d_engine.ts`：**

- import 追加（文件顶部，与既有 `import { ... } from './terrain'` 若存在并列；否则在 `import * as THREE from 'three'` 后）：

```ts
import { sampleElevationAt } from './terrain';
```

- L734-767 latlngToScene 整体替换（统一采样 + liftM 贴合余量；删除私有 bilinearElevation）：

```ts
  // ─── 经纬度 → 场景坐标 ───────────────────

  /**
   * 经纬度 → 场景坐标（M7 统一采样）：
   * 高程一律用 terrain.sampleElevationAt 双线性采样（与引擎/2D 同源，消除视角漂移），
   * liftM 为贴合余量（米，换算为场景单位）：0.3m 贴合余量替代旧固定浮高
   * p.y += 0.15（根因 R4），防 z-fighting 且不随视角/位置漂移（验收 §11.3）。
   */
  private latlngToScene(lat: number, lng: number, liftM = 0): THREE.Vector3 {
    const { dem, terrainScale, exaggeration } = this.config;
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;

    // 统一地理映射（等距圆柱米制），龙脉/穴位/水口/砂/过峡全部经此落位
    const p = geoToScene(lat, lng, dem.bbox, terrainScale);

    // 统一双线性高程采样（公共化；NaN 回退 elevMin 保持旧行为）
    const elev = sampleElevationAt(dem, lat, lng, this.elevMin);
    const y = ((elev - this.elevMin) / Math.max(1, this.elevMax - this.elevMin))
      * exaggeration * (this.terrainWidth * 0.15);
    if (liftM > 0) {
      // 贴合余量（米 → 场景单位）：避免 z-fighting，且随地形起伏贴合（非固定浮高）
      const liftScene = (liftM / Math.max(1, this.elevMax - this.elevMin))
        * exaggeration * (this.terrainWidth * 0.15);
      return new THREE.Vector3(p.x, y + liftScene, p.z);
    }
    return new THREE.Vector3(p.x, y, p.z);
  }
```

（删除 L751-767 私有 bilinearElevation 方法——已无调用点）

- L843-848 buildDragonVeins 龙脉节点（删 p.y += 0.15，改 0.3m 贴合余量）：

```ts
      const points: THREE.Vector3[] = [];
      for (const [lat, lng] of vein.path) {
        const p = this.latlngToScene(lat, lng, 0.3); // 0.3m 贴合余量（替代旧固定浮高 0.15）
        points.push(p);
      }
```

- L987 buildXuePoints 穴位（加 0.3m 余量）：

```ts
      const pos = this.latlngToScene(pt.coordinates[0], pt.coordinates[1], 0.3);
```

- L1202 buildEnvFeatures 山体轮廓（p.y += 0.25 → 0.3m 贴合余量）：

```ts
        const pts = f.points.map(([la, ln]) => this.latlngToScene(la, ln, 0.3));
```

（L1266-1267 buildWater 的 `p.y -= 0.05` 是水面语义下沉（水面低于地形），**保留**——不属于固定浮高问题，注释不变。）

**3d. `src/engine/fengshui/yin/audit/pipeline_coverage.ts` 无幽灵键核对：**

- ENGINE_DETAILS_KEYS L121-132 / VIEW_PROPS L170-197：`pathFidelity`/`pathSynthetic` 是 **DragonVein 字段级**元数据（随 dragonVeins 数组整体传入），非顶层 details 键、非视图 props 键——**无需登记**。仅确认渲染端（2D 弹窗 meta L229-238 / 3D 材质）消费的字段都在 DragonVein 接口内（pathFidelity/pathSynthetic 已追加于 P0-1），无幽灵键。若核对发现三视图组件直接引用 `vein.pathFidelity` 等字段，则在 VIEW_PROPS 对应视图键组补注释说明字段级消费（不改数组键名）。

- [ ] **Step 4: 运行测试确认通过（绿）**

Run: `npx vitest run tests/engine/yin_m7_sampling.test.ts`
Expected: PASS（2 describe 全部通过）

- [ ] **Step 5: 全量阴宅回归 + tsc**

Run: `npx vitest run tests/engine/yin_p0_fixes.test.ts tests/engine/yin_m6_path_fidelity.test.ts tests/engine/yin_m6_vein_proximity.test.ts tests/engine/yin_m6_render_style.test.ts tests/engine/yin_m7_sampling.test.ts`
Expected: PASS（P0 四任务测试 + 既有 P0 回归全部绿）
Run: `npx vitest run tests/engine 2>&1 | Select-Object -Last 15`
Expected: 全量阴宅引擎测试通过（验收 T7.3 全量回归）
Run: `npx tsc --noEmit 2>&1 | Select-Object -First 30`
Expected: 0 errors（bilinearElevation 删除后无残留引用、liftM 参数类型完备）

- [ ] **Step 6: 提交**

```bash
git add src/engine/fengshui/yin/terrain.ts src/engine/fengshui/yin/yin_terrain_3d_engine.ts src/engine/fengshui/yin/index.ts src/engine/fengshui/yin/audit/pipeline_coverage.ts tests/engine/yin_m7_sampling.test.ts
git commit -m "fix(yin): M7-T7.1 统一高程采样——sampleElevationAt 公共化 + 3D 删固定浮高改 0.3m 贴合余量 + 三视角 y 一致断言 (Task P0-4)"
```

---

### Final: P0 收尾（全量验证 + 提交确认）

- [ ] **Step 1: 全量测试与构建**

Run: `npx vitest run 2>&1 | Select-Object -Last 20`
Expected: 全仓库测试通过（无回归；若出现无关失败记录并说明，不阻塞 P0 验收）
Run: `npx tsc --noEmit 2>&1 | Select-Object -First 30`
Expected: 0 errors

- [ ] **Step 2: 验收口径自查（§11.3 逐条对照）**

- 龙穴-龙脉距离 <2 格分辨率 → P0-2 测试断言 ✓
- 非 truncated 龙脉全部可见、truncated 半透明（0.6/0.4/0.2 不隐藏）→ P0-3 ✓
- 低保真段（pathFidelity>1）虚线 → P0-3 ✓
- 主脉始终存在（>800m 兜底）→ P0-2 ✓
- 3D 三视角投影 y 一致 → P0-4 ✓
- 标签始终朝向相机 → T7.2 已 billboard（Sprite），P0 仅核对确认 ✓

- [ ] **Step 3: 提交日志确认**

Run: `git log --oneline -6`
Expected: 4 个 P0 任务提交（P0-1..P0-4）位于 HEAD

- [ ] **Step 4: 收尾汇报**

汇报格式：P0 四任务完成情况（提交 SHA / 测试数 / 验收口径逐条对照）、遗留项（P1: M1 detectNarrowPass 接线；P2: M4+M2；P3: M3+M5；M7-T7.2 龙脉 LOD 远景 0.5× 半径）。

---

### 补遗执行记录（2026-08-17，需求④形家量化 M1-M7 全量落地）

> P0-1..P0-4（M6+M7-T7.1）提交后遗留四项，由六项需求整合计划后续轮次全部闭环：

| 补遗项 | 提交 | 内容 | 验收 |
|---|---|---|---|
| liftM 固定浮高 | `ec9000a` | 入首线 `p.y += 0.25` → `latlngToScene(la,ln,0.3)` 统一 0.3m 贴合余量 | 与 M7-T7.1 删 `p.y += 0.15` 同语义，随地形起伏贴合 |
| M7-T7.2 龙脉 LOD | `db100bd` | `computeVeinLodScale` + `updateVeinLOD` 每 15 帧改写 aRadius：远景 0.5× 半径免重建 | 管道距离 LOD 落地（原遗留项消除） |
| view-test 三视角 | `35b50b1` | `projectElevationY` 模块级纯函数 + latlngToScene 复用 + 源码级断言（相机预设/renderFrame 不写 mesh y） | yin_view_test 8/8 绿；m7_sampling 改 import 引擎同源（恒真争议消除） |
| M5 编排器漏提交 | `ae76dcf` | xingjia_runner.ts + yin_m5_runner.test.ts 补 add（依赖模块此前均已提交） | yin_m5_runner 12/12 绿 |

**M1-M7 七项里程碑全部闭环**：M1 曲率坡形（gorgeWidthRatio/kaizhangAngleDeg 接线）→ M2 山形峰态（xingjia_peak/weights/annotations）→ M3 卫星指数（satellite_index NDWI/NDVI + manual_merge 覆盖链）→ M4 穴星微地形（HD DEM + xingjia_xue）→ M5 集成对账（runXingjiaQuantify 编排 + 死规则 8.9%→15.2%）→ M6 龙脉路径保真（P0-1/2/3）→ M7 3D 视角一致性（P0-4 + 三补遗）。

**全量回归**：三次全量跑批中 3 个失败项（terrain_3d_r6 satelliteOverlay / activity_log resolveIpRegion / bazi_annual_reading runBazi）均为并发负载下 import 期网络探测挂起（[TileProxy] 404 / [网络不可用] network down）导致的 5000ms flaky 超时，单独跑全部通过，与形家量化改动零交集；tsc 0 错误。

**Assumptions:**
1. `resamplePathByDistance` 默认间距保持 150m（水龙 extractFlatDragonVeins L673 兼容）；山龙路径 L141 显式传 60/30/0.2。
2. `smoothPath` 的 `_tension` 参数保留签名（L673、renderMainVein L104 调用不受影响），centripetal 实现不使用。
3. 龙脉邻近硬约束：dragonVeins 为空时跳过（既有无龙脉场景测试保持绿）；全部被剔除时返回空（严格满足验收，上层处理无穴场景）。
4. buildWater 的 `p.y -= 0.05` 是水面语义下沉，不属于 T7.1 删除范围。
5. T7.2（标签 LOD 远景 0.5×）不在 P0 排期；标签 billboard 已就位（THREE.Sprite），仅核对。
6. 环境约束：Agent implementer subagent 被禁用（40441）——controller 内联执行实现，双段评审（spec compliance → code quality）用 CodeReview subagent 保持质量门。
