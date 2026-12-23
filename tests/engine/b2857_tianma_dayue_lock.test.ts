/**
 * B2857 — 流年天马希夷答曰族锁（台账七百十九）
 * 语证锚（《紫微斗数全书》卷一 L417 问天马星所主若何·希夷先生答曰）：
 *   「如与禄存同宫，谓之禄马交驰，又曰折鞭马；紫府同宫谓之扶轝马；刑杀同宫谓之负尸马；
 *   火星同宫谓之战马；日月同宫谓雌雄马；逢空亡谓之死马、亡马；居绝死谓之死马；
 *   遇陀罗谓之折足马。以上犯此数者，俱主灾病，流年值之依此断」。
 * 真锚（天马按年支安星：申子辰→寅、寅午戌→申）：
 *   1984 甲子盘子时：马@寅机阴+禄存+火星同宫 → 禄马交驰+战马（天然双锚）；
 *   1996 丙子盘子时：马@寅紫微天府+火星 → 扶轝马+战马；
 *   1992 壬申盘子时：马@寅贪狼+火星+截空+长生绝 → 战马+死马亡马（截空+绝位）；
 *   1990 庚午盘子时：马@申贪狼+禄存 → 禄马交驰。
 * mock 锚：负尸马（擎羊注入）、雌雄马（日月注入）、折足马（陀罗注入）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianmaDayueTrigger, ZiweiChart } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2857 流年天马希夷答曰族', () => {
  it('锁1：源码锚——触发器+答曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianmaDayueTrigger');
    expect(src).toContain('谓之禄马交驰');
    expect(src).toContain('紫府同宫谓之扶轝马');
    expect(src).toContain('刑杀同宫谓之负尸马');
    expect(src).toContain('火星同宫谓之战马');
    expect(src).toContain('日月同宫谓雌雄马');
    expect(src).toContain('逢空亡谓之死马');
    expect(src).toContain('遇陀罗谓之折足马');
    expect(src).toContain('俱主灾病，流年值之依此断');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianmaDayueTrigger(zhi, chart)); // B2857');
  });

  it('锁2：禄马交驰+战马——1984/1990 真锚（禄存天马同宫天然）', () => {
    const c84 = buildChart(1984, 12, 25, '甲', '子', 0);
    const t84 = detectLiunianTianmaDayueTrigger('寅', c84);
    expect(t84.some((t) => t.includes('禄马交驰'))).toBe(true);
    expect(t84.some((t) => t.includes('战马'))).toBe(true);
    const c90 = buildChart(1990, 5, 20, '庚', '午', 0);
    expect(detectLiunianTianmaDayueTrigger('申', c90).some((t) => t.includes('禄马交驰'))).toBe(true);
  });

  it('锁3：扶轝马+死马亡马——1996/1992 真锚（紫府同宫/截空+绝位）', () => {
    const c96 = buildChart(1996, 6, 22, '丙', '子', 0);
    const t96 = detectLiunianTianmaDayueTrigger('寅', c96);
    expect(t96.some((t) => t.includes('扶轝马'))).toBe(true);
    const c92 = buildChart(1992, 3, 15, '壬', '申', 0);
    const t92 = detectLiunianTianmaDayueTrigger('寅', c92);
    expect(t92.some((t) => t.includes('死马亡马') || t.includes('死马'))).toBe(true);
  });

  it('锁4：负尸马/雌雄马/折足马——mock 锚', () => {
    const base = buildChart(1992, 3, 15, '壬', '申', 0);
    const mIdx = (base.palaces as any[]).findIndex((p) => [...p.auxStars, ...(p.miscStars ?? [])].includes('天马'));
    // 负尸马：擎羊注入马宫
    const ps1 = (base.palaces as any[]).map((p, i) => (i === mIdx ? { ...p, shaStars: [...p.shaStars, '擎羊'] } : p));
    expect(detectLiunianTianmaDayueTrigger('寅', { ...base, palaces: ps1 } as ZiweiChart).some((t) => t.includes('负尸马'))).toBe(true);
    // 雌雄马：日月注入马宫
    const ps2 = (base.palaces as any[]).map((p, i) => (i === mIdx ? { ...p, mainStars: [...p.mainStars, '太阳', '太阴'] } : p));
    expect(detectLiunianTianmaDayueTrigger('寅', { ...base, palaces: ps2 } as ZiweiChart).some((t) => t.includes('雌雄马'))).toBe(true);
    // 折足马：陀罗注入马宫
    const ps3 = (base.palaces as any[]).map((p, i) => (i === mIdx ? { ...p, shaStars: [...p.shaStars, '陀罗'] } : p));
    expect(detectLiunianTianmaDayueTrigger('寅', { ...base, palaces: ps3 } as ZiweiChart).some((t) => t.includes('折足马'))).toBe(true);
  });
});
