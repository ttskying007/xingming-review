/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 姓名音形义深度分析引擎（G7.3c）
 *
 * 三通道评分（各 0-100，总分加权 音 35% + 形 30% + 义 35%）：
 * - 音：声调组合（平仄交替度）、双声/叠韵检测、拗口指数
 * - 形：字形结构多样性、相邻笔画差、结构均衡度
 * - 义：字义标签丰富度、与性别契合度（男刚健/女柔美）
 *
 * 依据：《姓名学·音韵篇》（平仄相间、声母韵母错落）与常用取名审美规则。
 */

import { NAME_CHAR_DICT, DICT_STATS } from "./yinxingyi_data.ts";
import { KANGXI_STROKES } from "./kangxi_strokes.ts";

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

export interface CharYXY {
  char: string;
  pinyin: string;
  tone: number;          // 1-4，未知 0
  shengmu: string;
  yunmu: string;
  bushou: string;
  structure: string;
  meanings: string[];
  wuxing: string;        // 部首五行
  strokes: number;       // 康熙笔画（未知 -1）
  known: boolean;
}

export interface YinXingYiResult {
  chars: CharYXY[];
  /** 声调序列，如 "2-1-4" */
  tonePattern: string;
  /** 平仄序列，如 "平-平-仄" */
  pingze: string;
  yinScore: number;
  yinNotes: string[];
  structureCounts: Record<string, number>;
  xingScore: number;
  xingNotes: string[];
  meaningTags: Record<string, number>;
  yiScore: number;
  yiNotes: string[];
  overallScore: number;
  suggestions: string[];
}

// ═══════════════════════════════════════════
// 部首五行映射（姓名学常用）
// ═══════════════════════════════════════════

const BUSHOU_WUXING: Record<string, string> = {
  木: "木", 艹: "木", 竹: "木", 禾: "木", 米: "木", 耒: "木", 瓜: "木", 豆: "木", 糸: "木", 纟: "木",
  火: "火", 灬: "火", 日: "火", 月: "火", 心: "火", 忄: "火", 光: "火", 电: "火",
  土: "土", 山: "土", 石: "土", 田: "土", 厂: "土", 广: "土", 瓦: "土", 王: "土",
  金: "金", 钅: "金", 刂: "金", 刀: "金", 斤: "金", 贝: "金", 辛: "金", 戈: "金", 玉: "金",
  水: "水", 氵: "水", 冫: "水", 雨: "水", 鱼: "水", 舟: "水", 川: "水", 辶: "水", 穴: "水", 风: "水", 页: "水",
};

/** 男名偏好标签 / 女名偏好标签 */
const MALE_TAGS = ["刚健", "志向", "权威", "英武", "豪迈", "魄力", "远大", "进取"];
const FEMALE_TAGS = ["柔美", "温婉", "清秀", "芬芳", "娴雅", "明媚", "娉婷", "娇美"];

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

/** 平仄：一二声为平，三四声为仄 */
function isPing(tone: number): boolean {
  return tone === 1 || tone === 2;
}

// ═══════════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════════

/**
 * 姓名音形义深度分析
 * @param surname 姓氏（如 "王" / "欧阳"）
 * @param givenName 名字（如 "子涵"）
 * @param gender 性别（用于字义契合度）
 */
export function analyzeYinXingYi(
  surname: string,
  givenName: string,
  gender?: "male" | "female",
): YinXingYiResult {
  const full = (surname + givenName).split("");
  const chars: CharYXY[] = full.map((ch) => {
    const info = NAME_CHAR_DICT[ch];
    const strokes = KANGXI_STROKES[ch] ?? -1;
    if (!info) {
      return {
        char: ch, pinyin: "", tone: 0, shengmu: "", yunmu: "",
        bushou: "?", structure: "未知", meanings: [],
        wuxing: "杂", strokes, known: false,
      };
    }
    return {
      char: ch, pinyin: info.pinyin, tone: info.tone, shengmu: info.shengmu, yunmu: info.yunmu,
      bushou: info.bushou, structure: info.structure, meanings: info.meanings,
      wuxing: BUSHOU_WUXING[info.bushou] || "杂",
      strokes, known: true,
    };
  });

  // ── 音 ────────────────────────────────────
  const yinNotes: string[] = [];
  let yin = 90;
  const knownTones = chars.filter((c) => c.tone > 0);
  const unknownCount = chars.filter((c) => !c.known).length;

  const tonePattern = chars.map((c) => (c.tone > 0 ? String(c.tone) : "?")).join("-");
  const pingze = chars.map((c) => (c.tone > 0 ? (isPing(c.tone) ? "平" : "仄") : "?")).join("-");

  // 相邻同声调
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1], b = chars[i];
    if (a.known && b.known && a.tone === b.tone) {
      yin -= 10;
      yinNotes.push(`“${a.char}”与“${b.char}”同声调（${a.tone} 声），音调平直 -10`);
    }
    if (a.known && b.known && a.shengmu && a.shengmu === b.shengmu) {
      yin -= 8;
      yinNotes.push(`“${a.char}”与“${b.char}”双声（同声母 ${a.shengmu}）-8`);
    }
    if (a.known && b.known && a.yunmu && a.yunmu === b.yunmu && a.pinyin !== b.pinyin) {
      yin -= 6;
      yinNotes.push(`“${a.char}”与“${b.char}”叠韵（同韵母 ${a.yunmu}）-6`);
    }
  }
  // 全平/全仄
  if (knownTones.length >= 2 && knownTones.every((c) => isPing(c.tone))) {
    yin -= 5;
    yinNotes.push("全名皆为平声，缺乏仄声顿挫 -5");
  } else if (knownTones.length >= 2 && knownTones.every((c) => !isPing(c.tone))) {
    yin -= 3;
    yinNotes.push("全名皆为仄声，略显急促 -3");
  }
  // 声调起伏加分：相邻声调均不同
  let vary = 0;
  for (let i = 1; i < chars.length; i++) {
    if (chars[i - 1].known && chars[i].known && chars[i - 1].tone !== chars[i].tone) vary++;
  }
  if (vary === chars.length - 1 && chars.length >= 2) {
    yin += 6;
    yinNotes.push(`相邻字声调各有起伏，念读抑扬有致 +6`);
  }
  if (unknownCount > 0) {
    yin -= unknownCount * 12;
    yinNotes.push(`${unknownCount} 字不在音韵字典中（${chars.filter((c) => !c.known).map((c) => c.char).join("、")}）-${unknownCount * 12}`);
  }
  const yinScore = clamp(yin);
  if (yinNotes.length === 0) yinNotes.push("声调与声韵搭配自然，无拗口之处");

  // ── 形 ────────────────────────────────────
  const xingNotes: string[] = [];
  let xing = 90;
  const structureCounts: Record<string, number> = {};
  for (const c of chars) {
    structureCounts[c.structure] = (structureCounts[c.structure] || 0) + 1;
  }
  const knownStruct = chars.filter((c) => c.structure !== "未知");
  const distinctStruct = new Set(chars.map((c) => c.structure)).size;
  if (distinctStruct <= 1 && chars.length >= 2) {
    xing -= 12;
    xingNotes.push(`全部为${chars[0]?.structure ?? "未知"}结构，字形单一 -12`);
  } else if (distinctStruct === 2) {
    xing -= 5;
    xingNotes.push("字形结构仅两种，略显单调 -5");
  } else if (distinctStruct >= 3) {
    xing += 4;
    xingNotes.push(`字形结构多样（${distinctStruct} 种），错落有致 +4`);
  }
  // 相邻笔画差
  for (let i = 1; i < chars.length; i++) {
    const a = chars[i - 1], b = chars[i];
    if (a.strokes > 0 && b.strokes > 0) {
      const diff = Math.abs(a.strokes - b.strokes);
      if (diff > 12) {
        xing -= 6;
        xingNotes.push(`“${a.char}”(${a.strokes}画)与“${b.char}”(${b.strokes}画)笔画悬殊 -6`);
      } else if (diff > 8) {
        xing -= 3;
        xingNotes.push(`“${a.char}”与“${b.char}”笔画差 ${diff} 画，略失衡 -3`);
      }
    }
  }
  // 独体字稳重大气
  const dutil = chars.filter((c) => c.structure === "独体").length;
  if (dutil > 0 && chars.length >= 2) {
    xing += 2;
    xingNotes.push(`含 ${dutil} 个独体字（稳重大气）+2`);
  }
  const unknownStruct = chars.length - knownStruct.length;
  if (unknownStruct > 0) {
    xing -= unknownStruct * 5;
    xingNotes.push(`${unknownStruct} 字字形结构未知 -${unknownStruct * 5}`);
  }
  const xingScore = clamp(xing);
  if (xingNotes.length === 0) xingNotes.push("字形结构搭配均衡，笔画疏密得当");

  // ── 义 ────────────────────────────────────
  const yiNotes: string[] = [];
  let yi = 80;
  const meaningTags: Record<string, number> = {};
  for (const c of chars) {
    for (const m of c.meanings) {
      meaningTags[m] = (meaningTags[m] || 0) + 1;
    }
  }
  const knownCount = chars.filter((c) => c.known).length;
  yi += Math.min(10, knownCount * 5);
  if (knownCount > 0) yiNotes.push(`${knownCount}/${chars.length} 字收录于字义字典 +${Math.min(10, knownCount * 5)}`);
  if (Object.keys(meaningTags).length >= 4) {
    yi += 5;
    yiNotes.push(`字义标签 ${Object.keys(meaningTags).length} 类，意蕴丰富 +5`);
  }
  if (gender === "male") {
    const matched = Object.keys(meaningTags).filter((t) => MALE_TAGS.includes(t));
    if (matched.length > 0) {
      yi += 5;
      yiNotes.push(`字义（${matched.join("、")}）契合男命阳刚之气 +5`);
    }
  } else if (gender === "female") {
    const matched = Object.keys(meaningTags).filter((t) => FEMALE_TAGS.includes(t));
    if (matched.length > 0) {
      yi += 5;
      yiNotes.push(`字义（${matched.join("、")}）契合女命柔美之韵 +5`);
    }
  }
  if (unknownCount > 0) {
    yi -= unknownCount * 10;
    yiNotes.push(`${unknownCount} 字字义未收录 -${unknownCount * 10}`);
  }
  const yiScore = clamp(yi);
  if (yiNotes.length === 0) yiNotes.push("字义正向，无明显负面含义");

  // ── 总分与建议 ────────────────────────────
  const overallScore = clamp(Math.round(yinScore * 0.35 + xingScore * 0.3 + yiScore * 0.35));

  const suggestions: string[] = [];
  if (yinScore >= 85) suggestions.push(`音律上佳（${yinScore} 分）：声调起伏、无拗口，读来朗朗上口。`);
  else if (yinScore >= 60) suggestions.push(`音律尚可（${yinScore} 分）：可考虑调整相邻字声调或声母，增强顿挫感。`);
  else suggestions.push(`音律欠佳（${yinScore} 分）：建议替换同声调/同声母字，使念读抑扬有致。`);
  if (xingScore >= 85) suggestions.push(`字形均衡（${xingScore} 分）：结构错落、笔画疏密得当，书写美观。`);
  else if (xingScore < 60) suggestions.push(`字形欠均衡（${xingScore} 分）：笔画悬殊或结构单一，书写与视觉略逊。`);
  if (yiScore >= 85) suggestions.push(`义蕴深远（${yiScore} 分）：字义标签丰富且正面，寓意吉祥。`);
  else if (yiScore < 60) suggestions.push(`义蕴不足（${yiScore} 分）：部分字义未明，建议选用寓意明确的常用字。`);

  return {
    chars, tonePattern, pingze,
    yinScore, yinNotes,
    structureCounts, xingScore, xingNotes,
    meaningTags, yiScore, yiNotes,
    overallScore, suggestions,
  };
}

/** 字典统计导出（供 UI 展示） */
export function getYXYDictStats(): { total: number; surname: number; name: number } {
  return { total: DICT_STATS.total, surname: DICT_STATS.surnameZone, name: DICT_STATS.nameZone };
}
