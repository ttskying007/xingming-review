/** B2439 锁：渊海五言独步全段查重审计（无新装，断言已装覆盖） */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('B2439 五言独步查重审计', () => {
  it('B1668 六则引擎文件存在且含关键判', () => {
    const t = readFileSync('src/engine/bazi/bazi_wuyan_dubu.ts', 'utf-8');
    expect(t).toContain('建禄财官透');
    expect(t).toContain('甲乙生卯金多反吉');
    expect(t).toContain('乙木坐酉');
  });
  it('时上贵/病药/朝阳/时上偏财均已装', () => {
    expect(readFileSync('src/engine/bazi/bazi_shishang_gui.ts', 'utf-8')).toContain('时上一位贵');
    expect(readFileSync('src/engine/bazi/bazi_bingyao.ts', 'utf-8')).toContain('有病方为贵');
    expect(existsSync('src/engine/bazi/bazi_patterns.ts')).toBe(true);
    expect(readFileSync('src/engine/bazi/bazi_wuyandu1.ts', 'utf-8')).toContain('时上偏财');
  });
  it('台账含 B2439 审计条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2439（九百九十四');
  });
});
