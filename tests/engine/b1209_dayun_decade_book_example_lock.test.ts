/**
 * B1209 永久锁：邵子神数·干支十年总断大运法（陈抟《秘旨》卷二，附表27/28）
 * 书例黄金锚点（辛卯 戊戌 丁亥 己酉 阳男，八步大运）：
 *  丁酉 10020+606=10626 / 丙申 9020+406=9426 / 乙未 8010+606=8616 / 甲午 7010+103=7113 /
 *  癸巳 6050+103=6153 / 壬辰 5050+606=5656 / 辛卯 4040+303=4343 / 庚寅 3040+606=3646
 */
import { describe, it, expect } from 'vitest';
import { calcDayunDecadeClauses, BT28_60SOUND, BT27_SIXIANG_GUA2 } from '../../src/engine/shaozi/shaozi_dayun_decade';
import { calcDayunGanzhiClauses, deriveDayunGanzhi } from '../../src/engine/shaozi/shaozi_dayun_ganzhi';

const PILLARS = ['辛卯', '戊戌', '丁亥', '己酉'];

describe('B1209 附表28 六十甲子大运声音表', () => {
  it('① 全表 60 项无缺', () => {
    expect(Object.keys(BT28_60SOUND).length).toBe(60);
  });

  it('② 书例 8 大运声音逐项命中', () => {
    expect(BT28_60SOUND['丁酉']).toBe('艮');
    expect(BT28_60SOUND['丙申']).toBe('澄');
    expect(BT28_60SOUND['乙未']).toBe('斗');
    expect(BT28_60SOUND['甲午']).toBe('花');
    expect(BT28_60SOUND['癸巳']).toBe('旦');
    expect(BT28_60SOUND['壬辰']).toBe('日');
    expect(BT28_60SOUND['辛卯']).toBe('心');
    expect(BT28_60SOUND['庚寅']).toBe('从');
  });
});

describe('B1209 附表27 四象卦位表(二)', () => {
  it('① 男命表：书例互证（星×石=坎/月×石=屯/日×火=坎/辰×石=大有/辰×土=离/日×石=坎）', () => {
    const m = BT27_SIXIANG_GUA2.male;
    expect(m['星'][3]).toBe('坎');   // 丁酉
    expect(m['月'][3]).toBe('屯');   // 丙申
    expect(m['日'][1]).toBe('坎');   // 乙未
    expect(m['辰'][3]).toBe('大有'); // 甲午 / 癸巳
    expect(m['辰'][2]).toBe('离');   // 辛卯
    expect(m['星'][1]).toBe('坎');   // 壬辰（星×火）
  });

  it('② 女命表结构完整（四行×四列）', () => {
    const f = BT27_SIXIANG_GUA2.female;
    for (const sx of ['日', '月', '星', '辰']) {
      expect(f[sx]).toHaveLength(4);
    }
    expect(f['日']).toEqual(['比', '损', '比', '损']);
  });
});

describe('B1209 十年总断大运法（书例黄金锚点）', () => {
  // 复用 B1207 已验证 16/16 命中的五年分断产出
  const prev = calcDayunGanzhiClauses({
    pillars: PILLARS,
    dayunGanzhi: deriveDayunGanzhi('戊', '戌', false), // 辛卯阴年男→逆排
    tianMingShu: 11522,
    diMingShu: 8552,
    renMingShu: 3744,
  });

  it('① 八步大运条文数逐项命中书值', () => {
    const res = calcDayunDecadeClauses(prev, 'male');
    expect(res).toHaveLength(8);
    const expected: Record<string, [string, string, number, number, number]> = {
      // dayun: [干四象, 支四象, 气数, 卦数, 条文数]
      丁酉: ['星', '石', 10020, 606, 10626],
      丙申: ['月', '石', 9020, 406, 9426],
      乙未: ['日', '火', 8010, 606, 8616],
      甲午: ['辰', '石', 7010, 103, 7113],
      癸巳: ['辰', '石', 6050, 103, 6153],
      壬辰: ['星', '火', 5050, 606, 5656],
      辛卯: ['辰', '土', 4040, 303, 4343],
      庚寅: ['日', '石', 3040, 606, 3646],
    };
    for (const r of res) {
      const [gs, zs, qs, gua, clause] = expected[r.dayun];
      expect([r.ganSixiang, r.zhiSixiang]).toEqual([gs, zs]);
      expect(r.qiShu).toBe(qs);
      expect(r.guaShu).toBe(gua);
      expect(r.clauseNo).toBe(clause);
      expect(r.clauseNo).toBe(r.qiShu + r.guaShu); // 条文数=气数+卦数 自洽
    }
  });

  it('② 卦名链路正确（丁酉→坎606 / 甲午→大有103 / 辛卯→离303）', () => {
    const res = calcDayunDecadeClauses(prev, 'male');
    const byDayun = Object.fromEntries(res.map((r) => [r.dayun, r]));
    expect(byDayun['丁酉'].guaName).toBe('坎');
    expect(byDayun['甲午'].guaName).toBe('大有');
    expect(byDayun['辛卯'].guaName).toBe('离');
    expect(byDayun['丙申'].guaName).toBe('屯');
  });

  it('③ 女命走女命栏（丁酉 星×石→损 207，10020+207=10227）', () => {
    const res = calcDayunDecadeClauses(prev, 'female');
    const dy = res.find((r) => r.dayun === '丁酉')!;
    expect(dy.guaName).toBe('损');
    expect(dy.guaShu).toBe(207); // 损=艮上兑下：内兑2×100+外艮7
    expect(dy.clauseNo).toBe(10227);
  });
});
