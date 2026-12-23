import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { LIU_PO } from '../../src/engine/constants.ts';
import { LIUPO } from '../../src/engine/bazi/event_rule_common.ts';

/**
 * B743：六破对表单源收口守门（B723 逐位一致证后收口，B640/B716 延伸）
 *
 * 收口面（2 局部表 → constants.ts 单源）：
 * - event_rule_common LIUPO（re-export 保持消费接口）
 * - bazi_xinghai LIUPO（别名 import）
 */

const GOLD: [string, string][] = [
  ['子', '酉'], ['丑', '辰'], ['寅', '亥'],
  ['卯', '午'], ['巳', '申'], ['未', '戌'],
];

describe('B743 六破单源收口守门', () => {
  it('constants.ts 单源表 = 标准金表', () => {
    expect(LIU_PO).toEqual(GOLD);
  });

  it('event_rule_common re-export 与单源同一引用', () => {
    expect(LIUPO).toBe(LIU_PO);
  });

  it('局部定义已移除、改从 constants 导入', () => {
    for (const f of [
      'src/engine/bazi/bazi_xinghai.ts',
      'src/engine/bazi/event_rule_common.ts',
    ]) {
      const src = fs.readFileSync(f, 'utf-8');
      expect(src, f).not.toMatch(/const LIUPO\s*[:=]\s*\[/);
      expect(src, f).toMatch(/from ['"]\.\.\/constants\.ts['"]/);
    }
  });
});
