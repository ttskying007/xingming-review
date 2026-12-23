/**
 * B1087 永久测试：开帐摘要（引擎侧单一来源 summarizeKaizhang → 面板/PDF 直注）
 *
 * advisory-only：不触碰评分链（B1040 锁）；无开帐诚实省略。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { summarizeKaizhang } from '../../src/engine/fengshui/yin/dragon_classify.ts';
import type { KaizhangResult } from '../../src/engine/fengshui/yin/dragon_classify.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const kz = (over: Partial<KaizhangResult> = {}): KaizhangResult => ({
  position: [10, 10],
  spanMeters: 480,
  symmetry: 0.82,
  confidence: 0.8,
  kaizhangAngleDeg: 8,
  ...over,
});

describe('B1087 开帐摘要', () => {
  it('多帐：取最阔/对称均值/最优偏角 → 中出档；note 单行含出处与 advisory 标注', () => {
    const s = summarizeKaizhang([kz(), kz({ spanMeters: 620, symmetry: 0.7, kaizhangAngleDeg: 12 })])!;
    expect(s.count).toBe(2);
    expect(s.widestSpanMeters).toBe(620);
    expect(s.avgSymmetry).toBe(0.76);
    expect(s.grade).toBe('中出'); // 最优偏角 12° ≤ 15°
    expect(s.note).toContain('开帐 2 处');
    expect(s.note).toContain('最阔 620m');
    expect(s.note).toContain('中出');
    expect(s.note).toContain('不评分');
  });

  it('全部偏角 >15° → 侧出档；无角度字段 → 兜底中出', () => {
    expect(summarizeKaizhang([kz({ kaizhangAngleDeg: 32 })])!.grade).toBe('侧出');
    const noAngle = kz({ kaizhangAngleDeg: undefined });
    expect(summarizeKaizhang([noAngle])!.grade).toBe('中出');
  });

  it('空数组 → null（诚实省略）；接线锁：面板/PDF/分类装配', () => {
    expect(summarizeKaizhang([])).toBeNull();
    const src = read('src/engine/fengshui/yin/dragon_classify.ts');
    expect(src).toContain('kaizhangSummary: KaizhangSummary | null;');
    expect(src).toContain('const kaizhangSummary = summarizeKaizhang(kaizhang);');
    expect(read('src/components/panels/yin/YinResultsPanel.tsx'))
      .toContain('kaizhangSummary.note');
    expect(read('src/utils/fengshui_pdf_export.ts')).toContain("kaizhangSummary");
    // advisory：summarize 函数内无评分/sort 副作用
    const i = src.indexOf('export function summarizeKaizhang');
    const seg = src.slice(i, i + 800);
    expect(seg).not.toMatch(/\.score|\.sort\(/);
  });
});
