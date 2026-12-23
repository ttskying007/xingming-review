/**
 * B1763 暗金的煞（吟呻/破碎/白衣）锁：《三命通会》论暗金的煞段
 * 子午卯酉在巳（吟呻·金生）/ 寅申巳亥在酉（破碎·金旺）/ 辰戌丑未在丑（白衣·金墓）；
 * 缓解注记（贵人/建禄并稍慢）；健康寿元句红线不输出；单源（GAN_MAP/BRANCHES）+接线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessAnjinSha } from '../../src/engine/bazi/bazi_anjin_sha.ts';

const P = (pairs: [string, string][]) => pairs.map(([gan, zhi]) => ({ gan, zhi }));

describe('B1763 暗金的煞', () => {
  it('三组锚例：子年见巳吟呻 / 寅年见酉破碎 / 辰年见丑白衣', () => {
    const a = assessAnjinSha('子', P([['甲', '子'], ['丙', '寅'], ['甲', '巳'], ['庚', '午']]));
    expect(a.hit).toBe(true);
    expect(a.name).toBe('吟呻');
    const b = assessAnjinSha('寅', P([['甲', '寅'], ['丙', '子'], ['甲', '辰'], ['庚', '酉']]));
    expect(b.name).toBe('破碎');
    const c = assessAnjinSha('辰', P([['甲', '辰'], ['丙', '子'], ['甲', '午'], ['庚', '丑']]));
    expect(c.name).toBe('白衣');
  });

  it('负例：子年柱无巳不中；缓解锚：庚柱见丑（贵人并）mitigated=true', () => {
    const neg = assessAnjinSha('子', P([['甲', '子'], ['丙', '寅'], ['甲', '卯'], ['庚', '午']]));
    expect(neg.hit).toBe(false);
    expect(neg.detail).toBe('');
    const mit = assessAnjinSha('辰', P([['庚', '丑'], ['丙', '子'], ['甲', '午'], ['庚', '丑']]));
    expect(mit.hit).toBe(true);
    expect(mit.mitigated).toBe(true);
    expect(mit.detail).toContain('贵人建禄并稍慢');
  });

  it('红线锁：健康寿元细化句不输出；诚实登记句在 detail', () => {
    const r = assessAnjinSha('子', P([['甲', '子'], ['丙', '寅'], ['甲', '巳'], ['庚', '午']]));
    expect(r.detail).not.toMatch(/瘫痪|水蛊|毒药|夭丧|流血伤残/);
    expect(r.detail).toContain('防象注记');
    expect(r.detail).toContain('依红线不输出');
  });

  it('单源 + 接线锁', () => {
    const src = readFileSync('src/engine/bazi/bazi_anjin_sha.ts', 'utf-8');
    expect(src).toContain('from "./shensha_calc.ts"');
    expect(src).toContain('from "../constants.ts"');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain("assessAnjinSha(chart.year.zhi, maPillars)");
  });
});
