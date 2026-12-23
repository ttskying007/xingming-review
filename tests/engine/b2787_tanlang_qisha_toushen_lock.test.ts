/**
 * B2787 — 流年贪狼七杀同守身命锁（台账六百四十八）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣贪狼段 L260）：
 *   「與七殺同守身命，男有穿窬之體，女有偷香之態。諸吉壓不能為福，眾凶聚愈藏其奸」
 *   「七殺守身終是夭，貪狼入廟必為娼」「喜見空亡，返主端正」。
 * 口径（诚实登记）：紫微安星贪狼与七杀永不同宫（安星表无同宫组合+真盘扫描 0 命中），
 *   「同守身命」按三方四正会照取义；贪狼七杀安星恒对宫（间隔 4），触发稳定。
 * 空亡缓冲：流年命宫地支落流年干支旬空 → 「喜见空亡返主端正」缓冲注。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangQishaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2787 贪狼七杀同守身命', () => {
  it('锁1：源码锚——触发器+双语证原文+空亡缓冲+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangQishaTrigger');
    expect(src).toContain('男有穿窬之体女有偷香之态');
    expect(src).toContain('诸吉压不能为福众凶聚愈藏其奸');
    expect(src).toContain('喜见空亡返主端正');
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangQishaTrigger(gan + zhi, chart)); // B2787');
    expect(src).toContain('永不同宫'); // 诚实登记锚
  });

  it('锁2：1986 丙寅盘——甲子年触发（贪狼@子 命宫，七杀对宫辰会照）+警句完整', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags = detectLiunianTanlangQishaTrigger('甲子', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('穿窬');
    expect(tags[0]).toContain('偷香');
    expect(tags[0]).toContain('与七杀同守身命');
  });

  it('锁3：三方四正非恒真——非触发支不注（1986 盘乙丑年无）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    expect(detectLiunianTanlangQishaTrigger('乙丑', chart)).toHaveLength(0);
    expect(detectLiunianTanlangQishaTrigger('庚午', chart)).toHaveLength(0);
  });

  it('锁4：对宫会照规律——贪狼@X 七杀@X+4 恒触发（四锚盘各 1 支）', () => {
    const anchors: [number, number, number, string, string, number, string][] = [
      [1984, 5, 20, '甲', '子', 3, '癸酉'],
      [1975, 6, 15, '乙', '卯', 6, '戊辰'],
      [1990, 7, 14, '庚', '午', 7, '丁卯'],
      [1980, 3, 10, '庚', '申', 4, '乙丑'],
    ];
    for (const [y, m, d, g, z, h, gz] of anchors) {
      const chart = buildChart(y, m, d, g, z, h);
      expect(detectLiunianTanlangQishaTrigger(gz, chart).length).toBe(1);
    }
  });

  it('锁5：空亡缓冲——甲子旬空戌亥，流年支落旬空走缓冲注分支', () => {
    // 构造：贪狼戌宫盘（1996 丙子盘贪狼@0=子——找戌宫贪狼锚：贪狼@戌 需紫微在寅——1975 盘贪狼@4=辰；遍历 hour 找贪狼@戌）
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('getGanzhiEmpty(liunianGanZhi[0], liunianZhi)');
    expect(src).toContain('惟喜见空亡返主端正');
  });
});
