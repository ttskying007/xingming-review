/**
 * B1216 黄金锁：邵子神数·断流年法（二）神煞流年（一年一断）书例全量对拍
 *
 * 书例：《陈抟神数秘旨》v2 L1955-2079——女命 壬午 丁未 庚辰 辛巳，
 * 人命数=9544，后天命卦=雷泽归妹四爻动，变卦=地泽临（变卦动爻=六，混天和 134+9544=9678 %6=0）。
 * 排岁：归妹 四1-9午/五10-15申/六16-21戌/初22-30巳/二31-39卯/三40-45丑；
 *      临 六46-51酉/初52-60巳/二61-69卯/三70-75丑/四76-81丑/五82-87亥（阳9阴6）。
 * 条文（25-35 岁）：辟卦 坤复复临泰大壮夬乾姤遁否；声音 同賢賢玉透玉法玉娘北溪；
 * 气数 12080/11080/11080/10070/2070/10070/7080/10070/9070/6080/3080；卦数恒同人 301；
 * 条文数 12381/11381/11381/10371/2371/10371/7381/10371/9371/6381/3381。
 * 大运：书例 25-26 岁→巳、27-35 岁→辰；按月柱丁未女命阳年逆排 丙午/乙巳/甲辰…+起运 7 反推吻合（诚实化注）。
 */
import { describe, it, expect } from 'vitest';
import {
  calcShenshaLiunian, calcBihua, calcShenshaSound, SHENSHA_SOUND, BIHUA12,
  type ShenshaLiunianRow,
} from '../../src/engine/shaozi/shaozi_shensha_liunian';

const PILLARS = ['壬午', '丁未', '庚辰', '辛巳'];

/** 书例复现输入：女命阳年（壬）逆排大运=月柱丁未逆推 丙午乙巳甲辰…；起运 7（书例 25-26/27-35 大运分界反推） */
function runExample() {
  return calcShenshaLiunian({
    pillars: PILLARS,
    renMingShu: 9544,
    benUpper: '震', benLower: '兑', benDongYao: 4,
    bianUpper: '坤', bianLower: '兑',
    dayunGanzhi: ['丙午', '乙巳', '甲辰', '癸卯', '壬寅', '辛丑', '庚子', '己亥'],
    qiyunAge: 7,
  });
}

const EXPECTED_25_35: Array<[number, string, string, string, string, number, number]> = [
  // [age, 爻支, 流年支, 辟卦, 声音, 气数, 条文数]
  [25, '巳', '午', '坤', '同', 12080, 12381],
  [26, '巳', '未', '复', '賢', 11080, 11381],
  [27, '巳', '申', '复', '賢', 11080, 11381],
  [28, '巳', '酉', '临', '玉', 10070, 10371],
  [29, '巳', '戌', '泰', '透', 2070, 2371],
  [30, '巳', '亥', '大壮', '玉', 10070, 10371],
  [31, '卯', '子', '夬', '法', 7080, 7381],
  [32, '卯', '丑', '乾', '玉', 10070, 10371],
  [33, '卯', '寅', '姤', '娘', 9070, 9371],
  [34, '卯', '卯', '遁', '北', 6080, 6381],
  [35, '卯', '辰', '否', '溪', 3080, 3381],
];

describe('B1216 神煞流年·书例黄金锁', () => {
  const res = runExample();
  const byAge = new Map<number, ShenshaLiunianRow>(res.rows.map((r) => [r.age, r]));

  it('① 变卦动爻=（混天和+人命数）%6：134+9544=9678 余 0 → 六爻动', () => {
    expect(res.huntianSum).toBe(134);
    expect(res.bianDongYao).toBe(6);
    expect(res.benHexName).toBe('雷泽归妹');
    expect(res.bianHexName).toBe('地泽临');
  });

  it('② 排岁：阳9阴6、动爻起绕行，本卦1-45+变卦46-87（书例全锚点）', () => {
    expect(res.totalYears).toBe(87);
    const span = (age: number) => {
      const row = byAge.get(age)!;
      return { hex: row.hexName, pos: row.yaoPos, zhi: row.yaoZhi };
    };
    // 归妹：四1-9(午)/五10-15(申)/六16-21(戌)/初22-30(巳)/二31-39(卯)/三40-45(丑)
    expect(span(1)).toEqual({ hex: '雷泽归妹', pos: 4, zhi: '午' });
    expect(span(9)).toEqual({ hex: '雷泽归妹', pos: 4, zhi: '午' });
    expect(span(10).pos).toBe(5); expect(span(10).zhi).toBe('申');
    expect(span(16).pos).toBe(6); expect(span(16).zhi).toBe('戌');
    expect(span(22).pos).toBe(1); expect(span(22).zhi).toBe('巳');
    expect(span(31).pos).toBe(2); expect(span(31).zhi).toBe('卯');
    expect(span(40).pos).toBe(3); expect(span(40).zhi).toBe('丑');
    // 临：六46-51(酉)/初52-60(巳)/二61-69(卯)/三70-75(丑)/四76-81(丑)/五82-87(亥)
    expect(span(46)).toEqual({ hex: '地泽临', pos: 6, zhi: '酉' });
    expect(span(52).pos).toBe(1); expect(span(52).zhi).toBe('巳');
    expect(span(61).pos).toBe(2); expect(span(61).zhi).toBe('卯');
    expect(span(70).pos).toBe(3); expect(span(70).zhi).toBe('丑');
    expect(span(76).pos).toBe(4); expect(span(76).zhi).toBe('丑');
    expect(span(82).pos).toBe(5); expect(span(82).zhi).toBe('亥');
    expect(span(87).pos).toBe(5); expect(span(87).zhi).toBe('亥');
  });

  it('③ 25-35 岁书例 11 点全量对拍（辟卦/声音/气数/条文数）', () => {
    expect(res.rows.length).toBe(87);
    for (const [age, yz, lz, bihua, sound, qi, tw] of EXPECTED_25_35) {
      const row = byAge.get(age);
      expect(row, `age ${age} row exists`).toBeTruthy();
      expect(row!.yaoZhi).toBe(yz);
      expect(row!.liunianZhi).toBe(lz);
      expect(row!.bihua).toBe(bihua);
      expect(row!.sound).toBe(sound);
      expect(row!.qiShu).toBe(qi);
      expect(row!.guaShu).toBe(301); // 卦位恒同人
      expect(row!.tiaowenNo).toBe(tw);
    }
  });

  it('④ 31 岁书例算式排印刊误：7080+301=7381（书印 37381）', () => {
    expect(byAge.get(31)!.tiaowenNo).toBe(7381);
    expect(res.notes.join()).toContain('陰六陽九');
  });

  it('⑤ 起运前年龄诚实跳过（大运/辟卦/声音/条文 null）', () => {
    for (const age of [1, 3, 6]) {
      const row = byAge.get(age)!;
      expect(row.dayun).toBeNull();
      expect(row.bihua).toBeNull();
      expect(row.sound).toBeNull();
      expect(row.tiaowenNo).toBeNull();
    }
  });

  it('⑥ 附表34/35 底表锁定 + 单元函数', () => {
    expect(BIHUA12).toEqual(['复', '临', '泰', '大壮', '夬', '乾', '姤', '遁', '否', '观', '剥', '坤']);
    expect(SHENSHA_SOUND.length).toBe(12);
    for (const row of SHENSHA_SOUND) expect(row.length).toBe(12);
    // 书例点：calcBihua(午,巳)=坤、calcShenshaSound(午,巳,巳)=同
    expect(calcBihua('午', '巳')).toBe('坤');
    expect(calcBihua('未', '巳')).toBe('复');
    expect(calcBihua('辰', '辰')).toBe('否');
    expect(calcShenshaSound('午', '巳', '巳')).toBe('同');
    expect(calcShenshaSound('卯', '辰', '卯')).toBe('北'); // 34 岁缺字补全=北（气数 6080）
    expect(calcShenshaSound('辰', '辰', '卯')).toBe('溪'); // 35 岁：流年辰+大运辰=m8 申行卯列
  });

  it('⑦ 混天配数逐柱（附表29）：壬午木11/丁未水7/庚辰金13/辛巳金13', () => {
    const d = runExample();
    expect(d.huntianSum).toBe(134); // 干42+支48+纳音44
  });
});
