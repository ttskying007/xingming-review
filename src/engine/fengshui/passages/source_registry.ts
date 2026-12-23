/**
 * 条文来源台账（阶段3 W2：source_registry）
 *
 * 职责：
 * - 集中登记六大核心经典目标条数（自 coverage_audit.ts 迁入并导出）；
 * - 登记"应收录但缺失"书目（EXPECTED_BOOKS 迁入）；
 * - 静态登记 OCR 补录批次台账（原书 → OCR 状态/路径线索，底稿：docs/70本逐本对账表.md）；
 * - 运行时构建逐本台账 buildSourceLedger()：入库条数/规则条数/目标缺口/完整度评分/零规则标记；
 * - 提供零规则 source 清单（"零规则source数量不回升"测试断言的数据源）。
 *
 * 依赖方向：source_registry → passage_provider（单向，coverage_audit 反向引用本模块常量，无环）。
 */

import { getAllPassages } from './passage_provider';
import type { FengshuiPassage } from './types';

// ═══════════════════════════════════════
// 静态台账常量
// ═══════════════════════════════════════

/** 六大核心经典目标条数（docs/COMPLETE_THEORY_ARCHITECTURE_PLAN.md §7.1；原 coverage_audit.ts 私有常量迁入） */
export const CORE_CLASSIC_TARGETS: Record<string, number> = {
  '葬书': 120,
  '青囊奥语': 80,
  '撼龙经': 150,
  '天玉经': 100,
  '催官篇': 100,
  '地理正宗': 150,
};

/**
 * B4837 —— **原文容量上限**（区分「采集缺口」与「原文本来就这么少」）。
 *
 * 现场：覆盖审计报「六大经典达标 4/6」，缺口是 `青囊奥语 44/80（缺36）`、`地理正宗 133/150（缺17）`。
 * 但两份既有考据都说**这不是采集缺口**：
 * - B1363：`qingnang_aoyu.ts` QNA_001-025 已覆盖《青囊奥语/青囊序》**原文全部 25 句**
 *   （殆知阁底本约 1650 字）⇒ target 80 **超出原文容量**；孤儿文件 `qingnang_aoyu_passages.ts`
 *   是「现代歌诀改写」（paraphrased）且 id 与真原文冲突，按红线**不接线**。
 * - B1367：地理正宗 count 133 / withRule 99，target 150 同样是**高估**。
 *
 * 处置：**不改 target**（它是“理想目标”，改了就等于刷指标），另立 `capacity` 维度；
 * 报告据此把「count < capacity」判为**真采集缺口**，「count ≥ capacity 但 < target」判为**原文容量不足**。
 *
 * 新增书籍若没有考据，**不要填**（缺省 = 未知，仍按 target 判缺口）。
 */
export const CORE_CLASSIC_CAPACITY: Record<string, number> = {
  '青囊奥语': 25,   // B1363 考据：原文 25 句（殆知阁底本 ~1650 字）
  '地理正宗': 133,  // B1367 实测：现有 133 条即原文全量
};

/** 已知应收录但条文库缺失的书目（鲁班尺已算法内嵌，尺法原文另见阳宅十书 YZSS_030/031；原 coverage_audit.ts 局部常量迁入） */
export const EXPECTED_BOOKS: string[] = ['鲁班经'];

/**
 * 零规则 source 数量基线（2026-02 实测：太极图说/催官篇续/雪心赋补遗 共 3 个）。
 * 测试断言"零规则 source 数量不回升"以此为上限；补录规则后应下调此值。
 */
export const ZERO_RULE_SOURCE_BASELINE = 3;

/** OCR 补录批次状态 */
export type OcrStatus = '已OCR待评估' | 'OCR在途' | '未OCR';

export interface OcrBacklogEntry {
  /** 原书文件名（补充资料/ 下 PDF；OCR 产物为 补充资料_提取/<文件名>.ocr.txt） */
  book: string;
  status: OcrStatus;
  /** 建议入库 source 键或评估备注 */
  note: string;
}

/**
 * OCR 补录待办台账（仅列"有 OCR 产物或在途、但尚未入库"的书目；
 * 已入库书目由 buildSourceLedger 运行时统计，不在此重复登记。
 * 底稿：docs/70本逐本对账表.md，"未OCR未入库"的 38 本按需排期后再登记）。
 */
export const OCR_BACKLOG: OcrBacklogEntry[] = [
  { book: '《地理葬埋黑通书》.pdf (《地理葬埋黑通书》.pdf) (z-lib.org).pdf', status: '已OCR待评估', note: '阴宅择葬类，候选 source：地理葬埋黑通书' },
  { book: '中国神秘文化典籍类编_03堪舆集成1 by tungxdbt (z-lib.org).pdf', status: '已OCR待评估', note: '已提取青囊海角经/管氏地理指蒙，其余卷目未提尽' },
  { book: '中国神秘文化典籍类编_04堪舆集成2 by tungxdbt (z-lib.org).pdf', status: '已OCR待评估', note: '已入库21条（堪舆集成2），其余卷目未提尽' },
  { book: '中国神秘文化典籍类编_10选择集成_by_tungxdbt_z_lib_org.pdf', status: '已OCR待评估', note: '择日类，与协纪辨方书互补' },
  { book: '大汉原陵秘葬经 (大汉原陵秘葬经) (z-lib.org).pdf', status: '已OCR待评估', note: '阴宅葬制类，候选 source：大汉原陵秘葬经' },
  { book: '重刻校增武侯八门神书.明胡献忠著.明万历43年刊本.pdf', status: '已OCR待评估', note: '奇门类，风水相关性待评估' },
  { book: '阴阳秘诀.手抄本.pdf', status: '已OCR待评估', note: '手抄本，OCR 质量待人工核' },
  { book: '阳宅秘传三书（玄髓经.玉髓真经.明阳正范秘书）明天启2年庄起元刊本.书号13068.灰度胶片.pdf', status: 'OCR在途', note: '玄髓经/玉髓真经候选' },
];

// ═══════════════════════════════════════
// 运行时台账
// ═══════════════════════════════════════

export interface SourceLedgerEntry {
  /** 条文 source 键 */
  source: string;
  /** 入库条数 */
  count: number;
  /** 带可执行规则条数 */
  withRule: number;
  /** 目标条数（六大经典外为 0 = 无既定目标） */
  target: number;
  /** 缺口 = max(0, target - count) */
  gap: number;
  /** B4837：原文容量上限（未考据的书为 null = 未知） */
  capacityLimit: number | null;
  /** B4837：count 已达原文容量（此时 gap 属“原文容量不足”，不是采集缺口） */
  capacityBound: boolean;
  /**
   * 完整度评分 0-100：
   * 容量维 60%（有目标：min(count/target,1)；无目标视为 1）＋ 规则维 40%（withRule/count）。
   */
  completeness: number;
  /** 零规则标记（withRule === 0，补录规则优先级最高） */
  zeroRule: boolean;
}

export interface SourceLedger {
  entries: SourceLedgerEntry[];
  totalSources: number;
  totalPassages: number;
  /** 零规则 source 清单（按条数降序） */
  zeroRuleSources: string[];
  /** 六大经典未达标清单（= 原文容量不足 + 真采集缺口 的并集） */
  classicGaps: string[];
  /** B4837：**原文容量已到顶**（补不了，补了就是编） */
  capacityBoundGaps: string[];
  /** B4837：**真采集缺口**（count < 原文容量，这些才是要去补的） */
  collectionGaps: string[];
}

/** 单本完整度评分（导出供 coverage_audit 复用，保证两处口径一致） */
export function scoreCompleteness(count: number, withRule: number, target: number): number {
  const capacityRatio = target > 0 ? Math.min(count / target, 1) : 1;
  const ruleRatio = count > 0 ? withRule / count : 0;
  return Math.round((capacityRatio * 0.6 + ruleRatio * 0.4) * 100);
}

/** 构建逐本台账（纯计算；数据源走 provider，含注入/生成条文） */
export function buildSourceLedger(passages?: FengshuiPassage[]): SourceLedger {
  const all = passages ?? getAllPassages();
  const map = new Map<string, FengshuiPassage[]>();
  for (const p of all) {
    const s = p.source || '(missing)';
    if (!map.has(s)) map.set(s, []);
    map.get(s)!.push(p);
  }

  const entries: SourceLedgerEntry[] = [...map.entries()]
    .map(([source, list]) => {
      const withRule = list.filter(p => !!p.rule).length;
      const target = CORE_CLASSIC_TARGETS[source] ?? 0;
      const capacityLimit = CORE_CLASSIC_CAPACITY[source] ?? null;
      return {
        source,
        count: list.length,
        withRule,
        target,
        gap: Math.max(0, target - list.length),
        capacityLimit,
        capacityBound: capacityLimit !== null && list.length >= capacityLimit,
        completeness: scoreCompleteness(list.length, withRule, target),
        zeroRule: withRule === 0,
      };
    })
    .sort((a, b) => b.count - a.count);

  const classicGaps = Object.entries(CORE_CLASSIC_TARGETS)
    .filter(([name, target]) => (map.get(name)?.length ?? 0) < target)
    .map(([name, target]) => `${name}: ${map.get(name)?.length ?? 0}/${target}`);
  /**
   * B4837：把「低于 target」再分成两类 —— 只有 `collectionGaps` 才是要去补的。
   * `capacityBoundGaps` 是“原文就这么多”，补不了（补了就是编）。
   */
  const capacityBoundGaps = Object.keys(CORE_CLASSIC_TARGETS)
    .filter((name) => {
      const c = map.get(name)?.length ?? 0;
      const cap = CORE_CLASSIC_CAPACITY[name];
      return cap !== undefined && c >= cap && c < (CORE_CLASSIC_TARGETS[name] ?? 0);
    })
    .map((name) => `${name}: ${map.get(name)?.length ?? 0}/${CORE_CLASSIC_TARGETS[name]}（原文容量 ${CORE_CLASSIC_CAPACITY[name]}）`);
  const collectionGaps = classicGaps.filter((g) => !capacityBoundGaps.some((b) => b.startsWith(g.split(':')[0] + ':')));

  return {
    entries,
    totalSources: entries.length,
    totalPassages: all.length,
    zeroRuleSources: entries.filter(e => e.zeroRule).map(e => e.source),
    classicGaps,
    capacityBoundGaps,
    collectionGaps,
  };
}

/** 补录批次优先级清单（台账驱动，供补录管线排期） */
export function listReplenishPriorities(ledger?: SourceLedger): string[] {
  const l = ledger ?? buildSourceLedger();
  const lines: string[] = [];
  // 优先级1：已入库但零规则（条文在库、引擎完全消费不到）
  for (const s of l.entries.filter(e => e.zeroRule)) {
    lines.push(`P1 补规则: ${s.source}（${s.count}条/规则0）`);
  }
  /**
   * 优先级2：六大经典**真采集缺口**。
   *
   * B4838 —— 原用 `l.classicGaps`（含「原文容量到顶」的书）⇒ 会把「青囊奥语缺 36 条」
   * 列成「P2 补条文」，诱使后来者去编原文（B1363 已考据原文只有 25 句）。
   * 改为 `collectionGaps`，并把容量到顶的书降到信息行（明写“补不了”）。
   */
  for (const g of l.collectionGaps) lines.push(`P2 补条文: ${g}`);
  for (const g of l.capacityBoundGaps) lines.push(`P2 不补（原文容量到顶）: ${g}`);
  // 优先级3：已OCR未入库书目
  for (const b of OCR_BACKLOG.filter(e => e.status === '已OCR待评估')) {
    lines.push(`P3 待评估入库: ${b.book} — ${b.note}`);
  }
  return lines;
}
