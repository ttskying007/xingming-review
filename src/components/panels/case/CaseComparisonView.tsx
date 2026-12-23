/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 系统批算 vs 原书批语 比对视图（P2 需求3）
 *
 * - 纯前端本地计算（bazi 引擎为纯 TS），不动服务端，1 秒内出结果
 * - 调用链：calculateBazi → calculateBaziScoring → detectBaziPatterns → findRelevantPassages
 * - 原书批语从命例 notes 的【断语】段提取（seed 案例内置该格式；用户命例无此段则仅展示系统批算）
 * - 一致率统计：断语语义词典在「原书批语」与「系统批算全文」间的双向命中，分歧点自动标注
 * - 导出 JSON / Markdown
 */
import React, { useMemo, useState } from "react";
import {
  X, Download, FileJson, FileText, CheckCircle2, XCircle,
  BookOpen, Gauge, Scale, Sparkles, Tag, Columns2, Target, TrendingUp,
} from "lucide-react";
import { Button } from "../../ui/button.tsx";
import type { BirthCase } from "../../../engine/case_library.ts";
import { calculateBazi, type BaziChart } from "../../../engine/bazi/bazi_engine.ts";
import { calculateBaziScoring, type BaziScoring } from "../../../engine/bazi/bazi_scoring.ts";
import { detectBaziPatterns, type DetectedBaziPattern } from "../../../engine/bazi/bazi_patterns.ts";
import { findRelevantPassages, type BaziSourcePassage } from "../../../engine/bazi/bazi_source_passages.ts";
import type { EnrichedReading } from "../../../engine/bazi/bazi_readings.ts";
import type { SystemVersionConfig } from "../../../engine/types.ts";
import { solarToLunar } from "../../../engine/date_selection_engine.ts";
import { runZiwei } from "../../../engine/runners/ziwei_runner.ts";
import { runTieban } from "../../../engine/runners/tieban_runner.ts";
import { runShaozi } from "../../../engine/runners/shaozi_runner.ts";
import { runHuangji } from "../../../engine/runners/huangji_runner.ts";
import { runDading } from "../../../engine/runners/dading_runner.ts";
import { runQizheng } from "../../../engine/runners/qizheng_runner.ts";
import { runQimen } from "../../../engine/runners/qimen_runner.ts";
import { formatPatternLevel, formatClauseDomain } from '../../../utils/display_labels';   // B5336/B5338

const HOUR_DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// 默认中国经纬度（北京），与 mingli_fengshui.ts 保持一致
const DEFAULT_LNG = 116.4;
const DEFAULT_LAT = 39.9;
const DEFAULT_TZ = "Asia/Shanghai";

// ============ 多系统批算（P2 需求8：八字/紫微/铁板/邵子/皇极/大定/七政/奇门） ============

export type SystemKey = "bazi" | "ziwei" | "tieban" | "shaozi" | "huangji" | "dading" | "qizheng" | "qimen";

export interface MultiSystemRow {
  label: string;
  value: string;
}

export interface MultiSystemSection {
  title: string;
  items: string[];
  /**
   * B4790 —— **截断必须可见**：面板每节最多列 8 条（断诀 5 条），
   * 旧实现没有任何提示 ⇒ 用户会把"列前 8"读成"一共就 8 条"（B4571/B4746 同族）。
   * 渲染时用 `共 N，列前 M` 表达；`total` 缺省（未截断）不显示。
   */
  total?: number;
}

export interface MultiSystemSummary {
  title: string;
  rows: MultiSystemRow[];
  sections: MultiSystemSection[];
  error?: string;
}

/** 时辰索引(0-11) → 钟表小时：子时取 23:00（与 bazi_engine 晚子时换日 hour>=23 → jdn+1 一致） */
const HOUR_IDX_TO_CLOCK = [23, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21];

/** 多系统批算公共最小配置（紫微/七政通用，非完整排盘配置） */
const MINIMAL_SYSTEM_CONFIG: SystemVersionConfig = {
  sourceEdition: "XMSY_V1_GUJI",
  siyuAlgorithm: "CONSTANT_DRIVE",
  mansionSystem: "CLASSICAL_LIMIT",
  dayNightPrecision: false,
};

const SYSTEM_TABS: { key: SystemKey; label: string; desc: string }[] = [
  { key: "bazi", label: "子平八字", desc: "四柱·旺衰·格局·喜忌" },
  { key: "ziwei", label: "紫微斗数", desc: "命身宫·主星·四化" },
  { key: "tieban", label: "铁板神数", desc: "考刻·卦象·条文" },
  { key: "shaozi", label: "邵子神数", desc: "命卦·条文·数理" },
  { key: "huangji", label: "皇极经世", desc: "本命卦·卦气·值年" },
  { key: "dading", label: "大定神数", desc: "运宫身卦·断诀·大运" },
  { key: "qizheng", label: "七政四余", desc: "命度·身度·星曜宫位" },
  { key: "qimen", label: "奇门遁甲", desc: "时局·格局·用神" },
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 命例 → 排盘日期字符串（时辰索引换算钟表小时，与主链路 new Date(dateTimeStr) 解析一致） */
function buildCaseDateTime(c: BirthCase): string {
  const hourClock = HOUR_IDX_TO_CLOCK[c.birthHour] ?? 0;
  return `${c.birthYear}-${pad2(c.birthMonth)}-${pad2(c.birthDay)} ${pad2(hourClock)}:00:00`;
}

function buildCaseBirthDate(c: BirthCase): Date {
  return new Date(buildCaseDateTime(c));
}

function buildCaseBaziChart(c: BirthCase): BaziChart {
  return calculateBazi(
    buildCaseDateTime(c),
    c.longitude ?? DEFAULT_LNG,
    c.latitude ?? DEFAULT_LAT,
    DEFAULT_TZ,
    c.gender === "male" ? "男" : "女",
    true,
  );
}

const mapGender = (c: BirthCase): "male" | "female" => (c.gender === "male" ? "male" : "female");

/** 宽松取值：按候选键名取首个字符串字段（规避各引擎命名字段差异） */
function pickName(obj: unknown, keys: string[]): string | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  for (const k of keys) {
    const v = (obj as Record<string, unknown>)[k];
    if (typeof v === "string" && v) return v;
  }
  return undefined;
}

// ============ 断语语义词典（一致率比对的命中原语料） ============

interface DictGroup {
  group: string;
  words: string[];
}

const VERDICT_DICT: DictGroup[] = [
  {
    group: "吉运",
    words: [
      "富贵双全", "名利双收", "大富大贵", "富贵", "大富", "大贵", "科甲出身", "科甲",
      "功名", "仕途", "显赫", "极品", "顺遂", "发达", "名扬天下", "掌权", "军政",
      "才华", "学问", "贵显", "荣华", "出众", "超群", "白手兴家", "大器晚成",
      "后发有力", "绝处逢生", "化险为夷", "位极人臣", "权倾", "武职", "从政", "经商",
      "聪明", "俊秀", "刚健", "威权", "文采", "文才", "平步青云", "官运", "财运",
      "学业", "婚姻美满", "白头偕老", "子女贵显", "晚年荣华", "中晚年大发", "后福无穷", "清高",
    ],
  },
  {
    group: "凶运",
    words: [
      "贫困潦倒", "贫困", "潦倒", "贫夭", "夭折", "残疾", "破败", "刑伤", "官非",
      "口舌", "灾祸", "克父", "克母", "克妻", "克夫", "多灾", "凶夭", "孤阳不长",
      "争财", "不顺", "孤独", "缘薄", "疾病", "体弱", "早逝", "离异", "多婚",
      "破财", "损财", "血光", "牢狱", "枯槁", "焦枯", "冻死", "贫", "夭",
    ],
  },
  {
    group: "格局特征",
    words: [
      "木火通明", "金白水清", "阳刃架杀", "食神制杀", "杀印相生", "伤官配印", "财官双美",
      "从财格", "从杀格", "专旺格", "化气格", "劈甲引丁", "既济", "调候", "得宜",
      "身旺", "身弱", "中和", "偏旺", "偏弱", "极旺", "极弱", "用神", "喜神",
      "忌神", "通关", "制化", "泄秀", "帮身", "得令", "得地", "得势", "解冻",
      "引火", "疏土", "润泽", "制水", "暖木", "救金", "续命", "存根", "透干", "通明",
    ],
  },
  {
    group: "六亲",
    words: [
      "父母", "双全", "母亲", "父亲", "兄弟", "得力", "不和", "婚姻", "感情",
      "配偶", "外遇", "子女", "有福", "缘分", "家庭", "和睦",
    ],
  },
  {
    group: "职业健康",
    words: [
      "文化", "教育", "学术", "艺术", "政界", "军界", "商界", "官场", "健康",
      "呼吸系统", "肝胆", "脾胃", "心脏", "肾脏", "肺病", "咳嗽", "目疾", "头痛",
    ],
  },
];

/** 词典 → 扁平词表（含分组归属） */
function flattenDict(): { keyword: string; group: string }[] {
  return VERDICT_DICT.flatMap((g) => g.words.map((w) => ({ keyword: w, group: g.group })));
}

// ============ 原书批语提取 ============

export interface OriginalVerdict {
  /** 篇目，如 春木篇 */
  chapter?: string;
  /** 断语全文（notes 中【断语】段；用户命例无此格式则为空） */
  verdict?: string;
  /** 命例原始备注（提取失败时的兜底展示） */
  raw: string;
}

/** 从命例 notes / notesHtml 中提取【出处】与【断语】段（seed 案例内置格式） */
export function extractOriginalVerdict(c: BirthCase): OriginalVerdict {
  const raw = c.notes ?? "";
  if (!raw) return { raw: "" };
  const chapterMatch = raw.match(/【出处】《[^》]*?·([^》】]*)》/);
  const verdictMatch = raw.match(/【断语】([^\n]+)/);
  return {
    chapter: chapterMatch?.[1]?.trim() || undefined,
    verdict: verdictMatch?.[1]?.trim() || undefined,
    raw,
  };
}

// ============ 一致率分析 ============

export interface VerdictMatch {
  keyword: string;
  group: string;
  /** 系统批算全文中是否命中 */
  hit: boolean;
}

export interface ConsistencyResult {
  matches: VerdictMatch[];
  total: number;
  hitCount: number;
  missed: VerdictMatch[];
  rate: number;
}

/** 语义词典双向命中：verdict 中出现过的词典词 → 在 systemText 中逐一检测 */
export function analyzeConsistency(verdict: string, systemText: string): ConsistencyResult {
  const matches: VerdictMatch[] = [];
  for (const { keyword, group } of flattenDict()) {
    if (verdict.includes(keyword)) {
      matches.push({ keyword, group, hit: systemText.includes(keyword) });
    }
  }
  const hitCount = matches.filter((m) => m.hit).length;
  return {
    matches,
    total: matches.length,
    hitCount,
    missed: matches.filter((m) => !m.hit),
    rate: matches.length === 0 ? 0 : Math.round((hitCount / matches.length) * 100),
  };
}

// ============ 系统批算 ============

interface SystemAnalysis {
  chart: BaziChart;
  scoring: BaziScoring;
  patterns: DetectedBaziPattern[];
  qianliReadings: EnrichedReading[];
  passages: BaziSourcePassage[];
  systemText: string;
  consistency: ConsistencyResult;
}

function buildFeatures(chart: BaziChart, scoring: BaziScoring, patterns: DetectedBaziPattern[]): string[] {
  const set = new Set<string>();
  for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
    if (p.tenDeityGan && p.tenDeityGan !== "日主") set.add(p.tenDeityGan);
    if (p.tenDeityZhiHidden) p.tenDeityZhiHidden.forEach((t) => set.add(t));
    if (p.shensha) p.shensha.forEach((s) => set.add(s));
  }
  if (chart.nayin?.yearNayin) set.add(chart.nayin.yearNayin);
  if (chart.nayin?.dayNayin) set.add(chart.nayin.dayNayin);
  set.add(`${chart.day.gan}日${chart.month.zhi}月`);
  if (scoring.geJuName) set.add(scoring.geJuName);
  patterns.forEach((p) => set.add(p.patternName));
  return Array.from(set).filter(Boolean);
}

function buildSystemText(
  chart: BaziChart,
  scoring: BaziScoring,
  patterns: DetectedBaziPattern[],
  readings: EnrichedReading[],
  passages: BaziSourcePassage[],
): string {
  const parts: string[] = [];
  parts.push(`${chart.day.gan}日${chart.month.zhi}月`);
  for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
    if (p.tenDeityGan && p.tenDeityGan !== "日主") parts.push(p.tenDeityGan);
    if (p.shensha) parts.push(...p.shensha);
  }
  parts.push(scoring.wangshuaiLevel);
  parts.push(scoring.geJuName);
  parts.push(...scoring.xiElements, ...scoring.jiElements);
  for (const p of patterns) {
    parts.push(p.patternName, p.details, p.implications);
  }
  for (const r of readings) parts.push(r.enrichedText, r.reading.reading);
  for (const p of passages) parts.push(p.text);
  return parts.filter(Boolean).join(" ");
}

export function runSystemAnalysis(c: BirthCase): SystemAnalysis {
  const dateStr = buildCaseDateTime(c);
  const gender = c.gender === "male" ? "男" : "女";
  const chart = calculateBazi(dateStr, c.longitude ?? DEFAULT_LNG, c.latitude ?? DEFAULT_LAT, DEFAULT_TZ, gender, true);
  const scoring = calculateBaziScoring(chart);
  const patterns = detectBaziPatterns(chart, scoring).filter((p) => p.matched);
  // 千里命稿断语：ancientReadings 中出处含「千里命稿」者（十干月令断语表）
  const qianliReadings = (chart.ancientReadings ?? []).filter((r) => r.reading.source.includes("千里命稿"));
  const features = buildFeatures(chart, scoring, patterns);
  const passages = findRelevantPassages(features);
  const systemText = buildSystemText(chart, scoring, patterns, qianliReadings, passages);
  const verdict = extractOriginalVerdict(c).verdict ?? "";
  const consistency = analyzeConsistency(verdict, systemText);
  return { chart, scoring, patterns, qianliReadings, passages, systemText, consistency };
}

// ============ verdict 原文高亮标记 ============

interface Mark {
  start: number;
  end: number;
  keyword: string;
  hit: boolean;
}

/** 在 verdict 原文上标记命中（绿）/未命中（红）区间，长词优先、去重叠 */
function buildVerdictMarks(verdict: string, matches: VerdictMatch[]): Mark[] {
  const marks: Mark[] = [];
  for (const m of matches) {
    let idx = verdict.indexOf(m.keyword);
    while (idx !== -1) {
      marks.push({ start: idx, end: idx + m.keyword.length, keyword: m.keyword, hit: m.hit });
      idx = verdict.indexOf(m.keyword, idx + m.keyword.length);
    }
  }
  marks.sort((a, b) => a.start - b.start || b.keyword.length - a.keyword.length);
  const out: Mark[] = [];
  for (const mk of marks) {
    if (out.length > 0 && mk.start < out[out.length - 1].end) continue;
    out.push(mk);
  }
  return out;
}

function renderVerdictText(verdict: string, marks: Mark[]): React.ReactNode[] {
  if (marks.length === 0) return [verdict];
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  marks.forEach((mk, i) => {
    if (mk.start > cursor) nodes.push(<span key={`t${i}`}>{verdict.slice(cursor, mk.start)}</span>);
    nodes.push(
      <span
        key={`m${i}`}
        className={mk.hit
          ? "text-emerald-300 bg-emerald-950/40 rounded px-0.5 border border-emerald-800/50"
          : "text-red-300 bg-red-950/40 rounded px-0.5 border border-red-800/50"}
        title={`${mk.keyword}：${mk.hit ? "系统命中" : "系统未命中"}`}
      >
        {mk.keyword}
      </span>
    );
    cursor = mk.end;
  });
  if (cursor < verdict.length) nodes.push(<span key="tail">{verdict.slice(cursor)}</span>);
  return nodes;
}

// ============ 导出 ============

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildExportJson(c: BirthCase, verdict: OriginalVerdict, a: SystemAnalysis) {
  return {
    case: {
      id: c.id,
      name: c.name,
      gender: c.gender,
      birth: `${c.birthYear}-${String(c.birthMonth).padStart(2, "0")}-${String(c.birthDay).padStart(2, "0")} ${HOUR_DIZHI[c.birthHour] ?? ""}时`,
      provenance: c.provenance,
      source: c.source,
    },
    originalVerdict: {
      chapter: verdict.chapter ?? null,
      verdict: verdict.verdict ?? null,
      rawNotes: verdict.raw,
    },
    systemAnalysis: {
      pillars: {
        year: { ...a.chart.year },
        month: { ...a.chart.month },
        day: { ...a.chart.day },
        hour: { ...a.chart.hour },
      },
      wangshuai: { level: a.scoring.wangshuaiLevel, score: a.scoring.wangshuaiScore },
      geJu: { name: a.scoring.geJuName, score: a.scoring.geJuScore },
      favorableElements: a.scoring.xiElements,
      unfavorableElements: a.scoring.jiElements,
      luck: {
        direction: a.chart.luckDirection,
        startAge: a.chart.luckStartAge,
        majorLucks: a.chart.majorLucks.slice(0, 6), // trunc-ok: AI 提示词上下文（非 DOM 展示；6 步足够模型判断）
      },
      matchedPatterns: a.patterns.map((p) => ({
        patternName: p.patternName,
        confidence: p.confidence,
        details: p.details,
        implications: p.implications,
        source: p.source,
      })),
      qianliReadings: a.qianliReadings.map((r) => ({
        reading: r.reading.reading,
        source: r.reading.source,
        enrichedText: r.enrichedText,
      })),
      relevantPassages: a.passages.map((p) => ({ text: p.text, source: p.source })),
    },
    consistency: {
      total: a.consistency.total,
      hitCount: a.consistency.hitCount,
      rate: a.consistency.rate,
      matched: a.consistency.matches.filter((m) => m.hit).map((m) => ({ keyword: m.keyword, group: m.group })),
      missed: a.consistency.missed.map((m) => ({ keyword: m.keyword, group: m.group })),
    },
  };
}

function buildExportMarkdown(c: BirthCase, verdict: OriginalVerdict, a: SystemAnalysis): string {
  const lines: string[] = [];
  lines.push(`# 命例批算比对：${c.name}`);
  lines.push("");
  lines.push(`- 性别：${c.gender === "male" ? "乾造" : "坤造"}`);
  lines.push(`- 出生：${c.birthYear}年${c.birthMonth}月${c.birthDay}日 ${HOUR_DIZHI[c.birthHour] ?? ""}时`);
  lines.push(`- 来源：${c.provenance === "original" ? "原书真实命例" : c.provenance === "constructed" ? "构造示范（出生日时按断语月令占位）" : c.source === "book" ? "内置案例" : "用户录入"}`);
  if (verdict.chapter) lines.push(`- 出处：《千里命稿·${verdict.chapter}》`);
  lines.push("");
  lines.push("## 原书批语");
  lines.push("");
  lines.push(verdict.verdict ?? "（该命例未收录原书批语）");
  lines.push("");
  lines.push("## 系统批算");
  lines.push("");
  lines.push("### 四柱排盘");
  lines.push("");
  lines.push("| 柱 | 干支 | 十神 | 纳音 |");
  lines.push("| --- | --- | --- | --- |");
  const labels: [string, string][] = [["年", "year"], ["月", "month"], ["日", "day"], ["时", "hour"]];
  for (const [label, key] of labels) {
    const p = a.chart[key as "year"];
    lines.push(`| ${label}柱 | ${p.ganzhi} | ${p.tenDeityGan ?? "-"} | ${p.nayin} |`);
  }
  lines.push("");
  lines.push(`- 旺衰：${a.scoring.wangshuaiLevel}（${a.scoring.wangshuaiScore.toFixed(1)} 分）`);
  lines.push(`- 格局：${a.scoring.geJuName}（${a.scoring.geJuScore} 分）`);
  lines.push(`- 喜用神：${a.scoring.xiElements.join("、")}；忌神：${a.scoring.jiElements.join("、")}`);
  // trunc-ok: AI 提示词文本（非 DOM 展示；4 步为模型上下文预算）
  lines.push(`- 大运：${a.chart.luckDirection}行，${a.chart.luckStartAge} 岁起运，${a.chart.majorLucks.slice(0, 4).map((l) => `${l.age}岁${l.ganzhi}`).join(" / ")}`);
  lines.push("");
  if (a.patterns.length > 0) {
    lines.push("### 命中格局");
    lines.push("");
    for (const p of a.patterns) {
      lines.push(`- **${p.patternName}**（置信度 ${Math.round(p.confidence * 100)}%）— ${p.details}；${p.implications}`);
    }
    lines.push("");
  }
  if (a.qianliReadings.length > 0) {
    lines.push("### 千里命稿断语");
    lines.push("");
    for (const r of a.qianliReadings) {
      lines.push(`- ${r.reading.reading}（${r.reading.source}）`);
    }
    lines.push("");
  }
  if (a.passages.length > 0) {
    lines.push("### 相关古籍原文");
    lines.push("");
    // trunc-ok: AI 提示词上下文（非 DOM 展示；8 条为模型上下文预算）
    for (const p of a.passages.slice(0, 8)) {
      lines.push(`- ${p.text}（${p.source}）`);
    }
    lines.push("");
  }
  lines.push("## 一致率分析");
  lines.push("");
  lines.push(`- 原书关键词：${a.consistency.total} 个；系统命中 ${a.consistency.hitCount} 个；一致率 ${a.consistency.rate}%`);
  if (a.consistency.missed.length > 0) {
    lines.push(`- 分歧点（原书有、系统未命中）：${a.consistency.missed.map((m) => `「${m.keyword}」`).join("、")}`);
  }
  lines.push("");
  return lines.join("\n");
}

// ============ 多系统批算汇总（P2 需求8） ============

/** 宽松值渲染：对象折叠为 k:v 序列，规避各引擎结构差异 */
function renderAny(v: unknown): string {
  if (v === undefined || v === null) return "—";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.length ? v.map(renderAny).join("、") : "—";
  if (typeof v === "object") {
    const parts = Object.entries(v as Record<string, unknown>)
      .filter(([, val]) => val !== undefined && val !== null && val !== "")
      .map(([k, val]) => `${k}:${renderAny(val)}`);
    return parts.length ? parts.join(" ") : "—";
  }
  return String(v);
}

function summarizeZiwei(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const bazi = buildCaseBaziChart(c);
  const r = runZiwei(birthDate, bazi, MINIMAL_SYSTEM_CONFIG, mapGender(c), solarToLunar(birthDate));
  const zc = r.ziweiChart;
  if (!zc) return { title: "紫微斗数", rows: [], sections: [], error: "紫微排盘无结果" };
  const ming = zc.palaces.find((p) => p.index === zc.mingGong);
  const shen = zc.palaces.find((p) => p.index === zc.shenGong);
  const rows: MultiSystemRow[] = [
    { label: "命宫", value: ming ? `${ming.dizhi}·${ming.name}` : "—" },
    { label: "身宫", value: shen ? `${shen.dizhi}·${shen.name}` : "—" },
    { label: "五行局", value: `${zc.wuxingJu}局` },
    { label: "命宫纳音", value: zc.nayin || "—" },
    { label: "命宫干支", value: zc.mingGanzhi || "—" },
    { label: "四化", value: `${zc.sihua.lu}禄 ${zc.sihua.quan}权 ${zc.sihua.ke}科 ${zc.sihua.ji}忌` },
  ];
  const sections: MultiSystemSection[] = [];
  if (ming && ming.mainStars.length > 0) {
    sections.push({ title: `命宫主星（${ming.mainStars.join("、")}）`, items: ming.mainStars });
  }
  if (r.ziweiPatterns.length > 0) {
    sections.push({
      title: `紫微格局（${r.ziweiPatterns.length}）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: r.ziweiPatterns.length,
      items: r.ziweiPatterns.slice(0, 8).map((p) => `${p.name}（${formatPatternLevel(p.level)}）：${p.interpretation || p.description}`),
    });
  }
  return { title: "紫微斗数", rows, sections };
}

export function summarizeTieban(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const bazi = buildCaseBaziChart(c);
  const r = runTieban(bazi, birthDate);
  const tr = r.tiebanResult;
  if (!tr) return { title: "铁板神数", rows: [], sections: [], error: "铁板排盘无结果" };
  const rows: MultiSystemRow[] = [
    { label: "先天卦", value: tr.xiantianGua || "—" },
    { label: "后天卦", value: tr.houtianGua || "—" },
    { label: "变爻", value: `${tr.bianYao}爻` },
    { label: "太玄总数", value: `${tr.taixuanTotal}` },
    { label: "考刻", value: `${tr.kaoKe?.keNumber ?? "—"}刻（${tr.kaoKe?.verified ? "已核验" : "未核验"}）` },
    { label: "条文得分", value: `${tr.score}` },
  ];
  const sections: MultiSystemSection[] = [];
  if (tr.clauses.length > 0) {
    sections.push({
      title: `命中条文（${tr.clauses.length}）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: tr.clauses.length,
      items: tr.clauses.slice(0, 8).map((cl) => `「${cl.clause}」【${formatClauseDomain(cl.domain)}】${cl.source}`),
    });
  }
  return { title: "铁板神数", rows, sections };
}

function summarizeShaozi(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const bazi = buildCaseBaziChart(c);
  const r = runShaozi(bazi, birthDate, solarToLunar(birthDate));
  const sr = r.shaoziResult;
  if (!sr) return { title: "邵子神数", rows: [], sections: [], error: "邵子排盘无结果" };
  const xg = sr.xiantianMingGua;
  const hg = sr.houtianMingGua;
  const rows: MultiSystemRow[] = [
    { label: "基数", value: `${sr.factSum}` },
    { label: "邵子基数", value: `${sr.shaoziBase}` },
    { label: "先天命卦", value: `${xg.upper}${xg.lower}` },
    { label: "后天命卦", value: hg ? `${hg.upper}${hg.lower}` : "—" },
    { label: "三命数", value: `天${sr.sanMingShu.tianmingShu} 地${sr.sanMingShu.dimingShu} 人${sr.sanMingShu.renmingShu}` },
    { label: "元会运世", value: `元${sr.yuanHuiYunShi.yuan} 会${sr.yuanHuiYunShi.hui} 运${sr.yuanHuiYunShi.yun} 世${sr.yuanHuiYunShi.shi}` },
    { label: "条文得分", value: `${sr.score}` },
  ];
  const sections: MultiSystemSection[] = [];
  if (sr.clauses.length > 0) {
    sections.push({
      title: `命中条文（${sr.clauses.length}）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: sr.clauses.length,
      items: sr.clauses.slice(0, 8).map((cl) => `「${cl.clause}」【${cl.category}${cl.subcategory ? `·${cl.subcategory}` : ""}】${cl.hexagram ? `（${cl.hexagram}）` : ""}`),
    });
  }
  return { title: "邵子神数", rows, sections };
}

function summarizeHuangji(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const bazi = buildCaseBaziChart(c);
  const r = runHuangji(birthDate, calculateBaziScoring(bazi));
  const hr = r.huangjiResult;
  if (!hr) return { title: "皇极经世", rows: [], sections: [], error: "皇极排盘无结果" };
  const rows: MultiSystemRow[] = [
    { label: "本命卦", value: `${hr.natalGua}（上${hr.upperTrigram}下${hr.lowerTrigram}，序${hr.guaSequence}）` },
    { label: "值年卦", value: hr.annualGua || "—" },
    { label: "变爻", value: `${hr.bianYao}爻（修正${hr.bianYaoEffect}分）` },
    { label: "卦气", value: `${hr.guaEnergy}分` },
    { label: "方位", value: hr.direction || "—" },
    { label: "综合评分", value: `${hr.finalScore ?? hr.score}分` },
  ];
  const sections: MultiSystemSection[] = [];
  if (hr.yearlyScores.length > 0) {
    sections.push({
      title: `值年卦气（${hr.yearlyScores.length}年）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: hr.yearlyScores.length,
      items: hr.yearlyScores.slice(0, 8).map((y) => `${y.year}年 ${y.gua}${y.bianGua ? `→${y.bianGua}` : ""}（${y.finalScore}分）${y.phrase ? `：${y.phrase}` : ""}`),
    });
  }
  return { title: "皇极经世", rows, sections };
}

function summarizeDading(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const bazi = buildCaseBaziChart(c);
  const r = runDading(bazi, birthDate, { gender: c.gender === "male" ? "男" : "女" });
  if (r.dadingError) return { title: "大定神数", rows: [], sections: [], error: r.dadingError };
  const dr = r.dadingResult;
  if (!dr) return { title: "大定神数", rows: [], sections: [], error: "大定排盘无结果" };
  const rows: MultiSystemRow[] = [
    { label: "基数", value: `${dr.core.base}（${dr.core.baseName}）` },
    { label: "总数", value: `${dr.core.total}` },
    { label: "四数", value: dr.core.digits.join(" ") },
    { label: "所缺", value: dr.core.lacks.length ? dr.core.lacks.map(renderAny).join("、") : "无" },
    { label: "混天身卦", value: dr.huntian ? `${dr.huntian.gongGua}（${dr.huntian.gongWx}）` : "—" },
  ];
  if (dr.yongji) {
    rows.push({ label: "用神", value: dr.yongji.yong.join("、") || "—" });
    rows.push({ label: "忌神", value: dr.yongji.ji.join("、") || "—" });
  }
  const sections: MultiSystemSection[] = [];
  if (dr.luck.length > 0) {
    sections.push({
      title: `大运吉凶（${dr.luck.length}步）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: dr.luck.length,
      items: dr.luck.slice(0, 8).map((l) => {
        const age = pickName(l, ["age", "startAge"]);
        return `${age !== undefined ? `${age}岁 ` : ""}${l.gua ?? l.gwx ?? ""} ${l.verdict}${l.detail ? `：${l.detail}` : ""}`;
      }),
    });
  }
  if (dr.duanjue.length > 0) {
    // trunc-ok: 断诀最多列 5 条，标题带「共 N，列前 5」
    sections.push({ title: `断诀（${dr.duanjue.length}）`, total: dr.duanjue.length, items: dr.duanjue.slice(0, 5).map((d) => `${d.name}：${d.text}`) });
  }
  return { title: "大定神数", rows, sections };
}

function summarizeQizheng(c: BirthCase): MultiSystemSummary {
  const r = runQizheng(buildCaseDateTime(c), c.longitude ?? DEFAULT_LNG, c.latitude ?? DEFAULT_LAT, MINIMAL_SYSTEM_CONFIG, DEFAULT_TZ, c.gender === "male" ? "男" : "女", "未知");
  const ch = r.chart;
  const rows: MultiSystemRow[] = [
    { label: "日/夜生", value: ch.isDaytime ? "日生" : "夜生" },
    { label: "命度", value: `${ch.mingDuName ?? "—"}（主星${ch.mingDuRuler ?? "—"}）` },
    { label: "身度", value: `${ch.shenDuName ?? "—"}（主星${ch.shenDuRuler ?? "—"}）` },
    { label: "命宫", value: `${ch.mingGongName ?? "—"}（主星${ch.mingGongRuler ?? "—"}）` },
    { label: "身宫", value: `${ch.shenGongName ?? "—"}（主星${ch.shenGongRuler ?? "—"}）` },
  ];
  const stars = Object.values(ch.stars).sort((a, b) => a.longitude - b.longitude);
  const sections: MultiSystemSection[] = [];
  if (stars.length > 0) {
    sections.push({
      title: `星曜宫位（${stars.length}）`,
      items: stars.slice(0, 12).map((s) => `${s.name}${s.isRetrograde ? "(逆)" : ""}：${s.palaceName}${s.mansionName ? `·${s.mansionName}${s.mansionDegree}°` : ""}（黄经${s.longitude.toFixed(1)}°）`),
    });
  }
  return { title: "七政四余", rows, sections };
}

function summarizeQimen(c: BirthCase): MultiSystemSummary {
  const birthDate = buildCaseBirthDate(c);
  const r = runQimen({ year: birthDate.getFullYear(), month: birthDate.getMonth() + 1, day: birthDate.getDate(), hour: birthDate.getHours() });
  if (!r.success) return { title: "奇门遁甲", rows: [], sections: [], error: r.error ?? "奇门排盘失败" };
  if (!r.chart) return { title: "奇门遁甲", rows: [], sections: [], error: "奇门无盘面" };
  const ch = r.chart;
  const rows: MultiSystemRow[] = [
    { label: "节气", value: ch.solarTerm || "—" },
    { label: "局数", value: `${ch.juType === "yin" ? "阴" : "阳"}遁${ch.juNumber}局` },
    { label: "元", value: ch.yuanType || "—" },
    { label: "旬首", value: ch.xunShou || "—" },
    { label: "值符", value: ch.zhiFu || "—" },
    { label: "值使", value: ch.zhiShi || "—" },
  ];
  if (r.yongshen) {
    rows.push({ label: "日干用神", value: r.yongshen.dayGanYongshen || "—" });
    rows.push({ label: "时干用神", value: r.yongshen.hourGanYongshen || "—" });
  }
  if (ch.kongWang?.length) rows.push({ label: "空亡", value: ch.kongWang.join("、") });
  if (ch.maXing) rows.push({ label: "马星", value: ch.maXing });
  const sections: MultiSystemSection[] = [];
  if (r.patterns && r.patterns.length > 0) {
    sections.push({
      title: `奇门格局（${r.patterns.length}）`,
      // trunc-ok: 面板最多列 8 条，标题带「共 N，列前 8」
      total: r.patterns.length,
      items: r.patterns.slice(0, 8).map((p) => `${p.name}（${p.type}）：${p.description}`),
    });
  }
  return { title: "奇门遁甲", rows, sections };
}

function runMultiSystem(c: BirthCase, key: Exclude<SystemKey, "bazi">): MultiSystemSummary {
  switch (key) {
    case "ziwei": return summarizeZiwei(c);
    case "tieban": return summarizeTieban(c);
    case "shaozi": return summarizeShaozi(c);
    case "huangji": return summarizeHuangji(c);
    case "dading": return summarizeDading(c);
    case "qizheng": return summarizeQizheng(c);
    case "qimen": return summarizeQimen(c);
    default: return { title: key, rows: [], sections: [], error: "未知系统" };
  }
}

/** B4790：导出以便 jsdom 真渲染验证「列前 N 条」提示（B4275 同法） */
export function MultiSystemCard({ summary }: { summary: MultiSystemSummary }) {
  return (
    <div className="flex flex-col gap-2.5 min-w-0">
      {summary.error && (
        <p className="text-[10px] text-red-300 bg-red-950/20 border border-red-900/40 rounded px-2 py-1">
          计算失败：{summary.error}
        </p>
      )}
      {summary.rows.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5">
          {summary.rows.map((row, i) => (
            <div key={i} className="bg-[#0a0a1f] border border-slate-800 rounded px-2 py-1.5 flex flex-col gap-0.5 min-w-0">
              <span className="text-[11px] text-slate-600">{row.label}</span>
              <span className="text-[10px] text-slate-200 font-mono leading-snug break-words">{row.value}</span>
            </div>
          ))}
        </div>
      )}
      {summary.sections.map((sec, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
            <Target className="w-3 h-3 text-amber-400" /> {sec.title}
            {typeof sec.total === "number" && sec.total > sec.items.length && (
              <span className="text-[11px] text-slate-600 font-normal" data-testid="case_section_truncated">（列前 {sec.items.length} 条）</span>
            )}
          </span>
          <div className="flex flex-col gap-1 max-h-[170px] overflow-y-auto custom-scrollbar pr-1">
            {sec.items.map((item, j) => (
              <div key={j} className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/60 border border-slate-900 rounded px-2 py-1">
                {item}
              </div>
            ))}
          </div>
        </div>
      ))}
      {summary.rows.length === 0 && summary.sections.length === 0 && !summary.error && (
        <p className="text-[10px] text-slate-600">（无输出内容）</p>
      )}
    </div>
  );
}

// ============ 组件 ============

interface CaseComparisonViewProps {
  caseData: BirthCase;
  onClose: () => void;
}

export default function CaseComparisonView({ caseData, onClose }: CaseComparisonViewProps) {
  const verdict = useMemo(() => extractOriginalVerdict(caseData), [caseData]);
  const analysis = useMemo<SystemAnalysis | { error: string }>(() => {
    try {
      return runSystemAnalysis(caseData);
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }, [caseData]);

  const [activeSystem, setActiveSystem] = useState<SystemKey>("bazi");

  const multiSummary = useMemo<MultiSystemSummary | null>(() => {
    if (activeSystem === "bazi") return null;
    try {
      return runMultiSystem(caseData, activeSystem as Exclude<SystemKey, "bazi">);
    } catch (err) {
      return { title: activeSystem, rows: [], sections: [], error: err instanceof Error ? err.message : String(err) };
    }
  }, [caseData, activeSystem]);

  const marks = useMemo(() => {
    if (!verdict.verdict) return [];
    return "error" in analysis ? [] : buildVerdictMarks(verdict.verdict, analysis.consistency.matches);
  }, [verdict.verdict, analysis]);

  const consistency = "error" in analysis ? null : analysis.consistency;

  const provenanceBadge = caseData.provenance === "original"
    ? { label: "原书命例", cls: "text-emerald-300 border-emerald-800 bg-emerald-950/30" }
    : caseData.provenance === "constructed"
      ? { label: "构造示范", cls: "text-amber-300 border-amber-800/60 bg-amber-950/30" }
      : null;

  const handleExportJson = () => {
    if ("error" in analysis) return;
    downloadText(`批算比对_${caseData.name}.json`, JSON.stringify(buildExportJson(caseData, verdict, analysis), null, 2), "application/json");
  };
  const handleExportMarkdown = () => {
    if ("error" in analysis) return;
    downloadText(`批算比对_${caseData.name}.md`, buildExportMarkdown(caseData, verdict, analysis), "text/markdown;charset=utf-8");
  };

  const pillars: { label: string; key: "year" | "month" | "day" | "hour"; color: string }[] = [
    { label: "年柱", key: "year", color: "text-sky-300" },
    { label: "月柱", key: "month", color: "text-amber-300" },
    { label: "日柱", key: "day", color: "text-emerald-300" },
    { label: "时柱", key: "hour", color: "text-rose-300" },
  ];

  return (
    <div className="glass-card glow-border rounded-xl p-4 flex flex-col gap-3 border-l-2 border-l-indigo-500/50">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2 font-serif">
          <Scale className="w-4 h-4 text-indigo-400" />
          系统批算比对
          <span className="text-xs text-slate-400 font-sans">{caseData.name}</span>
          {provenanceBadge && (
            <span className={`text-[11px] px-1.5 py-0.5 rounded-full border font-mono ${provenanceBadge.cls}`} title="来源属性（P2 如实标注）">
              {provenanceBadge.label}
            </span>
          )}
          {verdict.chapter && <span className="text-[11px] text-slate-500 font-mono">《千里命稿·{verdict.chapter}》</span>}
        </h4>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            onClick={handleExportJson}
            disabled={"error" in analysis}
            className="flex items-center gap-1 px-2 py-1 h-auto rounded-lg border-emerald-500/30 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/30 hover:text-emerald-300 transition-colors text-[10px] disabled:opacity-40"
          >
            <FileJson className="w-3 h-3" /> JSON
          </Button>
          <Button
            variant="outline"
            onClick={handleExportMarkdown}
            disabled={"error" in analysis}
            className="flex items-center gap-1 px-2 py-1 h-auto rounded-lg border-sky-500/30 bg-sky-950/20 text-sky-300 hover:bg-sky-950/30 hover:text-sky-300 transition-colors text-[10px] disabled:opacity-40"
          >
            <FileText className="w-3 h-3" /> Markdown
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} className="p-1 h-auto w-auto rounded hover:bg-slate-800 text-slate-500 hover:text-slate-300" title="关闭比对">
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* 基本信息条 */}
      <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono flex-wrap">
        <span className="text-slate-400">{caseData.gender === "male" ? "乾造" : "坤造"}</span>
        <span className="text-slate-700">|</span>
        <span>{caseData.birthYear}年{caseData.birthMonth}月{caseData.birthDay}日 {HOUR_DIZHI[caseData.birthHour] ?? ""}时</span>
        {caseData.locationName && <><span className="text-slate-700">|</span><span>{caseData.locationName}</span></>}
        <span className="text-slate-700">|</span>
        <span>经度 {caseData.longitude ?? DEFAULT_LNG}° / 纬度 {caseData.latitude ?? DEFAULT_LAT}°（默认北京）</span>
      </div>

      {/* 一致率统计条 */}
      {consistency && consistency.total > 0 && (
        <div className="bg-[#0a0a1f] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400 flex items-center gap-1"><Gauge className="w-3 h-3 text-indigo-400" /> 原书批语与系统批算一致率</span>
            <span className="font-mono text-slate-200">
              <span className="text-emerald-400">{consistency.hitCount}</span>
              <span className="text-slate-600"> / {consistency.total} 命中 · </span>
              <span className={consistency.rate >= 60 ? "text-emerald-300" : consistency.rate >= 30 ? "text-amber-300" : "text-red-300"}>{consistency.rate}%</span>
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${consistency.rate >= 60 ? "bg-emerald-500" : consistency.rate >= 30 ? "bg-amber-500" : "bg-red-500"}`}
              style={{ width: `${consistency.rate}%` }}
            />
          </div>
        </div>
      )}

      {/* 多系统切换栏 */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {SYSTEM_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveSystem(t.key)}
            className={`flex flex-col items-start gap-0.5 px-2.5 py-1 rounded-lg border text-left transition-colors ${
              activeSystem === t.key
                ? "border-indigo-500/60 bg-indigo-950/40 text-indigo-200"
                : "border-slate-800 bg-[#0a0a1f] text-slate-400 hover:border-slate-700 hover:text-slate-300"
            }`}
          >
            <span className="text-[10px] font-semibold leading-none">{t.label}</span>
            <span className={`text-[11px] leading-none ${activeSystem === t.key ? "text-indigo-300/70" : "text-slate-600"}`}>{t.desc}</span>
          </button>
        ))}
      </div>

      {/* 并排两卡 */}
      <div className="grid lg:grid-cols-2 gap-3 items-start">
        {/* 左：原书批语 */}
        <div className="bg-[#04060f] border border-slate-900 rounded-lg p-3 flex flex-col gap-2 min-w-0">
          <h5 className="text-[11px] font-semibold text-amber-300/90 flex items-center gap-1.5 font-serif">
            <BookOpen className="w-3.5 h-3.5" /> 原书批语
            {!verdict.verdict && <span className="text-[11px] text-slate-600 font-sans font-normal">（该命例未收录【断语】段，以下为备注原文）</span>}
          </h5>
          {verdict.verdict ? (
            <>
              <p className="text-xs text-slate-300 leading-relaxed">
                {renderVerdictText(verdict.verdict, marks)}
              </p>
              {consistency && consistency.matches.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-900">
                  {consistency.matches.map((m) => (
                    <span
                      key={m.keyword}
                      title={m.hit ? "系统批算命中" : "系统批算未命中"}
                      className={`text-[11px] px-1.5 py-0.5 rounded border flex items-center gap-0.5 ${m.hit ? "text-emerald-300/80 border-emerald-900/50 bg-emerald-950/20" : "text-red-300/80 border-red-900/50 bg-red-950/20"}`}
                    >
                      {m.hit ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                      {m.keyword}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-[10px] text-slate-600 leading-relaxed whitespace-pre-wrap max-h-[200px] overflow-y-auto custom-scrollbar">
              {verdict.raw || "无备注内容"}
            </p>
          )}
        </div>

        {/* 右：系统批算 */}
        <div className="bg-[#04060f] border border-slate-900 rounded-lg p-3 flex flex-col gap-2.5 min-w-0">
          <h5 className="text-[11px] font-semibold text-indigo-300/90 flex items-center gap-1.5 font-serif">
            <Sparkles className="w-3.5 h-3.5" /> 系统批算
            {activeSystem !== "bazi" && (
              <span className="text-[10px] text-amber-300/90">
                {SYSTEM_TABS.find((t) => t.key === activeSystem)?.label ?? activeSystem}
              </span>
            )}
            <span className="text-[11px] text-slate-600 font-sans font-normal">本地引擎 · 即时计算</span>
          </h5>

          {activeSystem === "bazi" ? (
            "error" in analysis ? (
              <p className="text-xs text-red-300">排盘失败：{analysis.error}</p>
            ) : (() => {
            const { chart, scoring, patterns, qianliReadings, passages } = analysis;
            return (
            <>
              {/* 四柱排盘 */}
              <div className="grid grid-cols-4 gap-1.5">
                {pillars.map((p) => {
                  const pd = chart[p.key];
                  return (
                    <div key={p.key} className="bg-[#0a0a1f] border border-slate-800 rounded p-2 flex flex-col items-center gap-0.5">
                      <span className="text-[11px] text-slate-500">{p.label}</span>
                      <span className={`text-sm font-serif font-bold ${p.color}`}>{pd.ganzhi}</span>
                      <span className="text-[11px] text-slate-500">{pd.tenDeityGan ?? "—"}</span>
                      <span className="text-[11px] text-slate-600">{pd.nayin}</span>
                    </div>
                  );
                })}
              </div>

              {/* 旺衰 / 格局 / 喜忌 */}
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="bg-[#0a0a1f] border border-slate-800 rounded px-2 py-1.5 flex flex-col gap-0.5">
                  <span className="text-slate-600">旺衰</span>
                  <span className="text-slate-200 font-mono">{scoring.wangshuaiLevel}（{scoring.wangshuaiScore.toFixed(0)}）</span>
                </div>
                <div className="bg-[#0a0a1f] border border-slate-800 rounded px-2 py-1.5 flex flex-col gap-0.5">
                  <span className="text-slate-600">格局</span>
                  <span className="text-slate-200 font-mono">{scoring.geJuName || "—"}</span>
                </div>
                <div className="bg-[#0a0a1f] border border-slate-800 rounded px-2 py-1.5 flex flex-col gap-0.5">
                  <span className="text-slate-600">大运</span>
                  <span className="text-slate-200 font-mono">{chart.luckDirection}行 {chart.luckStartAge}岁起</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] flex-wrap">
                <span className="text-slate-600 flex items-center gap-0.5"><Tag className="w-2.5 h-2.5" /> 喜用：</span>
                <span className="text-emerald-300 font-mono">{scoring.xiElements.join("、") || "—"}</span>
                <span className="text-slate-600 ml-1">忌：</span>
                <span className="text-red-300/80 font-mono">{scoring.jiElements.join("、") || "—"}</span>
              </div>

              {/* 大运序列（详批增强） */}
              {chart.majorLucks.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-cyan-400" /> 大运序列（{chart.luckDirection}行 {chart.luckStartAge}岁起）
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {chart.majorLucks.slice(0, 8).map((l, i) => (
                      <span key={i} className="text-[11px] font-mono text-cyan-200/80 bg-cyan-950/20 border border-cyan-900/40 rounded px-1.5 py-0.5">
                        {l.age}岁 {l.ganzhi}
                      </span>
                    ))}
                    {/* B4816：八字大运通常 10 步，只列 8 步必须自曝（用户会把 8 步当全部） */}
                    {chart.majorLucks.length > 8 && (
                      <span className="text-[11px] text-slate-500 italic" data-testid="case_majorluck_more">
                        …另有 {chart.majorLucks.length - 8} 步
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 命中格局 */}
              {patterns.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1"><Target className="w-3 h-3 text-amber-400" /> 命中格局 / 模式（{patterns.length}）</span>
                  <div className="flex flex-col gap-1.5 max-h-[140px] overflow-y-auto custom-scrollbar pr-1">
                    {patterns.map((p, i) => (
                      <div key={`${p.patternName}-${i}`} className="bg-[#0a0a1f] border border-amber-900/30 rounded px-2 py-1.5 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-amber-200">{p.patternName}</span>
                          <span className="text-[11px] font-mono text-slate-500">置信 {(p.confidence * 100).toFixed(0)}%</span>
                        </div>
                        <span className="text-[11px] text-slate-400 leading-relaxed">{p.details}；{p.implications}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 千里命稿断语 */}
              {qianliReadings.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1"><BookOpen className="w-3 h-3 text-sky-400" /> 命中《千里命稿》断语（{qianliReadings.length}）</span>
                  <div className="flex flex-col gap-1 max-h-[120px] overflow-y-auto custom-scrollbar pr-1">
                    {qianliReadings.slice(0, 6).map((r, i) => (
                      <div key={i} className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/60 border border-slate-900 rounded px-2 py-1">
                        {r.reading.reading}
                        <span className="text-slate-600 ml-1">（{r.reading.source}）</span>
                      </div>
                    ))}
                    {/* B4817：标题已写总数，但只列 6 条 —— 必须明说还有更多 */}
                    {qianliReadings.length > 6 && (
                      <div className="text-[11px] text-slate-500 italic" data-testid="case_qianli_more">
                        …另有 {qianliReadings.length - 6} 条断语（共 {qianliReadings.length} 条）
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 相关古籍原文 */}
              {passages.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1"><Columns2 className="w-3 h-3 text-emerald-400" /> 相关古籍原文（{passages.length}）</span>
                  <div className="flex flex-col gap-1 max-h-[100px] overflow-y-auto custom-scrollbar pr-1">
                    {passages.slice(0, 5).map((p, i) => (
                      <div key={i} className="text-[11px] text-slate-500 leading-relaxed bg-slate-950/60 border border-slate-900 rounded px-2 py-1">
                        {p.text}
                        <span className="text-slate-700 ml-1">（{p.source}）</span>
                      </div>
                    ))}
                    {/* B4816：标题已写总数，但只列 5 条 —— 必须明说还有更多 */}
                    {passages.length > 5 && (
                      <div className="text-[11px] text-slate-500 italic" data-testid="case_passages_more">
                        …另有 {passages.length - 5} 条条文（完整见导出报告）
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
            );
            })()
          ) : multiSummary ? (
            <MultiSystemCard summary={multiSummary} />
          ) : null}
        </div>
      </div>

      {/* 分歧点列表 */}
      {consistency && consistency.missed.length > 0 && (
        <div className="bg-red-950/10 border border-red-900/30 rounded-lg p-2.5 flex flex-col gap-1">
          <span className="text-[10px] font-semibold text-red-300 flex items-center gap-1">
            <XCircle className="w-3 h-3" /> 分歧点标注：以下原书批语要点系统批算未命中（{consistency.missed.length}）
          </span>
          <p className="text-[10px] text-red-200/70 leading-relaxed">
            {consistency.missed.map((m) => `「${m.keyword}」`).join("、")}
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            提示：这些要点多依赖出生日时准确性。seed 命例出生日时按断语月令构造占位（birthDay=15、birthHour=4），与断语描述的真实命局存在偏差，属预期现象；可人工校正日时后重新批算比对。
          </p>
        </div>
      )}
    </div>
  );
}
