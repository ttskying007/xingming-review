/**
 * B2841 — 流年魁钺答曰歌曰族锁（台账七百二）
 * 语证锚（《紫微斗数全书》卷三 L311-313 天魁天钺篇，B2808 已做三台八座/君子小人后的剩句）：
 *   ①「入命坐贵向贵，或得左右吉聚无不富贵」②「更遇紫微府、日月、昌曲、左右、权禄相凑，
 *   少年必聚美妻」③「若遇大难，必得贵人成就扶助」④「限步巡逢必主女子添喜」
 *   ⑤「若加恶杀亦为富贵，但不免私情淫佚」⑥歌曰「魁钺二星限中强」。
 * 真锚 6 支（1986 丙寅/1984 甲子盘）；限中强支（魁钺同宫）因安星诀两星永分居（甲戊庚丑未/
 *   乙己子申/丙丁亥酉/壬癸卯巳/辛午寅）结构性不可达 → mock 同构锁诚实登记（同 B2833 模式）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKuiyueSuppTrigger, type ZiweiChart } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2841 魁钺答曰歌曰族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKuiyueSuppTrigger');
    expect(src).toContain('坐贵向贵');
    expect(src).toContain('少年必聚美妻');
    expect(src).toContain('必得贵人成就扶助');
    expect(src).toContain('必主女子添喜');
    expect(src).toContain('私情淫佚');
    expect(src).toContain('限中强');
    expect(src).toContain('keyYearTags.push(...detectLiunianKuiyueSuppTrigger(zhi, chart)); // B2841');
  });

  it('锁2：坐贵向贵+贵人扶助——1984 甲子盘天魁@丑对宫天钺/1986 酉天府天钺杀冲', () => {
    const c1 = buildChart(1984, 5, 20, '甲', '子', 0);
    expect(detectLiunianKuiyueSuppTrigger('丑', c1).some((t) => t.includes('坐贵向贵'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianKuiyueSuppTrigger('酉', c2).some((t) => t.includes('必得贵人成就扶助'))).toBe(true);
  });

  it('锁3：左右吉聚+美妻+添喜——1986 亥时魁左弼吉聚/酉时文昌天钺双类凑', () => {
    const c = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianKuiyueSuppTrigger('亥', c).some((t) => t.includes('左右吉聚'))).toBe(true);
    expect(detectLiunianKuiyueSuppTrigger('酉', buildChart(1986, 2, 8, '丙', '寅', 1)).some((t) => t.includes('少年必聚美妻'))).toBe(true);
    expect(detectLiunianKuiyueSuppTrigger('酉', buildChart(1986, 2, 8, '丙', '寅', 1)).some((t) => t.includes('必主女子添喜'))).toBe(true);
  });

  it('锁4：富贵但私情——1986 午时铃星@酉天相天钺', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 6);
    expect(detectLiunianKuiyueSuppTrigger('酉', chart).some((t) => t.includes('私情淫佚'))).toBe(true);
  });

  it('锁5（mock 同构）：限中强支——魁钺同宫安星不可达，同构 chart 验证逻辑分支', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 0);
    const mock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p: any, idx: number) =>
        idx === 0 ? { ...p, auxStars: [...p.auxStars, '天魁', '天钺'] } : { ...p, auxStars: (p.auxStars ?? []).filter((s: string) => s !== '天魁' && s !== '天钺') },
      ),
    } as ZiweiChart;
    const tags = detectLiunianKuiyueSuppTrigger('子', mock);
    expect(tags.some((t) => t.includes('限中强'))).toBe(true);
  });
});
