/**
 * B1211 黄金锁：邵子神数「断流年·流年卦法」（陈抟《秘旨》卷二）
 *
 * 书例：辛卯 戊戌 丁亥 己酉 男命，天命数11522/地命数8552/人命数3744。
 * 源文：docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt L1494-1701。
 *
 * 锁定范围：
 *  1. 附表29 混天五行配数表（水7火9木11金13土15）+ 四柱逐项配数；
 *  2. 附表30 六十四卦序数表锚点（52艮/62小过/64未济，复用 dading GUA64 单一数据源）；
 *  3. 附表31 太玄配数锚点（复用 TX_GAN/TX_ZHI）；
 *  4. 附表32 三十六秘数卦位表（36 项直查，大有/睽）；
 *  5. 64卦数（大有103/睽203）+ 附表33 声音 96 气数（12 段书例全量验证）；
 *  6. 书例链复现（forcedGua 艮52六动 + 13-22 丁酉刊误序数注入）：艮块 6 行全中、
 *     谦块 5 行全中，25-26 行引擎 7263 vs 书印 7163（谦块爻干支刊误，见下）；
 *  7. 规则正确算术主链：150 → 未济六动 → 未济/解/归妹/震/丰/明夷。
 *
 * 刊误登记（诚实化原则，详见模块头注释与 docs/问题发现台账.md B1211 条目）：
 *  - 加总刊误①：书印天干第三加数 7（丁），按附表29 火=9 应为 9（差 2）；
 *  - 加总刊误②：加数和 148(书印口径)/150(规则) 与书总 20212 差 10（疑排印漏字）；
 *    书例下游全链（艮六动）基于错误和数，规则值 20224 → 64 未济六动；
 *  - 13-22 岁大运刊误：书头明载丙申 13-22，艮块 13-22 六行误用上一运丁酉序数
 *    （4175+10181），23-24 起恢复书头岁窗（乙未/甲午…）；
 *  - 气数印刷误：13-14 印「氣數=1263」但算式行 1060+103=1163，取 1060；
 *  - 谦块 25-30 爻干支刊误：算式用 9+6/9+8/9+4（明夷离下爻 己卯/己丑/己亥 太玄数），
 *    与同书艮块同干支「丙辰=7+5」自相矛盾；按京房纳甲实装谦卦爻，仅 25-26 终值
 *    7263 vs 书印 7163 存差异（27-28/29-30 经 36 秘数卦位收敛仍与书吻合）。
 */
import { describe, it, expect } from 'vitest';
import {
  HUNTIAN_WX_NUM,
  BT36_REM_TO_GUA,
  calcHuntianPillarNums,
  calcLiunianGuaMethod,
} from '../../src/engine/shaozi/shaozi_liunian_gua.ts';
import { GUA64 } from '../../src/engine/dading/dayun_calc.ts';
import { TX_GAN, TX_ZHI, HT_LETTERS36 } from '../../src/engine/dading/huntian_tables.ts';
import { htQiShu, htGuaShu } from '../../src/engine/dading/huntianfu.ts';

/** 书例大运干支（B1207 雷火丰逆排 8 步）与干/支条文序数（B1207 锚点值） */
const DAYUN_GZ = ['丁酉', '丙申', '乙未', '甲午', '癸巳', '壬辰', '辛卯', '庚寅'] as const;
const DAYUN_CLAUSES: ReadonlyArray<readonly [number, number]> = [
  [4175, 10181], [3171, 9181], [2175, 8181], [1171, 7181],
  [10171, 6181], [9175, 5181], [8171, 4185], [7175, 3181],
];
const PILLARS = ['辛卯', '戊戌', '丁亥', '己酉'] as const;

/** 书例链复现输入：强制艮52六动（书例刊误和数）+ 13-22 岁丁酉刊误序数 */
function bookChainInput() {
  return {
    pillars: PILLARS as unknown as string[],
    tianMingShu: 11522,
    diMingShu: 8552,
    renMingShu: 3744,
    dayunGanzhi: DAYUN_GZ as unknown as string[],
    dayunClauses: DAYUN_CLAUSES,
    qiyunAge: 3,
    forcedGua: { guaIdx: 52, dongYao: 6 },
    dayunOverride: (ageStart: number) =>
      ageStart >= 13 && ageStart <= 21 ? { dayun: '丁酉', ganClause: 4175, zhiClause: 10181 } : null,
  };
}

describe('B1211 附表29 混天五行配数表', () => {
  it('五行配数 水7火9木11金13土15（书例印值）', () => {
    expect(HUNTIAN_WX_NUM['水']).toBe(7);
    expect(HUNTIAN_WX_NUM['火']).toBe(9);
    expect(HUNTIAN_WX_NUM['木']).toBe(11);
    expect(HUNTIAN_WX_NUM['金']).toBe(13);
    expect(HUNTIAN_WX_NUM['土']).toBe(15);
  });

  it('书例四柱逐项配数（天干+地支+纳音）', () => {
    const r = calcHuntianPillarNums(PILLARS as unknown as string[]);
    // 逐柱：辛(金13)卯(木11)松柏木(木11)；戊(土15)戌(土15)平地木(木11)；
    //        丁(火9※书印7刊误)亥(水7)屋上土(土15)；己(土15)酉(金13)大驿土(土15)
    expect(r.detail[0]).toEqual({ pillar: '辛卯', gan: 13, zhi: 11, nayin: 11 });
    expect(r.detail[1]).toEqual({ pillar: '戊戌', gan: 15, zhi: 15, nayin: 11 });
    expect(r.detail[2]).toEqual({ pillar: '丁亥', gan: 9, zhi: 7, nayin: 15 }); // 丁=9 按附表29；书印 7 登记刊误
    expect(r.detail[3]).toEqual({ pillar: '己酉', gan: 15, zhi: 13, nayin: 15 });
    expect(r.total).toBe(150);
  });
});

describe('B1211 附表30/31/32/33 底表锁定', () => {
  it('附表30 六十四卦序数表锚点（52艮/62小过/64未济）', () => {
    expect(GUA64[52]?.[0]).toBe('艮');
    expect(GUA64[62]?.[0]).toBe('小过');
    expect(GUA64[64]?.[0]).toBe('未济');
    expect(GUA64[15]?.[0]).toBe('谦');
    expect(GUA64[36]?.[0]).toBe('明夷');
  });

  it('附表31 太玄配数锚点（甲己9/丙7/戊癸5；子午9/寅7/辰戌5/巳亥4）', () => {
    expect(TX_GAN['丙']).toBe(7);
    expect(TX_GAN['癸']).toBe(5);
    expect(TX_GAN['甲']).toBe(9);
    expect(TX_ZHI['寅']).toBe(7);
    expect(TX_ZHI['丑']).toBe(8);
    expect(TX_ZHI['亥']).toBe(4);
    expect(TX_ZHI['酉']).toBe(6);
  });

  it('附表32 三十六秘数卦位表直查（书例余数逐项）', () => {
    // 书例 12 行余数：31→大有 34→睽 2→大有 34→睽 31→大有 34→睽 33→大有 35→睽 26→大有 31→大有 3→睽 5→大有
    expect(BT36_REM_TO_GUA[30]).toBe('大有'); // 31
    expect(BT36_REM_TO_GUA[33]).toBe('睽');   // 34
    expect(BT36_REM_TO_GUA[1]).toBe('大有');  // 2
    expect(BT36_REM_TO_GUA[32]).toBe('大有'); // 33
    expect(BT36_REM_TO_GUA[2]).toBe('睽');    // 3
    expect(BT36_REM_TO_GUA[4]).toBe('大有');  // 5
    expect(BT36_REM_TO_GUA[25]).toBe('大有'); // 26
    expect(BT36_REM_TO_GUA[34]).toBe('睽');   // 35
    expect(BT36_REM_TO_GUA[35]).toBe('睽');   // 36（死）
    expect(BT36_REM_TO_GUA).toHaveLength(36);
  });

  it('64卦数：大有=103/睽=203（先天数公式 下卦×100+上卦）', () => {
    expect(htGuaShu('大有')).toBe(103);
    expect(htGuaShu('睽')).toBe(203);
  });

  it('附表33 声音 96 气数：前 12 段与书例算式行全量吻合（奉1060…未12060）', () => {
    const expected = [1060, 2060, 3060, 4060, 5060, 6060, 7060, 8060, 9060, 10060, 11060, 12060];
    expect(HT_LETTERS36.slice(0, 12).join('')).toBe('奉非孔禾山微宮欠邦寺老未');
    for (let i = 0; i < 12; i++) {
      expect(htQiShu(HT_LETTERS36[i])).toBe(expected[i]);
    }
  });
});

describe('B1211 书例链复现（艮为山六爻动，刊误注入对拍）', () => {
  const res = calcLiunianGuaMethod(bookChainInput());

  it('变卦链：艮为山(6)→地山谦(1)→地火明夷(2)→地天泰(3)→地泽临(4)→雷泽归妹(5)', () => {
    expect(res.chain.map((c) => c.name)).toEqual([
      '艮为山', '地山谦', '地火明夷', '地天泰', '地泽临', '雷泽归妹',
    ]);
    expect(res.chain.map((c) => c.dongYao)).toEqual([6, 1, 2, 3, 4, 5]);
  });

  it('艮块 6 行逐项全中（13-22 丁酉刊误注入 / 23-24 乙未）', () => {
    // [岁段, 纳甲, 太玄干+支, 阴阳加, 所值大运, 余数, 36卦, 终值]
    const rows: Array<[number, string, number, number, string, number, '大有' | '睽', number]> = [
      [0, '丙寅', 7 + 7, 25, '丁酉', 31, '大有', 1163],
      [1, '丙辰', 7 + 5, 30, '丁酉', 34, '睽', 2263],
      [2, '丙午', 7 + 9, 30, '丁酉', 2, '大有', 3163],
      [3, '丙申', 7 + 7, 25, '丁酉', 31, '大有', 4163],
      [4, '丙戌', 7 + 5, 30, '丁酉', 34, '睽', 5263],
      [5, '丙子', 7 + 9, 30, '乙未', 34, '睽', 6263],
    ];
    for (const [k, najia, tx, yy, dy, rem, gua, tiaowen] of rows) {
      const s = res.segments[k];
      expect(s.najia, `k=${k} 纳甲`).toBe(najia);
      expect(s.taixuanGan + s.taixuanZhi, `k=${k} 太玄和`).toBe(tx);
      expect(s.yinyangAdd, `k=${k} 阴阳加`).toBe(yy);
      expect(s.dayun, `k=${k} 所值大运`).toBe(dy);
      expect(s.rem36, `k=${k} 余数`).toBe(rem);
      expect(s.gua36, `k=${k} 36秘数卦`).toBe(gua);
      expect(s.tiaowenNo, `k=${k} 条文序数`).toBe(tiaowen);
    }
  });

  it('谦块 5 行全中；25-26 行引擎 7263 vs 书印 7163（谦块爻干支刊误）', () => {
    const rows: Array<[number, string, number, number, string, number, '大有' | '睽', number]> = [
      [6, '丙辰', 7 + 5, 30, '乙未', 30, '睽', 7263], // 书印 7163（算式误用明夷离下爻己卯 9+6）
      [7, '丙午', 7 + 9, 30, '乙未', 34, '睽', 8263],
      [8, '丙申', 7 + 7, 25, '乙未', 27, '大有', 9163],
      [9, '癸丑', 5 + 8, 30, '乙未', 31, '大有', 10163],
      [10, '癸亥', 5 + 4, 30, '甲午', 3, '睽', 11263],
      [11, '癸酉', 5 + 6, 30, '甲午', 5, '大有', 12163],
    ];
    for (const [k, najia, tx, yy, dy, rem, gua, tiaowen] of rows) {
      const s = res.segments[k];
      expect(s.hexName, `k=${k} 卦`).toBe('地山谦');
      expect(s.najia, `k=${k} 纳甲`).toBe(najia);
      expect(s.taixuanGan + s.taixuanZhi, `k=${k} 太玄和`).toBe(tx);
      expect(s.yinyangAdd, `k=${k} 阴阳加`).toBe(yy);
      expect(s.dayun, `k=${k} 所值大运`).toBe(dy);
      expect(s.rem36, `k=${k} 余数`).toBe(rem);
      expect(s.gua36, `k=${k} 36秘数卦`).toBe(gua);
      expect(s.tiaowenNo, `k=${k} 条文序数`).toBe(tiaowen);
    }
  });

  it('段结构：36 段 × 2 岁 = 13-84 岁；声音序贯穿附表33 全表', () => {
    expect(res.segments).toHaveLength(36);
    expect(res.segments[0].ageStart).toBe(13);
    expect(res.segments[35].ageEnd).toBe(84);
    expect(res.segments.map((s) => s.ageSound).join('')).toBe(HT_LETTERS36.join(''));
    // 气数 = htQiShu(HT_LETTERS36[k])：段 1-12→位6（×060）、段 13-24→位7（×070）、段 25-36→位8（×080）
    for (let k = 0; k < 36; k++) {
      expect(res.segments[k].qiShu).toBe(htQiShu(HT_LETTERS36[k]));
    }
  });
});

describe('B1211 规则正确算术主链（无注入）', () => {
  const res = calcLiunianGuaMethod({
    pillars: PILLARS as unknown as string[],
    tianMingShu: 11522,
    diMingShu: 8552,
    renMingShu: 3744,
    dayunGanzhi: DAYUN_GZ as unknown as string[],
    dayunClauses: DAYUN_CLAUSES,
    qiyunAge: 3,
  });

  it('混天配数和 150；卦和 20224 ÷64 除尽 → 64 未济；动爻和 3894 %6=0 → 六爻动', () => {
    expect(res.huntianSum).toBe(150);
    expect(res.guaSum).toBe(20224); // 20224 = 64×316
    expect(res.guaIdx).toBe(64);
    expect(res.guaName).toBe('未济');
    expect(res.dongSum).toBe(3894);
    expect(res.dongYao).toBe(6);
  });

  it('变卦链：未济(6)→雷水解(1)→雷泽归妹(2)→震为雷(3)→雷火丰(4)→地火明夷(5)', () => {
    expect(res.chain.map((c) => c.name)).toEqual([
      '火水未济', '雷水解', '雷泽归妹', '震为雷', '雷火丰', '地火明夷',
    ]);
    expect(res.chain.map((c) => c.dongYao)).toEqual([6, 1, 2, 3, 4, 5]);
  });

  it('所值大运按书头岁窗映射（qiyunAge=3）：13-22 丙申 / 23-32 乙未 / 33-42 甲午', () => {
    expect(res.segments[0].dayun).toBe('丙申');
    expect(res.segments[0].dayunClauseSum).toBe(3171 + 9181);
    expect(res.segments[5].dayun).toBe('乙未');
    expect(res.segments[6].dayun).toBe('乙未');
    expect(res.segments[10].dayun).toBe('甲午');
  });

  it('诚实化：刊误注记随结果输出', () => {
    expect(res.notes.join('\n')).toContain('外推');
    expect(res.notes.join('\n')).toContain('传统本语料');
  });
});
