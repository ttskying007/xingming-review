/**
 * 古籍条文覆盖度自动审计（B 线任务）
 *
 * 与 audit_coverage_report.ts 的手工估算不同，本模块在运行时
 * 对 allFengshuiPassages 做真实统计：
 * - 总量 / 按古籍来源分布 / 按 sourceVerification 分布
 * - 重复 id / 重复文本检测
 * - 可执行规则(rule)覆盖率及维度分布
 * - 对照六大核心经典目标数的缺口报告
 * - 接线追溯矩阵：书籍→规则→接线点（参与计算/算法内嵌/纯文案）与四模块（阴宅/阳宅/门店/住宅）落地盘点
 */

import { getAllPassages, getPassagesBySource } from './passage_provider';
import { CORE_CLASSIC_TARGETS, CORE_CLASSIC_CAPACITY, EXPECTED_BOOKS, scoreCompleteness } from './source_registry';
import type { FengshuiPassage } from './types';

// ═══════════════════════════════════════
// 接线追溯注册表（静态登记：代码中真实存在的消费点，与源码同步维护）
// ═══════════════════════════════════════

export type WiringModule = 'yin' | 'yang' | 'shop' | 'residential';
export type WiringStatus = '参与计算' | '算法内嵌' | '纯文案';

export interface WiringPoint {
  module: WiringModule;
  file: string;
  api: string;
  status: WiringStatus;
  description: string;
}

/**
 * 接线点注册表：条文/古籍知识在引擎中的真实消费位置。
 * 三档分类：
 * - 参与计算：条文 rule 经 passage_rule_engine 直接修改评分；
 * - 算法内嵌：古籍方法论已硬编码为算法（不走条文 rule）；
 * - 纯文案：仅作引文/说明展示，不影响计算。
 */
export const WIRING_REGISTRY: WiringPoint[] = [
  // ── 参与计算 ──
  { module: 'yin', file: 'src/engine/fengshui/yin/index.ts', api: 'executePassageRules + applyPassageEvidenceToScores', status: '参与计算', description: '阴宅龙砂水穴向五维分条文调整（单条±10/同维度±20）' },
  { module: 'yang', file: 'src/engine/fengshui/yang/scoring.ts', api: 'executePassageRules + calculateYangAdjustment', status: '参与计算', description: '阳宅综合报告总分条文调整（overall 维度，限幅±20）' },
  { module: 'shop', file: 'src/engine/fengshui/yang/shop_layout_engine.ts', api: 'executePassageRules + calculateYangAdjustment', status: '参与计算', description: '门店布局设计条文调整与引文证据（本次接通）' },
  { module: 'residential', file: 'src/engine/fengshui/yang/residential_layout_engine.ts', api: 'executePassageRules + calculateYangAdjustment', status: '参与计算', description: '住宅布局总分条文调整与引文证据（本次接通）' },
  // ── 算法内嵌 ──
  { module: 'yin', file: 'src/engine/fengshui/yin/dragon_vein_trace.ts', api: 'traceDragonVein（撼龙经九星峰形）', status: '算法内嵌', description: '《撼龙经》九星峰形分类/过峡束气/开帐算法化' },
  { module: 'yin', file: 'src/engine/fengshui/yin/point_selection.ts', api: 'evaluateXuePoint（葬书乘生气/四象）', status: '算法内嵌', description: '《葬书》乘生气、四象格局评穴算法化' },
  { module: 'yang', file: 'src/engine/fengshui/yang/shop_layout_engine.ts', api: 'checkLubanDimension（鲁班尺）', status: '算法内嵌', description: '《鲁班经》门公尺八格吉凶尺法算法化（条文库另收录 11 条原文）' },
  { module: 'yang', file: 'src/engine/fengshui/yang/bazhai*.ts / xuankong*.ts', api: '八宅游年/玄空飞星', status: '算法内嵌', description: '《八宅明镜》《沈氏玄空学》排盘算法化' },
  // ── 纯文案 ──
  { module: 'yin', file: 'src/engine/fengshui/yin/point_selection.ts', api: 'ANCIENT_CRITERIA / reasoning', status: '纯文案', description: '古籍评穴标准引文与推理说明（不影响计算）' },
  { module: 'yang', file: 'src/engine/fengshui/yang/*（各流派 results.passages）', api: 'ancientReferences', status: '纯文案', description: '报告附古籍引用清单（展示用）' },
];

/** 已被接线点消费的 (场景, 维度) 组合：
 * yin → applyPassageEvidenceToScores 消费五维；yang(含 shop/residential) → calculateYangAdjustment 仅消费 overall */
const CONSUMED_YIN_DIMS = new Set(['dragon', 'sand', 'water', 'xue', 'facing']);
const CONSUMED_YANG_DIMS = new Set(['overall']);

/** 判断单条规则是否被任一接线点真实消费 */
export function isRuleConsumed(p: FengshuiPassage): boolean {
  if (!p.rule) return false;
  const dim = p.rule.dimension;
  if (p.rule.applicableTo.includes('yin') && CONSUMED_YIN_DIMS.has(dim)) return true;
  if (p.rule.applicableTo.includes('yang') && CONSUMED_YANG_DIMS.has(dim)) return true;
  return false;
}

export interface SourceCoverage {
  source: string;
  count: number;
  verifiedOriginal: number;
  withRule: number;
  /** 规则中被接线点真实消费的条数（参与计算） */
  ruleConsumed: number;
  /** 有 rule 但 (场景,维度) 组合无接线点消费的条数（规则未消费） */
  ruleUnconsumed: number;
  /** 目标条数（来自 COMPLETE_THEORY_ARCHITECTURE_PLAN，无目标则为 0） */
  target: number;
  /** 缺口 = max(0, target - count) */
  gap: number;
  /** 逐本完整度评分 0-100（口径见 source_registry.scoreCompleteness） */
  completeness: number;
}

export interface CoverageAuditReport {
  generatedAt: string;
  total: number;
  /** 按验证状态统计 */
  byVerification: Record<string, number>;
  /** 按来源统计（含目标对照） */
  bySources: SourceCoverage[];
  /** 规则覆盖 */
  ruleCoverage: {
    withRule: number;
    ratio: number;
    byDimension: Record<string, number>;
    /**
     * B5124 —— **“没有 rule”不等于“白存了”**。
     *
     * 现场：8,075 条里 1,729 条没有 `rule`。但它们并非死数据：
     * 全部 **1,729 条都带 keywords**，且被三处**引文侧**消费方读取 ——
     * 门店面板「相关条文」（按 keywords/原文关键词匹配）、数据管理面板（全量浏览）、
     * `citation_resolver`（引文解析）。它们只是**不参与评分**。
     * 所以把 `withRule` 之外的部分拆成两档，避免再被读成“都还没接”。
     */
    noRule: number;
    /** 无 rule 但带 keywords（可被引文检索/展示命中）—— 目前等于 noRule 全量 */
    noRuleWithKeywords: number;
  };
  /** 质量问题 */
  issues: {
    duplicateIds: string[];
    duplicateTexts: number;
    missingSource: number;
    missingVerification: number;
    emptyText: number;
  };
  /** 六大经典达标情况（B4837：gaps = capacityBoundGaps ∪ collectionGaps） */
  coreClassicsSummary: {
    met: number; totalTargets: number; gaps: string[];
    /** 原文容量已到顶（补不了） */
    capacityBoundGaps: string[];
    /** 真采集缺口（这些才是要去补的） */
    collectionGaps: string[];
  };
  /** 接线追溯：四模块接线点 + 适用条文/规则量 + 未消费规则 + 缺口书目 */
  wiring: {
    points: WiringPoint[];
    byModule: Record<WiringModule, { points: number; applicablePassages: number; applicableRules: number }>;
    rulesConsumed: number;
    rulesUnconsumed: number;
    missingBooks: string[];
  };
}

/** 运行覆盖度审计（纯计算，无副作用；六大经典目标数取自 source_registry 台账） */
export function runCoverageAudit(): CoverageAuditReport {
  const all = getAllPassages();

  // ── 验证状态分布 ──
  const byVerification: Record<string, number> = {};
  for (const p of all) {
    const v = p.sourceVerification || '(missing)';
    byVerification[v] = (byVerification[v] || 0) + 1;
  }

  // ── 按来源统计（以 source 字段为准，兼容 bySource 映射外的生成条文） ──
  const sourceMap = new Map<string, FengshuiPassage[]>();
  for (const p of all) {
    const s = p.source || '(missing)';
    if (!sourceMap.has(s)) sourceMap.set(s, []);
    sourceMap.get(s)!.push(p);
  }
  const bySources: SourceCoverage[] = [...sourceMap.entries()]
    .map(([source, list]) => {
      const target = CORE_CLASSIC_TARGETS[source] ?? 0;
      const ruled = list.filter(p => !!p.rule);
      const consumed = ruled.filter(isRuleConsumed).length;
      return {
        source,
        count: list.length,
        verifiedOriginal: list.filter(p => p.sourceVerification === 'verified_original').length,
        withRule: ruled.length,
        ruleConsumed: consumed,
        ruleUnconsumed: ruled.length - consumed,
        target,
        gap: Math.max(0, target - list.length),
        completeness: scoreCompleteness(list.length, ruled.length, target),
      };
    })
    .sort((a, b) => b.count - a.count);

  // ── 规则覆盖 ──
  const withRule = all.filter(p => !!p.rule);
  const byDimension: Record<string, number> = {};
  for (const p of withRule) {
    const d = p.rule!.dimension;
    byDimension[d] = (byDimension[d] || 0) + 1;
  }

  // ── 质量问题 ──
  const idSeen = new Map<string, number>();
  for (const p of all) idSeen.set(p.id, (idSeen.get(p.id) || 0) + 1);
  const duplicateIds = [...idSeen.entries()].filter(([, n]) => n > 1).map(([id]) => id);

  const textSeen = new Set<string>();
  let duplicateTexts = 0;
  for (const p of all) {
    const key = (p.text || '').trim();
    if (!key) continue;
    if (textSeen.has(key)) duplicateTexts++;
    else textSeen.add(key);
  }

  // ── 六大经典达标 ──
  /**
   * B4837 —— 缺口必须分两类：`capacityBoundGaps`（原文容量已到顶，**补不了**）
   * vs `collectionGaps`（**真采集缺口**）。
   * 此前一律写「缺 N 条」⇒ 读者会去找根本不存在的原文（B1363/B1367 考据已说明）。
   */
  const gaps: string[] = [];
  const capacityBoundGaps: string[] = [];
  const collectionGaps: string[] = [];
  let met = 0;
  for (const [name, target] of Object.entries(CORE_CLASSIC_TARGETS)) {
    const count = sourceMap.get(name)?.length ?? 0;
    if (count >= target) { met++; continue; }
    const cap = CORE_CLASSIC_CAPACITY[name];
    const missing = target - count;
    if (cap !== undefined && count >= cap) {
      const g = `${name}: ${count}/${target}（原文容量 ${cap}，已到顶；缺 ${missing} 属 target 高估）`;
      gaps.push(g); capacityBoundGaps.push(g);
    } else {
      const g = `${name}: ${count}/${target}（缺${missing}条）`;
      gaps.push(g); collectionGaps.push(g);
    }
  }

  // ── 接线追溯：四模块适用量 + 规则消费情况 + 缺口书目 ──
  const yinPassages = all.filter(p => p.rule?.applicableTo.includes('yin'));
  const yangPassages = all.filter(p => p.rule?.applicableTo.includes('yang'));
  const byModule: Record<WiringModule, { points: number; applicablePassages: number; applicableRules: number }> = {
    yin: { points: 0, applicablePassages: yinPassages.length, applicableRules: yinPassages.length },
    yang: { points: 0, applicablePassages: yangPassages.length, applicableRules: yangPassages.length },
    // 门店/住宅复用 yang 场景条文（引擎 ctx.type='yang'）
    shop: { points: 0, applicablePassages: yangPassages.length, applicableRules: yangPassages.length },
    residential: { points: 0, applicablePassages: yangPassages.length, applicableRules: yangPassages.length },
  };
  for (const wp of WIRING_REGISTRY) byModule[wp.module].points++;
  const rulesConsumed = withRule.filter(isRuleConsumed).length;
  // 已知应收录但条文库缺失的书目（台账常量，见 source_registry.EXPECTED_BOOKS）
  const missingBooks = EXPECTED_BOOKS.filter(b => !sourceMap.has(b));

  return {
    generatedAt: new Date().toISOString(),
    total: all.length,
    byVerification,
    bySources,
    ruleCoverage: {
      withRule: withRule.length,
      ratio: all.length > 0 ? withRule.length / all.length : 0,
      byDimension,
      noRule: all.length - withRule.length,
      noRuleWithKeywords: all.filter(p => !p.rule && Array.isArray(p.keywords) && p.keywords.filter(Boolean).length > 0).length,
    },
    issues: {
      duplicateIds,
      duplicateTexts,
      missingSource: all.filter(p => !p.source).length,
      missingVerification: all.filter(p => !p.sourceVerification).length,
      emptyText: all.filter(p => !(p.text || '').trim()).length,
    },
    coreClassicsSummary: { met, totalTargets: Object.keys(CORE_CLASSIC_TARGETS).length, gaps, capacityBoundGaps, collectionGaps },
    wiring: {
      points: WIRING_REGISTRY,
      byModule,
      rulesConsumed,
      rulesUnconsumed: withRule.length - rulesConsumed,
      missingBooks,
    },
  };
}

/** 生成可读文本报告（供面板/日志/导出） */
export function formatCoverageReport(r: CoverageAuditReport): string {
  const lines: string[] = [];
  lines.push(`═══ 风水古籍条文覆盖度审计 (${r.generatedAt}) ═══`);
  lines.push(`条文总量: ${r.total}`);
  lines.push('');
  lines.push('── 验证状态分布 ──');
  for (const [k, v] of Object.entries(r.byVerification)) {
    lines.push(`  ${k}: ${v} (${((v / r.total) * 100).toFixed(1)}%)`);
  }
  lines.push('');
  lines.push(`── 规则覆盖 ── ${r.ruleCoverage.withRule}/${r.total} (${(r.ruleCoverage.ratio * 100).toFixed(1)}%)`);
  lines.push(`  无 rule ${r.ruleCoverage.noRule} 条，其中带 keywords（可被引文检索）${r.ruleCoverage.noRuleWithKeywords} 条 —— 不参与评分，但不是死数据`);
  for (const [d, n] of Object.entries(r.ruleCoverage.byDimension)) {
    lines.push(`  ${d}: ${n}`);
  }
  lines.push('');
  lines.push(`── 六大经典达标 ── ${r.coreClassicsSummary.met}/${r.coreClassicsSummary.totalTargets}` +
    `（真采集缺口 ${r.coreClassicsSummary.collectionGaps.length} 本 ｜ 原文容量到顶 ${r.coreClassicsSummary.capacityBoundGaps.length} 本）`);
  for (const g of r.coreClassicsSummary.collectionGaps) lines.push(`  ⚠ 待补：${g}`);
  for (const g of r.coreClassicsSummary.capacityBoundGaps) lines.push(`  · 容量到顶：${g}`);
  lines.push('');
  lines.push('── 来源TOP20 ──');
  for (const s of r.bySources.slice(0, 20)) {
    lines.push(`  ${s.source}: ${s.count}条 (原文${s.verifiedOriginal}/规则${s.withRule}${s.target ? `/目标${s.target}` : ''}/完整度${s.completeness})`);
  }
  lines.push('');
  lines.push('── 接线追溯矩阵（书籍→规则→接线点）──');
  lines.push(`  规则已消费: ${r.wiring.rulesConsumed} / 未消费: ${r.wiring.rulesUnconsumed}`);
  for (const [m, s] of Object.entries(r.wiring.byModule)) {
    lines.push(`  [${m}] 接线点${s.points}个 / 适用规则条文${s.applicableRules}条`);
  }
  for (const wp of r.wiring.points) {
    lines.push(`  · [${wp.module}][${wp.status}] ${wp.file} → ${wp.api}`);
  }
  if (r.wiring.missingBooks.length) {
    lines.push(`  ⚠ 缺失书目: ${r.wiring.missingBooks.join('、')}`);
  }
  lines.push('');
  lines.push('── 质量问题 ──');
  lines.push(`  重复ID: ${r.issues.duplicateIds.length}${r.issues.duplicateIds.length ? ' → ' + r.issues.duplicateIds.slice(0, 10).join(', ') : ''}`);
  lines.push(`  重复文本: ${r.issues.duplicateTexts}`);
  lines.push(`  缺source: ${r.issues.missingSource} / 缺验证标注: ${r.issues.missingVerification} / 空文本: ${r.issues.emptyText}`);
  return lines.join('\n');
}

/** 兼容旧引用：按 index.ts 的 bySource 映射快速取数 */
/**
 * 单本古籍的条文数。
 *
 * @unwired 已知未接线（B4847）：覆盖审计已用 `buildSourceLedger()` 一次性给出全部来源计数，
 * 逐本查询的便捷函数无读者。
 */
export function getSourceCount(source: string): number {
  return getPassagesBySource()[source]?.length ?? 0;
}
