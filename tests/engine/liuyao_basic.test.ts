import { describe, it, expect } from 'vitest';

describe('Liuyao Engine Basic', () => {
  it('should export core functions from index', async () => {
    const mod = await import('../../src/engine/liuyao/index');
    expect(typeof mod.castByCoin).toBe('function');
    expect(typeof mod.castByNumber).toBe('function');
    expect(typeof mod.castByTime).toBe('function');
    expect(typeof mod.castManual).toBe('function');
    expect(typeof mod.getDayGanZhi).toBe('function');
    expect(typeof mod.getMonthBranch).toBe('function');
    expect(typeof mod.listAllPalaces).toBe('function');
  }, 30000);

  it('should export hexagram data constants', async () => {
    const { TRIGRAMS, EIGHT_PALACES, HEXAGRAM_INDEX, HEXAGRAM_TEXTS } = await import('../../src/engine/liuyao/index');
    expect(TRIGRAMS).toBeTruthy();
    expect(EIGHT_PALACES).toBeTruthy();
    expect(HEXAGRAM_INDEX).toBeTruthy();
    expect(HEXAGRAM_TEXTS).toBeTruthy();
    // 八卦应有8个卦象
    expect(Object.keys(TRIGRAMS).length).toBeGreaterThanOrEqual(8);
  }, 30000);

  it('getDayGanZhi should return valid gan/zhi for a known date', async () => {
    const { getDayGanZhi } = await import('../../src/engine/liuyao/index');
    // 2000-01-07 is 甲子日 (reference point in engine)
    const result = getDayGanZhi(new Date(2000, 0, 7));
    expect(result.gan).toBeTruthy();
    expect(result.zhi).toBeTruthy();
    expect(typeof result.gan).toBe('string');
    expect(typeof result.zhi).toBe('string');
  }, 30000);

  it('getMonthBranch should return a valid branch', async () => {
    const { getMonthBranch } = await import('../../src/engine/liuyao/index');
    const branch = getMonthBranch(new Date(2024, 5, 15)); // June 2024
    expect(typeof branch).toBe('string');
    expect(branch.length).toBeGreaterThan(0);
  }, 30000);
});
