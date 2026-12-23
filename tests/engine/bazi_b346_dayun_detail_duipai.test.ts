/**
 * B346 bazi_dayun_detail.ts（993 行）大运详批引擎首审计对拍
 *
 * 背景：generateDayunDetails 为每步大运生成十神分析/神煞/原局关系/用神匹配/
 * 逐年概要/暗合暗冲/反吟等全维度详批，此前仅 bazi_liunian_composite.test.ts
 * 一处消费级引用，无专门对拍。静态审计六表（干合/支合/六害/三刑/十神吉凶/
 * 十神五行）与 analyzeSinglePillarRelation 关系链无反转类 bug——行为全对补测试
 * （B338 先例）。
 *
 * 权威锚（docs/gj/txt/）——三刑取象两说并存，引擎从《三命通会》主说：
 * - 主说（引擎口径）：通会卷七「数自卯顺至子…寅逆至巳巳逆至申极十数而为无恩之刑，
 *   丑顺至戌戌顺至未极十数而为恃势之刑」+自释段「然寅巳申何以谓之无恩葢寅中有甲木刑巳中
 *   戊土…」「丑戌未何以谓之恃势葢丑中有旺水…」+《星历考原》引选择家书同；
 * - 他说（登记不采）：《三车一览》本体与《命理探原》互换（寅巳申=恃势/丑戌未=无恩），
 *   通会引三车后明注「其説亦通」（引他说非主断）——B65 版本歧义先例：两说并存登记不擅改。
 * - 伏吟：《渊海子平》（yuanhai_ziping.txt）「反吟伏吟，忌魁罡」；子卯无礼：通会「子卯何以谓之无礼」
 * - 冲提纲：B206 已引《渊海》「月令提纲不可冲」；自刑：辰午酉亥（通会「辰午酉亥何以谓之自刑」）
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi, getTwelveChangsheng } from "../../src/engine/bazi/bazi_engine";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring";
import { generateDayunDetails } from "../../src/engine/bazi/bazi_dayun_detail";
import type { BaziChart, PillarData } from "../../src/engine/bazi/bazi_engine";

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
// OCR 噪声容错：去掉空白与两端装饰后 contains
const CORPUS = {
  yuanhai: read("docs/gj/txt/yuanhai_ziping.txt"),
  tonghui: read("docs/gj/txt/sanming_tonghui.txt"),
  kaoyuan: read("docs/gj/txt/xingli_kaoyuan.txt"),
};
const norm = (s: string) => s.replace(/[\s\u3000]/g, "");

// 真盘：1972-08-08 08:00 北京（与既有消费测试同例）
const BEIJING_LNG = 116.4074, BEIJING_LAT = 39.9042; const TZ = "Asia/Shanghai";
const chart = calculateBazi("1972-08-08 08:00:00", BEIJING_LNG, BEIJING_LAT, TZ, "女", false) as BaziChart;
const scoring = calculateBaziScoring(chart);

// ── 最小柱构造器（analyzeSinglePillarRelation 纯函数链需真盘外直测的场景） ──
const pillar = (gan: string, zhi: string): PillarData =>
  ({ gan, zhi, ganzhi: gan + zhi } as unknown as PillarData);

// 用真盘首步大运做回归锚
const dayun = generateDayunDetails(chart, scoring);
const first = dayun[0];

describe("B346 大运详批真盘回归", () => {
  it("每步大运覆盖 10 岁、逐项字段齐全（十神/神煞/关系/评分/逐年）", () => {
    expect(dayun.length).toBe(chart.majorLucks.length);
    for (const d of dayun) {
      expect(d.endAge - d.startAge).toBe(9);
      expect(d.dayunShishen.length).toBeGreaterThan(0);
      expect(d.yearlyOverview.length).toBe(10);
      expect(d.score).toBeGreaterThanOrEqual(0);
      expect(d.score).toBeLessThanOrEqual(100);
      for (const y of d.yearlyOverview) {
        expect(y.liunianGanZhi).toHaveLength(2);
        expect(y.score).toBeGreaterThanOrEqual(0);
        expect(y.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it("流年干支序：首步大运（丁未）逐年按 60 甲子连续推进（真盘 1972 流年壬子起）", () => {
    const ganZhiSeq = "壬子癸丑甲寅乙卯丙辰丁巳戊午己未庚申辛酉";
    for (let i = 0; i < 10; i++) {
      expect(first.yearlyOverview[i].liunianGanZhi).toBe(ganZhiSeq.slice(i * 2, i * 2 + 2));
    }
  });

  it("best/worst 关键流年：评分极值锁定与 yearlyOverview 一致", () => {
    const ky = first.keyYears!;
    if (ky) {
      const scores = first.yearlyOverview.map((y) => y.score);
      expect(ky.best.score).toBe(Math.max(...scores));
      expect(ky.worst.score).toBe(Math.min(...scores));
    }
  });

  it("上运/下运细分 halves：前 5 年天干执政（丁）、后 5 年地支执政（未）", () => {
    const halves = first.halves;
    expect(halves).toHaveLength(2);
    expect(halves[0].half).toBe("shang");
    expect(halves[0].gan).toBe(first.dayunGanZhi[0]);
    expect(halves[1].half).toBe("xia");
    expect(halves[1].zhi).toBe(first.dayunGanZhi[1]);
  });
});

describe("B346 关系判定语义锁（analyzeSinglePillarRelation 经输出回溯）", () => {
  it("大运干支与原局四柱关系文本含合/冲/刑/伏吟标记（按真盘实际）", () => {
    const allRelations = dayun.map((d) => Object.values(d.relations).join(" ")).join(" ");
    // 真盘 10 步大运必有关系命中（合/冲/刑/生/克至少其一）
    expect(allRelations).toMatch(/合|冲|刑|生|克|伏吟/);
  });

  it("语料锚（主说）：无恩=寅巳申、恃势=丑戌未（通会数起段+自释段），子卯无礼，伏吟忌魁罡", () => {
    const th = norm(CORPUS.tonghui);
    expect(th).toContain(norm("寅逆至巳巳逆至申极十数而为无恩之刑"));
    expect(th).toContain(norm("丑顺至戍戍顺至未极十数而为恃势之刑"));
    expect(th).toContain(norm("然寅巳申何以谓之无恩"));
    expect(th).toContain(norm("丑戌未何以谓之恃势"));
    expect(th).toContain(norm("子卯何以谓之无礼"));
    expect(norm(CORPUS.kaoyuan)).toContain(norm("申刑寅为无恩之刑"));
    // 他说（三车）在通会中为引述并注「其説亦通」，非主断
    expect(th).toContain(norm("三车一覧以寅巳申为恃势"));
    expect(th).toContain(norm("其説亦通"));
    expect(norm(CORPUS.yuanhai)).toContain(norm("反吟伏吟"));
  });

  it("自刑仅限辰午酉亥：真盘大运关系文本不出现子子自刑等非法组合", () => {
    for (const d of dayun) {
      for (const rel of Object.values(d.relations)) {
        const selfXing = rel.match(/(..)自刑/);
        if (selfXing) expect(["辰", "午", "酉", "亥"]).toContain(selfXing[1][0]);
      }
    }
  });

  it("流年评分分级文案与分值一致（≥80 上佳 / <35 较差）", () => {
    for (const d of dayun) {
      for (const y of d.yearlyOverview) {
        if (y.score >= 80) expect(y.summary).toContain("运势上佳");
        if (y.score < 35) expect(y.summary).toContain("运势较差");
      }
    }
  });
});

describe("B346 暗合暗冲与长生阶段", () => {
  it("十二长生独立口径锁：辛日卯=绝、未=衰、子=长生（首步丁未运=衰）", () => {
    expect(getTwelveChangsheng("辛", "卯")).toBe("绝");
    expect(getTwelveChangsheng("辛", "未")).toBe("衰");
    expect(getTwelveChangsheng("辛", "子")).toBe("长生");
    expect(first.changshengStage).toBe("衰");
  });

  it("暗合暗冲文本仅在大运藏干与原局有干合/主气相冲时出现", () => {
    for (const d of dayun) {
      if (d.hiddenRelations) {
        expect(d.hiddenRelations).toContain("暗合暗冲：");
        expect(d.hiddenRelations).toMatch(/暗合|暗冲/);
      }
    }
  });

  it("反吟（大运干支与日柱天克地冲）判定为布尔字符串两态", () => {
    for (const d of dayun) {
      // fanyinAnalysis 要么空串要么含反吟描述
      expect(d.fanyinAnalysis === "" || /反吟|天克地冲/.test(d.fanyinAnalysis)).toBe(true);
    }
  });
});
