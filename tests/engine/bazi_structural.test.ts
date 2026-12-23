import { describe, it, expect } from 'vitest';
import { detectShiShiDeLing, detectChaoGongFuJia, detectShunNiWangShuai, detectQiangRuoWangShuaiBai } from '../../src/engine/bazi/bazi_structural';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

const mk = (year: string, month: string, day: string, hour: string): BaziChart => ({
  year: { gan: year[0], zhi: year[1], ganzhi: year, elementGan: '', elementZhi: '', nayin: '' },
  month: { gan: month[0], zhi: month[1], ganzhi: month, elementGan: '', elementZhi: '', nayin: '' },
  day: { gan: day[0], zhi: day[1], ganzhi: day, elementGan: '', elementZhi: '', nayin: '' },
  hour: { gan: hour[0], zhi: hour[1], ganzhi: hour, elementGan: '', elementZhi: '', nayin: '' },
  luckDirection: '顺', luckStartAge: 4, majorLucks: [],
} as BaziChart);
// 甲子年 · 丙寅月 · 甲子日 · 甲子时：甲木生于寅月本气甲木 → 得令；三子+甲透 → 身强
const strong = mk('甲子', '丙寅', '甲子', '甲子');
// 庚子年 · 丙子月 · 甲午日 · 甲子时：甲木生于子月 → 得生非得令
const weak = mk('庚子', '丙子', '甲午', '甲子');

describe('detectShiShiDeLing', () => {
  it('甲日主生于寅月 → 得令（月支本气甲木同五行）', () => {
    const r = detectShiShiDeLing(strong);
    expect(r.deLing).toBe(true);
    expect(r.level).toBe('得令');
  });
  it('甲日主生于子月 → 得生（月支本气水生木），非得令', () => {
    const r = detectShiShiDeLing(weak);
    expect(r.deLing).toBe(false);
    expect(r.level).toBe('得生');
  });
  it('甲日主生于酉月 → 失令（月令金克日主木）', () => {
    const r = detectShiShiDeLing(mk('甲子', '丙酉', '甲子', '甲子'));
    expect(r.level).toBe('失令');
    expect(r.deLing).toBe(false);
  });
  it('甲日主生于辰月 → 无气（日主木克月令土）', () => {
    const r = detectShiShiDeLing(mk('甲子', '丙辰', '甲子', '甲子'));
    expect(r.level).toBe('无气');
    expect(r.deLing).toBe(false);
  });
  it('甲日主生于亥月 → 得生（月令水生木）', () => {
    const r = detectShiShiDeLing(mk('甲子', '丙亥', '甲子', '甲子'));
    expect(r.level).toBe('得生');
  });
});
describe('detectChaoGongFuJia', () => {
  it('子寅拱丑：年子-月寅 → 拱出中神丑；月寅-时子（跨柱）→ 夹出中神丑', () => {
    const r = detectChaoGongFuJia(strong); // 子 寅 子 子
    expect(r.gong).toHaveLength(2);
    expect(r.gong[0]).toMatchObject({ a: '年子', b: '月寅', midZhi: '丑' });
    expect(r.gong[1]).toMatchObject({ a: '月寅', b: '日子', midZhi: '丑' });
    expect(r.jia).toEqual([{ a: '月寅', b: '时子', midZhi: '丑' }]);
    // Minor 4：pairs 只收录合格拱夹对（无 midZhi 空条目）
    expect(r.pairs).toHaveLength(3);
    expect(r.pairs.every(p => p.midZhi !== '')).toBe(true);
  });
  it('四支相同（甲子丙子戊子庚子）→ gong/jia/pairs 均为空数组', () => {
    const r = detectChaoGongFuJia(mk('甲子', '丙子', '戊子', '庚子'));
    expect(r.gong).toEqual([]);
    expect(r.jia).toEqual([]);
    expect(r.pairs).toEqual([]);
  });
});

describe('detectShunNiWangShuai', () => {
  it('身强 → 顺用（喜泄耗克）', () => {
    expect(detectShunNiWangShuai(strong, { wangshuaiLevel: '偏旺' } as any).mode).toBe('顺用');
  });
  it('身弱 → 逆用（喜生扶）', () => {
    expect(detectShunNiWangShuai(weak, { wangshuaiLevel: '偏弱' } as any).mode).toBe('逆用');
  });
  it('中和 → 中和（两可）', () => {
    const r = detectShunNiWangShuai(strong, { wangshuaiLevel: '中和' } as any);
    expect(r.mode).toBe('中和');
    expect(r.direction).toBe('两可');
  });
});

describe('detectQiangRuoWangShuaiBai', () => {
  it('甲日主：年日时三子+甲透 → 身强；子为甲木败地（沐浴）', () => {
    const r = detectQiangRuoWangShuaiBai(strong);
    expect(r.qiangRuo).toBe('强');
    expect(r.bai.includes('子')).toBe(true);
  });
  it('计分 1（寅通根 1 + 无比劫透干）→ 中', () => {
    const r = detectQiangRuoWangShuaiBai(mk('庚子', '丙寅', '甲午', '庚子'));
    expect(r.qiangRuo).toBe('中');
    expect(r.wangShuai).toBe('中和');
  });
  it('计分 0（无通根无比劫）→ 弱；无败地 → bai 为空数组', () => {
    const r = detectQiangRuoWangShuaiBai(mk('庚午', '丙申', '甲午', '庚戌'));
    expect(r.qiangRuo).toBe('弱');
    expect(r.wangShuai).toBe('衰');
    expect(r.bai).toEqual([]);
  });
});
