/**
 * B2936 测试锁：真诠·论用神格局高低「因败得成」双例（L132 总纲+L134）注记域 assessZhenquanYinBaiDeCheng
 *
 * 语证（docs/gj/txt/ziping_zhenquan.txt 1-indexed）：
 * - L132 总纲：八字变化不一遂分成败；成败之中又变化不测——因成得败、因败得成之奇
 * - L133 前段因成得败两例（化伤为财党煞/印用七煞带财）与 B220 baiFactors 层同构——不出重复注（defer 登记）
 * - L134 例1 官印逢伤败→成：辛生戊月，年丙时壬，壬不能越戊克丙，反能泄身为秀，是因败得成
 *   （裁决：伤官壬与正官丙隔位——中隔干截断克路，伤官反泄日主秀=败转成）
 * - L134 例2 煞刃逢食败→成：庚生酉月，年丙月丁，时上逢壬，食神合官留煞（丁壬合去丁官独留丙煞），
 *   官煞不杂，煞刃局清，是因败得成
 * （L133 前段因成得败两例 defer，见上）
 *
 * 实装：assessZhenquanYinBaiDeCheng(pillars)（bazi_zhenquan_jixiong_chunza.ts 尾部，B2933 块后）
 *   例1 域：辛日+月令主气戊（正印）+官透+伤透；阻隔判据=伤官干与官干干序不相邻+中隔干非财星
 *   例2 域：庚日+酉月（刃位）+官煞并透+食神透且食神五合正官（丁壬合）=合官留煞
 * 接线：bazi_comprehensive_report.ts B2928 块后原局层 huaqiNotes 循环。
 *
 * 诚实登记：
 * ①「壬不能越戊克丙」阻隔义=干序不相邻+中隔非财近似（真诠未给通用阻隔规则）；
 * ②例2 刃=庚日酉位按原文（羊刃义）；③因成得败域 defer（与 B220 败因层重叠防重复）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanYinBaiDeCheng } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (qian: string, yue: string, ri: string, shi: string) => [
  { gan: qian[0], zhi: qian[1] }, { gan: yue[0], zhi: yue[1] }, { gan: ri[0], zhi: ri[1] }, { gan: shi[0], zhi: shi[1] },
];
const ROOT = resolve(__dirname, '../..');

describe('B2936 真诠·因败得成 L132/L134', () => {
  it('1.1 例1 官印逢伤阻隔泄秀：辛生戌月（主气戊印）年丙官时壬伤，隔位不克反泄秀（原文构型）', () => {
    const r = assessZhenquanYinBaiDeCheng(P('丙子', '戊戌', '辛未', '壬辰'));
    const hit = r.find((n) => n.verse === '因败得成·官印逢伤阻隔泄秀');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('不能越');
    expect(hit!.verdict).toContain('泄日主之秀');
    expect(hit!.quote).toContain('辛生戊月，年丙时壬');
  });

  it('1.2 例1 否定：伤官与官相邻（年壬月丙）阻隔不成立——不判', () => {
    expect(assessZhenquanYinBaiDeCheng(P('壬子', '丙戌', '辛未', '戊辰'))).toHaveLength(0);
  });

  it('1.3 例1 否定：中隔干为财星（甲正财通关生官）——不判（诚实登记①财通关另论）', () => {
    expect(assessZhenquanYinBaiDeCheng(P('丙子', '甲戌', '辛未', '壬辰'))).toHaveLength(0);
  });

  it('1.4 例2 煞刃逢食合官留煞：庚生酉月年丙煞月丁官时壬食——丁壬合去官留煞局清（原文构型）', () => {
    const r = assessZhenquanYinBaiDeCheng(P('丙申', '丁酉', '庚戌', '壬午'));
    const hit = r.find((n) => n.verse === '因败得成·煞刃逢食合官留煞');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('合去正官');
    expect(hit!.verdict).toContain('官煞不杂');
    expect(hit!.quote).toContain('食神合官留煞');
  });

  it('1.5 例2 否定：无食神（时戊）——合官不成立不判', () => {
    expect(assessZhenquanYinBaiDeCheng(P('丙申', '丁酉', '庚戌', '戊寅'))).toHaveLength(0);
  });

  it('1.6 例2 否定：无正官可合（去丁换庚比肩+丙煞+壬食）——不判', () => {
    expect(assessZhenquanYinBaiDeCheng(P('丙申', '庚寅', '庚戌', '壬午'))).toHaveLength(0);
  });

  it('1.7 无关盘静默：甲日两域皆不涉（域前置守卫）', () => {
    expect(assessZhenquanYinBaiDeCheng(P('庚申', '戊寅', '甲午', '壬申'))).toHaveLength(0);
  });

  it('2.1 接线锁：comprehensive_report import + B2928 块后 huaqiNotes 循环在位', () => {
    const s = readFileSync(resolve(ROOT, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanYinBaiDeCheng');
    expect(s).toContain('【子平真诠·因败得成·');
    expect(s).toContain('——《子平真诠》论用神格局高低）');
  });

  it('2.2 语证行号核实（L132 总纲+L134 双例原文在位，1-indexed）', () => {
    const src = readFileSync(resolve(ROOT, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[131]).toContain('遂有因成得败，因败得成之奇');
    expect(lines[133]).toContain('辛生戊月，年丙时壬');
    expect(lines[133]).toContain('食神合官留煞');
  });
});
