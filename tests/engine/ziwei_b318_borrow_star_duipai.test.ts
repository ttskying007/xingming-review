/**
 * B318 — 紫微借星安宫对拍（ziwei_borrow_star.ts，471 行零专属测试，3 消费方：
 * ziwei/index.ts、ziwei_engine.ts、ziwei_scoring.ts）
 *
 * ★B318 出处诚实化（红线）：「借星安宫」为后世通行技法，本库紫微语料
 * 均无「借星/借宫」明文——《全书》仅空宫三方论法：
 *   「若命宫无正曜者，财官二宫有吉星拱照，富贵全美…三方有恶星冲照」
 *   （ziwei_doushu_quanshu.txt L3415）
 * 头注已改诚实标注（developer_note：后世通行口径，古籍无数值明文）。
 *
 * 本测试锁定【结构】与【古籍可考部分】：
 * 1. 对宫判定 = index+6（DUIGONG 表 命↔迁 兄↔交 夫↔官 子↔田 财↔福 疾↔父）
 * 2. 空宫定义：mainStars.length===0（非空宫不借）
 * 3. 借星内容：对宫 main/aux/sha/misc 全借，borrowedSihua=对宫四化
 * 4. 亮度降级表（developer_note 经验量化）：庙→旺0.8/旺得利→平0.75/
 *    平不→闲0.7/闲→陷0.65/陷→陷0.6；主星亮度查 BRIGHTNESS_TABLE
 *    （《全书》卷二庙陷表，批次58 全文取证修正版）
 * 5. getVirtualPalace：非空宫原样返回；空宫借星构建虚拟宫位
 *    （四化=原宫四化+借来四化）
 * 6. 全盘分析：空宫计数、borrowedPalaces、命/身空宫特殊提示
 */
import { describe, it, expect } from "vitest";
import {
  borrowStarForPalace,
  analyzeBorrowStarForChart,
  getVirtualPalace,
} from "../../src/engine/ziwei/ziwei_borrow_star.ts";
import { getDuiGong } from "../../src/engine/ziwei/ziwei_palace_config.ts";
import type { ZiweiChart, ZiweiPalace } from "../../src/engine/ziwei/ziwei_engine.ts";

/** 造空盘：palaces[i] 用工厂函数按需填充 */
function mkPalace(idx: number, name: string, over: Partial<ZiweiPalace> = {}): ZiweiPalace {
  return {
    index: idx, name, dizhi: "子丑寅卯辰巳午未申酉戌亥"[idx],
    mainStars: [], auxStars: [], shaStars: [], miscStars: [], sihua: [],
    brightness: "空宫",
    ...over,
  };
}

function mkChart(palaces: ZiweiPalace[], mingGong = 0, shenGong = 0): ZiweiChart {
  return {
    mingGong, shenGong, wuxingJu: 3, nayin: "炉中火",
    mingGanzhi: "丙寅",
    palaces,
    sihua: { lu: "廉贞", quan: "破军", ke: "武曲", ji: "廉贞" },
    daxian: [], score: 50,
    mingzhuStar: "贪狼", shenzhuStar: "寅",
  } as ZiweiChart;
}

const NAMES = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];

describe("B318 对宫与空宫判定（结构锁定）", () => {
  it("对宫表：index+6 模12（命↔迁、疾↔父）", () => {
    expect(getDuiGong(0)).toBe(6);
    expect(getDuiGong(5)).toBe(11);
    expect(getDuiGong(6)).toBe(0);
    expect(getDuiGong(11)).toBe(5);
  });

  it("非空宫不借星（reading 说明已有主星）", () => {
    const palaces = NAMES.map((n, i) =>
      mkPalace(i, n, i === 0 ? { mainStars: ["紫微"], brightness: "庙" } : {}));
    const r = borrowStarForPalace(mkChart(palaces), 0);
    expect(r.isBorrowed).toBe(false);
    expect(r.reading).toContain("紫微");
    expect(r.reading).toContain("无需借星");
  });

  it("空宫借对宫全部星曜与四化", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    // 迁移宫(6)：主星武曲+天府、辅星文昌、煞星擎羊、四化
    palaces[6] = mkPalace(6, "迁移", {
      mainStars: ["武曲", "天府"], auxStars: ["文昌"], shaStars: ["擎羊"],
      sihua: ["化禄"], brightness: "庙",
    });
    const r = borrowStarForPalace(mkChart(palaces), 0); // 命宫空，借迁移
    expect(r.isBorrowed).toBe(true);
    expect(r.duigongIndex).toBe(6);
    expect(r.duigongName).toBe("迁移");
    const mains = r.borrowedStars.filter(s => s.starType === "main");
    const auxes = r.borrowedStars.filter(s => s.starType === "aux");
    const shas = r.borrowedStars.filter(s => s.starType === "sha");
    expect(mains.map(s => s.starName)).toEqual(["武曲", "天府"]);
    expect(auxes.map(s => s.starName)).toEqual(["文昌"]);
    expect(shas.map(s => s.starName)).toEqual(["擎羊"]);
    expect(r.borrowedSihua).toEqual(["化禄"]);
    expect(r.reading).toContain("命宫为空宫");
    expect(r.reading).toContain("化禄");
  });

  it("对宫也是空宫 → 借星 0 条但 isBorrowed=true（结构行为）", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    const r = borrowStarForPalace(mkChart(palaces), 0);
    expect(r.isBorrowed).toBe(true);
    expect(r.borrowedStars).toEqual([]);
    expect(r.powerSummary).toBe("无借星");
  });
});

describe("B318 亮度降级（developer_note 经验量化锁定）", () => {
  it("主星亮度查 BRIGHTNESS_TABLE 后降级：武曲子宫(旺)→借后平/0.75", () => {
    // 《全书》庙陷表：武曲子宫=旺（ziwei_stars.ts L373 "武曲": ["旺","庙",...]）
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    palaces[6] = mkPalace(6, "迁移", { mainStars: ["武曲"], brightness: "旺" });
    const r = borrowStarForPalace(mkChart(palaces), 0);
    const main = r.borrowedStars.find(s => s.starName === "武曲")!;
    expect(main.originalBrightness).toBe("旺");
    expect(main.borrowedBrightness).toBe("平");
    expect(main.powerRatio).toBe(0.75);
  });

  it("降级全表：庙→旺0.8 / 不→闲0.7", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    // 迁移=地支宫索引6=午宫。天机午=庙（L372）、太阴午=不（L374）
    palaces[6] = mkPalace(6, "迁移", { mainStars: ["天机", "太阴"], brightness: "庙" });
    const r = borrowStarForPalace(mkChart(palaces), 0);
    const tianji = r.borrowedStars.find(s => s.starName === "天机")!;
    expect(tianji.originalBrightness).toBe("庙");
    expect(tianji.borrowedBrightness).toBe("旺");
    expect(tianji.powerRatio).toBe(0.8);
    const taiyin = r.borrowedStars.find(s => s.starName === "太阴")!;
    expect(taiyin.originalBrightness).toBe("不");
    expect(taiyin.borrowedBrightness).toBe("闲");
    expect(taiyin.powerRatio).toBe(0.7);
  });
});

describe("B318 全盘分析", () => {
  it("空宫计数与 borrowedPalaces、命宫空宫特殊提示", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    palaces[6] = mkPalace(6, "迁移", { mainStars: ["武曲"], brightness: "旺" });
    // 0(命)空借6；2(夫妻)空借8(也空)；其余全空
    const chart = mkChart(palaces, 0, 4);
    chart.shenGong = 4; // 财帛为身宫
    const r = analyzeBorrowStarForChart(chart);
    expect(r.emptyPalaceCount).toBe(11);
    expect(r.borrowedPalaces).toContain(0);
    expect(r.borrowedPalaces).not.toContain(6);
    expect(r.summary).toContain("命宫为空宫");
    expect(r.summary).toContain("身宫为空宫");
  });

  it("十二宫皆有主星 → 空宫 0、summary 无需借星", () => {
    const palaces = NAMES.map((n, i) =>
      mkPalace(i, n, { mainStars: ["天相"], brightness: "平" }));
    const r = analyzeBorrowStarForChart(mkChart(palaces));
    expect(r.emptyPalaceCount).toBe(0);
    expect(r.borrowedPalaces).toEqual([]);
    expect(r.summary).toContain("无需借星安宫");
  });
});

describe("B318 getVirtualPalace", () => {
  it("非空宫原样返回", () => {
    const palaces = NAMES.map((n, i) =>
      mkPalace(i, n, i === 3 ? { mainStars: ["天梁"], sihua: ["化权"] } : {}));
    const chart = mkChart(palaces);
    const v = getVirtualPalace(chart, 3);
    expect(v).toBe(palaces[3]); // 同一引用
  });

  it("空宫借星构建虚拟宫位：星曜按类型搬运、四化=原宫+借来", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    // 疾厄(5)对宫=父母(11)（DUIGONG 5:11）
    palaces[11] = mkPalace(11, "父母", {
      mainStars: ["天梁"], auxStars: ["天魁"], shaStars: ["陀罗"],
      sihua: ["化科"], brightness: "庙",
    });
    // 疾厄宫(5)空，借父母(11)；原疾厄宫自带化忌
    palaces[5] = mkPalace(5, "疾厄", { sihua: ["化忌"] });
    const chart = mkChart(palaces);
    const v = getVirtualPalace(chart, 5);
    expect(v.mainStars).toEqual(["天梁"]);
    expect(v.auxStars).toEqual(["天魁"]);
    expect(v.shaStars).toEqual(["陀罗"]);
    expect(v.sihua).toEqual(["化忌", "化科"]); // 原宫四化在前
    // 《全书》庙陷表：天梁亥宫=陷（L378 末位）→ 借后降级仍为"陷"
    expect(v.brightness).toBe("陷");
  });

  it("借首主星亮度降级写入虚拟宫 brightness（天梁午=庙→旺）", () => {
    const palaces = NAMES.map((n, i) => mkPalace(i, n));
    // 命宫(0)空，借迁移(6=午宫)：天梁午=庙（L378 第7位）→ 借后降为"旺"
    palaces[6] = mkPalace(6, "迁移", { mainStars: ["天梁"], brightness: "庙" });
    const chart = mkChart(palaces);
    const v = getVirtualPalace(chart, 0);
    // 《全书》庙陷表：天梁午宫=庙（L378 第7位）→ 借后降为"旺"（0.8）
    expect(v.mainStars).toEqual(["天梁"]);
    expect(v.brightness).toBe("旺");
  });
});
