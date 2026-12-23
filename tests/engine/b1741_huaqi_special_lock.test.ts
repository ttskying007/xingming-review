/**
 * B1741 化气特格锁（《三命通会》论十干化气 L403-405）
 * 覆盖：转角进化/退化（原例锚）+座下自化六日柱+负例+接线锁+登记锁。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessHuaqiSpecial } from '../../src/engine/bazi/bazi_huaqi_special';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mk(dayGan: string, dayZhi: string, hourGan: string, hourZhi: string): BaziChart {
  return {
    year: { gan: '甲', zhi: '子', hiddenGans: [] },
    month: { gan: '丙', zhi: '寅', hiddenGans: [] },
    day: { gan: dayGan, zhi: dayZhi, hiddenGans: [] },
    hour: { gan: hourGan, zhi: hourZhi, hiddenGans: [] },
  } as unknown as BaziChart;
}

describe('B1741 转角进化/退化（《三命通会》L403-404）', () => {
  it('原例锚：甲辰日己巳时→进化', () => {
    const r = assessHuaqiSpecial(mk('甲', '辰', '己', '巳'));
    expect(r.zhuanjiao?.type).toBe('转角进化');
    expect(r.zhuanjiao?.reading).toContain('成立功名不难');
  });

  it('原例锚：甲午日己巳时→退化', () => {
    const r = assessHuaqiSpecial(mk('甲', '午', '己', '巳'));
    expect(r.zhuanjiao?.type).toBe('转角退化');
    expect(r.zhuanjiao?.reading).toContain('功名差晚');
  });

  it('环相邻变体：戊申日癸酉时（申→酉顺行五合）→进化', () => {
    const r = assessHuaqiSpecial(mk('戊', '申', '癸', '酉'));
    expect(r.zhuanjiao?.type).toBe('转角进化');
  });

  it('不相邻（隔一位以上）→null；支相同→null', () => {
    expect(assessHuaqiSpecial(mk('甲', '辰', '己', '未')).zhuanjiao).toBeNull();
    expect(assessHuaqiSpecial(mk('甲', '辰', '己', '辰')).zhuanjiao).toBeNull();
  });

  it('干不合→null', () => {
    expect(assessHuaqiSpecial(mk('甲', '辰', '庚', '巳')).zhuanjiao).toBeNull();
  });
});

describe('B1741 座下自化六日柱（《三命通会》L405）', () => {
  it('六柱表齐备且断语原文直引', () => {
    expect(assessHuaqiSpecial(mk('壬', '午', '甲', '子')).zuoxia?.reading).toContain('为福最深');
    expect(assessHuaqiSpecial(mk('丁', '亥', '甲', '子')).zuoxia?.reading).toContain('为福最深');
    expect(assessHuaqiSpecial(mk('戊', '子', '甲', '子')).zuoxia?.reading).toContain('聪明');
    expect(assessHuaqiSpecial(mk('辛', '巳', '甲', '子')).zuoxia?.reading).toContain('权谋');
    expect(assessHuaqiSpecial(mk('甲', '午', '甲', '子')).zuoxia?.reading).toContain('小亨');
    const s = assessHuaqiSpecial(mk('癸', '巳', '甲', '子')).zuoxia;
    expect(s?.reading).toContain('语证性质');
  });

  it('非六柱日柱→null', () => {
    expect(assessHuaqiSpecial(mk('壬', '子', '甲', '子')).zuoxia).toBeNull();
  });
});

describe('B1741 接线与登记锁', () => {
  it('接线锁：comprehensive_report huaqiNotes 字段', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url), 'utf-8');
    expect(src).toContain("import { assessHuaqiSpecial } from './bazi_huaqi_special.ts'");
    expect(src).toContain('huaqiNotes');
  });

  it('登记锁：逐月理化表未实装（OCR 错讹待校勘本）', () => {
    const mod = readFileSync(new URL('../../src/engine/bazi/bazi_huaqi_special.ts', import.meta.url), 'utf-8');
    expect(mod).toContain('逐月横看理化之象表');
    expect(mod).not.toContain('正月节');
  });
});
