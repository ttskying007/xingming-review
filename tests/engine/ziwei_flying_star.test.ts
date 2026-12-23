/**
 * 多层飞星四化系统测试（B137 补测——自化/互化/交驰判定）
 *
 * 背景（2026-09）：ziwei_flying_star.ts 实现本命/大限/流年/流月/流日/流时六层
 * 飞星四化 + 自化/互化/交驰判定，但此前零测试覆盖。本批补测：
 *   - 各层四化结构不变量（4 化、宫位合法、星曜与四化表一致）
 *   - 自化检测（四化落回起飞宫 → self_transform）
 *   - 互化检测（两层四化互相飞入对方源宫 → inter_transform）
 *   - 多层合成 calcMultiLevelFlyingStar 结构
 *
 * 诚实化说明：自化/互化/交驰为现代飞星派（王亭之中州派/梁若瑜派）机制，
 * 非古籍条文，本测试仅验证实现正确性，不声称古籍出处。
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import {
  calcNatalFlyingStar,
  calcDaxianFlyingStar,
  calcLiunianFlyingStar,
  calcLiuyueFlyingStar,
  calcMultiLevelFlyingStar,
  detectInteractions,
  getPalaceGan,
  getSihuaFromGan,
  type FlyingStarLayer,
} from "../../src/engine/ziwei/ziwei_flying_star";
import { getSihuaTable } from "../../src/engine/ziwei/ziwei_stars";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

describe("多层飞星四化系统（B137 补测）", () => {
  const chart = calculateZiweiChart(BJ as any);

  it("本命/大限/流年/流月四化层结构完整且星曜与四化表一致", () => {
    const natal = calcNatalFlyingStar(chart);
    const daxian = calcDaxianFlyingStar(chart, 0);
    const ln = calcLiunianFlyingStar(chart, "辛");
    const lm = calcLiuyueFlyingStar(chart, "壬");
    expect(daxian).not.toBeNull();
    const table = getSihuaTable("beipai");
    for (const layer of [natal, daxian!, ln, lm]) {
      expect(Object.keys(layer.palaceMap)).toHaveLength(4);
      for (const h of ["化禄", "化权", "化科", "化忌"] as const) {
        const e = layer.palaceMap[h];
        expect(e.palace).toBeGreaterThanOrEqual(0);
        expect(e.palace).toBeLessThan(12);
        expect(e.star.length).toBeGreaterThan(0);
      }
    }
    // 本命四化星曜 = 年干（庚）四化表：廉贞破军武曲/太阳？——庚=阳武阴同
    expect(natal.palaceMap["化禄"].star).toBe(table["庚"].lu);   // 太阳
    expect(natal.palaceMap["化权"].star).toBe(table["庚"].quan); // 武曲
    expect(natal.palaceMap["化科"].star).toBe(table["庚"].ke);   // 太阴
    expect(natal.palaceMap["化忌"].star).toBe(table["庚"].ji);   // 天同
    // 流年辛干
    expect(ln.palaceMap["化禄"].star).toBe(table["辛"].lu);
    expect(ln.palaceMap["化忌"].star).toBe(table["辛"].ji);
  });

  it("自化检测：四化落回起飞宫 → self_transform", () => {
    // 构造合成层：sourceGan = 子宫宫干，化禄强制落回子宫（源宫）→ 自化
    const sourceGan = getPalaceGan("庚", 0);
    const fake: FlyingStarLayer = {
      level: "liunian",
      sourceGan,
      sourceLabel: "测试自化",
      sihua: getSihuaFromGan(sourceGan),
      palaceMap: {
        "化禄": { star: "太阳", palace: 0, palaceName: "子" },
        "化权": { star: "武曲", palace: 2, palaceName: "寅" },
        "化科": { star: "太阴", palace: 4, palaceName: "辰" },
        "化忌": { star: "天同", palace: 6, palaceName: "午" },
      },
    };
    const interactions = detectInteractions(fake, null, null, null, chart);
    const self = interactions.filter(i => i.type === "self_transform");
    expect(self).toHaveLength(1);
    expect(self[0].huaType).toBe("化禄");
    expect(self[0].effect).toBe("auspicious"); // 化禄自化为吉
  });

  it("自化忌检测：落回源宫的化忌 → inauspicious", () => {
    const sourceGan = getPalaceGan("庚", 6); // 午宫宫干
    const fake: FlyingStarLayer = {
      level: "liunian",
      sourceGan,
      sourceLabel: "测试自化忌",
      sihua: getSihuaFromGan(sourceGan),
      palaceMap: {
        "化禄": { star: "太阳", palace: 0, palaceName: "子" },
        "化权": { star: "武曲", palace: 2, palaceName: "寅" },
        "化科": { star: "太阴", palace: 4, palaceName: "辰" },
        "化忌": { star: "天同", palace: 6, palaceName: "午" },
      },
    };
    const interactions = detectInteractions(fake, null, null, null, chart);
    const selfJi = interactions.filter(i => i.type === "self_transform" && i.huaType === "化忌");
    expect(selfJi).toHaveLength(1);
    expect(selfJi[0].effect).toBe("inauspicious");
  });

  it("互化检测：两层四化互相飞入对方源宫 → inter_transform", () => {
    const ganA = getPalaceGan("庚", 0); // 子
    const ganB = getPalaceGan("庚", 6); // 午
    const layerA: FlyingStarLayer = {
      level: "natal", sourceGan: ganA, sourceLabel: "A", sihua: getSihuaFromGan(ganA),
      palaceMap: {
        "化禄": { star: "阳A", palace: 6, palaceName: "午" },
        "化权": { star: "权A", palace: 0, palaceName: "子" },
        "化科": { star: "科A", palace: 0, palaceName: "子" },
        "化忌": { star: "忌A", palace: 0, palaceName: "子" },
      },
    };
    const layerB: FlyingStarLayer = {
      level: "daxian", sourceGan: ganB, sourceLabel: "B", sihua: getSihuaFromGan(ganB),
      palaceMap: {
        "化禄": { star: "阳B", palace: 0, palaceName: "子" },
        "化权": { star: "权B", palace: 6, palaceName: "午" },
        "化科": { star: "科B", palace: 6, palaceName: "午" },
        "化忌": { star: "忌B", palace: 6, palaceName: "午" },
      },
    };
    // A 源宫=子(0)，B 源宫=午(6)；A化禄入午(6)=B源宫，B化禄入子(0)=A源宫 → 互化
    const interactions = detectInteractions(layerA, layerB, null, null, chart);
    const inter = interactions.filter(i => i.type === "inter_transform");
    expect(inter.length).toBeGreaterThanOrEqual(1);
    const luInter = inter.find(i => i.huaType === "化禄");
    expect(luInter).toBeDefined();
    expect(luInter!.fromLevel).toBe("本命");
  });

  it("多层合成 calcMultiLevelFlyingStar 结构完整", () => {
    const multi = calcMultiLevelFlyingStar(chart, 0, "辛", "壬", {});
    expect(multi.natal).toBeDefined();
    expect(multi.daxian).toBeDefined();
    expect(multi.liunian).toBeDefined();
    expect(multi.liuyue).toBeDefined();
    expect(multi.interactions).toBeInstanceOf(Array);
    expect(multi.summary.length).toBeGreaterThan(0);
  });
});
