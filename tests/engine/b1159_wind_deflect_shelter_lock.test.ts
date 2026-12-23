/**
 * B1159 永久测试：风场「转向/隔挡/风口/风止」可视化（藏风状态本体，非表象雨滴）
 *
 * 用户定案：风场流线不得直线穿山——须体现①迎面陡坎的绕流转向、②深风影的隔挡截断
 * （《葬书》「气乘风则散，界水则止」的风止点=聚气候选）、③风口（逐格风速 argmax）。
 * 纯函数 traceWindProfileDeflected 可 Node 直测；引擎侧为源码锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { traceWindProfileDeflected } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

/** 合成 DEM：40×40，基准高程 100m；barrier=true 处抬升 60m（横贯风路的陡坎） */
function makeDemoDEM(barrier?: (c: number, r: number) => boolean): DEMGrid {
  const w = 40, h = 40;
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      data[r * w + c] = 100 + 2 * Math.sin(c / 6) + (barrier?.(c, r) ? 60 : 0);
    }
  }
  return {
    width: w, height: h, resolution: 30,
    bbox: [116.0, 39.0, 116.0 + w * 30 / 111320 / Math.cos(39 * Math.PI / 180), 39.0 + h * 30 / 110540],
    data,
  } as unknown as DEMGrid;
}

describe('B1159 绕流/隔挡风廊线（纯函数）', () => {
  it('① 平坦地形：无绕流转向、无风止截断（自然走出网格）', () => {
    const dem = makeDemoDEM();
    const prof = traceWindProfileDeflected(dem, [2, 20], 0, 80);
    expect(prof.deflections).toBe(0);
    expect(prof.windStopped).toBe(false);
    expect(prof.coords.length).toBeGreaterThan(10);
  });

  it('② 薄坎绕流 + 高原跌缘风止（两分场景，二者必居其一——风被山挡住/绕开）', () => {
    // ②a 薄坎（r=15/16 两行）：迎面陡坎 → 沿坎面 ±90° 偏折（可绕则绕）
    const thin = makeDemoDEM((_c, r) => r === 15 || r === 16);
    let sawDeflect = false;
    for (let row = 3; row <= 13; row += 2) {
      const prof = traceWindProfileDeflected(thin, [2, row], 0, 120);
      sawDeflect = sawDeflect || prof.deflections > 0;
    }
    expect(sawDeflect).toBe(true);

    // ②b 高原跌缘（r≤12 整体抬升 60m）：坎面无路可绕 → 风跌入背风坡深影 →
    // 深风影连续 ≥4 格截断（《葬书》「气乘风则散」的风止点 = 聚气候选）
    const plateau = makeDemoDEM((_c, r) => r <= 12);
    let sawStop = false;
    let stoppedProfile: ReturnType<typeof traceWindProfileDeflected> | null = null;
    for (let row = 5; row <= 11; row += 2) {
      const prof = traceWindProfileDeflected(plateau, [2, row], 0, 120);
      if (prof.windStopped && !stoppedProfile) stoppedProfile = prof;
      sawStop = sawStop || prof.windStopped;
    }
    expect(sawStop).toBe(true);
    expect(stoppedProfile!.windStopCoord).toBeDefined();
    expect(stoppedProfile!.deflections).toBe(0); // 无路可绕时不得虚报转向
  });

  it('③ 确定性：同输入两次运行输出全同（不引入随机）', () => {
    const dem = makeDemoDEM((_c, r) => r === 15 || r === 16);
    const a = traceWindProfileDeflected(dem, [2, 20], 0, 120);
    const b = traceWindProfileDeflected(dem, [2, 20], 0, 120);
    expect(a.coords).toEqual(b.coords);
    expect(a.deflections).toBe(b.deflections);
    expect(a.windStopped).toBe(b.windStopped);
  });
});

describe('B1159 引擎接线锁', () => {
  const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

  it('④ 流线改用绕流追踪 + 逐段着色（替代全程单色直线）', () => {
    const src = ENG();
    // B3849c：引擎侧现在传共享风暴露场（能力不变：仍是流线绕流追踪 + 逐段着色）
    expect(src).toContain('traceWindProfileDeflected(dem, [sc, sr], wind.windDirDeg, 80, { field: windExposureField })');
    expect(src).toContain("new THREE.BufferAttribute(colors, 3)");
    expect(src).toContain('vertexColors: true');
    // 旧直线追踪不再用于 3D 流线（仍可留作他处，但风场构建处必须已替换）
    expect(src).not.toContain('traceWindProfile(dem, [sc, sr], wind.windDirDeg, 80)');
  });

  it('⑤ 风止·聚气 与 风口 标记在位（含诚实 basis：简化绕流，非 CFD）', () => {
    const src = ENG();
    expect(src).toContain("'风止·聚气'");
    expect(src).toContain('风口 ${maxSpeed.toFixed(1)}m/s');
    expect(src).toContain('非 CFD');
  });
});
