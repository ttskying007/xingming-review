import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeHourSensitivity } from '../../src/engine/bazi/bazi_hour_sensitivity.ts';

/**
 * B3485 — 时辰敏感 12 时辰批量排盘不再构建 887 条 enriched 断语（台账 861）
 *
 * 实测：`analyzeHourSensitivity` 2912ms，其中每张图 161ms，而 `getEnrichedReadings`（887 条）
 * 占 152ms/图；12 张图都只为对比四柱/十神/格局/用神，**从不读 ancientReadings**
 * （`bazi_hour_sensitivity.ts` grep 命中 0）。
 * 修复后：per-chart 161ms → 9ms；`analyzeHourSensitivity` 2912ms → 262ms（−91%）；
 * 整盘 `compileFullReport` warm 12,035ms → 8,743ms（−27%），`[perf] bazi时辰敏感` 3,887ms → 99ms。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3485 时辰敏感跳过 enriched 断语', () => {
  it('锁1：skipAncientReadings 生效——断语为空，四柱/十神/纳音等结构完全一致', () => {
    const withR = calculateBazi('1990-05-12 08:30:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    const noR = calculateBazi('1990-05-12 08:30:00', 116.4, 39.9, 'Asia/Shanghai', '男', true, { skipAncientReadings: true });
    expect(withR.ancientReadings?.length ?? 0).toBeGreaterThan(100);
    expect(noR.ancientReadings).toEqual([]);
    // 结构字段必须一模一样（这是 12 时辰对比所依赖的部分）
    for (const k of ['year', 'month', 'day', 'hour'] as const) {
      expect(noR[k]).toEqual(withR[k]);
    }
    expect(noR.nayin).toEqual(withR.nayin);
    expect(noR.kongwang).toEqual(withR.kongwang);
    expect(noR.majorLucks).toEqual(withR.majorLucks);
  });

  it('锁2：默认行为不变——不传 opts 时仍构建断语（整盘报告依赖）', () => {
    const def = calculateBazi('1985-03-08 14:20:00', 121.5, 31.2, 'Asia/Shanghai', '女', true);
    expect(def.ancientReadings?.length ?? 0).toBeGreaterThan(0);
  });

  it('锁3：时辰敏感结果完整（12 时辰对比 + 确定性 + 推荐时辰），且不含断语字段', () => {
    const hs = analyzeHourSensitivity(1990, 5, 12, 4, '男');
    expect(hs.hourComparisons).toHaveLength(12);
    expect(hs.currentPillars.split(' ')).toHaveLength(4);
    expect(['high', 'medium', 'low']).toContain(hs.certainty);
    expect(typeof hs.recommendedHour).toBe('number');
    const blob = JSON.stringify(hs);
    // 断语相关字段不得泄漏进结果（否则说明确实依赖了它）
    expect(blob).not.toContain('enrichedText');
    expect(blob).not.toContain('sourcePassages');
    // 每个时辰的对比项齐全
    for (const c of hs.hourComparisons) {
      expect(c.pillars.split(' ')).toHaveLength(4);
      expect(typeof c.score).toBe('number');
      expect(c.hourName).toBeTruthy();
    }
  });

  it('锁4：源码接线——时辰敏感传 skipAncientReadings，引擎尊重该开关', () => {
    const sens = read('src/engine/bazi/bazi_hour_sensitivity.ts');
    expect(sens).toContain('{ skipAncientReadings: true }');
    // 该模块本身不得读取 ancientReadings（跳过才安全）
    expect(sens).not.toContain('ancientReadings');
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('skipAncientReadings');
    expect(eng).toContain('opts?.skipAncientReadings');
  });
});
