/**
 * B2197 锁：命海卷六「论起息法/论起变法」起息柱·起变柱注记
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessQiXiQibian, QIXI_QUOTE, QIBIAN_QUOTE } from '../../src/engine/bazi/bazi_qixi_qibian.ts';

describe('B2197 起息/起变', () => {
  it('1.1 语证例：丙寅时→辛亥变', () => {
    const r = assessQiXiQibian({ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' });
    const bian = r.find((n) => n.kind === '变');
    expect(bian?.gz).toBe('辛亥');
  });
  it('1.2 起息按标准五合（甲→己），原文「巳丑」之巳为己讹', () => {
    const r = assessQiXiQibian({ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' });
    const xi = r.find((n) => n.kind === '息');
    expect(xi?.gz).toBe('己丑');
  });
  it('1.3 乙丑日/辛卯时→息庚子/变丙戌', () => {
    const r = assessQiXiQibian({ gan: '乙', zhi: '丑' }, { gan: '辛', zhi: '卯' });
    expect(r.map((n) => n.kind + n.gz)).toEqual(['息庚子', '变丙戌']);
  });
  it('1.4 引语逐字（處/與异体字）', () => {
    expect(QIXI_QUOTE).toBe('論起息法，取日上天干合處，地支合處是');
    expect(QIBIAN_QUOTE).toContain('論起變法');
    expect(QIBIAN_QUOTE).toContain('天干合處');
  });
  it('1.5 十二支六合全覆盖', () => {
    for (const z of ['子', '寅', '卯', '辰', '巳', '午']) {
      const r = assessQiXiQibian({ gan: '甲', zhi: z }, { gan: '丙', zhi: z });
      expect(r.length).toBe(2);
    }
  });
  it('1.6 注记级（不出评分字段）', () => {
    const r = assessQiXiQibian({ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' });
    expect(r.every((n) => !('score' in n) && !('severity' in n))).toBe(true);
  });
  it('2.1 接线+台账落账', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessQiXiQibian');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2197（七百五十二');
  });
});
