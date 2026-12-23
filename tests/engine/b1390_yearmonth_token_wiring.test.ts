/**
 * B1390 月紫白入中星 token 接通锁
 * - genYearMonth month_{星}_{农历月}（GEN_YEARMONTH_001-108 108 条，9 星×12 月）
 *   此前幽灵死规则零产出。delta 按星静态：1/4/6/8/9 +5、2 -5、3/7 -3、5 -8
 * - 接通：yang/scoring.extractYangFeatures 由 moveInDate/moveInYear → 农历年支+农历月 →
 *   getMonthFlyingStar（三元年白歌：子午卯酉年正月起八白，逐月逆数）→ month_{star}_{month}
 * - 诚实缺省：无入住日期不产；公历早于 1857-01-26 农历表基准或非法日期不产（防伪证据）
 */
import { describe, it, expect } from 'vitest';
import { extractYangFeatures } from '../../src/engine/fengshui/yang/scoring';
import { genYearMonthPassages } from '../../src/engine/fengshui/passages/generated/genYearMonth';
import { getMonthFlyingStar } from '../../src/engine/fengshui/yang/yuefeixing';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';

// B1545 GEN 全量钳位 |Δ|≤4：5/-8/5 等钳至 ±4（-3 保留），B1555 演化登记
const STAR_DELTA: Record<number, number> = { 1: 4, 2: -4, 3: -3, 4: 4, 5: -4, 6: 4, 7: -3, 8: 4, 9: 4 };

describe('B1390 genYearMonth 数据结构', () => {
  it('108 条：9 星×12 月，delta 按星静态（星性论）', () => {
    expect(genYearMonthPassages.length).toBe(108);
    for (const p of genYearMonthPassages) {
      const f = (p.rule!.condition as { type: string; features: string[] }).features[0];
      const star = Number(f.split('_')[1]);
      expect(p.rule!.effect.scoreDelta, `${p.id} (${f})`).toBe(STAR_DELTA[star]);
    }
  });
});

describe('B1390 月紫白 token 接通', () => {
  const results = [] as any[];

  it('锚点：子年（2020 农历庚子）正月十五入住 → 农历正月 → 入中八白 → month_8_1 → GEN_YEARMONTH_057', () => {
    const input = { sitting: '子', facing: '午', moveInDate: '2020-02-08' } as any; // 2020-02-08 = 农历正月十五
    const ld = solarToLunarAccurate(new Date(2020, 1, 8));
    expect(ld.year).toBe(2020);
    expect(ld.month).toBe(1);
    expect(getMonthFlyingStar('子', 1)).toBe(8);
    const feats = extractYangFeatures(input, results);
    expect(feats).toContain('month_8_1');
  });

  it('未年（2027 农历丁未）二月 → 入中四绿（未年正月五黄、二月四绿）→ month_4_2', () => {
    const input = { sitting: '子', facing: '午', moveInDate: '2027-03-09' } as any; // 农历二月初二（近似）
    const feats = extractYangFeatures(input, results);
    expect(getMonthFlyingStar('未', 2)).toBe(4);
    expect(feats).toContain('month_4_2');
  });

  it('诚实缺省：无 moveInDate/moveInYear → 不产 month_ token', () => {
    const feats = extractYangFeatures({ sitting: '子', facing: '午' } as any, results);
    expect(feats.filter(f => f.startsWith('month_')).length).toBe(0);
  });

  it('诚实缺省：早于农历表基准（1857 前）→ 不产 month_ token（防伪证据）', () => {
    const input = { sitting: '子', facing: '午', moveInDate: '1850-06-01' } as any;
    const feats = extractYangFeatures(input, results);
    expect(feats.filter(f => f.startsWith('month_')).length).toBe(0);
  });
});
