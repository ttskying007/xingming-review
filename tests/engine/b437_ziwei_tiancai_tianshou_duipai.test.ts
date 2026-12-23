/**
 * B437 天才/天寿安法守门
 *
 * 通行口径（iztro v2.6.1 同式互证）：天才=命宫起子顺数至生年支；
 * 天寿=身宫起子顺数至生年支。引擎：mingGong+zhiIdx / shenGong+zhiIdx。
 * 【诚实标注】三份语料（《全书》维基文库本/安星诀/道藏）均无安天才天寿诀
 * 原文（道藏「天寿」属十八飞星体系非现行口径），本测试仅锁 iztro 互证口径
 * 防回归，不作古籍直证（红线4：无原文不臆造）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const DZ = '子丑寅卯辰巳午未申酉戌亥';

function pickPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
  for (const p of chart.palaces) {
    if (p.miscStars.includes(star)) return p.index;
  }
  return -1;
}

describe('B437 天才/天寿（iztro 同式互证锚·语料无原文·诚实标注）', () => {
  it('12 年支 × 男女：天才=命宫+年支序、天寿=身宫+年支序（mod 12）', () => {
    for (const gender of ['male', 'female']) {
      for (let zi = 0; zi < 12; zi++) {
        const zhi = DZ[zi];
        const chart = calculateZiweiChart({
          lunarYear: 1984 + (zi % 6), lunarMonth: 1, lunarDay: 1, hour: 0,
          yearGan: '甲', yearZhi: zhi, gender,
        } as any);
        const ziOrd = zi; // 年支序
        expect(pickPalace(chart, '天才'), `年支${zhi}(${gender}) 天才`)
          .toBe((chart.mingGong + ziOrd) % 12);
        expect(pickPalace(chart, '天寿'), `年支${zhi}(${gender}) 天寿`)
          .toBe((chart.shenGong + ziOrd) % 12);
      }
    }
  });

  it('正月子时锚盘：命宫=身宫=寅，天才/天寿同落寅+年支序宫', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    // 命宫寅(2)、身宫寅(2)、年支午=6 → 天才=天寿=寅+6=申(8)
    expect(chart.mingGong).toBe(2);
    expect(chart.shenGong).toBe(2);
    expect(pickPalace(chart, '天才')).toBe(8);
    expect(pickPalace(chart, '天寿')).toBe(8);
  });
});
