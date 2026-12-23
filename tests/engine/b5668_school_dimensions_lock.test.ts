/**
 * B5668（用户裁定·五维分离）—— 方向/强度/完整度/来源/冲突 与分数分开表达。
 * 只新增字段，**不改 overallScore**。
 */
import { describe, it, expect } from 'vitest';
import { evaluateSchoolDimensions, compileFengshuiReport } from '../../src/engine/fengshui/yang/scoring.ts';
import type { SchoolResult } from '../../src/engine/fengshui/types.ts';

const mk = (school: string, score: number, aus: string[] = [], inaus: string[] = [], extra: Partial<SchoolResult> = {}): SchoolResult => ({
  school: school as SchoolResult['school'],
  schoolName: school,
  score,
  details: { ok: 1 },
  auspicious: aus,
  inauspicious: inaus,
  recommendations: [],
  ...extra,
});

describe('B5668 · 五维分离', () => {
  it('方向：只吉=auspicious、只凶=inauspicious、两者=mixed、都没有=unknown（不默认中性）', () => {
    const d = evaluateSchoolDimensions([
      mk('a', 80, ['吉1']), mk('b', 30, [], ['凶1']), mk('c', 60, ['吉'], ['凶']), mk('d', 50),
    ], {});
    expect(d[0].direction).toBe('auspicious');
    expect(d[1].direction).toBe('inauspicious');
    expect(d[2].direction).toBe('mixed');
    expect(d[3].direction).toBe('unknown');
  });

  it('强度=|score-50|×2，封顶 100（派生值，不是概率）', () => {
    const d = evaluateSchoolDimensions([mk('a', 100), mk('b', 50), mk('c', 10)], {});
    expect(d[0].strength).toBe(100);
    expect(d[1].strength).toBe(0);
    expect(d[2].strength).toBe(80);
  });

  it('完整度与来源等级：无 details/无条目=missing；有其一=partial；sourceVerification 透传', () => {
    const none = evaluateSchoolDimensions([{ ...mk('a', 50), details: {}, auspicious: [], inauspicious: [] } as SchoolResult], {});
    expect(none[0].dataCompleteness).toBe('missing');
    const partial = evaluateSchoolDimensions([{ ...mk('a', 50, ['吉']), details: {} } as SchoolResult], {});
    expect(partial[0].dataCompleteness).toBe('partial');
    const verified = evaluateSchoolDimensions([mk('a', 80, ['吉'], [], { sourceVerification: 'verified_original' } as never)], {});
    expect(verified[0].sourceLevel).toBe('verified_original');
    expect(verified[0].dataCompleteness).toBe('complete');
  });

  it('冲突：方向相反互记；mixed/unknown 不参与', () => {
    const d = evaluateSchoolDimensions([mk('a', 80, ['吉']), mk('b', 30, [], ['凶']), mk('c', 50)], {});
    expect(d[0].conflictWith).toEqual(['b']);
    expect(d[1].conflictWith).toEqual(['a']);
    expect(d[2].conflictWith).toEqual([]);
  });

  it('权重 0 = 关闭（weight=0，但分数与方向仍保留）', () => {
    const d = evaluateSchoolDimensions([mk('a', 90, ['吉'])], { a: 0 });
    expect(d[0].weight).toBe(0);
    expect(d[0].score).toBe(90);
    expect(d[0].direction).toBe('auspicious');
  });

  it('报告层：schoolDimensions 产出且 overallScore 不被改变（只加字段）', () => {
    const rep = compileFengshuiReport(
      { sitting: '子', facing: '午' } as never,
      [mk('bazhai', 80, ['吉']), mk('xuankong', 40, [], ['凶'])],
      { bazhai: 50, xuankong: 50 },
    );
    expect(rep.schoolDimensions?.length).toBe(2);
    expect(rep.overallScore).toBe(60);
  });
});
