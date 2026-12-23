/**
 * 紫微岁前十二神对拍测试（B232）
 *
 * 权威基准（《全书》卷二流年神煞诀，docs/gj/txt/ziwei_quanshu_anxing_jue.txt 尾部补库段）：
 *  ① 安流年岁前诸星诀：「太岁一年一替换，岁前首先是晦气，丧门贯索及官符，
 *     小耗大耗龙德继，白虎天德连吊客，病符居后须当记」（清云居转录+iztro v2.6.1 源注互证）
 *  ② 安丧门白虎吊客官府四飞星诀：「流年太岁前二位是丧门，后二位是吊客，
 *     丧门对照安白虎，吊客对照安官府」（维基文库《紫微斗數全書/卷二》）
 *  ③ 安天德月德解神诀：「天德星从酉上起子，顺数至流年太岁上是也」→ 天德位=年支+9，
 *     与①序列天德位（岁建+9）、iztro suiqian12 天德位同构互证
 * 勘误留痕：旧 SUIQIAN_STARS（太岁太阳丧门太阴官符死符岁破龙德白虎福德天狗吊客）系
 * 八字流年十二神煞混植，天狗@+10 与②吊客位及果老注「吊客即天狗」相悖，B232 已废。
 * 注：小耗/大耗/病符 与博士十二神同名，placeStar 按宫去重——同名星若落同宫仅存一份，
 *     故此三星断言用「落宫集合含预期宫」而非唯一落宫。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  SUIQIAN_STARS, TIANDE_TABLE,
} from "../../src/engine/ziwei/ziwei_misc_stars.ts";
import { calculateZiweiChart, type ZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const palacesWith = (chart: ZiweiChart, star: string): number[] => {
  const out: number[] = [];
  chart.palaces.forEach((p, i) => {
    if (p.miscStars.includes(star) || p.auxStars.includes(star)) out.push(i);
  });
  return out;
};

describe("B232 岁前十二神语料锚点（《全书》卷二）", () => {
  it("岁前诀/四飞星诀/天德月德解神诀原文在语料库", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_anxing_jue.txt", "utf-8");
    expect(corpus).toContain("安流年岁前诸星诀");
    expect(corpus).toContain("太岁一年一替换，岁前首先是晦气，丧门贯索及官符，小耗大耗龙德继");
    expect(corpus).toContain("白虎天德连吊客，病符居后须当记");
    expect(corpus).toContain("安丧门白虎吊客官府四飞星诀");
    expect(corpus).toContain("流年太岁前二位是丧门，后二位是吊客，丧门对照安白虎，吊客对照安官府");
    expect(corpus).toContain("安天德月德解神诀");
    expect(corpus).toContain("天德星从酉上起子，顺数至流年太岁上是也");
  });
});

describe("B232 岁前十二神序列锁（通行《全书》口径）", () => {
  it("SUIQIAN_STARS 逐字等于岁建/晦气/丧门/贯索/官符/小耗/大耗/龙德/白虎/天德/吊客/病符", () => {
    expect(SUIQIAN_STARS).toEqual([
      "岁建", "晦气", "丧门", "贯索", "官符", "小耗",
      "大耗", "龙德", "白虎", "天德", "吊客", "病符",
    ]);
  });

  it("四飞星诀自洽：丧门+2、官符+4、白虎+8（丧门对照）、吊客+10（岁建后二位）", () => {
    // 序列位置即相对岁建的支数偏移（岁建@0 顺行）
    const expectAt = (name: string, off: number) =>
      expect(SUIQIAN_STARS.indexOf(name), `${name} 应在岁建+${off}`).toBe(off);
    expectAt("丧门", 2);
    expectAt("官符", 4);
    expectAt("白虎", 8);
    expectAt("吊客", 10);
    // 对照关系：白虎=丧门对宫（+6）、官符=吊客对宫
    expect((2 + 6) % 12).toBe(8);
    expect((10 + 6) % 12).toBe((4 + 12) % 12);
  });

  it("天德位与安天德诀同构：TIANDE_TABLE[z]=(z+9)%12（酉起子顺数至生年支）", () => {
    for (let z = 0; z < 12; z++) {
      expect(TIANDE_TABLE[z], `${DIZHI[z]}年天德应在${DIZHI[(z + 9) % 12]}`).toBe((z + 9) % 12);
    }
  });

  it("天德合=天德六合（B233 勘误：partner(z+9)=(4−z)%12，随 B232 顺行天德同步）", () => {
    // 手工逐支核验六合对：子丑/寅亥/卯戌/辰酉/巳申/午未
    // 子年天德酉合辰(4)、丑年戌合卯(3)、寅年亥合寅(2)、卯年子合丑(1)、辰年丑合子(0)、
    // 巳年寅合亥(11)、午年卯合戌(10)、未年辰合酉(9)、申年巳合申(8)、酉年午合未(7)、
    // 戌年未合午(6)、亥年申合巳(5)
    const LIUHE = (x: number) => (1 - x + 12) % 12;
    for (let z = 0; z < 12; z++) {
      const tiande = TIANDE_TABLE[z];
      const expected = LIUHE(tiande);
      const chart = calculateZiweiChart({
        lunarYear: 1984 + z, lunarMonth: 6, lunarDay: 15, hour: 5,
        yearGan: "甲", yearZhi: DIZHI[z], gender: "male",
      });
      const he = palacesWith(chart, "天德合");
      expect(he, `${DIZHI[z]}年天德@${DIZHI[tiande]}，天德合应在${DIZHI[expected]}`).toEqual([expected]);
    }
  });
});

describe("B232 盘上全对拍（岁建起生年支顺行）", () => {
  // 覆盖 12 支方向敏感支（卯/戌等使新旧 TIANDE 方向可判）+ e2e 案例支（子/未）
  const YEARS: Array<{ y: number; m: number; d: number; gan: string; zhi: string }> = [
    { y: 1984, m: 6, d: 15, gan: "甲", zhi: "子" },
    { y: 1986, m: 8, d: 10, gan: "丙", zhi: "寅" },
    { y: 1987, m: 9, d: 25, gan: "丁", zhi: "卯" },   // 天德方向锁：旧表巳/新表子
    { y: 1989, m: 1, d: 8, gan: "己", zhi: "巳" },
    { y: 1990, m: 8, d: 10, gan: "庚", zhi: "午" },
    { y: 1991, m: 7, d: 19, gan: "辛", zhi: "未" },
    { y: 1994, m: 4, d: 12, gan: "甲", zhi: "戌" },
    { y: 1999, m: 5, d: 6, gan: "己", zhi: "卯" },    // 天德方向锁（卯支第二例）
  ];

  for (const { y, m, d, gan, zhi } of YEARS) {
    const z = DIZHI.indexOf(zhi);
    // 唯一落宫星（博士系无同名、天德与 TIANDE_TABLE 修正后同宫）
    const UNIQUE = ["岁建", "晦气", "丧门", "贯索", "官符", "龙德", "白虎", "天德", "吊客"] as const;
    // 与博士十二神同名（小耗/大耗/病符）：断言落宫集合含预期宫（去重兼容）
    const SHARED = ["小耗", "大耗", "病符"] as const;

    it(`${y} ${gan}${zhi}命：岁建@${zhi}、晦气@+1、丧门@+2、官符@+4、白虎@+8、天德@+9、吊客@+10 等`, () => {
      const chart = calculateZiweiChart({
        lunarYear: y, lunarMonth: m, lunarDay: d, hour: 5,
        yearGan: gan, yearZhi: zhi, gender: "male",
      });
      for (let i = 0; i < SUIQIAN_STARS.length; i++) {
        const star = SUIQIAN_STARS[i];
        const expected = (z + i) % 12;
        if ((UNIQUE as readonly string[]).includes(star)) {
          const got = palacesWith(chart, star);
          expect(got, `${star} 应唯一落${DIZHI[expected]}宫`).toEqual([expected]);
        } else {
          const got = palacesWith(chart, star);
          expect(got, `${star} 应落${DIZHI[expected]}宫（或与博士同名星同宫去重）`).toContain(expected);
        }
      }
      // 四飞星诀盘上复核：白虎=丧门对宫、吊客=官符对宫
      const sangmen = palacesWith(chart, "丧门");
      const baihu = palacesWith(chart, "白虎");
      expect(baihu).toContain((sangmen[0] + 6) % 12);
      const diaoke = palacesWith(chart, "吊客");
      const guanfu = palacesWith(chart, "官符");
      expect(diaoke).toContain((guanfu[0] + 6) % 12);
    });
  }

  it("月德/月德合=B234 裁决（安天德月德解神诀：月德从子上起子顺数至太岁=年支本宫；合=六合 partner(z)=(1−z)%12）", () => {
    // 三独立转录源（维基文库卷二/古文岛第四十四/识典古籍 SDZJ0170）一致；
    // iztro 巳起 z+5 系中州派现代变体、旧引擎三合局表无古籍锚，均不采；
    // 语料锚点锁在语料 describe，此处锁实现
    for (let z = 0; z < 12; z++) {
      const chart = calculateZiweiChart({
        lunarYear: 1984 + z, lunarMonth: 6, lunarDay: 15, hour: 5,
        yearGan: "甲", yearZhi: DIZHI[z], gender: "male",
      });
      const yd = palacesWith(chart, "月德");
      const ydh = palacesWith(chart, "月德合");
      expect(yd, `${DIZHI[z]}年月德应在年支本宫${DIZHI[z]}`).toEqual([z]);
      expect(ydh, `${DIZHI[z]}年月德合应在${DIZHI[(1 - z + 12) % 12]}`).toEqual([(1 - z + 12) % 12]);
    }
  });

  it("解神/年解 B235 裁决（解神=协纪月系两月一位；年解=全书卷二诀戌起子逆数至生年支）", () => {
    // 解神：协纪辨方书·歷例「正二月申三四月戌五六月子七八月寅九十月辰十一十二月午」
    // （xieli_bianfang L819 语料锚）+ iztro getMonthlyStarIndex 同式；旧「申起逐月顺行」无锚废置
    const PAIR = [8, 10, 0, 2, 4, 6];
    for (let m = 1; m <= 12; m++) {
      const chart = calculateZiweiChart({
        lunarYear: 1984, lunarMonth: m, lunarDay: 15, hour: 5,
        yearGan: "甲", yearZhi: "子", gender: "male",
      });
      const exp = PAIR[Math.floor((m - 1) / 2)];
      const js = palacesWith(chart, "解神");
      expect(js, `农历${m}月 解神应在${DIZHI[exp]}`).toEqual([exp]);
    }
    // 年解：《全书》卷二安天德月德解神诀「解神从戌上起子，逆数至当生年太岁上是也」
    // =(10−z)%12（iztro getNianjieIndex 同式）；旧「申起正月逆数」无锚废置
    for (let z = 0; z < 12; z++) {
      const chart = calculateZiweiChart({
        lunarYear: 1984 + z, lunarMonth: 6, lunarDay: 15, hour: 5,
        yearGan: "甲", yearZhi: DIZHI[z], gender: "male",
      });
      const exp = (10 - z + 12) % 12;
      const nj = palacesWith(chart, "年解");
      expect(nj, `${DIZHI[z]}年 年解应在${DIZHI[exp]}`).toEqual([exp]);
    }
  });

  it("天巫/天月/阴煞=B236 裁决（月系三表 12 月全对拍，双源：laiboyee 安星诀+iztro 同式）", () => {
    // 天巫诀「正五九月在巳，二六十月在申，三七十一在寅，四八十二在亥」——旧年支三合局系类比无锚废置
    // 天月诀「一犬二蛇三在龙，四虎五羊六兔宫，七猪八羊九在虎，十马冬犬腊寅中」——旧戌起顺行仅正月同
    // 阴煞诀「正七月在寅，二八月在子，三九月在戌，四十月在申，五十一在午，六十二在辰」——引擎原缺星补建
    const TW = [5, 8, 2, 11, 5, 8, 2, 11, 5, 8, 2, 11];
    const TY = [10, 5, 4, 2, 7, 3, 11, 7, 2, 6, 10, 2];
    const YS = [2, 0, 10, 8, 6, 4, 2, 0, 10, 8, 6, 4];
    for (let m = 1; m <= 12; m++) {
      const chart = calculateZiweiChart({
        lunarYear: 1984, lunarMonth: m, lunarDay: 15, hour: 5,
        yearGan: "甲", yearZhi: "子", gender: "male",
      });
      expect(palacesWith(chart, "天巫"), `月${m} 天巫应在${DIZHI[TW[m - 1]]}`).toEqual([TW[m - 1]]);
      expect(palacesWith(chart, "天月"), `月${m} 天月应在${DIZHI[TY[m - 1]]}`).toEqual([TY[m - 1]]);
      expect(palacesWith(chart, "阴煞"), `月${m} 阴煞应在${DIZHI[YS[m - 1]]}`).toEqual([YS[m - 1]]);
    }
  });

  it("天德方向锁（丁卯 1987）：天德@子宫（新表 z+9），旧逆表为巳宫——防回归", () => {
    const chart = calculateZiweiChart({
      lunarYear: 1987, lunarMonth: 9, lunarDay: 25, hour: 5,
      yearGan: "丁", yearZhi: "卯", gender: "male",
    });
    expect(palacesWith(chart, "天德")).toEqual([0]); // 子宫
  });

  it("旧序列八曜已绝迹（太阳/太阴/死符/岁破/福德/天狗不入杂曜，太岁改名岁建）", () => {
    const chart = calculateZiweiChart({
      lunarYear: 1991, lunarMonth: 7, lunarDay: 19, hour: 5,
      yearGan: "辛", yearZhi: "未", gender: "male",
    });
    const allMisc = chart.palaces.flatMap((p) => p.miscStars);
    for (const stale of ["太岁", "死符", "岁破", "天狗", "福德"]) {
      expect(allMisc, `旧岁前星「${stale}」不应再出现`).not.toContain(stale);
    }
    // 太阳/太阴仅可以主星身份出现（mainStars），杂曜中不得再有
    for (const p of chart.palaces) {
      if (p.miscStars.includes("太阳") || p.miscStars.includes("太阴")) {
        throw new Error("太阳/太阴不得以杂曜身份出现（B232 后岁前序列无此二星）");
      }
    }
  });
});
