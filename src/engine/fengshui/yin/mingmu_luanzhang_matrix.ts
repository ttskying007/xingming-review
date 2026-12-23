/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1223 名墓形峦四层对照矩阵（第三层：形峦要素逐项命中）
 *
 * 将名墓案例记载（mingmu_cases.text / 家族墓 terrainDesc）中的形峦要素词
 * 与引擎寻龙输出（DragonVeinFeatures/XuePoint/TerrainFeature）逐项对照，
 * 产出 hit/miss/na/partial 量化矩阵——引擎「该记载的形峦证据是否看见」。
 *
 * 红线（人工校勘声明）：
 * - 本映射表为 **B1223 人工逐条校勘** 的要素级对照（非古籍逐字规则），仅作
 *   审计对照展示（audit-only），**不进评分**（无 canScore 通道）。
 * - 「partial」= 引擎仅有间接证据（如毡唇→穴形窝钳乳突判定间接覆盖），
 *   诚实降档不冒充全命中。
 * - 记载无该要素（textHit=false）→ na（对比无意义，跳过）。
 * - 引擎字段缺失（未跑寻龙/无 DEM）→ engineHit=null → na。
 */

import { parseLongGuanBearing, angleDelta } from './mingmu_compare';

/** 引擎侧最小结构（结构化类型，避免整链依赖；与 classifyVein→DragonClassification 摘要字段对齐） */
export interface LuanzhangEngineInput {
  /** 龙脉分类摘要（dragon_classify.ts classifyVein 产出） */
  classification?: {
    gorgeSummary?: unknown;
    kaizhangSummary?: unknown;
    bohuanSummary?: unknown;
  } | null;
  xueShape?: string | null;
  /** 四象得分（>0 视为有证据） */
  fourSymbols?: { qinglong: { score: number }; baihu: { score: number } } | null;
  /** 明堂特征（analyzeMingTang 产出即视为有证据） */
  mingTang?: unknown | null;
  /** 朝/案山 */
  facingMountain?: unknown | null;
  tableMountain?: unknown | null;
  /** 来去水（flowType !== '无' 视为有证据） */
  waterEntry?: { flowType: string } | null;
  waterExit?: { flowType: string } | null;
  /** 来龙方位角（0-360，可缺） */
  dragonBearing?: number | null;
}

/** 矩阵行判定 */
export type MatrixMatch = 'hit' | 'miss' | 'na' | 'partial';

export interface LuanzhangRow {
  key: string;
  /** 要素名（形峦术语） */
  label: string;
  /** 案例记载是否有该要素（文本命中） */
  textHit: boolean;
  /** 引擎是否有对应证据（null=引擎输入缺失） */
  engineHit: boolean | null;
  match: MatrixMatch;
  /** 校勘/对照细节 */
  detail: string;
}

/** 形峦要素映射表（B1223 人工逐条校勘；patterns 为古籍记载词） */
interface LuanzhangElement {
  key: string;
  label: string;
  patterns: RegExp;
  engine: (e: LuanzhangEngineInput) => boolean | null;
  /** 命中降档标记（间接证据记 partial） */
  engineNote?: 'partial';
  /** 校勘注记（人工裁定口径） */
  note: string;
}

const ELEMENTS: LuanzhangElement[] = [
  {
    key: 'gorge', label: '过峡束气',
    patterns: /过峡|大断|穿田|蜂腰/,
    engine: e => e.classification?.gorgeSummary != null ? true : e.classification == null ? null : false,
    note: '引擎主脉过峡剖面探测（gorgeSummary）；「大断穿田」按同类记载收录',
  },
  {
    key: 'kaizhang', label: '开帐',
    patterns: /开帐|大帐|帐中/,
    engine: e => e.classification?.kaizhangSummary != null ? true : e.classification == null ? null : false,
    note: '引擎开帐两翼剖面（kaizhangSummary）；帐词覆盖开帐/大帐',
  },
  {
    key: 'bohuan', label: '掬抱环护（龙虎）',
    patterns: /掬抱|环抱|龙虎|包裹|缠护/,
    engine: e => {
      if (e.classification?.bohuanSummary != null) return true;
      if (e.fourSymbols) return e.fourSymbols.qinglong.score > 0 && e.fourSymbols.baihu.score > 0;
      return e.classification == null ? null : false;
    },
    note: 'bohuanSummary 优先，降级四象青龙白虎双正分',
  },
  {
    key: 'mingtang', label: '明堂',
    patterns: /明堂/,
    engine: e => e.mingTang != null,
    note: 'analyzeMingTang 产出即证据（尺寸宽平量化在 detail 层，本行只判存在）',
  },
  {
    key: 'chaoan', label: '朝案（前应）',
    patterns: /朝山|案山|前对|正应|唐帽|文星/,
    engine: e => e.facingMountain != null || e.tableMountain != null,
    note: 'facingMountain/tableMountain 任一存在即证据',
  },
  {
    key: 'water', label: '水城（来去水）',
    patterns: /水城|绕带|来水|去水|水口|水绕/,
    engine: e => {
      if (e.waterEntry == null && e.waterExit == null) return null;
      return e.waterEntry?.flowType !== '无' || e.waterExit?.flowType !== '无';
    },
    note: 'waterEntry/Exit flowType 非「无」即证据',
  },
  {
    key: 'xueshape', label: '穴形（窝钳乳突）',
    patterns: /窝穴|深窝|钳穴|乳穴|突穴|开口|结穴/,
    engine: e => e.xueShape != null ? true : e.xueShape === undefined ? null : false,
    note: 'xueShape 九穴形判定；仅记载「穴」字不算（防误命中）',
  },
  {
    key: 'zhanlip', label: '毡唇余气',
    patterns: /毡唇|唇毡|余气|吐出/,
    engine: e => e.xueShape != null,
    engineNote: 'partial',
    note: '引擎无毡唇本体字段，xueShape（窝钳乳突）为间接证据 → 命中记 partial',
  },
  {
    key: 'longfang', label: '来龙方位',
    patterns: /[乾坤艮巽离坎震兑甲乙丙丁庚辛壬癸]龙/,
    engine: e => e.dragonBearing != null,
    note: '记载龙向（如「离龙」）与引擎 dragonBearing 角差在行外 longDeltaDeg 量化（字符类已补四正卦离坎震兑，否则「离龙」不命中）',
  },
];

/** 补充引擎注记字段（元素定义扩展用） */
interface LuanzhangElementExt extends LuanzhangElement { engineNote?: 'partial' }

export interface LuanzhangMatrix {
  rows: LuanzhangRow[];
  /** 记载来龙方位（如「离」；无 null） */
  recordedLong: string | null;
  /** 引擎龙方位差（双侧齐备时量化，否则 null） */
  longDeltaDeg: number | null;
  summary: { textHit: number; hit: number; miss: number; na: number; partial: number };
}

/** 构建形峦对照矩阵（audit-only，不评分） */
export function buildLuanzhangMatrix(caseText: string, engine: LuanzhangEngineInput | null): LuanzhangMatrix {
  const longMatch = caseText.match(/([乾坤艮巽离坎震兑甲乙丙丁庚辛壬癸])龙/);
  const recordedLong = longMatch ? longMatch[1] : null;
  const longRecBearing = parseLongGuanBearing(recordedLong);
  const longDelta = recordedLong && longRecBearing != null && engine?.dragonBearing != null
    ? angleDelta(longRecBearing, engine.dragonBearing)
    : null;
  const rows: LuanzhangRow[] = [];
  for (const el of ELEMENTS as LuanzhangElementExt[]) {
    const textHit = el.patterns.test(caseText);
    const engineHit = engine ? el.engine(engine) : null;
    let match: MatrixMatch;
    let detail = el.note;
    if (!textHit) match = 'na';
    else if (engineHit == null) { match = 'na'; detail = `引擎输入缺失，跳过（${el.note}）`; }
    else if (engineHit) { match = el.engineNote === 'partial' ? 'partial' : 'hit'; }
    else match = 'miss';
    if (el.key === 'longfang' && longDelta != null) detail += `；龙向差 ${longDelta.toFixed(0)}°`;
    rows.push({ key: el.key, label: el.label, textHit, engineHit, match, detail });
  }
  const summary = {
    textHit: rows.filter(r => r.textHit).length,
    hit: rows.filter(r => r.match === 'hit').length,
    miss: rows.filter(r => r.match === 'miss').length,
    na: rows.filter(r => r.match === 'na').length,
    partial: rows.filter(r => r.match === 'partial').length,
  };
  return { rows, recordedLong, longDeltaDeg: longDelta, summary };
}
