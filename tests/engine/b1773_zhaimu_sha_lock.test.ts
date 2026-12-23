/**
 * B1773 宅墓煞锁：命前五辰宅/后五辰墓+柱内六冲冲破；岁运域登记；接线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessZhaiMuSha } from '../../src/engine/bazi/bazi_zhaimu_sha.ts';

describe('B1773 宅墓煞', () => {
  it('锚例：子命→宅位巳（冲亥）/墓位未（冲丑）；柱见亥即宅破', () => {
    const r = assessZhaiMuSha('子', ['亥', '卯', '未', '午']);
    // 柱支 亥卯未：亥冲宅位巳 → 命中
    expect(r.hit).toBe(true);
    expect(r.zhaiZhi).toBe('巳');
    expect(r.muZhi).toBe('未');
    expect(r.brokenBy).toContain('巳');
  });

  it('负例：柱支不含宅/墓位六冲', () => {
    // 申命→宅丑冲未、墓辰冲戌；柱支 寅午子卯 无未无戌
    const r = assessZhaiMuSha('申', ['寅', '午', '子', '卯']);
    expect(r.hit).toBe(false);
  });

  it('红线锁：呻吟病痛断语不展开', () => {
    const r = assessZhaiMuSha('子', ['亥', '子', '丑', '卯']);
    expect(r.detail).not.toContain('呻吟');
    expect(r.detail).toContain('防象注记');
    expect(r.detail).toContain('岁运冲破域未实装');
  });

  it('接线锁', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessZhaiMuSha(chart.year.zhi');
  });
});
