import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { LIU_HAI } from '../../src/engine/constants.ts';
import { LIUHAI } from '../../src/engine/bazi/bazi_xinghai.ts';

/**
 * B739：LIU_HAI 单源收口守门（B723 逐位一致证后收口，B737 同构延伸）
 *
 * 收口面（bazi 系 4 局部表 → constants.ts 单源）：
 * - xinghai LIUHAI（对数组派生）/ comprehensive_report HARM_MAP
 * - dayun_detail DIZHI_HARM / dayun_full_report DIZHI_HARM
 *
 * 跨系不收口（B628 分野合法）：date_selection/utils LIU_HAI、lifecycle_engine。
 */

const GOLD: Record<string, string> = {
  子: '未', 未: '子', 丑: '午', 午: '丑',
  寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯',
  申: '亥', 亥: '申', 酉: '戌', 戌: '酉',
};

describe('B739 六害单源收口守门', () => {
  it('constants.ts 单源表 = 标准金表', () => {
    expect(LIU_HAI).toEqual(GOLD);
  });

  it('xinghai LIUHAI 派生序与原表逐对一致', () => {
    expect(LIUHAI).toEqual([
      ['子', '未'], ['丑', '午'], ['寅', '巳'],
      ['卯', '辰'], ['申', '亥'], ['酉', '戌'],
    ]);
  });

  it('局部定义已移除、改从 constants 导入', () => {
    for (const f of [
      'src/engine/bazi/bazi_xinghai.ts',
      'src/engine/bazi/bazi_comprehensive_report.ts',
      'src/engine/bazi/bazi_dayun_detail.ts',
      'src/engine/bazi/bazi_dayun_full_report.ts',
    ]) {
      const src = fs.readFileSync(f, 'utf-8');
      expect(src, f).not.toMatch(
        /const (LIUHAI|HARM_MAP|DIZHI_HARM)\b[^=]*=\s*\{/,
      );
      expect(src, f).toContain("from '../constants.ts'");
    }
  });
});
