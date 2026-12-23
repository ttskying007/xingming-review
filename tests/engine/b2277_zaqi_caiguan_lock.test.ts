/**
 * B2277 锁：三命通会卷五·论杂气（库头鬼/库头财/库中有财/时墓）
 * 语料：docs/gj/txt/sanming_tonghui.txt @169269 起
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZaqiCaiguan } from '../../src/engine/bazi/bazi_zaqi_caiguan';

describe('B2277 论杂气', () => {
  it('r1 库头鬼：甲年见辛未 → 轩车煞', () => {
    const ns = assessZaqiCaiguan(['甲子', '辛未', '丙寅', '庚午'], '甲');
    const hit = ns.find((n) => n.grid === '库头鬼（轩车煞）');
    expect(hit?.quote).toContain('有库头鬼乃甲乙人见辛未忌丁巳');
  });
  it('r2 库头鬼犯忌：甲年辛未+丁巳 → 凶变', () => {
    const ns = assessZaqiCaiguan(['甲子', '辛未', '丁巳', '庚午'], '甲');
    const hit = ns.find((n) => n.negative === true);
    expect(hit?.grid).toBe('库头鬼犯忌（轩车煞）');
  });
  it('r3 库头财：丙年见庚戌', () => {
    const ns = assessZaqiCaiguan(['丙寅', '庚戌', '甲申', '辛卯'], '丙');
    const hit = ns.find((n) => n.grid === '库头财');
    expect(hit?.quote).toContain('有库头财乃甲乙人巳未丙丁人庚戌');
  });
  it('r4 库中有财：纳音木人得辛未', () => {
    const ns = assessZaqiCaiguan(['壬申', '辛未', '甲申', '辛卯'], '壬', '木');
    const hit = ns.find((n) => n.grid === '库中有财');
    expect(hit?.quote).toContain('是谓库中有财其人必丰厚');
  });
  it('r5 时墓：时支未', () => {
    const ns = assessZaqiCaiguan(['甲子', '丙寅', '戊午', '己未'], '癸', undefined, '未');
    const hit = ns.find((n) => n.grid === '时墓格');
    expect(hit?.verdict).toContain('发较晚');
  });
  it('r6 前批引擎存续+接线', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessZaqiCaiguan');
    expect(readFileSync('src/engine/bazi/bazi_daoshi_lun.ts', 'utf-8')).toContain('DAOZHI_ZHIHE');
  });
  it('r7 语料逐字（鎻闭异体+论杂气标题）', () => {
    const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    expect(corpus).toContain('论杂气【喜身旺　刑冲忌压伏】');
    expect(corpus).toContain('财官鎻闭少年不发墓中人是也');
  });
  it('r8 台账 B2277（八百三十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2277（八百三十二');
  });
});
