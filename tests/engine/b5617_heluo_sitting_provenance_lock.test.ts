/**
 * B5617 —— **河洛坐向静默兜底 + B3882 守卫在插件路径上是死代码**
 *
 * 现场两件事：
 *  ① `heluoPlugin` 先 `sitting || '子'` / `facing || '午'` 再传给判定函数 ⇒
 *     `evaluateHeluoMatch` 的 `guaResolved` 与九宫河洛的判定**永远为真**，
 *     B3882「缺卦不判吉凶」在插件路径上从未生效；
 *  ② 五行生克段（±12/±10）与河图生成数段（+10）**根本没有** `guaResolved` 守卫 ⇒
 *     缺坐向时拿兜底「水/火」算分（缺数据变成加分，正是 B3882 的原文）。
 *
 * 修法（B5615/B5616 同口径）：原始输入进判定 → 缺卦不判定（score 回落到基准 50）
 * + `sittingProvenance` + `provenanceNote` + 建议首位注明"按子山午向推演"。
 */
import { describe, it, expect } from 'vitest';
import { heluoPlugin, heluoFallbacks } from '../../src/engine/fengshui/yang/heluo.ts';

type R = {
  score: number; auspicious: string[]; inauspicious: string[]; recommendations: string[];
  details: { guaResolved: boolean; ninePalacesResolved: boolean; ninePalaces: unknown[]; overallHarmony: number; sittingProvenance: Record<string, unknown>; provenanceNote?: string; sittingWuxing: string };
};
const run = (sitting: string, facing: string) => {
  heluoFallbacks.length = 0;
  return heluoPlugin.analyze({ sitting, facing, ownerBirthYear: 1990, gender: 'male' } as never) as unknown as R;
};

describe('B5617 河洛坐向推定', () => {
  it('① 缺坐向：留痕 + provenance + 九宫不判定 + 吉方不判定', () => {
    for (const [s, f] of [['', ''], ['北', '南'], ['未知', '']] as const) {
      const r = run(s, f);
      expect(heluoFallbacks).toContain(`sitting:${s}→子`);
      expect(heluoFallbacks).toContain(`facing:${f}→午`);
      expect(r.details.sittingProvenance).toMatchObject({ source: 'assumed', assumed: true });
      // B3882 守卫这次真的触发了
      expect(r.details.guaResolved).toBe(false);
      expect(r.details.ninePalacesResolved).toBe(false);
      expect(r.details.ninePalaces).toEqual([]);
      // 缺数据不再变成加分：分数回到基准 50
      expect(r.score).toBe(50);
      // 吉方/凶方不判定
      expect(r.auspicious).toEqual([]);
      expect(r.inauspicious).toEqual([]);
      expect(r.recommendations.join('')).toContain('坐向未解析，吉方/凶方不判定');
      expect(r.recommendations[0]).toContain('按子山午向推演');
    }
  });

  it('② 缺坐向时不再出现「和谐度 0%」这类"算出来是 0 分"的假结论', () => {
    const r = run('', '');
    expect(r.recommendations.join('')).not.toContain('和谐度：0%');
    expect(r.recommendations.join('')).toContain('九宫河洛：坐向未解析，不作判定');
  });

  it('③ 合法坐向：零留痕、判定为真、吉方照常', () => {
    const r = run('子', '午');
    expect(heluoFallbacks).toEqual([]);
    expect(r.details.sittingProvenance).toEqual({ source: 'input', assumed: false, assumedSitting: false, assumedFacing: false });
    expect(r.details.guaResolved).toBe(true);
    expect(r.details.ninePalacesResolved).toBe(true);
    expect(r.details.ninePalaces.length).toBe(9);
    expect(r.recommendations.join('')).not.toContain('推演');
    expect(r.recommendations.join('')).toContain('九宫整体和谐度：');
    expect(r.score).not.toBe(50);
  });

  it('④ 只缺一向：仍判不判定（缺一向足以让整盘无意义）', () => {
    const r = run('子', '南');
    expect(heluoFallbacks).toEqual(['facing:南→午']);
    expect(r.details.sittingProvenance).toMatchObject({ assumedSitting: false, assumedFacing: true, assumed: true });
    expect(r.details.guaResolved).toBe(false);
    expect(r.score).toBe(50);
  });

  it('⑤ 有判定时分数构成仍含五行生克（防"守卫把整段吞掉"）', () => {
    const r = run('子', '午');
    expect(r.recommendations.join('')).toMatch(/坐水克向火|坐.*生向|向.*生坐|五行关系平和/);
  });
});
