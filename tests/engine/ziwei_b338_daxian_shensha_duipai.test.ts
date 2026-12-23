/**
 * B338 紫微对拍：大限排布方向矩阵 + 流年神煞（红鸾天喜/天马/华盖/丧门/太岁）
 *
 * 语料直锚（docs/gj/txt/）：
 * 1.《紫微斗数全书》卷一【安红鸾天喜诀第四十一】（ziwei_quanshu_anxing_jue.txt，B225 采集）：
 *    「卯上起子逆数之，数到当生太岁支，坐守此宫红鸾位，对宫天喜不差移」
 *    → 红鸾(年支) = (卯3 − 年支序) mod 12；天喜 = 红鸾对宫（+6）。
 * 2.《紫微斗数全书》卷一【安天马星诀第二十八】（同上）：
 *    「寅午戍人马居申，申子辰人马居寅，巳酉丑人马居亥，亥卯未人马居巳。」
 * 3.《紫微斗数全书》卷一【安十二宫太岁杀禄诀第三十四】（同上）：
 *    「要知不论男女命寻禄存星起，阳男阴女顺推轮，阴男阳女逆流行。」
 *    → 通行口径：大限排布与博士十二神同向（阳男阴女顺行、阴男阳女逆行），
 *    起限岁数=五行局数（水二/木三/金四/土五/火六），每限 10 年共 12 限。
 * 4.《紫微斗数全书》卷二【安流年岁前诸星诀】（ziwei_quanshu_anxing_jue.txt，B232 采集）：
 *    「太岁一年一替换，岁前首先是晦气，丧门贯索及官符…」→ 丧门=太岁前二辰。
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart, type ZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import { HONGLUAN_TABLE, TIANMA_TABLE } from "../../src/engine/ziwei/ziwei_stars";
import { generateEnhancedDayunReports } from "../../src/engine/ziwei/ziwei_dayun_enhanced";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function buildChart(yearGan: string, yearZhi: string, gender: "male" | "female"): ZiweiChart {
  // 农历月日任意固定值（大限/神煞只依年干支与性别）
  const lz: Record<string, [number, number]> = { "子": [1, 15], "丑": [2, 10], "寅": [3, 8], "卯": [4, 12], "辰": [5, 10], "巳": [6, 9], "午": [7, 15], "未": [8, 10], "申": [9, 12], "酉": [10, 10], "戌": [11, 12], "亥": [12, 10] };
  const [m, d] = lz[yearZhi];
  return calculateZiweiChart({
    lunarYear: ({ "甲": 1984, "乙": 1985, "丙": 1986, "丁": 1987, "戊": 1988, "己": 1989, "庚": 1990, "辛": 1991, "壬": 1992, "癸": 1993 } as Record<string, number>)[yearGan],
    lunarMonth: m, lunarDay: d, hour: 6, yearGan, yearZhi, gender,
  });
}

describe("B338 红鸾天喜表对拍（安红鸾天喜诀第四十一）", () => {
  it("「卯上起子逆数之」：红鸾=(卯−年支)mod12，12 支全表", () => {
    // HONGLUAN_TABLE 现表：[3,2,1,0,11,10,9,8,7,6,5,4]
    for (let z = 0; z < 12; z++) {
      const expected = ((3 - z) % 12 + 12) % 12; // 卯(3)起子年逆行
      expect(HONGLUAN_TABLE[z]).toBe(expected);
    }
    // 抽样字面核对：子年卯、午年酉、酉年午
    expect(HONGLUAN_TABLE[0]).toBe(3);  // 子→卯
    expect(HONGLUAN_TABLE[6]).toBe(9);  // 午→酉
    expect(HONGLUAN_TABLE[9]).toBe(6);  // 酉→午
  });

  it("「对宫天喜不差移」：天喜=红鸾+6（经 EnhancedDayunReports 流年验证）", () => {
    const chart = buildChart("甲", "子", "male");
    const reports = generateEnhancedDayunReports(chart);
    for (const rep of reports) {
      for (const d of rep.liunianDetails) {
        const shensha = (d as { yearShensha?: { name: string; palace: string }[] }).yearShensha ?? [];
        const hl = shensha.find(s => s.name === "红鸾");
        const tx = shensha.find(s => s.name === "天喜");
        if (hl && tx) {
          // palace 形如 "官禄(子)"，取倒数第二字符为地支
          const extract = (p: string) => DIZHI.indexOf(p.slice(-2, -1));
          const hIdx = extract(hl.palace);
          const tIdx = extract(tx.palace);
          expect(hIdx).toBeGreaterThanOrEqual(0);
          expect((hIdx + 6) % 12).toBe(tIdx);
        }
      }
    }
  });
});

describe("B338 天马表对拍（安天马星诀第二十八）", () => {
  it("「寅午戍人马居申，申子辰人马居寅，巳酉丑人马居亥，亥卯未人马居巳」", () => {
    expect(TIANMA_TABLE[2 % 4]).toBe(8); // 寅午戌→申
    expect(TIANMA_TABLE[6 % 4]).toBe(8); // 午→申
    expect(TIANMA_TABLE[10 % 4]).toBe(8); // 戌→申
    expect(TIANMA_TABLE[0 % 4]).toBe(2); // 申子辰→寅
    expect(TIANMA_TABLE[4 % 4]).toBe(2); // 辰→寅
    expect(TIANMA_TABLE[8 % 4]).toBe(2); // 申→寅
    expect(TIANMA_TABLE[5 % 4]).toBe(11); // 巳酉丑→亥
    expect(TIANMA_TABLE[9 % 4]).toBe(11); // 酉→亥
    expect(TIANMA_TABLE[1 % 4]).toBe(11); // 丑→亥
    expect(TIANMA_TABLE[11 % 4]).toBe(5); // 亥卯未→巳
    expect(TIANMA_TABLE[3 % 4]).toBe(5); // 卯→巳
    expect(TIANMA_TABLE[7 % 4]).toBe(5); // 未→巳
  });
});

describe("B338 大限排布对拍（阳男阴女顺推轮，阴男阳女逆流行）", () => {
  it("甲子男（金四局）：起限4岁、顺行申→酉→戌→亥，12限连续每限10年", () => {
    const chart = buildChart("甲", "子", "male");
    const c = chart as ZiweiChart & { wuxingJu: number; mingGong: number };
    expect(c.wuxingJu).toBe(4);
    const mg = c.mingGong;
    expect(c.daxian[0].startAge).toBe(4);
    expect(c.daxian[0].palace).toBe(mg);
    expect(c.daxian[1].palace).toBe((mg + 1) % 12);
    expect(c.daxian[2].palace).toBe((mg + 2) % 12);
    expect(c.daxian[11].palace).toBe((mg + 11) % 12);
    // 12 限连续：startAge = 4 + i*10，endAge = start+9
    for (let i = 0; i < 12; i++) {
      expect(c.daxian[i].startAge).toBe(4 + i * 10);
      expect(c.daxian[i].endAge).toBe(4 + i * 10 + 9);
    }
  });

  it("丙辰女（阳干女命=逆行）：起限岁=五行局数、命宫→前一宫→再前一宫", () => {
    const chart = buildChart("丙", "辰", "female");
    const c = chart as ZiweiChart & { wuxingJu: number; mingGong: number };
    const mg = c.mingGong;
    expect(c.daxian[0].startAge).toBe(c.wuxingJu);
    expect(c.daxian[0].palace).toBe(mg);
    expect(c.daxian[1].palace).toBe((mg - 1 + 12) % 12);
    expect(c.daxian[2].palace).toBe((mg - 2 + 12) % 12);
    expect(c.daxian[11].palace).toBe((mg - 11 + 12) % 12);
  });

  it("乙丑男（阴男=逆行）与 甲子女（阳女=逆行）方向矩阵", () => {
    // 阴男（乙=阴干）逆行
    const yinMale = buildChart("乙", "丑", "male") as ZiweiChart & { mingGong: number };
    const mg1 = yinMale.mingGong;
    expect(yinMale.daxian[1].palace).toBe((mg1 - 1 + 12) % 12);
    // 阳女（甲=阳干）逆行
    const yangFemale = buildChart("甲", "子", "female") as ZiweiChart & { mingGong: number };
    const mg2 = yangFemale.mingGong;
    expect(yangFemale.daxian[1].palace).toBe((mg2 - 1 + 12) % 12);
    // 阴女（乙=阴干）顺行
    const yinFemale = buildChart("乙", "丑", "female") as ZiweiChart & { mingGong: number };
    const mg3 = yinFemale.mingGong;
    expect(yinFemale.daxian[1].palace).toBe((mg3 + 1) % 12);
  });
});

describe("B338 流年神煞对拍（经流年详批 yearShensha）", () => {
  it("卯年：红鸾子/天喜午/天马巳/华盖未/太岁卯/丧门巳", () => {
    const chart = buildChart("甲", "子", "male");
    const reports = generateEnhancedDayunReports(chart);
    let found = false;
    for (const rep of reports) {
      for (const d of rep.liunianDetails as unknown as Array<{ liunianZhi: string; yearShensha?: { name: string; palace: string }[] }>) {
        if (d.liunianZhi !== "卯" || !d.yearShensha) continue;
        found = true;
        const extract = (name: string) => {
          const s = d.yearShensha!.find(x => x.name === name);
          return s ? s.palace.slice(-2, -1) : "";
        };
        expect(extract("红鸾")).toBe("子");   // 卯年红鸾=(3-3)=0=子
        expect(extract("天喜")).toBe("午");   // 对宫
        expect(extract("天马")).toBe("巳");   // 亥卯未→巳
        expect(extract("华盖")).toBe("未");   // 亥卯未墓库未
        expect(extract("太岁")).toBe("卯");   // 岁支本宫
        expect(extract("丧门")).toBe("巳");   // 岁前二辰 卯+2=巳
      }
    }
    expect(found).toBe(true);
  });

  it("子年：红鸾卯/天喜酉/天马寅/华盖辰/丧门寅", () => {
    const chart = buildChart("甲", "子", "male");
    const reports = generateEnhancedDayunReports(chart);
    let found = false;
    for (const rep of reports) {
      for (const d of rep.liunianDetails as unknown as Array<{ liunianZhi: string; yearShensha?: { name: string; palace: string }[] }>) {
        if (d.liunianZhi !== "子" || !d.yearShensha) continue;
        found = true;
        const extract = (name: string) => {
          const s = d.yearShensha!.find(x => x.name === name);
          return s ? s.palace.slice(-2, -1) : "";
        };
        expect(extract("红鸾")).toBe("卯");
        expect(extract("天喜")).toBe("酉");
        expect(extract("天马")).toBe("寅");
        expect(extract("华盖")).toBe("辰");
        expect(extract("丧门")).toBe("寅");
      }
    }
    expect(found).toBe(true);
  });
});
