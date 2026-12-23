import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { effectiveDemResolutionM, describeVeinDegradation } from '../../src/engine/fengshui/yin/vein_contract.ts';

/**
 * B3311 — 有效分辨率单一来源 + 分析前精度提示锁
 *
 * 背景（B3310 延伸）：用户切「30m 精细档」并不能突破 256 网格上限，
 * 有效分辨率只取决于分析范围：5km≈20m、10km≈39m、20km≈78m、40km≈156m。
 * 分析**前**在范围档位下方直接给出该值，避免白跑一次大范围分析。
 */

describe('B3311 有效分辨率与前置提示', () => {
  it('锁1：有效分辨率四档（256 网格上限）', () => {
    expect(effectiveDemResolutionM(5000)).toBe(20);
    expect(effectiveDemResolutionM(10000)).toBe(39);
    expect(effectiveDemResolutionM(20000)).toBe(78);
    expect(effectiveDemResolutionM(40000)).toBe(156);
  });

  it('锁2：非法/缺省入参安全（0/负/NaN → 0；自定义网格上限生效）', () => {
    expect(effectiveDemResolutionM(0)).toBe(0);
    expect(effectiveDemResolutionM(-100)).toBe(0);
    expect(effectiveDemResolutionM(Number.NaN)).toBe(0);
    expect(effectiveDemResolutionM(5000, 100)).toBe(50);
    expect(effectiveDemResolutionM(5000, 0)).toBe(5000); // cap 钳到 1
  });

  it('锁3：归因卡与分析前提示共用同一口径（单一来源）', () => {
    const d = describeVeinDegradation({
      demResolution: 227, realVeinCount: 182, hasVeinFallback: true, bboxSpanM: 40000, gridCap: 256,
    });
    expect(d.actions.join('|')).toContain('有效分辨率约 156m');
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/vein_contract.ts'), 'utf-8');
    expect(src).toContain('export function effectiveDemResolutionM');
    expect(src).toContain('effectiveDemResolutionM(input.bboxSpanM, gridCap)');
  });

  it('锁4：工具栏前置提示存在且含档位换算与处置建议', () => {
    const toolbar = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(toolbar).toContain('≈ 有效 ${effM}m/格');
    expect(toolbar).toContain('256 网格');
    expect(toolbar).toContain('5km 档');
    expect(toolbar).toContain('≤10m DEM');
  });
});
