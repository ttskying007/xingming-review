import { describe, it, expect } from 'vitest';

describe('Name Analysis Engine Basic', () => {
  it('should export analyzeName function', async () => {
    const mod = await import('../../src/engine/name/name_analysis_engine');
    expect(typeof mod.analyzeName).toBe('function');
  }, 30000);

  it('KANGXI_STROKES should contain basic characters', async () => {
    const { KANGXI_STROKES, getKangxiStrokes } = await import('../../src/engine/name/kangxi_strokes');
    expect(KANGXI_STROKES).toBeTruthy();
    expect(typeof KANGXI_STROKES).toBe('object');
    // 验证常见字的康熙笔画
    expect(KANGXI_STROKES['一']).toBe(1);
    expect(KANGXI_STROKES['人']).toBe(2);
    expect(KANGXI_STROKES['三']).toBe(3);
    // getKangxiStrokes 对未知字返回默认值
    expect(typeof getKangxiStrokes('一')).toBe('number');
    expect(getKangxiStrokes('一')).toBeGreaterThan(0);
  }, 30000);

  it('81 math table should have 81 entries', async () => {
    const { MATH_81, getMath81Entry, getLuckScore, getNumberElement } = await import('../../src/engine/name/math81');
    expect(MATH_81.length).toBe(81);
    // 每个条目应有完整字段
    for (const entry of MATH_81) {
      expect(entry.number).toBeGreaterThan(0);
      expect(entry.number).toBeLessThanOrEqual(81);
      expect(entry.name).toBeTruthy();
      expect(entry.luck).toBeTruthy();
      expect(entry.element).toBeTruthy();
      expect(entry.meaning).toBeTruthy();
      expect(Array.isArray(entry.keywords)).toBe(true);
    }
    // getMath81Entry 边界测试
    expect(getMath81Entry(1).number).toBe(1);
    expect(getMath81Entry(81).number).toBe(81);
    expect(getMath81Entry(82).number).toBe(1); // 超过81取模
    // getLuckScore 应返回有效分数
    expect(getLuckScore('great_luck')).toBe(100);
    expect(getLuckScore('great_bad')).toBe(5);
    // getNumberElement 尾数对应五行
    expect(getNumberElement(1)).toBe('木');
    expect(getNumberElement(2)).toBe('木');
    expect(getNumberElement(3)).toBe('火');
    expect(getNumberElement(5)).toBe('土');
    expect(getNumberElement(7)).toBe('金');
    expect(getNumberElement(9)).toBe('水');
    expect(getNumberElement(10)).toBe('水');
  }, 30000);

  it('analyzeName should produce valid result for basic input', async () => {
    const { analyzeName } = await import('../../src/engine/name/name_analysis_engine');
    const result = analyzeName({
      surname: '李',
      givenName: '明',
      gender: 'male',
    });
    expect(result).toBeTruthy();
    expect(result.input.surname).toBe('李');
    expect(result.wuge).toBeTruthy();
    expect(result.wuge.tianGe).toBeTruthy();
    expect(result.wuge.renGe).toBeTruthy();
    expect(result.wuge.diGe).toBeTruthy();
    expect(result.wuge.waiGe).toBeTruthy();
    expect(result.wuge.zongGe).toBeTruthy();
    expect(typeof result.totalStrokes).toBe('number');
    expect(result.totalStrokes).toBeGreaterThan(0);
    expect(Array.isArray(result.suggestions)).toBe(true);
  }, 30000);
});
