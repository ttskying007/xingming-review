/**
 * B2279 锁：三命通会卷五·论煞（鬼化官/变官为鬼）
 * 语料：docs/gj/txt/sanming_tonghui.txt @159430~159906
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLunShaGuiGuan } from '../../src/engine/bazi/bazi_lunsha_guiguan';

describe('B2279 论煞', () => {
  it('r1 鬼化为官：丁+乙庚+亥卯未全', () => {
    const ns = assessLunShaGuiGuan(['丁亥', '乙卯', '丁未', '庚子'], '丁');
    const hit = ns.find((n) => n.grid === '鬼化为官');
    expect(hit?.quote).toContain('凡命鬼多而主本却在有气之地其鬼化官');
  });
  it('r2 以鬼论：丁酉见乙庚（无亥卯未/三丁）', () => {
    const ns = assessLunShaGuiGuan(['丁酉', '庚戌', '甲申', '丙寅'], '丁', '丁酉');
    const hit = ns.find((n) => n.grid === '以鬼论');
    expect(hit?.negative).toBe(true);
  });
  it('r3 反鬼为官：丁见乙酉', () => {
    const ns = assessLunShaGuiGuan(['丁卯', '乙酉', '甲申', '丙寅'], '丁');
    const hit = ns.find((n) => n.grid === '反鬼为官');
    expect(hit?.quote).toContain('縁丁贵在酉亥故也');
  });
  it('r4 纳音比和：壬申见乙庚不为鬼', () => {
    const ns = assessLunShaGuiGuan(['壬申', '乙巳', '庚午', '丙寅'], '壬', '壬申');
    const hit = ns.find((n) => n.grid === '纳音比和不以鬼论');
    expect(hit?.quote).toContain('取其与纳音皆比和故也');
  });
  it('r5 变官为鬼：壬申见戊癸', () => {
    const ns = assessLunShaGuiGuan(['壬申', '戊申', '癸卯', '丙寅'], '壬', '壬申');
    const hit = ns.find((n) => n.negative === true);
    expect(hit?.quote).toContain('壬申人见戊癸者乃变官为鬼');
  });
  it('r6 自带官：癸酉见戊尤好', () => {
    const ns = assessLunShaGuiGuan(['癸酉', '戊午', '甲申', '丙寅'], '癸', '癸酉');
    const hit = ns.find((n) => n.grid === '自带官见戊尤好');
    expect(hit?.quote).toContain('见戊尤好');
  });
  it('r7 接线+前批引擎存续', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessLunShaGuiGuan');
    expect(readFileSync('src/engine/bazi/bazi_zaqi_caiguan.ts', 'utf-8')).toContain('KUI_TOU_GUI');
  });
  it('r8 语料逐字（成噐异体+论煞标题）', () => {
    const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    expect(corpus).toContain('论煞【又】');
    expect(corpus).toContain('癸酉虽是成噐之金');
  });
  it('r9 台账 B2279（八百三十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2279（八百三十四');
  });
});
