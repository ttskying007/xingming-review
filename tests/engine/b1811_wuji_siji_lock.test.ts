/**
 * B1811（三百六十五）论戊己·十干四季用神测试锁
 * 语料：《三命通会》卷四「论戊巳」（sanming_tonghui.txt 131164~134477）。
 * 口径同 B1807/B1809：语序首条命中；排除日柱+月支主气（月干计入）；地支五行各计 1。
 * 不实装（诚实登记，勿伪造）：勾陈得位日柱组合格、拱禄拱贵格、化印格、
 * 巳日四月庚辛酉丑申全等日时全条件格、行运吉凶、命例引证。
 */
import { describe, expect, it } from 'vitest';
import {
  WUJI_SIJI_RULES,
  assessWuJiSiji,
  type PillarLite,
} from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (s: string): PillarLite => ({ gan: s[0], zhi: s[1] });
const p4 = (a: string, b: string, c: string, d: string): PillarLite[] => [P(a), P(b), P(c), P(d)];

describe('B1811 论戊己·十干四季用神', () => {
  it('规则库规模：40 条、覆盖十二支、quote/verdict 完整', () => {
    expect(WUJI_SIJI_RULES.length).toBe(40);
    const byMonth = new Map<string, number>();
    for (const r of WUJI_SIJI_RULES) {
      byMonth.set(r.yueZhi, (byMonth.get(r.yueZhi) || 0) + 1);
      expect(r.verdict.length).toBeGreaterThan(2);
      expect(r.quote.length).toBeGreaterThan(2);
    }
    expect([...byMonth.keys()].sort()).toEqual(
      ['丑', '子', '寅', '辰', '巳', '午', '未', '申', '戌', '亥', '卯', '酉'].sort(),
    );
    expect(byMonth.get('巳')).toBe(2);
    expect(byMonth.get('午')).toBe(2);
    expect(byMonth.get('亥')).toBe(5);
  });

  it('日主过滤：戊/己以外返回 null', () => {
    expect(assessWuJiSiji(p4('甲子', '丙寅', '庚午', '壬午'), '甲')).toBeNull();
    expect(assessWuJiSiji(p4('甲子', '丙寅', '庚午', '壬午'), '庚')).toBeNull();
  });

  it('寅月：戊透煞见水以煞论', () => {
    expect(assessWuJiSiji(p4('壬子', '丙寅', '戊午', '甲寅'), '戊')!.verdict).toContain('以煞论');
  });

  it('寅月：己官再透丙火官印两吉', () => {
    expect(assessWuJiSiji(p4('甲午', '丙寅', '己卯', '乙亥'), '己')!.verdict).toContain('官印两行');
  });

  it('寅月：无水兜底官煞强', () => {
    expect(assessWuJiSiji(p4('甲午', '丙寅', '戊辰', '庚申'), '戊')!.verdict).toContain('官煞强');
  });

  it('卯月：戊煞透有财无印顺行功名', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙卯', '戊申', '壬子'), '戊')!.verdict).toContain('有财无印');
  });

  it('卯月：戊木见火破格括注（印多防燥）', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙卯', '戊午', '丙辰'), '戊')!.verdict).toContain('印多');
  });

  it('卯月：己日兜底木煞当令', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙卯', '己卯', '庚午'), '己')!.verdict).toContain('木煞当令');
  });

  it('辰月：戊水无煞劫行金水发福', () => {
    expect(assessWuJiSiji(p4('壬子', '壬辰', '戊午', '庚申'), '戊')!.verdict).toContain('发福');
  });

  it('辰月：戊水遇劫财克妻损子括注', () => {
    expect(assessWuJiSiji(p4('壬子', '壬辰', '戊午', '己未'), '戊')!.verdict).toContain('克妻损子');
  });

  it('辰月：戊甲寅时一格富贵', () => {
    expect(assessWuJiSiji(p4('甲午', '戊辰', '戊申', '甲寅'), '戊')!.verdict).toContain('甲寅时');
  });

  it('辰月：己财官全乎一格', () => {
    expect(assessWuJiSiji(p4('甲寅', '甲辰', '己卯', '癸酉'), '己')!.verdict).toContain('财官全');
  });

  it('辰月：己金不见火木利禄', () => {
    expect(assessWuJiSiji(p4('庚申', '戊辰', '己巳', '辛酉'), '己')!.verdict).toContain('利禄');
  });

  it('巳月：金水作用', () => {
    expect(assessWuJiSiji(p4('庚辰', '辛巳', '戊寅', '壬子'), '戊')!.verdict).toContain('金水作用');
  });

  it('巳月：无金水兜底土过防水', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙巳', '戊辰', '丙寅'), '戊')!.verdict).toContain('土过宜防水');
  });

  it('午月：金水可用', () => {
    expect(assessWuJiSiji(p4('壬子', '壬午', '戊申', '庚申'), '戊')!.verdict).toContain('金水');
  });

  it('午月：兜底火地燥土', () => {
    expect(assessWuJiSiji(p4('甲寅', '甲午', '戊辰', '丙寅'), '戊')!.verdict).toContain('火地燥土');
  });

  it('未月：木库用甲乙须透干', () => {
    expect(assessWuJiSiji(p4('甲寅', '辛未', '戊子', '甲寅'), '戊')!.verdict).toContain('木库');
  });

  it('未月：金多顺行可言用', () => {
    expect(assessWuJiSiji(p4('庚申', '辛未', '戊子', '庚申'), '戊')!.verdict).toContain('近秋');
  });

  it('未月：兜底土过防水', () => {
    expect(assessWuJiSiji(p4('丙午', '丁未', '戊午', '丙辰'), '戊')!.verdict).toContain('防水');
  });

  it('申月：金水两清身旺两行功名', () => {
    expect(assessWuJiSiji(p4('庚辰', '庚申', '戊子', '壬子'), '戊')!.verdict).toContain('功名');
  });

  it('申月：见火害用见木害身括注', () => {
    expect(assessWuJiSiji(p4('丙午', '庚申', '戊子', '壬子'), '戊')!.verdict).toContain('害用');
  });

  it('申月：无金水兜底泄气少力', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙申', '戊午', '丙寅'), '戊')!.verdict).toContain('泄气');
  });

  it('酉月：丑亥时叠乙富贵', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙酉', '戊午', '己丑'), '戊')!.verdict).toContain('富贵');
  });

  it('酉月：金水两清功名', () => {
    expect(assessWuJiSiji(p4('壬辰', '庚酉', '戊子', '壬申'), '戊')!.verdict).toContain('功名');
  });

  it('酉月：兜底八月金旺', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙酉', '戊午', '丙寅'), '戊')!.verdict).toContain('八月金旺');
  });

  it('戌月：庚申时近冬无玷破亦福', () => {
    expect(assessWuJiSiji(p4('甲午', '庚戌', '戊午', '庚申'), '戊')!.verdict).toContain('近冬');
  });

  it('戌月：甲寅时一格临冬首', () => {
    expect(assessWuJiSiji(p4('甲午', '庚戌', '戊午', '甲寅'), '戊')!.verdict).toContain('甲寅时');
  });

  it('戌月：金水两清为用', () => {
    expect(assessWuJiSiji(p4('庚辰', '庚戌', '戊子', '壬申'), '戊')!.verdict).toContain('金水');
  });

  it('亥月：庚申时无火木主大富贵', () => {
    expect(assessWuJiSiji(p4('壬辰', '辛亥', '戊子', '庚申'), '戊')!.verdict).toContain('大富贵');
  });

  it('亥月：甲寅时作煞论许功名', () => {
    expect(assessWuJiSiji(p4('壬辰', '辛亥', '戊子', '甲寅'), '戊')!.verdict).toContain('作煞论');
  });

  it('亥月：水≥2 遇化是一格', () => {
    expect(assessWuJiSiji(p4('壬子', '辛亥', '戊辰', '壬子'), '戊')!.verdict).toContain('遇化');
  });

  it('亥月：金局水金得局贵比班超', () => {
    expect(assessWuJiSiji(p4('庚申', '辛亥', '戊辰', '辛酉'), '戊')!.verdict).toContain('水金得局');
  });

  it('亥月：兜底冬生财利滨', () => {
    expect(assessWuJiSiji(p4('丙午', '丁亥', '戊午', '丙午'), '戊')!.verdict).toContain('财利滨');
  });

  it('子月：水局弃命就财', () => {
    expect(assessWuJiSiji(p4('壬子', '庚子', '戊辰', '壬子'), '戊')!.verdict).toContain('弃命就财');
  });

  it('子月：己日子戌丑亥时又一用', () => {
    expect(assessWuJiSiji(p4('甲午', '丙子', '己卯', '癸亥'), '己')!.verdict).toContain('又一用');
  });

  it('丑月：己透金伤官用财二格', () => {
    expect(assessWuJiSiji(p4('庚申', '辛丑', '己巳', '庚申'), '己')!.verdict).toContain('用财');
  });

  it('丑月：金水喜相亲', () => {
    expect(assessWuJiSiji(p4('壬辰', '辛丑', '戊子', '庚申'), '戊')!.verdict).toContain('喜相亲');
  });

  it('丑月：兜底冬生宜金水', () => {
    expect(assessWuJiSiji(p4('甲寅', '乙丑', '戊午', '丙寅'), '戊')!.verdict).toContain('宜金水');
  });

  it('接线锁：bazi_comprehensive_report 引用 assessWuJiSiji 并标注《三命通会》论戊己', async () => {
    const src = await import('fs').then(fs =>
      fs.promises.readFile('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8'),
    );
    expect(src).toContain('assessWuJiSiji');
    expect(src).toContain('论戊己');
  });
});
