/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余·十干变曜与科试用神总表（B173，参考专业果老排盘补全显示）
 *
 * 权威原文（《张果星宗》卷二·诸星起例，docs/gj/txt/zhangguo_xingzong.txt 已 grep 验证）：
 * 1) 变曜歌：「甲火乙孛丙属木，丁是金星戊上求。己人太阴庚是水，辛气壬计癸罗睺」
 *    诀曰：「禄暗福耗荫，贵刑印囚权。火孛木金土，月水气计罗」
 *    ——第二句即十干禄星序：甲火/乙孛/丙木/丁金/戊土/己月/庚水/辛气/壬计/癸罗；
 *    十曜自各干禄星起顺数（原文例证：「假如甲生人，欲推何星化贵，则以禄念至贵，
 *    是第六字，又念火至月第六字，便知月化贵也」）。
 *    外部对拍佐证：guolaoxing.com 姚明盘（庚年生）「天禄：水→火（甲申流年）」
 *    「天福：计→木」「科名：金→木」，与本表推导一致（B173）。
 * 2) 变曜所属宫（原文）：「凡当年星变为天禄者，即其星管官禄也。变为暗者属相貌，
 *    变为福者属财帛、福德迁移，变为耗者属兄弟，变为荫者属妻妾，变为贵者属男女，
 *    变为刑者属奴仆，变为印者属田宅，变为囚者属疾厄，变为权者属命宫，
 *    此又变曜之所属也，故其为管库星云。」
 * 3) 十干科名星（卷二科名篇）：「甲乙生人木向荣，丙丁火宿定科名。庚辛金兮戊己土，
 *    壬癸生人是水星。此上谓之十干科名星，要在七强顺段旺庙则名位高也」
 * 4) 文星（卷二文星篇）：「甲罗乙计丙戊金，丁火己气庚木星。辛土壬日癸月主文名」
 *    （「五行相济而成文」，甲见罗通明、乙见计疏通…）
 * 5) 科甲星（卷二科甲篇）：「科甲之星对命宫，对宫官主要强隆。如居庙旺登高第」
 *    ——取命宫对宫之地盘宫主星（运行时按盘面算）。
 */

import { getGuanLuKuiJue } from "./qizheng_guanyao.ts";
import { getQizhengYaoZhai } from "./qizheng_yaozhai.ts";

/** 十曜循环序（诀：「火孛木金土，月水气计罗」） */
const BIAN_YAO_SEQ = ["火星", "月孛", "木星", "金星", "土星", "太阴", "水星", "紫气", "计都", "罗睺"] as const;

/** 十曜名（诀：「禄暗福耗荫，贵刑印囚权」） */
export const BIAN_YAO_NAMES = ["禄", "暗", "福", "耗", "荫", "贵", "刑", "印", "囚", "权"] as const;

export type BianYaoName = (typeof BIAN_YAO_NAMES)[number];

/** 十干禄星（变曜歌首句 + 诀第二句：火孛木金土，月水气计罗） */
export const GAN_LU_STAR: Record<string, string> = {
  "甲": "火星", "乙": "月孛", "丙": "木星", "丁": "金星", "戊": "土星",
  "己": "太阴", "庚": "水星", "辛": "紫气", "壬": "计都", "癸": "罗睺",
};

/** 变曜所属宫（原文「此又变曜之所属也」） */
export const BIAN_YAO_DOMAIN: Record<BianYaoName, string> = {
  "禄": "官禄", "暗": "相貌", "福": "财帛·福德·迁移", "耗": "兄弟", "荫": "妻妾",
  "贵": "男女", "刑": "奴仆", "印": "田宅", "囚": "疾厄", "权": "命宫",
};

/** 各干十变曜全表（自禄星起顺数） */
export function getBianYaoTable(yearGan: string): Record<BianYaoName, string> {
  // B3919：年干查不到 ⇒ **不排变曜表**（旧写法 `?? GAN_LU_STAR["甲"]` 会把整张表按甲年四化生成，
  // 于是"禄/权/科/忌"落在甲的星上 —— 一张看起来完全正常的假表）
  const lu = GAN_LU_STAR[yearGan];
  if (!lu) {
    const out = {} as Record<BianYaoName, string>;
    BIAN_YAO_NAMES.forEach((name) => {
      out[name] = '未判定';
    });
    return out;
  }
  const start = BIAN_YAO_SEQ.indexOf(lu as (typeof BIAN_YAO_SEQ)[number]);
  const out = {} as Record<BianYaoName, string>;
  BIAN_YAO_NAMES.forEach((name, i) => {
    out[name] = BIAN_YAO_SEQ[(start + i) % 10];
  });
  return out;
}

/** 十干科名星（卷二科名篇，七强顺段旺庙则名位高） */
export const KEMING_STAR: Record<string, string> = {
  "甲": "木星", "乙": "木星", "丙": "火星", "丁": "火星", "戊": "土星",
  "己": "土星", "庚": "金星", "辛": "金星", "壬": "水星", "癸": "水星",
};

/** 十干文星（卷二文星篇，五行相济而成文） */
export const WEN_STAR: Record<string, string> = {
  "甲": "罗睺", "乙": "计都", "丙": "金星", "戊": "金星", "丁": "火星",
  "己": "紫气", "庚": "木星", "辛": "土星", "壬": "太阳", "癸": "太阴",
};

/** 变曜条目（供面板渲染） */
export interface BianYaoEntry {
  label: string;        // 天禄/天暗/…/科名/文星/官星…
  star: string;         // 化神之星
  palace?: string;      // 该星本命落宫（人事宫名）
  brightness?: string;  // 本命亮度（明/暗/半）
  retrograde?: boolean;
  domain?: string;      // 变曜所属宫（原文）
  note?: string;        // 歌诀原文摘句
}

export interface QizhengBianYaoTable {
  yearGan: string;
  items: BianYaoEntry[];
  /** 原文依据（展示用） */
  sourceText: string;
}

/**
 * 一步式：本命盘 → 十干变曜 + 科试用神总表
 * （chart 需含 bazi.year.gan、stars 落宫数据；官/禄/爵/魁复用 qizheng_guanyao 十干取法）
 */
export function getQizhengBianYaoTable(chart: {
  bazi?: { year?: { gan?: string; zhi?: string } };
  stars?: Record<string, { palaceName?: string; branchPalace?: string; brightness?: string; isRetrograde?: boolean }>;
  palaces?: Record<string, { branchPalace?: string; rulerStar?: string }>;
}): QizhengBianYaoTable {
  // B3919：年干缺失 ⇒ 表内各项为「未判定」（不再按甲年排）
  const yearGan = chart.bazi?.year?.gan ?? "";
  const yearZhi = chart.bazi?.year?.zhi ?? "";
  const stars = chart.stars ?? {};
  const info = (star: string) => {
    const st = stars[star];
    return st ? {
      palace: st.palaceName ?? st.branchPalace,
      brightness: st.brightness,
      retrograde: st.isRetrograde,
    } : {};
  };
  const items: BianYaoEntry[] = [];
  const table = getBianYaoTable(yearGan);
  for (const name of BIAN_YAO_NAMES) {
    const star = table[name];
    items.push({
      label: `天${name}`,
      star,
      ...info(star),
      domain: BIAN_YAO_DOMAIN[name],
    });
  }
  // 科名/文星（十干表）
  const keming = KEMING_STAR[yearGan] ?? "未知";
  items.push({ label: "科名", star: keming, ...info(keming), note: "要在七强顺段旺庙则名位高" });
  const wen = WEN_STAR[yearGan] ?? "未知";
  items.push({ label: "文星", star: wen, ...info(wen), note: "五行相济而成文" });
  // 科甲（命宫对宫宫主）
  const ming = chart.palaces?.["命宫"];
  if (ming?.branchPalace) {
    const OPPO: Record<string, string> = {
      "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
      "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
    };
    const oppoBranch = OPPO[ming.branchPalace] ?? "";
    const kejia = Object.values(chart.palaces ?? {}).find((p) => p.branchPalace === oppoBranch)?.rulerStar ?? "未知";
    if (kejia !== "未知") {
      items.push({ label: "科甲", star: kejia, ...info(kejia), note: "科甲之星对命宫，对宫官主要强隆" });
    }
  }
  // 官/爵（果老/琴堂用神，复用 B108 表；禄/魁与变曜天禄/魁星口径不同，并列展示）
  const glkj = getGuanLuKuiJue(yearGan, yearZhi);
  for (const [label, star] of [["官星", glkj.guan], ["爵星", glkj.jue]] as const) {
    if (star !== "未知" && star !== "孤辰") {
      items.push({ label, star, ...info(star) });
    }
  }
  // B278 要着诸星（唐符/国印/天马/地驿/天嗣，需年支起马宫与禄位系）
  if (yearZhi) {
    for (const yz of getQizhengYaoZhai(yearGan, yearZhi).items) {
      items.push({ label: yz.label, star: yz.star, ...info(yz.star), note: yz.note });
    }
  }
  return {
    yearGan,
    items,
    sourceText: "《张果星宗》卷二：变曜甲火乙孛丙属木，丁是金星戊上求…禄暗福耗荫，贵刑印囚权；科名要在七强顺段旺庙；科甲之星对命宫，对宫官主要强隆。《星学大成》卷二：唐符禄前八位国印禄前九位；天马地驿以驿马宫天元禄主为是；天嗣即其变曜中化贵者是也。",
  };
}
