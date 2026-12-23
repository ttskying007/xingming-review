import { describe, expect, it } from 'vitest';
import { analyzeTaisui, type TaisuiRule } from '../../src/engine/bazi/bazi_taisui';
import type { BaziChart, PillarData } from '../../src/engine/bazi/bazi_engine';

/**
 * B3272 锁：限运域流年四规则（五行精纪卷卅四：太岁入宅/宅神冲破/岁刑大运/丧吊临命）。
 * 造数先心算判据：宅位=年支前五辰（+5）；丧门=+2；吊客=-2；三刑=寅巳申/丑戌未/子卯。
 */
const pillar = (gz: string): PillarData =>
  ({ gan: gz[0], zhi: gz[1], nayin: '', shishen: '' }) as unknown as PillarData;
const mkChart = (yearGZ: string): BaziChart =>
  ({
    year: pillar(yearGZ),
    month: pillar('甲子'),
    day: pillar('甲子'),
    hour: pillar('甲子'),
    luckDirection: '顺',
    luckStartAge: 3,
  }) as unknown as BaziChart;
const names = (rules: TaisuiRule[]) => rules.map((r) => r.name);

describe('B3272 限运域流年四规则锁（五行精纪卷卅四）', () => {
  it('1. 太岁入宅：甲子年命前五辰=己巳，流年己巳触发（原文例）', () => {
    const r = analyzeTaisui(pillar('甲子'), '己巳', '丙寅', mkChart('甲子'));
    expect(names(r.rules)).toContain('太岁入宅');
    const hit = r.rules.find((x) => x.name === '太岁入宅')!;
    expect(hit.description).toContain('太岁入宅');
    expect(hit.severity).toBeLessThan(0);
  });

  it('2. 太岁入宅负例：流年庚午（午非巳宅位）不触发', () => {
    const r = analyzeTaisui(pillar('甲子'), '庚午', '丙寅', mkChart('甲子'));
    expect(names(r.rules)).not.toContain('太岁入宅');
  });

  it('3. 宅神冲破：甲子年宅位巳，流年亥冲巳 → 移动改更（中性）', () => {
    const r = analyzeTaisui(pillar('甲子'), '乙亥', '丙寅', mkChart('甲子'));
    expect(names(r.rules)).toContain('宅神冲破');
    const hit = r.rules.find((x) => x.name === '宅神冲破')!;
    expect(hit.description).toContain('移动改更');
  });

  it('4. 岁刑大运：流年寅刑大运申（寅巳申三刑）→ 破财', () => {
    const r = analyzeTaisui(pillar('甲子'), '丙寅', '戊申', mkChart('甲子'));
    expect(names(r.rules)).toContain('岁刑大运');
    const hit = r.rules.find((x) => x.name === '岁刑大运')!;
    expect(hit.description).toContain('破财');
  });

  it('5. 岁刑大运负例：流年寅+大运辰（无刑对）不触发', () => {
    const r = analyzeTaisui(pillar('甲子'), '丙寅', '戊辰', mkChart('甲子'));
    expect(names(r.rules)).not.toContain('岁刑大运');
  });

  it('6. 丧吊临命：子年生人流年寅=丧门 → 孝服哭泣（原文例）', () => {
    const r = analyzeTaisui(pillar('甲子'), '丙寅', '戊辰', mkChart('甲子'));
    expect(names(r.rules)).toContain('丧吊临命');
    const hit = r.rules.find((x) => x.name === '丧吊临命')!;
    expect(hit.condition).toContain('丧门');
  });

  it('7. 丧吊临命：子年生人流年戌=吊客（后二辰）', () => {
    const r = analyzeTaisui(pillar('甲子'), '甲戌', '戊辰', mkChart('甲子'));
    expect(names(r.rules)).toContain('丧吊临命');
    const hit = r.rules.find((x) => x.name === '丧吊临命')!;
    expect(hit.condition).toContain('吊客');
  });

  it('8. 无 chart 兜底：四规则不触发不崩溃', () => {
    const r = analyzeTaisui(pillar('甲子'), '己巳', '戊申');
    expect(r.rules.every((x) => !['太岁入宅', '宅神冲破', '岁刑大运', '丧吊临命'].includes(x.name))).toBe(true);
  });
});
