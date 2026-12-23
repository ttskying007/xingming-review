/**
 * B451 张果星宗卷三月建六神对拍
 * 语料锚点：docs/gj/txt/zhangguo_xingzong.txt「月廉：申酉戌亥子丑寅卯辰巳午未。」段
 */
import { describe, it, expect } from 'vitest';
import { getZhangguoYueshen, ZHANGGUO_YUESHEN_TABLE } from '../../src/engine/qizheng/zhangguo_yueshen';
import { calculateQizhengShensha } from '../../src/engine/qizheng/qizheng_liunian_engine';
import type { AstroChart } from '../../src/engine/types';

describe('B451: 月建六神逐字月例对拍（张果星宗卷三）', () => {
  it('正月（寅）：月廉申 月杀戌 天耗子 地耗酉 月符午 注受子', () => {
    const ys = Object.fromEntries(getZhangguoYueshen('寅').map((x) => [x.name, x.branch]));
    expect(ys).toEqual({ 月廉: '申', 月杀: '戌', 天耗: '子', 地耗: '酉', 月符: '午', 注受: '子' });
  });

  it('二月（卯）：月廉酉 月杀巳 天耗寅 地耗亥 月符未 注受亥', () => {
    const ys = Object.fromEntries(getZhangguoYueshen('卯').map((x) => [x.name, x.branch]));
    expect(ys).toEqual({ 月廉: '酉', 月杀: '巳', 天耗: '寅', 地耗: '亥', 月符: '未', 注受: '亥' });
  });

  it('十二月（丑）：月廉未 月杀酉 天耗戌 地耗未 月符巳 注受丑', () => {
    const ys = Object.fromEntries(getZhangguoYueshen('丑').map((x) => [x.name, x.branch]));
    expect(ys).toEqual({ 月廉: '未', 月杀: '酉', 天耗: '戌', 地耗: '未', 月符: '巳', 注受: '丑' });
  });

  it('地耗「己未」形讹订正为「巳」（地支正字），表长恒 12', () => {
    for (const seq of Object.values(ZHANGGUO_YUESHEN_TABLE)) {
      expect(seq).toHaveLength(12);
      expect(seq).not.toContain('己');
    }
  });

  it('零评分存目：type 恒 neutral、effect 恒 0（例表未附吉凶注，红线4）', () => {
    for (const ys of getZhangguoYueshen('午')) {
      expect(ys.type).toBe('neutral');
      expect(ys.effect).toBe(0);
      expect(ys.basis).toContain('张果星宗');
    }
  });

  it('非法月支返回空数组', () => {
    expect(getZhangguoYueshen('X')).toEqual([]);
  });
});

describe('B451: 流年神煞链接入', () => {
  const chart = {
    bazi: {
      year: { gan: '甲', zhi: '子' },
      month: { gan: '丙', zhi: '寅' }, // 本命正月
      day: { gan: '甲', zhi: '子' },
      hour: { gan: '甲', zhi: '子' },
    },
    palaces: { 命宫: { branchPalace: '子' } },
    stars: {},
  } as never as AstroChart;

  it('calculateQizhengShensha 输出月建六神子集且零评分（临/冲/合才为应，无则滤除）', () => {
    const all = calculateQizhengShensha(chart, 2024);
    const ys = all.filter((s) => ZHANGGUO_YUESHEN_TABLE[s.name] !== undefined);
    expect(ys.length).toBeGreaterThanOrEqual(1);
    expect(ys.length).toBeLessThanOrEqual(6);
    for (const s of ys) {
      expect(s.effect).toBe(0); // 零评分存目，无论临冲合
      expect(s.type).toBe('neutral');
      expect(['临', '冲', '合']).toContain(s.relation);
    }
    const byName = Object.fromEntries(ys.map((s) => [s.name, s.branch]));
    if (byName.月廉) expect(byName.月廉).toBe('申'); // 本命寅月
  });
});
