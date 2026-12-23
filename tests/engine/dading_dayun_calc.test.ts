/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数「干支五年分断大运法」+ 流年卦法 黄金用例
 * —— 逐条移植自交付包 DAYUN_CALC.js 锚点验证（test_dayun.js）。
 *
 * 书例：男命 辛卯 戊戌 丁亥 己酉
 *   天命=11522  地命=8552  人命=3744
 *   大运卦 = 雷火丰（上震下离），动爻 3
 *   大运 16 字条文 15/16 精确命中（庚运存疑，书 p9 刊误已标注）
 *   流年卦 = 火水未济（余 64），动爻 6
 *
 * 任何表数据转录错误或算法偏差都会导致此测试失败。
 */

import { describe, it, expect } from "vitest";
import {
  dayunGua, dayunSeq, dayunChain, dayunPairByAge,
  liunianBase, liunianChain,
} from "../../src/engine/dading/dayun_calc.ts";

const PILLARS = ["辛卯", "戊戌", "丁亥", "己酉"] as const;
const TIAN_MING = 11522;
const DI_MING = 8552;
const REN_MING = 3744;

describe("大运卦 dayunGua", () => {
  const r = dayunGua(PILLARS, TIAN_MING, DI_MING, REN_MING);

  it("四柱配数：元=924 会=16 运=414 世=19", () => {
    expect(r.yuan).toBe(924);  // 210+252+252+210
    expect(r.hui).toBe(16);     // 3+2+6+5
    expect(r.yun).toBe(414);   // 88+88+133+105
    expect(r.shi).toBe(19);     // 4+5+4+6
  });

  it("上下卦数：upSum=12860→4→震，dnSum=8587→3→离", () => {
    expect(r.upSum).toBe(12860);
    expect(r.dnSum).toBe(8587);
    expect(r.upN).toBe(4);
    expect(r.dnN).toBe(3);
    expect(r.up).toBe("震");
    expect(r.dn).toBe("离");
  });

  it("大运卦名=雷火丰，动爻=3", () => {
    expect(r.name).toBe("雷火丰");
    expect(r.dong).toBe(3);  // (4+5+3744)%6 = 3753%6 = 3
  });
});

describe("大运干支 8 步 dayunSeq", () => {
  const r = dayunSeq(PILLARS, "男");

  it("阴年男命逆行 forward=false", () => {
    expect(r.forward).toBe(false);
  });

  it("8 步干支序列（自月柱戊戌逆推）", () => {
    expect(r.seq).toEqual([
      "丁酉", "丙申", "乙未", "甲午",
      "癸巳", "壬辰", "辛卯", "庚寅",
    ]);
  });
});

describe("完整大运链 dayunChain", () => {
  const r = dayunChain(PILLARS, "男", TIAN_MING, DI_MING, REN_MING);

  it("三卦：雷火丰 → 震为雷 → 地雷复", () => {
    expect(r.hexes).toHaveLength(3);
    expect(r.hexes[0].name).toBe("雷火丰");
    expect(r.hexes[1].name).toBe("震为雷");
    expect(r.hexes[2].name).toBe("地雷复");
  });

  it("动爻递增：3 → 4 → 5", () => {
    expect(r.dongs).toEqual([3, 4, 5]);
  });

  it("16 字大运条文锚点（15/16 精确命中）", () => {
    expect(r.items).toHaveLength(16);
    // 锚点验证（test_dayun.js）：
    // 丁4175 酉10181 丙3171 申9181 乙2175 未8181
    // 甲1171 午7181 癸10171 巳6181 壬9175 辰5181
    // 辛8171 卯4185 [庚7175] 寅3181
    const expected = [
      4175, 10181, 3171, 9181, 2175, 8181,
      1171, 7181, 10171, 6181, 9175, 5181,
      8171, 4185, 7175, 3181,
    ];
    for (let k = 0; k < 16; k++) {
      expect(r.items[k].tiaowen).toBe(expected[k]);
    }
  });

  it("16 字字符序列与干/支交替", () => {
    const chars = r.items.map((it) => it.char);
    expect(chars).toEqual([
      "丁", "酉", "丙", "申", "乙", "未", "甲", "午",
      "癸", "巳", "壬", "辰", "辛", "卯", "庚", "寅",
    ]);
    for (let k = 0; k < 16; k++) {
      expect(r.items[k].isGan).toBe(k % 2 === 0);
    }
  });

  it("庚运(第15字)存疑标注：算得7175(小畜) vs 书印7171(乾)", () => {
    // 书 p9 丙运自相矛盾，庚运书印 7070+101=7171(乾)，
    // 本链算得 7070+105=7175(小畜)，如实标注存疑
    const geng = r.items[14];
    expect(geng.char).toBe("庚");
    expect(geng.guaPos).toBe("小畜");
    expect(geng.guaShu).toBe(105);
    expect(geng.qiShu).toBe(7070);
    expect(geng.tiaowen).toBe(7175);
  });

  it("大运干支每两字一组对应 8 步大运", () => {
    for (let k = 0; k < 16; k++) {
      expect(r.items[k].dayunGz).toBe(r.seq[Math.floor(k / 2)]);
    }
  });
});

describe("按虚岁取大运条文对 dayunPairByAge", () => {
  const chain = dayunChain(PILLARS, "男", TIAN_MING, DI_MING, REN_MING);

  it("起运岁=3，age=13→idx=1(丙申段)", () => {
    const p = dayunPairByAge(chain, 13, 3);
    expect(p.idx).toBe(1);
    expect(p.dayunGz).toBe("丙申");
    expect(p.ganTW).toBe(3171);
    expect(p.zhiTW).toBe(9181);
  });

  it("age=3→idx=0(丁酉段)", () => {
    const p = dayunPairByAge(chain, 3, 3);
    expect(p.idx).toBe(0);
    expect(p.dayunGz).toBe("丁酉");
    expect(p.ganTW).toBe(4175);
    expect(p.zhiTW).toBe(10181);
  });

  it("age=73→idx=7(庚寅段)", () => {
    const p = dayunPairByAge(chain, 73, 3);
    expect(p.idx).toBe(7);
    expect(p.dayunGz).toBe("庚寅");
    expect(p.ganTW).toBe(7175);
    expect(p.zhiTW).toBe(3181);
  });

  it("越界夹取：age<3→idx=0, age>73→idx=7", () => {
    expect(dayunPairByAge(chain, 1, 3).idx).toBe(0);
    expect(dayunPairByAge(chain, 99, 3).idx).toBe(7);
  });
});

describe("流年卦法 liunianBase", () => {
  const r = liunianBase(PILLARS);

  it("四柱明细：每柱含干/支/纳音三数", () => {
    expect(r.items).toHaveLength(4);
    // 辛卯：金13 + 木11 + 木11 = 35
    expect(r.items[0]).toMatchObject({ gz: "辛卯", ganShu: 13, zhiShu: 11, naShu: 11 });
    // 戊戌：土15 + 土15 + 木11 = 41
    expect(r.items[1]).toMatchObject({ gz: "戊戌", ganShu: 15, zhiShu: 15, naShu: 11 });
    // 丁亥：火9 + 水7 + 土15 = 31
    expect(r.items[2]).toMatchObject({ gz: "丁亥", ganShu: 9, zhiShu: 7, naShu: 15 });
    // 己酉：土15 + 金13 + 土15 = 43
    expect(r.items[3]).toMatchObject({ gz: "己酉", ganShu: 15, zhiShu: 13, naShu: 15 });
  });

  it("配数和=150（从附表29+正五行+纳音之原理值）", () => {
    // 书例自印明细148、总和138，三者互不一致，本实现从原理值150
    expect(r.sum).toBe(150);
  });
});

describe("流年卦法 liunianChain", () => {
  const r = liunianChain(PILLARS, TIAN_MING, DI_MING, REN_MING);

  it("流年卦余数=64→火水未济，动爻=6", () => {
    // (150+11522+8552)%64 = 20224%64 = 0→64
    expect(r.yuGua).toBe(64);
    expect(r.guaName).toBe("未济");
    // (150+3744)%6 = 3894%6 = 0→6
    expect(r.dong).toBe(6);
  });

  it("6 卦连环变卦", () => {
    expect(r.hexes).toHaveLength(6);
    // 首卦=火水未济（上离下坎）
    expect(r.hexes[0].name).toBe("火水未济");
    expect(r.hexes[0].dong).toBe(6);
    // 动爻递增：6→1→2→3→4→5
    expect(r.hexes.map((h) => h.dong)).toEqual([6, 1, 2, 3, 4, 5]);
  });

  it("36 段岁段覆盖 13-84 岁", () => {
    expect(r.rows).toHaveLength(36);
    expect(r.rows[0].ageStart).toBe(13);
    expect(r.rows[35].ageStart).toBe(83);
    // 每段 2 岁
    for (let i = 0; i < 35; i++) {
      expect(r.rows[i + 1].ageStart - r.rows[i].ageStart).toBe(2);
    }
  });

  it("首段：13-14岁，火水未济，六爻动", () => {
    expect(r.rows[0].ageStart).toBe(13);
    expect(r.rows[0].hexName).toBe("火水未济");
    expect(r.rows[0].hexIdx).toBe(0);
    expect(r.rows[0].isDong).toBe(true);
    // line = (6-1+0)%6+1 = 6
    expect(r.rows[0].line).toBe(6);
  });

  it("每卦 6 爻，第一爻为动爻(isDong=true)", () => {
    for (let j = 0; j < 6; j++) {
      const base = j * 6;
      expect(r.rows[base].isDong).toBe(true);
      expect(r.rows[base].hexIdx).toBe(j);
      // 每卦内 ageStart 递增 2
      expect(r.rows[base].ageStart).toBe(13 + j * 12);
    }
  });

  it("sumGua 与 sumDong", () => {
    expect(r.sumGua).toBe(150 + TIAN_MING + DI_MING);
    expect(r.sumDong).toBe(150 + REN_MING);
  });
});
