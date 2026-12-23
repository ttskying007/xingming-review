/**
 * B310 七政流年神煞表对拍（qizheng_liunian_helpers）
 *
 * 审计发现三处神煞表与权威语料相悖，本轮修复并落档：
 *
 * 1. 桃花（咸池）：原表 巳酉丑→丑、亥卯未→未（误取三合墓库）。
 *    权威：《三命通会》卷三「淮南子曰日出扶桑入于咸池故五行沐浴之地名咸池……
 *    寅午戌卯、巳酉丑午、申子辰酉、亥卯未子，即长生第二位沐浴之宫是也」。
 *    互证：八字 shensha_calc.ts taohua 表（巳酉丑→午、亥卯未→子）。
 *
 * 2. 文昌：原表 戊亥、己子、庚寅、辛卯、壬辰、癸亥（注释口诀与实现均无据，
 *    且连注释自称的食神禄地法都推导不出）。
 *    权威：《张果星宗》卷二文昌篇「文昌者，乃天干生地支所藏之人元也。甲生丙在巳，
 *    乙生丁在午，丙生戊、戊生庚在申，丁生己、己生辛在酉，庚生壬在亥，壬生甲在寅，
 *    癸生乙在卯，独辛不以生而以戌为文昌，戌在辛之方位，以其有从魁、河魁夹之也」；
 *    同卷十干文昌序列「巳午申酉申酉亥戌寅卯」互证（辛戌为果老正文特例，
 *    与子平通用表辛子异，七政体系从果老正文）。
 *
 * 3. 天姚：原表从丑起正月逆行。
 *    权威：《紫微斗数全书》卷一安星诀「天姚星从丑上起正月顺至本生月即安之」；
 *    道藏本《紫微斗数》「天姚在丑顺行，天刑在酉顺行」同证。
 *
 * 其余表（红鸾、天喜对冲、孤辰寡宿、驿马、劫煞、天乙、天刑）经对拍无误，
 * 亦纳入全表回归防漂移。
 */
import { describe, expect, it } from "vitest";
import {
  getGuchenGuasu,
  getJieshaBranch,
  getTaohuaBranch,
  getTianyiNobles,
  getTianxingTianyao,
  getWenchangBranch,
  getYimaBranch,
  HONGLUAN_TABLE,
} from "../../src/engine/qizheng/qizheng_liunian_helpers.ts";

const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B310 七政桃花（咸池）三命通会对拍", () => {
  it("沐浴宫全表：申子辰酉/寅午戌卯/巳酉丑午/亥卯未子", () => {
    const expectMap: Record<string, string> = {
      申: "酉", 子: "酉", 辰: "酉",
      寅: "卯", 午: "卯", 戌: "卯",
      巳: "午", 酉: "午", 丑: "午",
      亥: "子", 卯: "子", 未: "子",
    };
    for (const zhi of ZHI) {
      expect(getTaohuaBranch(zhi), `年支${zhi}`).toBe(expectMap[zhi]);
    }
  });

  it("修复前错值回归保护：巳酉丑不再取墓库丑、亥卯未不再取墓库未", () => {
    expect(getTaohuaBranch("巳")).not.toBe("丑");
    expect(getTaohuaBranch("亥")).not.toBe("未");
    // 与八字体系同源互证（shensha_calc taohua 表）
    expect(getTaohuaBranch("酉")).toBe("午");
    expect(getTaohuaBranch("卯")).toBe("子");
  });
});

describe("B310 七政文昌张果星宗对拍", () => {
  it("食神禄地十干全表（辛戌果老特例）", () => {
    const expectMap: Record<string, string> = {
      甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申",
      己: "酉", 庚: "亥", 辛: "戌", 壬: "寅", 癸: "卯",
    };
    for (const gan of Object.keys(expectMap)) {
      expect(getWenchangBranch(gan), `日干${gan}`).toBe(expectMap[gan]);
    }
  });

  it("张果星宗卷二文昌篇逐句锚定", () => {
    // 「甲生丙在巳，乙生丁在午」——甲食丙禄巳、乙食丁禄午
    expect(getWenchangBranch("甲")).toBe("巳");
    expect(getWenchangBranch("乙")).toBe("午");
    // 「丙生戊、戊生庚在申」——丙食戊禄申、戊食庚禄申（庚禄在申）
    expect(getWenchangBranch("丙")).toBe("申");
    expect(getWenchangBranch("戊")).toBe("申");
    // 「丁生己、己生辛在酉」
    expect(getWenchangBranch("丁")).toBe("酉");
    expect(getWenchangBranch("己")).toBe("酉");
    // 「庚生壬在亥」（壬禄在亥）、「壬生甲在寅」（甲禄在寅）、「癸生乙在卯」
    expect(getWenchangBranch("庚")).toBe("亥");
    expect(getWenchangBranch("壬")).toBe("寅");
    expect(getWenchangBranch("癸")).toBe("卯");
    // 「独辛不以生而以戌为文昌，戌在辛之方位，以其有从魁、河魁夹之也」
    expect(getWenchangBranch("辛")).toBe("戌");
  });
});

describe("B310 天刑天姚紫微全书安星诀对拍", () => {
  it("天刑酉起正月顺行、天姚丑起正月顺行（均顺行）", () => {
    // 正月（寅月）：天刑酉、天姚丑
    expect(getTianxingTianyao("寅")).toEqual({ tianxing: "酉", tianyao: "丑" });
    // 二月（卯月）：顺行一位——天刑戌、天姚寅（修复前天姚逆取子）
    expect(getTianxingTianyao("卯")).toEqual({ tianxing: "戌", tianyao: "寅" });
    // 八月（酉月）：天刑辰、天姚申
    expect(getTianxingTianyao("酉")).toEqual({ tianxing: "辰", tianyao: "申" });
    // 十二月（丑月，正月+11）：天刑申、天姚子
    expect(getTianxingTianyao("丑")).toEqual({ tianxing: "申", tianyao: "子" });
  });

  it("十二月全表顺行无逆例", () => {
    for (let i = 0; i < 12; i++) {
      const monthZhi = ZHI[(2 + i) % 12]; // 寅=正月
      const { tianxing, tianyao } = getTianxingTianyao(monthZhi);
      expect(tianxing, `正月+${i} 天刑`).toBe(ZHI[(9 + i) % 12]); // 酉=ZHI[9]
      expect(tianyao, `正月+${i} 天姚`).toBe(ZHI[(1 + i) % 12]); // 丑=ZHI[1]
    }
  });
});

describe("B310 其余神煞表全表回归（对拍无误，防漂移）", () => {
  it("红鸾：卯起子年逆行", () => {
    expect(HONGLUAN_TABLE["子"]).toBe("卯");
    expect(HONGLUAN_TABLE["丑"]).toBe("寅");
    expect(HONGLUAN_TABLE["卯"]).toBe("子");
    expect(HONGLUAN_TABLE["午"]).toBe("酉");
    expect(HONGLUAN_TABLE["亥"]).toBe("辰");
    // 天喜=红鸾对冲（由使用方 CLASH_MAP 派生，此处验表一致性）
    const clash: Record<string, string> = {
      子: "午", 丑: "未", 寅: "申", 卯: "酉", 辰: "戌", 巳: "亥",
      午: "子", 未: "丑", 申: "寅", 酉: "卯", 戌: "辰", 亥: "巳",
    };
    for (const zhi of ZHI) {
      expect(clash[HONGLUAN_TABLE[zhi]]).toBeDefined();
    }
  });

  it("孤辰寡宿：三合方前孤后寡", () => {
    expect(getGuchenGuasu("子")).toEqual({ guchen: "寅", guasu: "戌" });
    expect(getGuchenGuasu("丑")).toEqual({ guchen: "寅", guasu: "戌" });
    expect(getGuchenGuasu("卯")).toEqual({ guchen: "巳", guasu: "丑" });
    expect(getGuchenGuasu("午")).toEqual({ guchen: "申", guasu: "辰" });
    expect(getGuchenGuasu("酉")).toEqual({ guchen: "亥", guasu: "未" });
  });

  it("驿马/劫煞：三合局冲前一位/绝位", () => {
    expect(getYimaBranch("子")).toBe("寅");
    expect(getYimaBranch("午")).toBe("申");
    expect(getYimaBranch("酉")).toBe("亥");
    expect(getYimaBranch("卯")).toBe("巳");
    expect(getJieshaBranch("子")).toBe("巳");
    expect(getJieshaBranch("午")).toBe("亥");
    expect(getJieshaBranch("酉")).toBe("寅");
    expect(getJieshaBranch("卯")).toBe("申");
  });

  it("天乙贵人：甲戊庚牛羊，乙己鼠猴乡，丙丁猪鸡位，壬癸蛇兔藏，六辛逢马虎", () => {
    expect(getTianyiNobles("甲")).toEqual(["丑", "未"]);
    expect(getTianyiNobles("戊")).toEqual(["丑", "未"]);
    expect(getTianyiNobles("庚")).toEqual(["丑", "未"]);
    expect(getTianyiNobles("乙")).toEqual(["子", "申"]);
    expect(getTianyiNobles("己")).toEqual(["子", "申"]);
    expect(getTianyiNobles("丙")).toEqual(["亥", "酉"]);
    expect(getTianyiNobles("丁")).toEqual(["亥", "酉"]);
    expect(getTianyiNobles("壬")).toEqual(["巳", "卯"]);
    expect(getTianyiNobles("癸")).toEqual(["巳", "卯"]);
    expect(getTianyiNobles("辛")).toEqual(["午", "寅"]);
  });
});
