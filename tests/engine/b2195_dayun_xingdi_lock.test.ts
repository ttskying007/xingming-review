/**
 * B2195 锁：命海卷六「论运行得数/反背」大运行地注记
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessDayunXingdi, dayGanElement, DAYUN_XINGDI_QUOTE_DESHU, DAYUN_XINGDI_QUOTE_FANBEI } from '../../src/engine/bazi/bazi_dayun_xingdi.ts';

describe('B2195 运行得数/反背', () => {
  it('1.1 丙火：寅巳得数/戌亥反背', () => {
    const r = assessDayunXingdi('丙', ['庚寅', '癸巳', '庚戌', '乙亥']);
    expect(r.map((n) => n.ganZhi + n.verdict)).toEqual(['庚寅得数', '癸巳得数', '庚戌反背', '乙亥反背']);
  });
  it('1.2 甲木：亥寅卯得数/申酉反背', () => {
    const r = assessDayunXingdi('甲', ['乙亥', '壬寅', '丁卯', '戊申', '己酉']);
    expect(r.every((n) => n.verdict === '得数' === ['乙亥', '壬寅', '丁卯'].includes(n.ganZhi))).toBe(true);
  });
  it('1.3 壬水：辰巳反背（龙蛇忌）', () => {
    expect(assessDayunXingdi('壬', ['甲辰', '乙巳']).every((n) => n.verdict === '反背')).toBe(true);
  });
  it('1.4 无关支不命中', () => {
    expect(assessDayunXingdi('丙', ['庚子', '辛丑', '丁未', '丙午']).length).toBe(0);
  });
  it('1.5 引语逐字（含异体字鄉/雙/爲/乖）', () => {
    expect(DAYUN_XINGDI_QUOTE_DESHU).toContain('蛇鄉');
    expect(DAYUN_XINGDI_QUOTE_DESHU).toContain('雙女');
    expect(DAYUN_XINGDI_QUOTE_FANBEI).toContain('便爲灾');
    expect(DAYUN_XINGDI_QUOTE_FANBEI).toContain('最爲乖');
  });
  it('1.6 dayGanElement 五行映射', () => {
    expect(dayGanElement('戊')).toBe('土');
    expect(dayGanElement('辛')).toBe('金');
  });
  it('2.1 接线+台账落账', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessDayunXingdi');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2195（七百五十');
  });
});
