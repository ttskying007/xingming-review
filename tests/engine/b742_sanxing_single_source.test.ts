import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { SANXING_GROUPS, ZIXING_BRANCHES } from '../../src/engine/constants.ts';
import { SANXING as SANXING_PAIRS } from '../../src/engine/bazi/event_rule_common.ts';

/**
 * B742：三刑组表单源收口守门（B723 两处同构证后收口，B640/B716 延伸）
 *
 * 收口面（2 局部表 → constants.ts 组级单源）：
 * - event_rule_common SANXING（Map<pairwise> 由组表派生）
 * - lifecycle_engine SANXING（组级数组）/ ZIXING（自刑四支派生）
 */

describe('B742 三刑单源收口守门', () => {
  it('constants.ts 组表 = 标准金表', () => {
    expect(SANXING_GROUPS).toEqual([
      ['寅', '巳', '申', '无恩之刑'],
      ['丑', '戌', '未', '恃势之刑'],
      ['子', '卯', '子', '无礼之刑'],
    ]);
    expect(ZIXING_BRANCHES).toEqual(['辰', '午', '酉', '亥']);
  });

  it('event_rule_common pairwise Map 派生序与原表逐位一致', () => {
    const gold: [string, string[]][] = [
      ['寅', ['巳', '申']], ['巳', ['申', '寅']], ['申', ['寅', '巳']],
      ['丑', ['戌', '未']], ['戌', ['未', '丑']], ['未', ['丑', '戌']],
      ['子', ['卯']], ['卯', ['子']],
      ['辰', ['辰']], ['午', ['午']], ['酉', ['酉']], ['亥', ['亥']],
    ];
    expect([...SANXING_PAIRS.entries()]).toEqual(gold);
  });

  it('局部定义已移除、改从 constants 导入', () => {
    const common = fs.readFileSync('src/engine/bazi/event_rule_common.ts', 'utf-8');
    expect(common).not.toMatch(/new Map\(\[\s*\['寅'/);
    expect(common).toMatch(/from ['"]\.\.\/constants\.ts['"]/);
    const lc = fs.readFileSync('src/engine/lifecycle_engine.ts', 'utf-8');
    expect(lc).not.toMatch(/const SANXING: \[string, string, string, string\]\[\] = \[/);
    expect(lc).not.toMatch(/const ZIXING: \[string, string\]\[\] = \[\s*\["辰"/);
    expect(lc).toMatch(/from ["']\.\/constants\.ts["']/);
  });
});
