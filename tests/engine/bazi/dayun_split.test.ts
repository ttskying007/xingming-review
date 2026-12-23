import { describe, it, expect } from 'vitest';
import { splitDayunHalves, type DayunHalf } from '../../../src/engine/bazi/bazi_dayun_split';
import { getTenGod, ZHI_CANG_GAN, type BaziChart } from '../../../src/engine/bazi/bazi_engine';
import { get60Ganzhi } from '../../../src/engine/bazi/ganzhi';

// ═══════════════════════════════ 测试命盘 ═══════════════════════════════
// 日主甲木：年甲子 / 月丙寅 / 日甲午 / 时甲子

function makeChart(): BaziChart {
  return {
    year: { ganzhi: '甲子', gan: '甲', zhi: '子', elementGan: '木', elementZhi: '水', nayin: '海中金' },
    month: { ganzhi: '丙寅', gan: '丙', zhi: '寅', elementGan: '火', elementZhi: '木', nayin: '炉中火' },
    day: { ganzhi: '甲午', gan: '甲', zhi: '午', elementGan: '木', elementZhi: '火', nayin: '沙中金' },
    hour: { ganzhi: '甲子', gan: '甲', zhi: '子', elementGan: '木', elementZhi: '水', nayin: '海中金' },
    luckDirection: '顺',
    luckStartAge: 4,
    majorLucks: [{ age: 4, startYear: 2008, ganzhi: '庚子' }],
  };
}

const TEN_GODS = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];

// ═══════════════════════════════ 上运/下运模型 ═══════════════════════════════

describe('splitDayunHalves 上运/下运模型', () => {
  it('上运=天干主前5年 [0,4]，下运=地支主后5年 [5,9]', () => {
    const [shang, xia] = splitDayunHalves('庚子', makeChart());
    expect(shang.half).toBe('shang');
    expect(shang.years).toEqual([0, 4]);
    expect(xia.half).toBe('xia');
    expect(xia.years).toEqual([5, 9]);
  });

  it('上运携带天干（主管位），下运携带地支（主管位）', () => {
    const [shang, xia] = splitDayunHalves('庚子', makeChart());
    expect(shang.gan).toBe('庚');
    expect(xia.zhi).toBe('子');
  });

  it('主管十神：日主甲 vs 大运庚子 → 上运七杀（庚克甲同性）、下运正印（子藏癸生甲异性）', () => {
    const chart = makeChart();
    const [shang, xia] = splitDayunHalves('庚子', chart);
    expect(shang.dominantTenGod).toBe(getTenGod('甲', '庚'));
    expect(xia.dominantTenGod).toBe(getTenGod('甲', ZHI_CANG_GAN['子'][0]));
    expect(getTenGod('甲', '庚')).toBe('七杀');
    expect(getTenGod('甲', '癸')).toBe('正印');
  });

  it('跨年边界（第5→6年）主管十神切换：上运七杀 → 下运正印', () => {
    const [shang, xia] = splitDayunHalves('庚子', makeChart());
    expect(shang.dominantTenGod).not.toBe(xia.dominantTenGod);
    expect(shang.dominantTenGod).toBe('七杀');
    expect(xia.dominantTenGod).toBe('正印');
  });

  it('神煞为大运维度命中集合（上下运共享同一组大运神煞）', () => {
    const chart = makeChart();
    const [shang, xia] = splitDayunHalves('庚子', chart);
    // 大运子冲日支午（寅午戌灾煞在子）→ 必命中灾煞
    expect(shang.shensha.length).toBeGreaterThan(0);
    expect(shang.shensha.every((s) => s.dim === 'dayun')).toBe(true);
    expect(xia.shensha).toEqual(shang.shensha);
    expect(xia.shensha.some((s) => s.name === '灾煞')).toBe(true);
  });

  it('60 甲子大运全量遍历：结构完整、主管十神合法、主位干支正确', () => {
    const chart = makeChart();
    for (let i = 0; i < 60; i++) {
      const gz = get60Ganzhi(i);
      const [shang, xia]: [DayunHalf, DayunHalf] = splitDayunHalves(gz, chart);
      expect(shang.half).toBe('shang');
      expect(shang.years).toEqual([0, 4]);
      expect(shang.gan).toBe(gz[0]);
      expect(xia.half).toBe('xia');
      expect(xia.years).toEqual([5, 9]);
      expect(xia.zhi).toBe(gz[1]);
      expect(TEN_GODS).toContain(shang.dominantTenGod);
      expect(TEN_GODS).toContain(xia.dominantTenGod);
      expect(shang.shensha.every((s) => s.dim === 'dayun')).toBe(true);
    }
  });
});
