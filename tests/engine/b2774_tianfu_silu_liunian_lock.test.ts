import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianfuSiluTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2774 — 流年天府入限司禄锁（台账 六百三十五）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L833-840 天府篇入限吉凶诀）：
 *   「限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋。
 *    南斗尊星入限来，所为谋事称心怀，若还又化科权禄，指日欣然展大材」；
 *   注解：「大小限遇天府一般多主好事……受其他化忌星影响易有不愉快之事」。
 * 黄金锚（探针实测）：1990-06-14 巳时庚午盘 天府@酉(宫9)——流年酉+壬干触发
 *   基注+化科加强+武曲忌减损共 3 条。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2774 流年天府入限司禄', () => {
  it('锁1：流年命宫坐天府基注（庚午盘 天府@酉 流年酉）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    expect(c.palaces[9].mainStars).toContain('天府');
    const tags = detectLiunianTianfuSiluTrigger('酉', '庚', c);
    expect(tags.length).toBeGreaterThanOrEqual(1);
    expect(tags[0]).toContain('限临天府能司禄');
    expect(tags[0]).toContain('添财进喜永无灾'); // 语证原文
    expect(tags[0]).toContain('限临天府能司禄士庶逢之多发福添财进喜永无灾');
  });

  it('锁2：壬干天府化科加强句（南斗尊星入限）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    const tags = detectLiunianTianfuSiluTrigger('酉', '壬', c);
    const boost = tags.find((t) => t.includes('南斗尊星入限来'));
    expect(boost).toBeTruthy();
    expect(boost).toContain('天府化科');
    expect(boost).toContain('指日欣然展大材');
  });

  it('锁3：三方四会化忌减损句（同盘壬干会武曲忌）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    const tags = detectLiunianTianfuSiluTrigger('酉', '壬', c);
    const decay = tags.find((t) => t.includes('易有不愉快之事'));
    expect(decay).toBeTruthy();
    expect(decay).toContain('武曲化忌'); // 壬干忌=武曲
    expect(decay).toContain('受化忌星影响易有不愉快之事');
  });

  it('锁4：门控——流年命宫非天府 → 0 条', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    // 庚午盘 天府@酉(9)，流年支取非酉且其宫无天府（天府紫微系永不单飞，任取天府外宫）
    const tfIdx = c.palaces.findIndex((p) => p.mainStars.includes('天府'));
    const other = c.palaces.findIndex((p, i) => i !== tfIdx && !p.mainStars.includes('天府'));
    const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][other];
    expect(detectLiunianTianfuSiluTrigger(zhi, '壬', c)).toHaveLength(0);
  });

  it('锁5：源码锚+接线（keyYearTags 组装点）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2774：流年天府入限司禄注记');
    expect(src).toContain('detectLiunianTianfuSiluTrigger(zhi, gan, chart)'); // 接线
  });
});
