import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { LIU_HE, CLASH_MAP } from '../../src/engine/constants.ts';

/**
 * B737：LIU_HE/CLASH_MAP 单源收口守门（B717 逐位一致证后收口，B640/B716 延伸）
 *
 * 收口面（bazi 系 7 局部表 → constants.ts 单源）：
 * - annual_reading LIU_HE / female_analysis LIU_HE_MAP / kongwang LIUHE_MAP
 * - dayun_detail DIZHI_HE / dayun_full_report DIZHI_HE
 * - comprehensive_report CLASH_MAP_ZHI / verification CLASH_MAP
 *
 * 跨系不收口（B628 分野合法）：date_selection/utils LIU_HE、dading_yuncheng、
 * lifecycle_engine（他系同名表，语义分野各自锚定）。
 */

const LIUHE_GOLD: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};
const CLASH_GOLD: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

const LIUHE_FILES = [
  'src/engine/bazi/bazi_annual_reading.ts',
  'src/engine/bazi/bazi_female_analysis.ts',
  'src/engine/bazi/bazi_kongwang.ts',
  'src/engine/bazi/bazi_dayun_detail.ts',
  'src/engine/bazi/bazi_dayun_full_report.ts',
];
const CLASH_FILES = [
  'src/engine/bazi/bazi_comprehensive_report.ts',
  'src/engine/bazi/bazi_verification.ts',
];

describe('B737 冲合单源收口守门', () => {
  it('constants.ts 单源表 = 标准金表', () => {
    expect(LIU_HE).toEqual(LIUHE_GOLD);
    expect(CLASH_MAP).toEqual(CLASH_GOLD);
  });

  it('LIU_HE 局部定义已移除、改从 constants 导入', () => {
    for (const f of LIUHE_FILES) {
      const src = fs.readFileSync(f, 'utf-8');
      expect(src, f).not.toMatch(/const (LIU_HE|LIU_HE_MAP|LIUHE_MAP|DIZHI_HE)\s*[:=]/);
      expect(src, f).toContain("from '../constants.ts'");
    }
  });

  it('CLASH 局部定义已移除、改从 constants 导入', () => {
    for (const f of CLASH_FILES) {
      const src = fs.readFileSync(f, 'utf-8');
      expect(src, f).not.toMatch(/const (CLASH_MAP|CLASH_MAP_ZHI)\s*[:=]/);
      expect(src, f).toContain("from '../constants.ts'");
    }
  });
});
