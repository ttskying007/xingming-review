/**
 * B1747 ⑥数据完整性扫描锁（DayMasterReport 注记渲染出口）：
 * B1741-B1746 六批接线引擎层的 huaqiNotes/personality 必须有前端渲染出口，
 * 防止「引擎产出但用户看不见」的显示遗漏（b932/b933 精神延伸）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('B1747 DayMasterReport 注记渲染出口锁', () => {
  const PANEL = readFileSync('src/components/panels/ComprehensiveReportPanel.tsx', 'utf-8');
  const ENGINE = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

  it('锁1 huaqiNotes 有渲染出口（B1747 注记块）', () => {
    expect(PANEL).toContain('dayMaster.huaqiNotes');
    expect(PANEL).toContain('干支关系与禄格注记');
  });

  it('锁2 personality（B1739 五合性情附加）有渲染出口（既有性格描述块）', () => {
    expect(PANEL).toContain('{dayMaster.personality}');
  });

  it('锁3 引擎层六批注入点仍在位（防回退）', () => {
    for (const kw of [
      'assessWuheXingqing', 'assessHuaqiSpecial', 'assessHejuXingqing',
      'assessSanxingZhuke', 'assessLuVariants', 'assessLuGe',
    ]) {
      expect(ENGINE).toContain(kw);
    }
  });

  it('锁4 类型层 huaqiNotes 可选字段定义在位', () => {
    expect(ENGINE).toMatch(/huaqiNotes\?:\s*string\[\]/);
  });
});
