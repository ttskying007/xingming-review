/**
 * B5616 —— **玄空坐向静默兜底**：没给坐向时，整盘 12 宫/四大格局/城门诀/零正神
 * 全是按「子山午向」推的，而报告上只写「玄空飞星 54 分」。
 *
 * 同族：B4080 只给入住年做了 provenance（`moveInYearProvenance` + `provenanceNote`），
 * 坐向这一半是**静默兜底**（`sitting || '子'` / `facing || '午'`，B3859 明令禁止）。
 *
 * 本锁：①坐向缺失必须留痕；②`details.sittingProvenance` 四字段；
 * ③`provenanceNote` 两条推定都要写（坐向 + 入住年可同时推定）；
 * ④建议首位必须先说清「按子山午向推演」；⑤合法坐向零留痕、不出现「推演」；
 * ⑥分数不改（B4075 口径：只透出，不改判据）。
 */
import { describe, it, expect } from 'vitest';
import { xuankongPlugin, xuankongFallbacks } from '../../src/engine/fengshui/yang/xuankong.ts';

type R = {
  score: number;
  recommendations: string[];
  details: { provenanceNote?: string; sittingProvenance: Record<string, unknown>; moveInYearProvenance: string };
};
const run = (sitting: string, facing: string, extra: Record<string, unknown> = {}) => {
  xuankongFallbacks.length = 0;
  return xuankongPlugin.analyze({ sitting, facing, ownerBirthYear: 1990, gender: 'male', ...extra } as never) as unknown as R;
};

describe('B5616 玄空坐向推定', () => {
  it('① 坐向缺失：兜底必须留痕（sitting + facing 各一条）', () => {
    for (const [s, f] of [['', ''], ['北', '南'], ['未知', '未知']] as const) {
      const r = run(s, f);
      expect(xuankongFallbacks).toContain(`sitting:${s}→子`);
      expect(xuankongFallbacks).toContain(`facing:${f}→午`);
      expect(r.details.sittingProvenance).toMatchObject({ source: 'assumed', assumed: true, assumedSitting: true, assumedFacing: true });
    }
  });

  it('② 只缺一向（坐山合法/向非法）也必须判 assumed 并分别记录', () => {
    const r = run('子', '南');
    expect(xuankongFallbacks).toEqual(['facing:南→午']);
    expect(r.details.sittingProvenance).toMatchObject({ assumedSitting: false, assumedFacing: true, assumed: true });
  });

  it('③ provenanceNote：坐向与入住年两条推定都要写（旧版只写入住年）', () => {
    const r = run('', '');
    expect(r.details.provenanceNote).toContain('玄空盘按子山午向推演');
    expect(r.details.provenanceNote).toContain('未提供入住年');
    expect(r.details.provenanceNote!.split('；').length).toBe(2);
  });

  it('④ 建议首位：必须先说清「按子山午向推演」（分数照算）', () => {
    const assumed = run('', '');
    const real = run('子', '午');
    expect(assumed.recommendations[0]).toContain('坐向未提供，本盘按子山午向推演');
    expect(real.recommendations.join('')).not.toContain('推演');
    // 不改判据：同一坐向（子/午）分数一致
    expect(assumed.score).toBe(real.score);
  });

  it('⑤ 合法 24 山：零留痕、source=input、无推定文案', () => {
    for (const [s, f] of [['子', '午'], ['卯', '酉'], ['艮', '坤'], ['乾', '巽']] as const) {
      const r = run(s, f);
      expect(xuankongFallbacks).toEqual([]);
      expect(r.details.sittingProvenance).toEqual({ source: 'input', assumed: false, assumedSitting: false, assumedFacing: false });
      expect(r.recommendations.join('')).not.toContain('推演');
    }
  });

  it('⑥ 入住年 provenance 不被坐向改写（两条独立）', () => {
    const withYear = run('', '', { moveInYear: 2010 });
    expect(withYear.details.moveInYearProvenance).toBe('input');
    expect(withYear.details.provenanceNote).toContain('玄空盘按子山午向推演');
    expect(withYear.details.provenanceNote).not.toContain('未提供入住年');
  });
});
