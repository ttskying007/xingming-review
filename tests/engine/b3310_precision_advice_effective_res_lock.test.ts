import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeVeinDegradation } from '../../src/engine/fengshui/yin/vein_contract.ts';

/**
 * B3310 — 精度处置建议「有效分辨率」修正锁
 *
 * 问题（B3309 实机 20km 寻龙档 / 40km bbox / 200-256 网格 → 227m DEM）：
 * 旧建议一律「切换 DEM 至 30 米（精细）档」——但 bbox 40km ÷ 256 网格 ≈ 156m，
 * 切 30m 档**根本达不到**；正确处置是**缩小寻龙范围**（≤7km 时 30m 档才有效）
 * 或上传 ≤10m 高分 DEM。评估卡 caveat 同步改为「缩小寻龙范围或上传 ≤10m DEM」。
 */

describe('B3310 精度建议有效性', () => {
  it('锁1：大范围（40km）→ 建议缩小范围并给出有效分辨率，不再承诺切 30m 档', () => {
    const d = describeVeinDegradation({
      demResolution: 227, realVeinCount: 182, hasVeinFallback: true,
      bboxSpanM: 40000, gridCap: 256,
    });
    expect(d.level).toBe('degraded');
    const actions = d.actions.join('|');
    expect(actions).toContain('缩小寻龙范围');
    expect(actions).toContain('有效分辨率约 156m');
    expect(actions).toContain('≤7km');
    expect(actions).not.toContain('切换 DEM 至 30 米');
  });

  it('锁2：小范围（5km）→ 切 30m 档确有效（保留原建议）', () => {
    const d = describeVeinDegradation({
      demResolution: 227, realVeinCount: 12, hasVeinFallback: true,
      bboxSpanM: 5000, gridCap: 256,
    });
    expect(d.actions.join('|')).toContain('切换 DEM 至 30 米');
    expect(d.actions.join('|')).not.toContain('缩小寻龙范围');
  });

  it('锁3：未传 bboxSpanM → 维持旧口径（向后兼容）', () => {
    const d = describeVeinDegradation({ demResolution: 90, realVeinCount: 3, hasVeinFallback: true });
    expect(d.actions.join('|')).toContain('切换 DEM 至 30 米');
  });

  it('锁4：接线锚——引擎传 bbox 长边+网格上限；评估卡 caveat 用「缩小范围」措辞', () => {
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('bboxSpanM: (() => {');
    expect(idx).toContain('gridCap: 256');
    const evalSrc = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/xue_evaluation.ts'), 'utf-8');
    expect(evalSrc).toContain('建议缩小寻龙范围（提高有效分辨率）或上传 ≤10m DEM 后复评');
  });
});
