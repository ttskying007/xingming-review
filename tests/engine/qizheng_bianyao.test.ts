/**
 * B173：十干变曜·科试用神总表守门测试
 *
 * 权威原文：《张果星宗》卷二·诸星起例（docs/gj/txt/zhangguo_xingzong.txt）：
 * - 变曜歌「甲火乙孛丙属木，丁是金星戊上求。己人太阴庚是水，辛气壬计癸罗睺」
 * - 诀曰「禄暗福耗荫，贵刑印囚权。火孛木金土，月水气计罗」
 * - 原文例证：「假如甲生人，欲推何星化贵……又念火至月第六字，便知月化贵也」
 * - 科名篇「甲乙生人木向荣，丙丁火宿定科名。庚辛金兮戊己土，壬癸生人是水星」
 * - 文星篇「甲罗乙计丙戊金，丁火己气庚木星。辛土壬日癸月主文名」
 * - 科甲篇「科甲之星对命宫，对宫官主要强隆」
 *
 * 外部对拍锚点（guolaoxing.com 姚明盘 1980-09-12 17:50 上海，庚年生）：
 * - 「天禄：水→火」庚禄=水星、甲申流年禄=火星 ✓
 * - 「天福：计→木」庚福=计都、甲福=木星 ✓
 * - 「科名：金→木」庚科名=金星、甲科名=木星 ✓
 */
import { describe, it, expect } from "vitest";
import { getBianYaoTable, getQizhengBianYaoTable, KEMING_STAR, WEN_STAR, GAN_LU_STAR } from "../../src/engine/qizheng/qizheng_bianyao.ts";

describe("B173 十干变曜表（张果星宗卷二原文锚定）", () => {
  it("十干禄星合变曜歌诀", () => {
    expect(GAN_LU_STAR["甲"]).toBe("火星");
    expect(GAN_LU_STAR["乙"]).toBe("月孛");
    expect(GAN_LU_STAR["丙"]).toBe("木星");
    expect(GAN_LU_STAR["丁"]).toBe("金星");
    expect(GAN_LU_STAR["戊"]).toBe("土星"); // 诀「火孛木金土」第五字
    expect(GAN_LU_STAR["己"]).toBe("太阴");
    expect(GAN_LU_STAR["庚"]).toBe("水星");
    expect(GAN_LU_STAR["辛"]).toBe("紫气");
    expect(GAN_LU_STAR["壬"]).toBe("计都");
    expect(GAN_LU_STAR["癸"]).toBe("罗睺");
  });

  it("原文例证：甲生人天贵=太阴（禄念至贵第六字，火至月第六字）", () => {
    const t = getBianYaoTable("甲");
    expect(t["禄"]).toBe("火星");
    expect(t["暗"]).toBe("月孛");
    expect(t["福"]).toBe("木星");
    expect(t["耗"]).toBe("金星");
    expect(t["荫"]).toBe("土星");
    expect(t["贵"]).toBe("太阴");
    expect(t["刑"]).toBe("水星");
    expect(t["印"]).toBe("紫气");
    expect(t["囚"]).toBe("计都");
    expect(t["权"]).toBe("罗睺");
  });

  it("外部对拍锚点：庚年生（姚明盘）禄水/福计 + 甲年流年禄火/福木/科名木", () => {
    const g = getBianYaoTable("庚");
    expect(g["禄"]).toBe("水星");
    expect(g["福"]).toBe("计都");
    const jia = getBianYaoTable("甲");
    expect(jia["禄"]).toBe("火星");
    expect(jia["福"]).toBe("木星");
    expect(KEMING_STAR["庚"]).toBe("金星");
    expect(KEMING_STAR["甲"]).toBe("木星");
  });

  it("十干科名/文星全表合原文歌诀", () => {
    expect(KEMING_STAR["壬"]).toBe("水星");
    expect(KEMING_STAR["癸"]).toBe("水星");
    expect(KEMING_STAR["戊"]).toBe("土星");
    expect(KEMING_STAR["己"]).toBe("土星");
    expect(WEN_STAR["甲"]).toBe("罗睺");
    expect(WEN_STAR["乙"]).toBe("计都");
    expect(WEN_STAR["丙"]).toBe("金星");
    expect(WEN_STAR["戊"]).toBe("金星");
    expect(WEN_STAR["丁"]).toBe("火星");
    expect(WEN_STAR["己"]).toBe("紫气");
    expect(WEN_STAR["庚"]).toBe("木星");
    expect(WEN_STAR["辛"]).toBe("土星");
    expect(WEN_STAR["壬"]).toBe("太阳");
    expect(WEN_STAR["癸"]).toBe("太阴");
  });

  it("一步式总表：Case A（甲年）产出完整条目且变曜带落宫", () => {
    // Case A 1984-12-10 10:00 北京，甲年生
    const table = getQizhengBianYaoTable({
      bazi: { year: { gan: "甲", zhi: "子" } },
      stars: {
        "火星": { palaceName: "夫妻", brightness: "半", isRetrograde: false },
        "太阴": { palaceName: "官禄", brightness: "明", isRetrograde: false },
      },
      palaces: {
        "命宫": { branchPalace: "未", rulerStar: "太阴" },
        "福德": { branchPalace: "丑", rulerStar: "土星" },
        "夫妻": { branchPalace: "巳", rulerStar: "水星" },
      },
    });
    const labels = table.items.map((i) => i.label);
    // 十变曜 + 科名 + 文星 + 科甲 + 官星 + 爵星
    for (const l of ["天禄", "天暗", "天福", "天耗", "天荫", "天贵", "天刑", "天印", "天囚", "天权", "科名", "文星", "科甲", "官星", "爵星"]) {
      expect(labels).toContain(l);
    }
    const lu = table.items.find((i) => i.label === "天禄");
    expect(lu!.star).toBe("火星");
    expect(lu!.palace).toBe("夫妻");
    expect(lu!.domain).toBe("官禄"); // 原文「凡当年星变为天禄者，即其星管官禄也」
    const kejia = table.items.find((i) => i.label === "科甲");
    // 命宫未 → 对宫丑 → 丑宫主土星
    expect(kejia!.star).toBe("土星");
  });
});
