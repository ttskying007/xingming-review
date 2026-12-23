import { describe, it, expect } from 'vitest';
import { analyzeBaziNaming, countBaziElements, getNamingDictStats } from '../../src/engine/name/bazi_naming_engine';
import { ALLUSION_DB } from '../../src/engine/name/bazi_naming_engine';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

/** 构造一个八字（缺木水，喜用神金） */
function makeChart(): BaziChart {
  return {
    year: { gan: '戊', zhi: '辰', ganzhi: '戊辰', elementGan: '土', elementZhi: '土', nayin: '大林木', score: 60 },
    month: { gan: '庚', zhi: '申', ganzhi: '庚申', elementGan: '金', elementZhi: '金', nayin: '石榴木', score: 60 },
    day: { gan: '辛', zhi: '酉', ganzhi: '辛酉', elementGan: '金', elementZhi: '金', nayin: '石榴木', score: 60 },
    hour: { gan: '己', zhi: '丑', ganzhi: '己丑', elementGan: '土', elementZhi: '土', nayin: '霹雳火', score: 60 },
    luckDirection: '顺',
    luckStartAge: 5,
    majorLucks: [],
  } as unknown as BaziChart;
}

describe('八字取名引擎', () => {
  it('五行统计正确（戊辰庚申辛酉己丑 = 土4金4缺木水火）', () => {
    const c = countBaziElements(makeChart());
    expect(c['土']).toBe(4);
    expect(c['金']).toBe(4);
    expect(c['木']).toBe(0);
    expect(c['水']).toBe(0);
    expect(c['火']).toBe(0);
  });

  it('缺木水火 → needElements 含木水火', () => {
    const r = analyzeBaziNaming(makeChart(), '王', 'male', ['金'], ['木']);
    expect(r.missingElements).toContain('木');
    expect(r.missingElements).toContain('水');
    expect(r.missingElements).toContain('火');
    expect(r.needElements.length).toBeGreaterThan(0);
  });

  it('候选名生成 20 个且评分有效', () => {
    const r = analyzeBaziNaming(makeChart(), '王', 'male', ['金'], ['木']);
    expect(r.candidates.length).toBeGreaterThan(0);
    expect(r.candidates.length).toBeLessThanOrEqual(20);
    for (const c of r.candidates) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
      expect(c.fullName.startsWith('王')).toBe(true);
    }
    // 降序
    for (let i = 1; i < r.candidates.length; i++) {
      expect(r.candidates[i - 1].score).toBeGreaterThanOrEqual(r.candidates[i].score);
    }
  });

  it('忌神五行字被排除（喜金忌木 → 无木部首字）', () => {
    const r = analyzeBaziNaming(makeChart(), '李', 'female', ['金'], ['木']);
    for (const c of r.candidates) {
      expect(c.yongShenBonus.some(x => x.includes('木'))).toBe(false);
    }
  });

  it('格局摘要含日主与用神', () => {
    const r = analyzeBaziNaming(makeChart(), '王', 'male', ['金'], ['木']);
    expect(r.patternSummary).toContain('日主辛');
    expect(r.patternSummary).toContain('金');
  });

  it('候选含典故或五格信息', () => {
    const r = analyzeBaziNaming(makeChart(), '王', 'male', ['金'], ['木']);
    const top = r.candidates[0];
    expect(top.wuge.overall).toBeGreaterThanOrEqual(0);
    expect(typeof top.pingze).toBe('string');
  });

  it('字典统计可用', () => {
    const s = getNamingDictStats();
    expect(s.total).toBeGreaterThan(300);
    expect(s.name).toBeGreaterThan(200);
  });

  it('典故库覆盖常用字', () => {
    expect(Object.keys(ALLUSION_DB).length).toBeGreaterThan(30);
    expect(ALLUSION_DB['泽']).toBeDefined();
    expect(ALLUSION_DB['泽'].some(q => q.source === '《道德经》')).toBe(true);
  });
});
