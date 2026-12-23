/**
 * B5628 —— **条文加减分残差在面板上显示成「+0.0分」**（B5606 只修了导出）
 *
 * 现场：`passageScoreAdjustment` 被浮点残差污染（`+3.552713678800501e-15`），
 * B5606 在导出侧做了防御性格式化（私有 `formatDelta`），但面板两条路径仍写
 * `{adj > 0 ? '+' : ''}{adj.toFixed(1)}分` ⇒ 残差被显示成 **「+0.0分」**（一个不存在的调整），
 * 且"导出与面板两套口径"（B5622 同型）。
 *
 * 本锁：①`formatScoreDelta` 的边界（残差→空串、1.6999→+1.7、-2→-2、NaN→空）；
 * ②`hasScoreDelta` 与格式化同源；③导出侧 `formatDelta` 委托（保持 "0" 文案）；
 * ④面板源码：不再有 `toFixed(1)` 手写、且都用共享 helper。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatScoreDelta, hasScoreDelta } from '../../src/utils/score_delta.ts';

describe('B5628 加减分显示口径', () => {
  it('① 残差与常规值', () => {
    expect(formatScoreDelta(3.552713678800501e-15)).toBe('');
    expect(formatScoreDelta(-1e-12)).toBe('');
    expect(formatScoreDelta(0)).toBe('');
    expect(formatScoreDelta(1.6999999999999993)).toBe('+1.7');
    expect(formatScoreDelta(-2)).toBe('-2');
    expect(formatScoreDelta(2.05)).toBe('+2.1');
    expect(formatScoreDelta(-0.04)).toBe('');
    expect(formatScoreDelta(-0.06)).toBe('-0.1');
  });

  it('② 非有限值不渲染（不产生 NaN 文案）', () => {
    for (const v of [NaN, Infinity, -Infinity, undefined, null, 'abc']) {
      expect(formatScoreDelta(v)).toBe('');
      expect(hasScoreDelta(v)).toBe(false);
    }
  });

  it('③ hasScoreDelta 与格式化同源（不会出现"显示了但内容是空"）', () => {
    for (const v of [0.5, -3, 1e-15, 0]) {
      expect(hasScoreDelta(v)).toBe(formatScoreDelta(v) !== '');
    }
  });

  it('④ 导出侧委托同一 helper（"0" 文案保持）', () => {
    const src = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    // B5629：导出侧同时用到 formatAdjustments，导入行合并成 `{ formatScoreDelta, formatAdjustments }`
    expect(src).toMatch(/import \{[^}]*\bformatScoreDelta\b[^}]*\} from '\.\/score_delta'/);
    expect(src).toContain('return formatScoreDelta(n) || \'0\';');
  });

  it('⑤ 面板源码：不再手写 toFixed(1) 拼接，都走共享 helper', () => {
    for (const f of ['src/components/panels/yang/YangResultsPanel.tsx', 'src/components/panels/yin/YinResultsPanel.tsx']) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未接 helper`).toContain('score_delta');
      expect(src, `${f} 仍手写 toFixed(1)`).not.toMatch(/passageScoreAdjustment\.toFixed\(1\)/);
    }
  });
});
