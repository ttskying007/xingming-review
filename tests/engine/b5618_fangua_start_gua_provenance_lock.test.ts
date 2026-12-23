/**
 * B5618 —— **翻卦起始卦静默兜底**（B5617 同型：B3874 的守卫在插件路径上是死代码）
 *
 * `fanguaPlugin` 先 `sitting || '子'` 归一，再 `NAJIA[sitting]` 查起始卦 ⇒
 * `sitGuaRaw` 永远命中，B3874 写的「缺数据不判吉凶」**从未生效**；
 * 同时 `starDistribution`（八星）与「贪狼方宜来水 / 武曲方宜高大」两条建议
 * 也由虚构的坎卦翻出来。
 *
 * 本锁：①缺坐向必须留痕（sitting/facing/startGua 三条）；②分数回落到基准 50（不再凭空加减）；
 * ③不输出"坐山子（坎卦）翻得…"/"朝向…得凶星"这类**虚构星位结论**；
 * ④贪狼/武曲改为「不作判定」；⑤合法坐向零留痕、分数与结论照常。
 */
import { describe, it, expect } from 'vitest';
import { fanguaPlugin, fanguaFallbacks } from '../../src/engine/fengshui/yang/fangua.ts';

type R = {
  score: number; recommendations: string[];
  details: { startGua: string; startGuaProvenance: Record<string, unknown>; sittingProvenance: Record<string, unknown>; provenanceNote?: string; starDistribution: Record<string, unknown> };
};
const run = (sitting: string, facing: string) => {
  fanguaFallbacks.length = 0;
  return fanguaPlugin.analyze({ sitting, facing, ownerBirthYear: 1990, gender: 'male' } as never) as unknown as R;
};

describe('B5618 翻卦起始卦推定', () => {
  it('① 缺坐向：三类留痕 + provenance 全 assumed', () => {
    for (const [s, f] of [['', ''], ['北', '南'], ['未知', '未知']] as const) {
      const r = run(s, f);
      expect(fanguaFallbacks).toContain(`sitting:${s}→子`);
      expect(fanguaFallbacks).toContain(`facing:${f}→午`);
      expect(fanguaFallbacks).toContain(`startGua:${s}→坎`);
      expect(r.details.startGuaProvenance).toEqual({ source: 'assumed', assumed: true });
      expect(r.details.sittingProvenance).toMatchObject({ source: 'assumed', assumed: true });
      expect(r.details.provenanceNote).toContain('翻卦按坎起翻');
    }
  });

  it('② 缺数据不再加减分（B3874 守卫这次真的执行）', () => {
    const assumed = run('', '');
    const real = run('子', '午');
    expect(assumed.score).toBe(50);
    expect(real.score).not.toBe(50);
    // 分数不再由虚构坐/向星决定
    expect(assumed.recommendations.join('')).not.toContain('翻得');
  });

  it('③ 不输出虚构星位结论；贪狼/武曲改「不作判定」', () => {
    const r = run('', '');
    const text = r.recommendations.join('\n');
    expect(text).not.toContain('坐山子（坎卦）');
    expect(text).not.toContain('朝向午（离卦）');
    expect(text).not.toContain('宜来水或开门');
    expect(text).not.toContain('宜高大建筑');
    expect(text).toContain('贪狼/武曲方位不作判定');
    expect(r.recommendations[0]).toContain('本盘按坎起翻推演');
    // 八星分布仍透出（结构保留），但已被 provenance 标注为推定
    expect(Object.keys(r.details.starDistribution).length).toBe(8);
  });

  it('④ 合法坐向：零留痕、结论照常、含坐/向翻星与贪狼武曲', () => {
    const r = run('子', '午');
    expect(fanguaFallbacks).toEqual([]);
    expect(r.details.startGuaProvenance).toEqual({ source: 'input', assumed: false });
    const text = r.recommendations.join('\n');
    expect(text).toContain('坐山子（坎卦）翻得');
    expect(text).toContain('贪狼位，宜来水或开门');
    expect(text).toContain('武曲位，宜高大建筑');
    expect(text).not.toContain('推演');
    expect(r.details.provenanceNote).toBeUndefined();
  });

  it('⑤ 只缺一向：朝向段不判定（起始卦仍是输入），并向读者说明', () => {
    const r = run('子', '南');
    // 坐山合法 ⇒ 起始卦是用户给的；缺的是「向」
    expect(fanguaFallbacks).toEqual(['facing:南→午']);
    expect(r.details.startGuaProvenance).toEqual({ source: 'input', assumed: false });
    expect(r.details.sittingProvenance).toMatchObject({ assumedSitting: false, assumedFacing: true, assumed: true });
    const text = r.recommendations.join('\n');
    expect(text).not.toContain('朝向午（离卦）');
    expect(text).toContain('本盘按坎起翻推演');
    expect(r.details.provenanceNote).toContain('向「南」');
  });
});
