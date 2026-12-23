/**
 * B5677（复审 §03 紫微）—— 年份历法必须**显式**，不许由字段是否存在猜。
 *  · 缺 `yearGan/Zhi` 且 calendar='gregorian' ⇒ 拒排（公历年不等于农历年，春节前差一年）；
 *  · 缺干支但给 lunarYear ⇒ 从农历年推导，并记 source='derived-from-lunar-year'；
 *  · 显式干支 ⇒ source='explicit-ganzhi'；年界/历法随盘可读。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const base = {
  lunarYear: 1984, lunarMonth: 11, lunarDay: 10, hour: 5,
  gender: 'female' as const, isLeapMonth: false,
};

describe('B5677 · 年界/历法声明', () => {
  it('公历口径但缺干支 ⇒ 拒排（不猜农历年）', () => {
    expect(() => calculateZiweiChart({ ...base, yearGan: '', yearZhi: '', calendar: 'gregorian' } as never))
      .toThrow(/必须提供 yearGan\/yearZhi/);
  });

  it('显式干支 ⇒ yearBasis.source=explicit-ganzhi', () => {
    const c = calculateZiweiChart({ ...base, yearGan: '甲', yearZhi: '子' } as never);
    expect(c.yearBasis).toEqual({ calendar: 'lunar', boundary: 'lunar-new-year', source: 'explicit-ganzhi' });
  });

  it('缺干支但给农历年 ⇒ derived-from-lunar-year（旧行为保留但被标注）', () => {
    const c = calculateZiweiChart({ ...base, yearGan: '', yearZhi: '' } as never);
    expect(c.yearBasis?.source).toBe('derived-from-lunar-year');
    expect(c.yearGanzhi).toBe('甲子');
  });

  it('只给公历 year（legacy）⇒ 标注 assumed-lunar-year-from-year（不再冒充精确）', () => {
    const c = calculateZiweiChart({
      lunarYear: Number.NaN, lunarMonth: 11, lunarDay: 10, hour: 5,
      gender: 'female', isLeapMonth: false, year: 1984,
    } as never);
    expect(c.yearBasis?.source).toBe('assumed-lunar-year-from-year');
  });

  it('yearBoundary 可显式记录（立春）', () => {
    const c = calculateZiweiChart({ ...base, yearGan: '甲', yearZhi: '子', yearBoundary: 'lichun' } as never);
    expect(c.yearBasis?.boundary).toBe('lichun');
  });
});
