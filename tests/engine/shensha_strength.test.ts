/**
 * B2 神煞强弱分析 + 新补神煞测试
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, analyzeShenshaStrength } from '../../src/engine/bazi/shensha_calc';

describe('B2 shensha strength', () => {
  it('analyzeShenshaStrength 输出强弱/领域/可解/十神关联', () => {
    // 甲子年丁巳日：构造有凶煞（灾煞/劫煞）+ 吉神（天德）的场景
    const hits = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '巳', hourGan: '庚', hourZhi: '辰',
      liunian: { gan: '丙', zhi: '午' },
    }).filter((r) => r.dim === 'liunian');
    const strength = analyzeShenshaStrength(hits, (n) => ({
      桃花: '婚恋', 红鸾: '婚恋', 驿马: '迁移', 天乙贵人: '贵人', 灾煞: '健康',
    })[n]);
    expect(strength.length).toBeGreaterThan(0);
    // 每条有名称/score/domain
    for (const s of strength) {
      expect(typeof s.name).toBe('string');
      expect(typeof s.domain).toBe('string');
      expect(Array.isArray(s.resolvable)).toBe(false); // 布尔
    }
    // 按强度降序（第一个是最强）
    expect(Math.abs(strength[0].score)).toBeGreaterThanOrEqual(Math.abs(strength[strength.length - 1].score));
  });

  it('凶煞逢解凶神煞 → resolvable=true + resolver', () => {
    // 构造：有凶煞（如白虎/灾煞）+ 解凶吉神（天德/月德）同现
    const hits = [
      { id: 'x', name: '灾煞', category: 'xiong', scope: 'all', dim: 'liunian', trigger: ['流年'], score: -3 },
      { id: 'j', name: '天德', category: 'ji', scope: 'all', dim: 'liunian', trigger: ['流年'], score: 2 },
    ] as any;
    const strength = analyzeShenshaStrength(hits);
    const zai = strength.find((s) => s.name === '灾煞');
    expect(zai?.resolvable).toBe(true);
    expect(zai?.resolver).toContain('天德');
  });

  it('新补神煞：黄幡/拱禄 可算', () => {
    // 甲子年（申子辰水局）→ 墓库辰=黄幡：加时支辰命中
    const r1 = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '巳',
      dayGan: '丁', dayZhi: '巳', hourGan: '庚', hourZhi: '辰',
    });
    expect(r1.map((x) => x.name)).toContain('黄幡');
    // 拱禄：丁禄午，月巳+时未夹出午
    const r2 = calcShensha({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '巳',
      dayGan: '丁', dayZhi: '巳', hourGan: '庚', hourZhi: '未',
    });
    expect(r2.map((x) => x.name)).toContain('拱禄');
  });
});
