/**
 * B1596 永久锁：盖头说接入大运详批全文报告（B1593 后续）
 *
 * bazi_dayun_full_report.ts 消费面：
 * ① per-dayun citationKeywords 联动：gaotouAnalysis.verdict ≠ '平' → push '盖头'
 *   （经 findClassicalCitations 关联古籍引用）；
 * ② overall 汇总：盖头凶（伤药）步数统计段。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REP = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_dayun_full_report.ts'), 'utf-8');

describe('B1596 盖头说接入大运全文报告锁', () => {
  it('锁1 引用联动：verdict≠平时 push 盖头引词', () => {
    expect(REP).toContain("citationKeywords.push('盖头')");
    expect(REP).toMatch(/gaotouAnalysis[\s\S]{0,80}verdict !== '平'/);
  });

  it('锁2 汇总段：盖头伤药凶运统计在场（神峰通考语证）', () => {
    expect(REP).toContain('gaotouFierce');
    expect(REP).toContain('盖头伤药');
    expect(REP).toContain('神峰通考');
  });
});
