/**
 * 紫微十二宫布向 + 杂曜安星 对拍测试（B229）
 *
 * 权威基准：
 * 1. 《紫微斗数全书》安十二宫例第二十一：「男女俱从逆转切忌莫顺去，一命宫、二兄弟、
 *    三妻妾、四子女、五财帛、六疾厄、七迁移、八奴仆、九官禄、十田宅、十一福德、
 *    十二父母」——十二宫自命宫**逆转**布（兄弟=命宫-1，父母=命宫+1）。
 *    B229 修正：旧实现 PALACE_NAMES[mod(i-mingGong,12)] 为顺布（兄弟=命宫+1），
 *    与诀文明文相反，致全盘十二宫名错位（B114 审计误判「递减=逆布」系假阳性）。
 *    iztro PALACES 序（soul+1=父母 Palace→兄弟=soul-1）同证逆布。
 * 2. 安天伤天使诀第三十三：「天伤安在奴仆宫，天使安在疾厄宫」——
 *    天伤=奴仆=命宫+5，天使=疾厄=命宫+7（B229 修正：旧实现互换）。
 * 3. 安台辅封诰二星诀第三十九：「由寅起宫子顺数至本生时安之」——
 *    封诰=寅(2)起子时顺行（B229 修正：旧表辰起）；台辅=午(6)起子时顺行（通行本+iztro）。
 * 4. 安天刑天姚二星诀第三十五：天刑酉起正月顺行、天姚丑起正月顺行。
 * 5. 安天哭天虚二星诀第三十七：天哭午起子年逆行、天虚午起子年顺行（论生年支）。
 * 6. 安龙池凤阁二星诀第三十八：龙池辰起子年顺行、凤阁戌起子年逆行（论生年支）。
 * 7. 安三台八座二星诀第三十六：三台=左辅宫起初一日顺数至生日；八座=右弼宫起初一日
 *    逆数至生日（动态依赖左辅/右弼宫位，无静态表）。
 *
 * 交叉源：iztro v2.6.1（lib/data/stars.js、lib/star/location.js 等对拍，B225-B229 批次）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  TIANXING_TABLE, TIANYAO_TABLE, TIANKU_TABLE, TIANXU_TABLE,
  LONGCHI_TABLE, FENGGE_TABLE, TAIFU_TABLE, FENGGAO_TABLE,
} from "../../src/engine/ziwei/ziwei_misc_stars.ts";
import {
  calculateZiweiChart, type ZiweiBirthData, type ZiweiChart,
} from "../../src/engine/ziwei/ziwei_engine.ts";
import { solarToLunar } from "../../src/engine/date_selection_engine.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { getFlowMonthMingGong, getFlowPalaceIndex } from "../../src/engine/ziwei/ziwei_event_rules.ts";

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = "Asia/Shanghai";

function buildInput(dateStr: string, gender: "male" | "female" = "male"): ZiweiBirthData {
  const d = new Date(dateStr);
  const lunar = solarToLunar(d);
  const bazi = calculateBazi(dateStr, BEIJING_LNG, BEIJING_LAT, TZ, gender === "female" ? "女" : "男", false);
  const hourIdx = Math.floor(((d.getHours() + 1) % 24) / 2);
  return {
    lunarYear: lunar.year,
    lunarMonth: lunar.month,
    lunarDay: lunar.day,
    hour: hourIdx,
    yearGan: bazi.year.gan,
    yearZhi: bazi.year.zhi,
    gender,
  };
}

/** 逆转布宫名序（index k 的宫位于 命宫-1×k 支位） */
const REVERSE_PALACE_NAMES = [
  "命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄",
  "迁移", "交友", "官禄", "田宅", "福德", "父母",
];

function mod(n: number, m: number): number {
  return ((n % m) + m) % 12;
}

function mingPalace(chart: ZiweiChart) {
  const p = chart.palaces.find((x) => x.name === "命宫");
  if (!p) throw new Error("命宫缺失");
  return p;
}

describe("B229 十二宫逆转布（全书安十二宫例第二十一）", () => {
  it("古籍原文锚点：安十二宫例逆转明文在语料库", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_mingpan_jichu.txt", "utf-8");
    expect(corpus).toContain("男女俱从逆转切忌莫顺去");
    expect(corpus).toContain("二兄弟、三妻妾、四子女");
  });

  it("多盘：兄弟=命宫-1、父母=命宫+1，全十二宫按逆转布", () => {
    const cases = [
      "1984-06-15 12:00:00", // 案例 A
      "1990-08-10 12:00:00",
      "1975-03-22 06:00:00",
    ];
    for (const date of cases) {
      const chart = calculateZiweiChart(buildInput(date));
      const mingIdx = mod(chart.mingGong, 12);
      for (let k = 0; k < 12; k++) {
        const at = chart.palaces[mod(mingIdx - k, 12)];
        expect(at.name, `${date} 命宫-${k} 应为${REVERSE_PALACE_NAMES[k]}`).toBe(REVERSE_PALACE_NAMES[k]);
      }
      // 关键语义锚：顺行一支=父母（逆转布最末位），逆行一支=兄弟
      expect(chart.palaces[mod(mingIdx + 1, 12)].name).toBe("父母");
      expect(chart.palaces[mod(mingIdx - 1, 12)].name).toBe("兄弟");
    }
  });
});

describe("B229 天伤/天使（全书安天伤天使诀第三十三）", () => {
  it("古籍原文锚点：天伤在奴仆宫、天使在疾厄宫", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_anxing_jue.txt", "utf-8");
    expect(corpus).toContain("天伤安在奴仆宫，天使安在疾厄宫");
  });

  it("多盘：天伤在奴仆(交友)=命+5、天使在疾厄=命+7", () => {
    const cases = ["1984-06-15 12:00:00", "1990-08-10 12:00:00", "1988-11-03 20:00:00"];
    for (const date of cases) {
      const chart = calculateZiweiChart(buildInput(date));
      const mingIdx = mod(chart.mingGong, 12);
      const findStar = (name: string): number => {
        for (let i = 0; i < 12; i++) {
          const p = chart.palaces[i];
          if ([...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars].includes(name)) return i;
        }
        return -1;
      };
      const shang = findStar("天伤");
      const shi = findStar("天使");
      expect(shang, `${date} 天伤应在奴仆(命+5)`).toBe(mod(mingIdx + 5, 12));
      expect(chart.palaces[shang].name).toBe("交友");
      expect(shi, `${date} 天使应在疾厄(命+7)`).toBe(mod(mingIdx + 7, 12));
      expect(chart.palaces[shi].name).toBe("疾厄");
    }
  });
});

describe("B229 台辅/封诰（安台辅封诰二星诀第三十九）", () => {
  it("古籍原文锚点：封诰由寅起宫子顺数至本生时", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_anxing_jue.txt", "utf-8");
    expect(corpus).toContain("由寅起宫子顺数至本生时");
  });

  it("封诰 12 时辰全对拍：寅起子时顺行（独立公式 (2+t)%12）", () => {
    const expected = Array.from({ length: 12 }, (_, t) => (2 + t) % 12); // 程序化生成，杜绝手抄
    expect(FENGGAO_TABLE).toEqual(expected);
  });

  it("台辅 12 时辰全对拍：午起子时顺行（通行本+iztro (6+t)%12）", () => {
    const expected = Array.from({ length: 12 }, (_, t) => (6 + t) % 12);
    expect(TAIFU_TABLE).toEqual(expected);
  });
});

describe("B229 天刑/天姚 + 天哭/天虚 + 龙池/凤阁（诀三十五/三十七/三十八）", () => {
  it("天刑 12 月全对拍：酉起正月顺行 (9+m-1)%12", () => {
    const expected = Array.from({ length: 12 }, (_, m) => (9 + m) % 12);
    expect(TIANXING_TABLE).toEqual(expected);
  });

  it("天姚 12 月全对拍：丑起正月顺行 (1+m-1)%12", () => {
    const expected = Array.from({ length: 12 }, (_, m) => (1 + m) % 12);
    expect(TIANYAO_TABLE).toEqual(expected);
  });

  it("天哭 12 年支全对拍：午起子年逆行 (6-z+12)%12", () => {
    const expected = Array.from({ length: 12 }, (_, z) => (6 - z + 12) % 12);
    expect(TIANKU_TABLE).toEqual(expected);
  });

  it("天虚 12 年支全对拍：午起子年顺行 (6+z)%12", () => {
    const expected = Array.from({ length: 12 }, (_, z) => (6 + z) % 12);
    expect(TIANXU_TABLE).toEqual(expected);
  });

  it("龙池 12 年支全对拍：辰起子年顺行 (4+z)%12", () => {
    const expected = Array.from({ length: 12 }, (_, z) => (4 + z) % 12);
    expect(LONGCHI_TABLE).toEqual(expected);
  });

  it("凤阁 12 年支全对拍：戌起子年逆行 (10-z+12)%12", () => {
    const expected = Array.from({ length: 12 }, (_, z) => (10 - z + 12) % 12);
    expect(FENGGE_TABLE).toEqual(expected);
  });
});

describe("B229 三台/八座动态安星（安三台八座二星诀第三十六）", () => {
  it("多盘：三台=左辅宫+生日-1 顺行、八座=右弼宫-(生日-1) 逆行", () => {
    const cases = ["1984-06-15 12:00:00", "1990-08-10 12:00:00", "1988-11-03 20:00:00"];
    for (const date of cases) {
      const input = buildInput(date);
      const chart = calculateZiweiChart(input);
      const findStar = (name: string): number => {
        for (let i = 0; i < 12; i++) {
          const p = chart.palaces[i];
          if ([...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars].includes(name)) return i;
        }
        return -1;
      };
      const zuofu = findStar("左辅");
      const youbi = findStar("右弼");
      expect(zuofu).toBeGreaterThanOrEqual(0);
      expect(youbi).toBeGreaterThanOrEqual(0);
      const day = input.lunarDay;
      const santai = findStar("三台");
      const bazuo = findStar("八座");
      expect(santai, `${date} 三台=左辅宫起初一顺数`).toBe(mod(zuofu + day - 1, 12));
      expect(bazuo, `${date} 八座=右弼宫起初一逆数`).toBe(mod(youbi - (day - 1), 12));
    }
  });
});

describe("B229 流月转宫逆转布（与本命盘同构）", () => {
  it("流月十二宫：事项宫名 k = 流月命宫-k（逆转），与本命宫名布向一致", () => {
    const chart = calculateZiweiChart(buildInput("1984-06-15 12:00:00"));
    const ctx = { chart, liunianGan: "甲", liunianZhi: "子", lunarMonth: 3 };
    const flowMing = getFlowMonthMingGong(ctx as never);
    for (let k = 0; k < 12; k++) {
      expect(getFlowPalaceIndex(ctx as never, REVERSE_PALACE_NAMES[k])).toBe(mod(flowMing - k, 12));
    }
    // 本命盘同名布向一致性
    const mingIdx = mod(chart.mingGong, 12);
    for (let k = 0; k < 12; k++) {
      expect(chart.palaces[mod(mingIdx - k, 12)].name).toBe(REVERSE_PALACE_NAMES[k]);
    }
  });
});
