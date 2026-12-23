import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3366 — 限运神煞·逐年区块 UI 可读性（截断 + 全文 title）
 *
 * 背景：B3365 引入逐年条目后，一个 10 年限段最多 5 法/年 × 10 年，断语全量渲染会把面板撑得极长；
 * 移动端/窄栏尤其明显。处置：显示前 60 字 + 省略号，完整文本挂 title（hover 可读）。
 *
 * 诚实：纯展示层截断，不改数据；导出/打印仍取原始结构（不受影响）。
 */

const PANEL = readFileSync(join(__dirname, '../../src/components/visualizations/QizhengLiunianPanel.tsx'), 'utf8');

describe('B3366 逐年区块截断', () => {
  it('锁1：60 字截断 + 省略号', () => {
    expect(PANEL).toContain('full.length > 60');
    expect(PANEL).toContain('${full.slice(0, 60)}…');
  });

  it('锁2：完整断语挂 title（含规则名前缀）', () => {
    expect(PANEL).toContain('title={y.notes.map((n) => `【${n.rule}】${n.verdict}`).join(\' ； \')}');
  });

  it('锁3：数据层未被改动（截断仅发生在渲染期）', () => {
    // 面板内不得对 xianShenshaByYear 做 splice/slice 改写
    expect(PANEL.includes('xianShenshaByYear.slice(')).toBe(false);
    expect(PANEL.includes('xianShenshaByYear.splice(')).toBe(false);
  });
});
