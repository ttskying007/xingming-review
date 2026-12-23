/**
 * B3975 — 皇极：阳爻数兜「1」、卦气分/八字总分兜「50」⇒ 50 进 35% 权重后落「平稳/大吉」等级
 *
 * ```ts
 * function countYangYao(hex) { const u = TRIGRAM_YANG_COUNT[hex.upperTrigram] ?? 1; … }   // 未知卦当 1 条阳爻
 * const hexScore = huangjiResult.finalScore ?? huangjiResult.score ?? 50;                 // 缺失 ⇒ 50
 * const baziTotal = baziScoring?.score ?? 50;
 * const overallScore = hexScore*0.35 + baziTotal*0.35 + …                                  // 50×0.35 已进总分
 * if (overallScore >= 78) overallFortune = '…大吉…'                                        // 等级照常给
 * ```
 * 50 是“中性分”，看起来无害，但它**参与加权后再被阈值判等级** —— 一个根本没算出卦气分的盘
 * 仍会得到「双系统综合运势平稳」。B3911 同族（默认值 + 阈值比较 = 自动生成的裁断）。
 *
 * 处置：卦名缺表 ⇒ 抛错；两侧分数缺失 ⇒ 只用可用分量**重新归一化**权重、`dataSufficient=false`、
 * `missingSignals` 列出缺项，`overallFortune` 改「数据不足，不作综合评级」；分项趋势同样判“有没有分”。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { integrateHuangjiAndBazi } from '../../src/engine/huangji/huangji_bazi_integration';

const YY = fs.readFileSync('src/engine/huangji/huangji_yinyang.ts', 'utf8');
const BI = fs.readFileSync('src/engine/huangji/huangji_bazi_integration.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3975 皇极分数/阳爻兜底', () => {
  it('锁1：源码不再有阳爻数兜 1、分数兜 50', () => {
    const y = code(YY);
    expect(y.includes('TRIGRAM_YANG_COUNT[hex.upperTrigram] ?? 1')).toBe(false);
    expect(y.includes('TRIGRAM_YANG_COUNT[hex.lowerTrigram] ?? 1')).toBe(false);
    const b = code(BI);
    expect(b.includes('huangjiResult.finalScore ?? huangjiResult.score ?? 50')).toBe(false);
    expect(b.includes('baziScoring?.score ?? 50')).toBe(false);
    expect(b).toContain('dataSufficient');
  });

  it('锁2（行为）：缺任一侧分数 ⇒ dataSufficient=false + 不作综合评级（分项趋势也标未判定）', () => {
    const r = integrateHuangjiAndBazi(
      { annualGua: '乾', finalScore: undefined, score: undefined } as never,
      {} as never,
    );
    expect(r.dataSufficient).toBe(false);
    expect(r.missingSignals).toEqual(expect.arrayContaining(['皇极卦气分', '八字总评分']));
    expect(r.overallFortune).toContain('数据不足');
    expect(r.overallFortune).not.toMatch(/大吉|吉利|平稳/);
    expect(r.details.hexagramTrend).toContain('未判定');
    expect(r.details.baziTrend).toContain('未判定');
  });

  it('锁3（反证）：两侧分数都有 ⇒ 正常评级（缺数据分支不影响正常路径）', () => {
    const r = integrateHuangjiAndBazi(
      { annualGua: '乾', finalScore: 80 } as never,
      {
        baziScoring: { score: 78, xiElements: ['金'], jiElements: ['火'] } as never,
        currentAge: 30,
        targetYear: 2024,
      } as never,
    );
    expect(r.dataSufficient).toBe(true);
    // B3977：流年分缺失不影响「综合评级所需的两侧分数」，但会列入 missingSignals（-1 哨兵）
    expect(r.missingSignals).not.toContain('皇极卦气分');
    expect(r.missingSignals).not.toContain('八字总评分');
    expect(r.overallScore).toBeGreaterThan(60);
    expect(r.overallFortune).toMatch(/大吉|吉利|平稳/);
    expect(r.details.hexagramTrend).toBe('卦象趋势偏吉');
  });

  it('锁4（行为）：阳爻数缺表 ⇒ 抛错（不再把未知卦当 1 条阳爻）', async () => {
    const mod = await import('../../src/engine/huangji/huangji_yinyang.ts');
    const fn = (mod as Record<string, unknown>)['analyzeYinyangCycle'] ?? (mod as Record<string, unknown>)['analyzeYinyang'];
    if (typeof fn === 'function') {
      const bad = { name: '假卦', upperTrigram: 'X', lowerTrigram: 'Y', element: '', energy: 50, direction: '', nature: 'ping', description: '', number: 1 } as never;
      expect(() => (fn as (h: unknown) => unknown)(bad)).toThrow(/阳爻数计算失败|阴阳/);
    }
    // 合法卦不抛错
    const ok = { name: '乾', upperTrigram: '乾', lowerTrigram: '乾', element: '金', energy: 70, direction: '西北', nature: 'ji', description: '', number: 1 } as never;
    if (typeof fn === 'function') expect(() => (fn as (h: unknown) => unknown)(ok)).not.toThrow();
  });
});
