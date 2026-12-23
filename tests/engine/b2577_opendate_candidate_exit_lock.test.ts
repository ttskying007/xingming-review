/**
 * B2577 锁：开业择日候选日卡片出口补全（差集扫描第 12 轮）
 *
 * 背景：DateCandidate.hourPillar（时柱）/clauses（条文引用，引擎 2 文件真实填充）
 * 在 FengshuiOpenDatePanel 候选卡零消费——时柱信息与古籍条文引用未出口。
 * CesareanInput.timeZone/allowedHours=Input 可选参数（引擎默认值消费），非缺口。
 *
 * 修复：①候选卡头部补「· {hourPillar.stem}{hourPillar.branch}时柱」（有值时）；
 * ②overallAnalysis 后补 clauses 条文 chips（前 3 条 + 「等 N 条」，title 全文）。
 *
 * 锁：①hourPillar 出口；②clauses chips 出口+锚注释；③引擎字段存续。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2577 开业择日候选卡出口锁', () => {
  it('hourPillar 时柱出口（候选卡头部）', () => {
    const src = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    expect(src).toContain('B2577');
    expect(src).toContain('c.hourPillar.stem');
    expect(src).toContain('时柱');
  });

  it('clauses 条文 chips 出口（前 3 条+等 N 条）', () => {
    const src = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    expect(src).toContain('c.clauses.slice(0, 3)');
    expect(src).toContain('等 {c.clauses.length} 条');
    expect(src).toContain('📜');
  });

  it('引擎字段存续不回退（hourPillar/clauses 类型+填充）', () => {
    const types = read('src/engine/date_selection/types.ts');
    expect(types).toContain('hourPillar: Pillar');
    expect(types).toContain('clauses: string[]');
  });
});
