/**
 * B1207 —— 邵子神数 干支五年分断大运法 黄金对拍锁
 *
 * 权威基准：《陈抟神数秘旨》（马川）卷二「断大运（一）干支五年分断大运法」，
 * 源文本 docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt L447-915（附表19-26）。
 *
 * 书例：一九五一年农历九月十四日酉时生阳男，
 * 八字 辛卯 戊戌 丁亥 己酉，天命数11522 地命数8552 人命数3744，
 * 大运 丁酉 丙申 乙未 甲午 癸巳 壬辰 辛卯 庚寅。
 *
 * 刊误登记：庚运书正文作「庚→日→乾→7171」，但附表26(一) 明载「日→小畜(105)」，
 * 且同为「日」象的乙运正文作 2175=透2070+105，15/16 算例支持附表26；
 * 实装按附表26 得 7175（=泥7070+105），书值 7171 登记为疑似刊误（先例：混天财运 ÷75 刊误）。
 */
import { describe, it, expect } from 'vitest';
import { calcDayunGanzhiClauses } from '../../src/engine/shaozi/shaozi_dayun_ganzhi';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';

const BOOK_INPUT = {
  pillars: ['辛卯', '戊戌', '丁亥', '己酉'],
  dayunGanzhi: ['丁酉', '丙申', '乙未', '甲午', '癸巳', '壬辰', '辛卯', '庚寅'],
  tianMingShu: 11522,
  diMingShu: 8552,
  renMingShu: 3744,
};

describe('B1207 干支五年分断大运法（书例黄金对拍）', () => {
  const out = calcDayunGanzhiClauses(BOOK_INPUT);

  it('大运卦=雷火丰，动爻=三，变卦链 震为雷→地雷复', () => {
    // 附表20 起数：Σ(干元+支运)+天命=12860 ÷8 余4=震（上卦）；Σ(干会+支世)+地命=8587 ÷8 余3=离（下卦）
    expect(out.qiShuRaw.tianSum).toBe(12860);
    expect(out.qiShuRaw.diSum).toBe(8587);
    expect(out.shangGua).toBe('震');
    expect(out.xiaGua).toBe('离');
    expect(out.benGua).toBe('雷火丰');
    // 附表21：震4+离5+人命数3744=3753 ÷6 余3 → 三爻动
    expect(out.dongYao).toBe(3);
    expect(out.bian1).toBe('震为雷');
    expect(out.bian2).toBe('地雷复');
  });

  it('16 个配入项的纳音/五音/四象/卦数与书例逐位一致', () => {
    // 键 = `${char}${isGan?'干':'支'}`
    const byKey = new Map(out.assignments.map((a) => [`${a.char}${a.isGan ? '干' : '支'}`, a]));
    const expectItem = (key: string, guaName: string, yaoPos: number, najia: string, nayin: string, wuyin: string, sixiang: string, sixiangGua: string, guaShu: number) => {
      const a = byKey.get(key)!;
      expect(a, key).toBeTruthy();
      expect(a.guaName, key).toBe(guaName);
      expect(a.yaoPos, key).toBe(yaoPos);
      expect(a.najia, key).toBe(najia);
      expect(a.nayinElement, key).toBe(nayin);
      expect(a.wuyin, key).toBe(wuyin);
      expect(a.sixiang, key).toBe(sixiang);
      expect(a.sixiangGua, key).toBe(sixiangGua);
      expect(a.guaShu, key).toBe(guaShu);
    };
    // 雷火丰（绝对爻位查五音）
    expectItem('丁干', '雷火丰', 3, '己亥', '木', '商', '星', '小畜', 105);
    expectItem('酉支', '雷火丰', 4, '庚午', '土', '羽', '石', '乾', 101);
    expectItem('丙干', '雷火丰', 5, '庚申', '木', '宫', '月', '乾', 101);
    expectItem('申支', '雷火丰', 6, '庚戌', '金', '羽', '石', '乾', 101);
    expectItem('乙干', '雷火丰', 1, '己卯', '土', '宫', '日', '小畜', 105);
    expectItem('未支', '雷火丰', 2, '己丑', '火', '角', '火', '乾', 101);
    // 震为雷（查表爻位=配入爻位−1）
    expectItem('甲干', '震为雷', 4, '庚午', '土', '羽', '辰', '乾', 101);
    expectItem('午支', '震为雷', 5, '庚申', '木', '徵', '石', '乾', 101);
    expectItem('癸干', '震为雷', 6, '庚戌', '金', '羽', '辰', '乾', 101);
    expectItem('巳支', '震为雷', 1, '庚子', '土', '羽', '石', '乾', 101);
    expectItem('壬干', '震为雷', 2, '庚寅', '木', '商', '星', '小畜', 105);
    expectItem('辰支', '震为雷', 3, '庚辰', '金', '宫', '火', '乾', 101);
    // 地雷复（查表爻位=配入爻位−2）
    expectItem('辛干', '地雷复', 5, '癸亥', '水', '角', '辰', '乾', 101);
    expectItem('卯支', '地雷复', 6, '癸酉', '金', '徵', '土', '小畜', 105);
    expectItem('庚干', '地雷复', 1, '庚子', '土', '宫', '日', '小畜', 105);
    expectItem('寅支', '地雷复', 2, '庚寅', '木', '徵', '石', '乾', 101);
  });

  it('16 个条文数全部命中书值（庚按附表26 实装 7175，书值 7171 刊误登记）', () => {
    const expected: Record<string, [number, number]> = {
      丁酉: [4175, 10181],
      丙申: [3171, 9181],
      乙未: [2175, 8181],
      甲午: [1171, 7181],
      癸巳: [10171, 6181],
      壬辰: [9175, 5181],
      辛卯: [8171, 4185],
      庚寅: [7175, 3181], // 书正文 7171；按附表26(一)「日→小畜(105)」实装为 7175（刊误登记）
    };
    expect(out.results).toHaveLength(8);
    for (const r of out.results) {
      const [gan, zhi] = expected[r.dayun];
      expect(r.ganClause, `${r.dayun} 干条文`).toBe(gan);
      expect(r.zhiClause, `${r.dayun} 支条文`).toBe(zhi);
    }
    // 混天寿元联动锚点：乙未大运 → dayun1=2175 dayun2=8181（与 htShouMing 书例闭环）
    const yiwei = out.results.find((r) => r.dayun === '乙未')!;
    expect(yiwei.ganClause).toBe(2175);
    expect(yiwei.zhiClause).toBe(8181);
  });

  it('除尽时取六爻动（附表21 口诀「正好除尽时六爻为动爻」）', () => {
    // 人命数使 震4+离5+ren ≡ 0 (mod 6) → ren ≡ 3 (mod 6)，如 3759
    const out2 = calcDayunGanzhiClauses({ ...BOOK_INPUT, renMingShu: 3759 });
    expect(out2.dongYao).toBe(6);
    expect(out2.benGua).toBe('雷火丰');
    // 六爻动 → 丰上爻（震上爻阴→阳）变 → 上卦震变离 → 离为火
    expect(out2.bian1).toBe('离为火');
  });

  it('calculateShaozi 引擎全链路 e2e：书例四柱+性别 → dayunGanzhiResult 复现雷火丰三爻动与 16 条文', () => {
    // 三命数口径：书例 天11522/地8552 由 父得子时年35/母时年20 经附表1-2公式算出
    // （fatherAge/motherAge 缺省时引擎走年干支太玄数 fallback，天7502/地6542，属预期另一口径）；人命数 3744 由农历月日时辰自然吻合
    const res = calculateShaozi({
      yearGan: '辛', yearZhi: '卯', monthGan: '戊', monthZhi: '戌',
      dayGan: '丁', dayZhi: '亥', hourGan: '己', hourZhi: '酉',
      birthYear: 1951, birthHour: 17, birthMinute: 0,
      lunarMonth: 9, lunarDay: 14,
      fatherAge: 35, motherAge: 20,
      gender: 'male',
    });
    const dy = res.dayunGanzhiResult;
    expect(dy).toBeTruthy();
    expect(dy!.benGua).toBe('雷火丰');
    expect(dy!.dongYao).toBe(3);
    // 阴年男 → 逆排：月柱戊戌逆推大运与书一致
    expect(dy!.results.map((r) => r.dayun)).toEqual(['丁酉', '丙申', '乙未', '甲午', '癸巳', '壬辰', '辛卯', '庚寅']);
    const expected: Record<string, [number, number]> = {
      丁酉: [4175, 10181], 丙申: [3171, 9181], 乙未: [2175, 8181], 甲午: [1171, 7181],
      癸巳: [10171, 6181], 壬辰: [9175, 5181], 辛卯: [8171, 4185], 庚寅: [7175, 3181],
    };
    for (const r of dy!.results) {
      expect(r.ganClause, r.dayun).toBe(expected[r.dayun][0]);
      expect(r.zhiClause, r.dayun).toBe(expected[r.dayun][1]);
    }
  });
});
