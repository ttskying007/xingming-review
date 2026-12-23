import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3365 — 限运神煞逐年滚动（补 B3360/62/63/64 共同限制：此前只用限段首年）
 *
 * 实现：
 *  - 引擎抽 `buildXianNotesForYear(chart, period, birthYear, year)`（空中空/太岁冲/鬼见鬼/三灭关/煞迭煞 五年各自判定）
 *  - `QizhengLiunianStep.xianShenshaByYear`：限段起止逐年生成（空年过滤）
 *  - 面板新增「限运神煞·逐年」区块（年份 + 规则名串 + 断语）
 *
 * 诚实：逐年条目可能为 0（该年无命中），面板标注「N 年有注」不制造虚假条目。
 */

const ENG = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf8');
const PANEL = readFileSync(join(__dirname, '../../src/components/visualizations/QizhengLiunianPanel.tsx'), 'utf8');

describe('B3365 限运神煞逐年滚动', () => {
  it('锁1：引擎抽取逐年构建函数且五法齐备', () => {
    expect(ENG).toContain('function buildXianNotesForYear(');
    for (const fn of ['buildXianShenshaForPeriod', 'assessGuiJianGui', 'assessSanMieGuan', 'assessShaDieSha']) {
      expect(ENG).toContain(fn);
    }
    expect(ENG).toContain('liunianGZ = ganzhiOfYear(year)');
  });

  it('锁2：字段与逐年生成（起止年 + 空年过滤）', () => {
    expect(ENG).toContain('xianShenshaByYear?: { year: number; notes: XianShenshaNote[] }[]');
    expect(ENG).toContain('xianShenshaByYear: Array.from({ length:');
    expect(ENG).toContain('.filter((x) => x.notes.length > 0)');
  });

  it('锁3：首年汇总保留（向后兼容）', () => {
    expect(ENG).toContain('xianShenshaNotes: buildXianNotesForYear(chart, period, birthYear, birthYear + Math.floor(period.startAge) - 1)');
  });

  it('锁4：面板有逐年区块与「N 年有注」标注', () => {
    expect(PANEL).toContain('step.xianShenshaByYear');
    expect(PANEL).toContain('限运神煞·逐年');
    expect(PANEL).toContain('年有注');
  });
});
