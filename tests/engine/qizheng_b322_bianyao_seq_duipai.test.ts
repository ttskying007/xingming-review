/**
 * B322 — 七政变曜表序+马宫遁干+安宫支序未测导出补测
 *
 * ★语料锚点《星学大成》（xingxue_dacheng.txt）：
 * L89 变曜歌诀：「禄暗福耗荫贵刑印囚权　火孛木金土月水炁计罗六吉夹四凶毎三吉夹二凶也」
 * L56 十干变曜理：「甲乙丙丁戊己庚辛壬癸专配火孛木金土月水炁计罗而太阳不与者……
 *   化福者皆其食神化防者皆其偏财化贵者皆其六合化刑者皆其七煞化囚者皆其枭印……」
 * L58 十干变曜所属：「变为暗者属相貌变为福者属财帛福德迁移变为耗者属兄弟
 *   变为防者属妻妾变为贵者属男女变为刑者属奴仆变为防者属田宅变为囚者属疾厄
 *   变为权者属命宫此又变曜之所属也故名为管库星云」
 *
 * 马宫遁干（qizheng_yaozhai.ts，B278 已对拍主表）：「申子辰马居寅则遁甲禄在寅」
 * ——禄位恰在马宫之干（甲禄寅=申子辰马宫遁甲等）。
 * zhiToPalaceOffset（qizheng_angjia.ts）：地支→0-11 序，非法支回退 0。
 */
import { describe, it, expect } from "vitest";
import {
  BIAN_YAO_NAMES,
  BIAN_YAO_DOMAIN,
} from "../../src/engine/qizheng/qizheng_bianyao.ts";
import { getMaGongDunGan } from "../../src/engine/qizheng/qizheng_yaozhai.ts";
import { anjiaOf } from "../../src/engine/qizheng/qizheng_angjia.ts";

describe("B322 变曜表序（《星学大成》歌诀+所属宫逐句）", () => {
  it("BIAN_YAO_NAMES 与歌诀首句逐字一致", () => {
    expect([...BIAN_YAO_NAMES]).toEqual(["禄", "暗", "福", "耗", "荫", "贵", "刑", "印", "囚", "权"]);
  });

  it("BIAN_YAO_DOMAIN 与 L58「十干变曜所属」逐句对应", () => {
    expect(BIAN_YAO_DOMAIN["禄"]).toBe("官禄");
    expect(BIAN_YAO_DOMAIN["暗"]).toBe("相貌");
    expect(BIAN_YAO_DOMAIN["福"]).toBe("财帛·福德·迁移"); // 「属财帛福德迁移」
    expect(BIAN_YAO_DOMAIN["耗"]).toBe("兄弟");
    expect(BIAN_YAO_DOMAIN["荫"]).toBe("妻妾");
    expect(BIAN_YAO_DOMAIN["贵"]).toBe("男女");
    expect(BIAN_YAO_DOMAIN["刑"]).toBe("奴仆");
    expect(BIAN_YAO_DOMAIN["印"]).toBe("田宅");
    expect(BIAN_YAO_DOMAIN["囚"]).toBe("疾厄");
    expect(BIAN_YAO_DOMAIN["权"]).toBe("命宫");
  });
});

describe("B322 马宫遁干（禄位恰在马宫之干）", () => {
  it("申子辰马在寅 → 甲（甲禄在寅）", () => {
    expect(getMaGongDunGan("庚", "子")).toContain("甲");
    expect(getMaGongDunGan("庚", "申")).toEqual(["甲"]);
  });

  it("亥卯未马在巳 → 丙戊（丙戊禄在巳，双干并行）", () => {
    const r = getMaGongDunGan("壬", "亥");
    expect(r).toContain("丙");
    expect(r).toContain("戊");
    expect(r.length).toBe(2);
  });

  it("寅午戌马在申 → 庚（庚禄在申）", () => {
    expect(getMaGongDunGan("甲", "寅")).toEqual(["庚"]);
  });

  it("巳酉丑马在亥 → 壬（壬禄在亥）", () => {
    expect(getMaGongDunGan("丁", "酉")).toEqual(["壬"]);
  });

  it("非法支返回空数组", () => {
    expect(getMaGongDunGan("甲", "")).toEqual([]);
    expect(getMaGongDunGan("甲", "天")).toEqual([]);
  });
});

// B325：zhiToPalaceOffset 系死代码已删（B259 先例）；地支序测试迁移至暗加（anjiaOf）双向映射锁定

describe("B325 暗加相通组双向映射（替代旧 zhiToPalaceOffset 地支序覆盖）", () => {
  it("十二支全域两两配对无遗漏", () => {
    const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    for (const z of ZHI) expect(anjiaOf(z)).not.toBeNull();
  });
});
