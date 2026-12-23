import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { delineateMountainRange } from '../../src/engine/fengshui/yin/mountain_method';
import type { DEMGrid } from '../../src/engine/fengshui/yin/types';

/**
 * B4858 —— 接线 `delineateMountainRange()`（星峰"山体范围"），并修它的**分母陷阱**
 *
 * 背景：本函数从峰顶 8 方向追踪至反向坡/出界，返回 `radiusMeters / areaM2`。
 * 接线时用合成 DEM 一跑就发现两件事：
 * 1. **80×80 小图返回 0**（50 格越界）—— 这是对的，但**真实 DEM 峰顶靠边时也会这样**；
 * 2. 更隐蔽：越界方向**不 push 边界**，而 `avgRadius = sumRadius / boundary.length`
 *    ⇒ 只剩 2 个方向的平均被当成"整个山体半径"，**分母悄悄变了**。
 *
 * 故新增判据：**有效方向 < 6/8 ⇒ 返回 0（未测得）**，调用方据此不产出字段。
 * 同族：B4413（坐标可疑）/B4422（n=1 不给结论）/B4164–B4169（相对判据必须写清分母）。
 */

function mkDem(w: number, h: number, peakC: number, peakR: number, scale = 12): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const d = Math.hypot(c - peakC, r - peakR);
      data[r * w + c] = Math.max(0, 800 - d * scale);
    }
  }
  return { width: w, height: h, data, bbox: [109, 34, 109.06, 34.06], resolution: 20 } as unknown as DEMGrid;
}

describe('B4858 星峰山体范围', () => {
  it('① 居中峰（160×160）⇒ 8 方向全成功，半径 = maxSteps × 20m', () => {
    const dem = mkDem(160, 160, 80, 80);
    const r = delineateMountainRange(dem, 80, 80);
    // B4858b：maxSteps = clamp(round(160*0.35), 8, 50) = 50
    expect(r.boundary.length).toBe(8);
    expect(r.radiusMeters).toBe(50 * 20);
    expect(r.areaM2).toBeGreaterThan(3_000_000);
  });

  it('①b **B4858b 真机场景**：100×100 / 10m（≈1km 见方）+ 峰居中心 ⇒ 必须拿到半径（原来硬编码 50 格 ⇒ 负方向越界 ⇒ 永远 0）', () => {
    const dem = mkDem(100, 100, 44, 40, 12);
    const r = delineateMountainRange(dem, 44, 40);
    // maxSteps = clamp(round(100*0.35), 8, 50) = 35 ⇒ 8/8 方向都在界内
    expect(r.boundary.length).toBe(8);
    expect(r.radiusMeters).toBe(35 * 20);
  });

  it('② **反证（分母陷阱）**：峰顶靠边 ⇒ 8 方向大多越界 ⇒ **返回 0**，不许拿 2 个方向的平均冒充整座山', () => {
    const dem = mkDem(160, 160, 20, 80);
    const r = delineateMountainRange(dem, 20, 80);
    // 关键：不是"半径偏小"，而是"未测得"
    expect(r.radiusMeters).toBe(0);
    expect(r.areaM2).toBe(0);
    // B4858b：**boundary 保留供诊断**（清空后"为什么是 0"只能靠猜）；此处有效方向 <6
    expect(r.boundary.length).toBeLessThan(6);
  });

  it('③ **反证**：小图且峰在角上（80×80 / 峰 12,12）⇒ 有效方向 <6 ⇒ 返回 0', () => {
    // B4858b 后 maxSteps = round(80*0.35) = 28；峰在 12 ⇒ 负方向 12-28=-16 越界 ⇒ 只余少数方向
    const r = delineateMountainRange(mkDem(80, 80, 12, 12), 12, 12);
    expect(r.radiusMeters).toBe(0);
    expect(r.boundary.length).toBeLessThan(6);
  });

  it('④ 接线：星峰必须带 `rangeRadiusM/rangeAreaM2`，且**挂进既有 desc 通道**', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(src).toContain("import { delineateMountainRange } from './mountain_method.ts'");
    expect(src).toContain('rangeRadiusM: Math.round(range.radiusMeters)');
    expect(src).toContain('rangeAreaM2: Math.round(range.areaM2)');
    // 挂既有通道（desc），不是新开只有 3D 读的字段（B4082）
    expect(src).toContain('｜山体范围 ');
    // 缺省不产出（缺省 ≠ 0）
    expect(src).toContain('...(range ? { rangeRadiusM');
  });

  it('⑤ 类型：`StarPeakInfo` 两字段可选（缺省 = 未计算，不是 0）', () => {
    const types = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(types).toContain('rangeRadiusM?: number');
    expect(types).toContain('rangeAreaM2?: number');
  });

  it('⑥ 棘轮：本函数已接线（不再出现在零引用清单里）', () => {
    const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, UNUSED_EXPORT_FILE: require('node:path').join(require('node:os').tmpdir(), `b4858_${process.pid}.json`) },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect((j.unusedList as string[]).some((s) => s.includes('delineateMountainRange'))).toBe(false);
  });
});
