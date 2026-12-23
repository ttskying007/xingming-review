import { describe, expect, it } from 'vitest';
import { assessXianyunBayin } from '../../src/engine/bazi/bazi_xianyun_bage';

/**
 * B3271 锁：五行精纪卷卅三八限+灾位限（鬼谷遗文）行运判读。
 * 造数先心算判据（B3267 坑口径）：十二长生按日干/年干表逐位推算、纳音按六十甲子表核实。
 */
const P = (dayunGZ: string, yearGZ: string, dayGan: string, pillarZhis: string[]) =>
  assessXianyunBayin({ dayunGZ, yearGZ, dayGan, pillarZhis });
const limits = (r: ReturnType<typeof P>) => r.map((n) => n.limit);

describe('B3271 八限+灾位限锁（五行精纪·鬼谷遗文）', () => {
  it('1. 得势限：甲日干大运乙亥（亥=甲长生，旺相地）', () => {
    // 乙亥山头火非金土纳音、乙木年干非庚辛、伏吟无丧吊支——唯一触发
    const r = P('乙亥', '乙亥', '甲', ['子', '寅', '子', '子']);
    expect(limits(r)).toEqual(['得势限']);
    expect(r[0].verdict).toContain('君子将荣');
  });

  it('2. 龟藏限：庚辰（白蜡金）年柱+戊申（大驿土）运（禄金入土干/身金入土纳音粗判）', () => {
    // 戊申支=丙日干病位→风雨限并列触发（衰绝处）
    const r = P('戊申', '庚辰', '丙', ['辰', '戌', '子', '卯']);
    expect(limits(r)).toEqual(['龟藏限', '风雨限']);
    expect(r[0].verdict).toContain('享暮年之优游');
  });

  it('3. 波浪限：癸酉（剑锋金）年柱+甲子运（金人到亥子岁运）', () => {
    const r = P('甲子', '癸酉', '丙', ['卯', '巳', '未', '卯']);
    expect(limits(r)).toEqual(['波浪限']);
    expect(r[0].verdict).toContain('飘泛如舟');
  });

  it('4. 布素限：癸酉年柱+癸酉运（纳音同金=身旺相）+戊日干（酉=戊死位）', () => {
    // 戊酉=死位→风雨限并列（死∈衰绝）；破碎：癸水年干酉=病位∉衰沐浴不触发；柱支避开丧门亥/吊客未
    const r = P('癸酉', '癸酉', '戊', ['巳', '午', '卯', '巳']);
    expect(limits(r)).toEqual(['风雨限', '布素限']); // 模块内判序：风雨在布素前
    expect(r[1].verdict).toContain('五年之吉');
  });

  it('5. 失所限+破碎限：甲申（泉中水）年柱+庚子（壁上土）运——原文例「甲衰而有庚」（子=甲沐浴+庚真鬼）', () => {
    // 运干庚克甲干+运支纳音土克年柱纳音水=三元俱值鬼粗判
    const r = P('庚子', '甲申', '丙', ['酉', '卯', '戌', '巳']);
    expect(limits(r)).toEqual(['失所限', '破碎限']);
    expect(r[1].verdict).toContain('主破资财');
  });

  it('6. 灾位限：壬午年柱+壬午运伏吟+四柱见丧门（午前二=申）', () => {
    // 壬日干午=胎位不触得势/风雨；养位不触破碎——唯一触发
    const r = P('壬午', '壬午', '壬', ['申', '戌', '子', '寅']);
    expect(limits(r)).toEqual(['灾位限']);
    expect(r[0].verdict).toContain('丧门');
  });

  it('7. 完整负例：庚辰运+癸酉年+戊日干（无丧吊/非金土干/冠带位/养位）零触发', () => {
    const r = P('庚辰', '癸酉', '戊', ['午', '寅', '子', '卯']);
    expect(r).toEqual([]);
  });

  it('8. 天官杀限泛象登记：模块头注明示不装（无结构化判据）', () => {
    // 哨兵：源码头注包含登记声明，防未来误装泛象
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/bazi/bazi_xianyun_bage.ts', 'utf-8');
    expect(src).toContain('天官杀限：泛象不装');
    expect(src).toContain('简化口径逐条登记');
  });
});
