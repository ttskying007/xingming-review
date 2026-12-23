/**
 * 阴宅寻龙三级对账审计模块（阶段0，只读审计，不改任何被测文件）
 *
 * 一级（条文→引擎）：阴宅适用的 rule 条文中 feature_match/keyword_present
 *   token 是否被 feature_registry 契约（PRODUCED/DERIVE/BRIDGE）覆盖 → 死规则清单。
 * 二级（引擎→报告）：analyzeYinHouse 写入 details 的全部键 vs
 *   FengshuiYinPanel 消费的键 → "计算了但未展示" 与 "消费了但引擎不产出（幽灵键）"。
 * 三级（报告→三视图）：TerrainMap(2D)/Terrain3DView/YinTerrain3DScene 数据 props
 *   差集 + DragonFlythrough 站点字段 → "2D有3D无" 清单。
 *
 * 二/三级为静态对账表（键名+行号快照），配套测试用源码正则做漂移检测；
 * 运行报告：npx tsx audit_yin_pipeline.ts → docs/阴宅寻龙三级对账报告.md
 */

import { allFengshuiPassages } from '../../passages/index';
import type { PassageCondition } from '../../passages/types';
import { PRODUCED_TOKENS, DERIVE_RULES, KEYWORD_BRIDGES } from '../../feature_registry';

// ═══════════════════════════════════════
// 一级：条文 → 引擎（死规则审计）
// ═══════════════════════════════════════

export interface DeadRuleEntry {
  id: string;
  source: string;
  dimension: string;
  kind: 'feature_match' | 'keyword_present';
  /** 未被契约覆盖的 token/keyword */
  uncovered: string[];
}

export interface Level1Result {
  /** applicableTo 含 yin 的 rule 条文总数 */
  yinRulePassages: number;
  /** 可触发规则数 */
  coveredRules: number;
  /** 死规则（feature_match 有任一 token 不可产出 / keyword_present 全部关键词不可达） */
  deadRules: DeadRuleEntry[];
  /** 恒真否定（negation 包裹了不可产出条件 → 永远为真，语义失效） */
  trivialNegations: DeadRuleEntry[];
  tokenPoolSize: number;
}

/** 契约 token 池：produced + derived + bridge 关键词（与 expandFeatureContext 注入一致） */
export function buildContractTokenPool(): string[] {
  return [
    ...PRODUCED_TOKENS.map(c => c.token),
    ...DERIVE_RULES.map(r => r.token),
    ...KEYWORD_BRIDGES.map(b => b.keyword),
  ];
}

/** 与 evaluateFeatureMatch 相同的宽松匹配语义：全等或双向包含 */
function tokenCovered(token: string, pool: string[]): boolean {
  return pool.some(t => t === token || t.includes(token) || token.includes(t));
}

interface CollectedCondition {
  kind: 'feature_match' | 'keyword_present';
  tokens: string[];
  negated: boolean;
}

/** 递归收集条件树中的 feature/keyword 条件（negation 展开并打标） */
function collectConditions(cond: PassageCondition, negated = false, out: CollectedCondition[] = []): CollectedCondition[] {
  const c = cond as unknown as Record<string, unknown>;
  const type = c.type as string;
  if (type === 'feature_match') {
    out.push({ kind: 'feature_match', tokens: (c.features as string[]) ?? [], negated });
  } else if (type === 'keyword_present') {
    out.push({ kind: 'keyword_present', tokens: (c.keywords as string[]) ?? [], negated });
  } else if (type === 'negation' && c.condition) {
    collectConditions(c.condition as PassageCondition, !negated, out);
  }
  return out;
}

export function auditPassageTokenCoverage(): Level1Result {
  const pool = buildContractTokenPool();
  const deadRules: DeadRuleEntry[] = [];
  const trivialNegations: DeadRuleEntry[] = [];
  let yinRulePassages = 0;
  let coveredRules = 0;

  for (const p of allFengshuiPassages) {
    const rule = p.rule;
    if (!rule || !rule.applicableTo?.includes('yin')) continue;
    yinRulePassages++;

    const conds = collectConditions(rule.condition);
    let dead = false;
    for (const cc of conds) {
      // feature_match=every 语义：任一 token 不可产出即整条不可触发；
      // keyword_present=some 语义：全部关键词不可达才不可触发
      const uncovered = cc.tokens.filter(t => !tokenCovered(t, pool));
      const unreachable = cc.kind === 'feature_match'
        ? uncovered.length > 0
        : uncovered.length === cc.tokens.length && cc.tokens.length > 0;
      if (!unreachable) continue;
      const entry: DeadRuleEntry = {
        id: p.id, source: p.source, dimension: rule.dimension, kind: cc.kind, uncovered,
      };
      if (cc.negated) {
        trivialNegations.push(entry); // 否定不可产出条件 → 恒真，规则语义失效但仍会触发
      } else {
        dead = true;
        deadRules.push(entry);
      }
    }
    if (!dead) coveredRules++;
  }

  return { yinRulePassages, coveredRules, deadRules, trivialNegations, tokenPoolSize: pool.length };
}

// ═══════════════════════════════════════
// 二级：引擎 → 报告（静态对账表，快照自 yin/index.ts L521-L664 与 FengshuiYinPanel.tsx）
// ═══════════════════════════════════════

/** analyzeYinHouse 写入 details 的全部顶层键（yin/index.ts details 字面量 L521-L664） */
export const ENGINE_DETAILS_KEYS: string[] = [
  'dem', 'terrainType', 'dragonVeins', 'waterFeatures', 'waterFeaturesList',
  'candidateCount', 'bestPoints',
  'leShan', 'guiShan', 'leShanDetail', 'guiShanDetail', 'mountainLayers',
  'facing', 'sitting', 'facingMountainName', 'sittingMountainName', 'sittingFacing',
  'dragonFeatures', 'ancestorChain',
  'fourSymbols', 'facingMountain', 'tableMountain', 'mingTang',
  'waterGateInfo', 'waterDetails', 'scoreSummary', 'wuxingValidation',
  'luMaGuiRen', 'wangXiang', 'sanheComprehensive', 'ancientScoringCriteria',
  // B4771：九星水法八方位（引擎产出 → 2D「黄泉九星」图层消费）
  'nineStarDirections',
  // B4772：随龙水 / 元辰水（引擎产出 → 2D「元辰随龙」图层消费）
  'suiLongWater', 'yuanChenWater',
  'osmWaterBodies', 'osmRoads',
  'dragonClassification', 'extendedSands', 'waterExtended', 'xueHeatmap', 'extendedAnnotations',
  // M1-T1.1/M5-T5.1：曲率统计与形家要素（引擎产出 → 面板消费，防幽灵键）
  'curvatureStats', 'xingjiaElements', 'xingjiaTokens',
];

/** FengshuiYinPanel 实际消费的 details 键（含引擎并不产出的幽灵键） */
export const PANEL_CONSUMED_KEYS: string[] = [
  'bestPoints', 'dragonVeins', 'dem', 'waterFeatures', 'waterDetails', 'fourSymbols',
  'waterFeaturesList', 'waterGateInfo', 'facingMountain', 'tableMountain', 'terrainType',
  'leShan', 'guiShan', 'mingTang', 'dragonFeatures', 'facing', 'sitting', 'sittingMountainName',
  'sittingFacing', 'facingMountainName',
  'extendedAnnotations', 'luMaGuiRen', 'mountainLayers', 'osmWaterBodies', 'osmRoads',
  'xueHeatmap', 'scoreSummary', 'ancestorChain', 'wuxingValidation', // 字段级：activePoint.wuxingValidation（:385 五行生克展示）
  // ── 阶段五批3 展示补齐新增消费（引擎已有产出端）──
  'candidateCount', 'wangXiang', 'sanheComprehensive', 'ancientScoringCriteria',
  // B4771：九星水法八方位（details.nineStarDirections → TerrainMap.nineStarData）
  'nineStarDirections',
  // B4772：随龙水 / 元辰水（details.suiLongWater / details.yuanChenWater → TerrainMap）
  'suiLongWater', 'yuanChenWater',
  'curvatureStats', 'dragonClassification', 'extendedSands', 'waterExtended',
  'xingjiaElements', 'xingjiaTokens', 'leShanDetail', 'guiShanDetail',
  // qinXing 不再是 details 顶层消费：修复后读 activePoint.dragonFeatures.guanGuiQinYao(kind='禽星')（字段级，R15-T1.7 产出链）
  // ── 幽灵键裁决（2026-08-31）：3 修复 3 删除 ──
  // demGrid/bestPointsDetails/qinXing：读取名与引擎产出端对齐（dem/bestPoints/guanGuiQinYao），死读取已删
  // 幽灵键已全部收口：nineStarDirections（B4771）/ suiLongWater / yuanChenWater（B4772）均已由引擎产出并被面板消费
];

export interface Level2Result {
  /** 引擎计算但面板从未展示 */
  computedNotDisplayed: string[];
  /** 面板消费但引擎不产出（幽灵键，运行时恒 undefined） */
  phantomConsumed: string[];
}

export function auditDetailsCoverage(): Level2Result {
  const engine = new Set(ENGINE_DETAILS_KEYS);
  const panel = new Set(PANEL_CONSUMED_KEYS);
  return {
    computedNotDisplayed: ENGINE_DETAILS_KEYS.filter(k => !panel.has(k)),
    phantomConsumed: PANEL_CONSUMED_KEYS.filter(k => !engine.has(k)),
  };
}

// ═══════════════════════════════════════
// 三级：报告 → 三视图（props 差集，快照自 FengshuiYinPanel.tsx L896-L1017）
// ═══════════════════════════════════════

export const VIEW_PROPS: Record<string, string[]> = {
  /** YinTerrain3DSceneLazy（L897-L914）
   * 字段级消费核对（T7.3 无幽灵键）：dragonVeins 数组元素级字段
   * pathFidelity/pathSynthetic/truncated 由 3D 材质（veinRenderStyle）与 2D 弹窗
   * meta（terrain_map_helpers）直接读取——属 DragonVein 字段级元数据（P0-1 追加），
   * 非顶层 details 键、非视图 props 键，数组键名不变，无需登记。 */
  yinScene3D: [
    'dem', 'dragonVeins', 'xuePoints', 'fourSymbols', 'waterFeatures', 'facing',
    'activeXueIndex', 'ancestorChain', 'dragonFeatures', 'tableMountain', 'facingMountain',
    // 阶段五批3 补齐：乐山/鬼山/禽星/山层（引擎 buildLandmarks 同机制高亮）
    'leShan', 'guiShan', 'qinXing', 'mountainLayers',
    'mingTangCenter', 'mingTangArea', 'waterGate', 'xueHeatmap', 'onXueClick',
  ],
  /** Terrain3DViewLazy（L916-L965） */
  terrain3DView: [
    'center', 'zoom', 'onMapClick', 'selectedPoint', 'facing', 'xuePoints', 'dragonVeins',
    'fourSymbols', 'waterFeatures', 'waterGate', 'facingMountain', 'tableMountain', 'leShan',
    'guiShan', 'mingTang', 'dragonFeatures', 'demData', 'layers', 'onToggleLayer', 'onBboxSelect',
    'luopanLayers', 'luopanOpacity', 'luMaGuiRen', 'huangQuan', 'nineStarData', 'suiLongWater', 'yuanChenWater', 'mountainLayers',
    'mingTangDetail', 'qinXing', 'sitting', 'activeXueIndex',
    'mode', 'viewMode', 'annotations', 'xueHeatmap', 'onViewModeChange', 'width', 'height',
  ],
  /** TerrainMapLazy 2D（L967-L1017） */
  terrainMap2D: [
    'center', 'zoom', 'onMapClick', 'selectedPoint', 'facing', 'xuePoints', 'dragonVeins',
    'fourSymbols', 'waterFeatures', 'waterGate', 'facingMountain', 'tableMountain', 'leShan',
    'guiShan', 'mingTang', 'dragonFeatures', 'demData', 'layers', 'onToggleLayer', 'onBboxSelect',
    'luopanLayers', 'luopanOpacity', 'luMaGuiRen', 'huangQuan', 'nineStarData', 'suiLongWater', 'yuanChenWater', 'mountainLayers',
    'mingTangDetail', 'qinXing', 'sitting', 'ancestorChain', 'activeXueIndex',
    'showSubBranches', 'annotations', 'xueHeatmap', 'mode', 'viewMode', 'onXueClick', 'width', 'height',
  ],
  /** DragonFlythrough（Terrain3DView.tsx L1408-L1414 挂载） */
  dragonFlythrough: ['map', 'dragonVein', 'dragonFeatures', 'xuePoint'],
};

/** 交互/布局/回调类 props：不参与数据差集比较 */
const NON_DATA_PROPS = new Set([
  'center', 'zoom', 'onMapClick', 'selectedPoint', 'layers', 'onToggleLayer', 'onBboxSelect',
  'luopanLayers', 'luopanOpacity', 'activeXueIndex', 'mode', 'viewMode', 'onViewModeChange',
  'onXueClick', 'width', 'height', 'showSubBranches', 'map',
]);

/** 同义 props 归一（不同视图对同一数据的不同命名） */
const PROP_ALIASES: Record<string, string> = {
  demData: 'dem',
  mingTangCenter: 'mingTang',
  mingTangArea: 'mingTang',
  mingTangDetail: 'mingTang', // 同数据异形：{inner/outer Center/Area} ⊃ center+area（3D 用后者）
  dragonVein: 'dragonVeins',
  xuePoint: 'xuePoints',
};

function normalizeDataProps(props: string[]): Set<string> {
  const out = new Set<string>();
  for (const p of props) {
    if (NON_DATA_PROPS.has(p)) continue;
    out.add(PROP_ALIASES[p] ?? p);
  }
  return out;
}

export interface Level3Result {
  /** 全视图数据 props 并集 */
  unionDataProps: string[];
  /** 各视图缺失的数据 props（相对并集） */
  missing: Record<string, string[]>;
}

export function auditViewPropsGap(): Level3Result {
  const views = ['yinScene3D', 'terrain3DView', 'terrainMap2D'] as const;
  const normalized = new Map<string, Set<string>>();
  const union = new Set<string>();
  for (const v of views) {
    const s = normalizeDataProps(VIEW_PROPS[v]);
    normalized.set(v, s);
    for (const p of s) union.add(p);
  }
  const missing: Record<string, string[]> = {};
  for (const v of views) {
    const s = normalized.get(v)!;
    missing[v] = [...union].filter(p => !s.has(p)).sort();
  }
  // 寻龙动画单列：站点字段极简，仅比较其自身覆盖
  missing.dragonFlythrough = [...union]
    .filter(p => !normalizeDataProps(VIEW_PROPS.dragonFlythrough).has(p)).sort();
  return { unionDataProps: [...union].sort(), missing };
}

// ═══════════════════════════════════════
// Markdown 报告生成
// ═══════════════════════════════════════

/**
 * 生成审计报告 Markdown。
 *
 * @unwired 已知未接线（B4851）：audit 脚本自己拼输出（`scripts/audit_*.mjs`），引擎侧这条无读者。
 */
export function generateAuditReportMarkdown(): string {
  const l1 = auditPassageTokenCoverage();
  const l2 = auditDetailsCoverage();
  const l3 = auditViewPropsGap();
  const lines: string[] = [];
  lines.push('# 阴宅寻龙三级对账报告');
  lines.push('');
  lines.push(`> 生成时间：${new Date().toISOString().slice(0, 19).replace('T', ' ')}`);
  lines.push('> 生成方式：`npx tsx audit_yin_pipeline.ts`（审计逻辑见 src/engine/fengshui/yin/audit/pipeline_coverage.ts）');
  lines.push('');
  lines.push('## 一级：条文 → 引擎（死规则审计）');
  lines.push('');
  lines.push(`- 阴宅适用 rule 条文总数：**${l1.yinRulePassages}**`);
  lines.push(`- 可触发规则：**${l1.coveredRules}**（${(l1.coveredRules / Math.max(1, l1.yinRulePassages) * 100).toFixed(1)}%）`);
  lines.push(`- 死规则条目：**${l1.deadRules.length}**；恒真否定条目：**${l1.trivialNegations.length}**`);
  lines.push(`- 契约 token 池：${l1.tokenPoolSize}（produced ${PRODUCED_TOKENS.length} + derived ${DERIVE_RULES.length} + bridge ${KEYWORD_BRIDGES.length}）`);
  lines.push('');
  if (l1.deadRules.length) {
    // 修复驱动视角：接通一个高频 token 可救活成批规则，按频次聚合优于逐条明细
    const tokenFreq = new Map<string, number>();
    for (const d of l1.deadRules) {
      for (const t of d.uncovered) tokenFreq.set(t, (tokenFreq.get(t) ?? 0) + 1);
    }
    const topTokens = [...tokenFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 100);
    lines.push(`### 未覆盖 token 频次 Top ${topTokens.length}（共 ${tokenFreq.size} 种，接通高频 token 可成批救活规则）`);
    lines.push('');
    lines.push('| # | token | 影响规则数 |');
    lines.push('|---|---|---|');
    topTokens.forEach(([t, n], i) => lines.push(`| ${i + 1} | \`${t}\` | ${n} |`));
    lines.push('');
    const bySrc = new Map<string, number>();
    for (const d of l1.deadRules) bySrc.set(d.source, (bySrc.get(d.source) ?? 0) + 1);
    lines.push('### 死规则按书目分布');
    lines.push('');
    lines.push('| 书目 | 死规则数 |');
    lines.push('|---|---|');
    for (const [s, n] of [...bySrc.entries()].sort((a, b) => b[1] - a[1])) {
      lines.push(`| ${s} | ${n} |`);
    }
    lines.push('');
    lines.push('> 逐条明细可由 `auditPassageTokenCoverage().deadRules` 编程获取，不在本报告展开。');
    lines.push('');
  }
  if (l1.trivialNegations.length) {
    lines.push('### 恒真否定（negation 包裹不可产出条件，永远为真）');
    lines.push('');
    lines.push('| 条文ID | 书目 | 维度 | 未覆盖 token |');
    lines.push('|---|---|---|---|');
    for (const d of l1.trivialNegations) {
      lines.push(`| ${d.id} | ${d.source} | ${d.dimension} | ${d.uncovered.join('、')} |`);
    }
    lines.push('');
  }
  lines.push('## 二级：引擎 → 报告');
  lines.push('');
  lines.push(`### 计算了但未展示（${l2.computedNotDisplayed.length} 键）`);
  lines.push('');
  for (const k of l2.computedNotDisplayed) lines.push(`- \`${k}\``);
  lines.push('');
  lines.push(`### 幽灵键：面板消费但引擎不产出，运行时恒 undefined（${l2.phantomConsumed.length} 键）`);
  lines.push('');
  for (const k of l2.phantomConsumed) lines.push(`- \`${k}\``);
  lines.push('');
  lines.push('## 三级：报告 → 三视图（数据 props 差集）');
  lines.push('');
  lines.push(`数据 props 并集（${l3.unionDataProps.length}）：${l3.unionDataProps.map(p => `\`${p}\``).join('、')}`);
  lines.push('');
  for (const [view, miss] of Object.entries(l3.missing)) {
    lines.push(`### ${view} 缺失（${miss.length}）`);
    lines.push('');
    lines.push(miss.length ? miss.map(p => `- \`${p}\``).join('\n') : '（无缺口）');
    lines.push('');
  }
  lines.push('---');
  lines.push('');
  lines.push('缺口修复由阶段1手动干预体系与三视图补齐任务逐项消化（见五大工作流统一蓝图）。');
  lines.push('');
  return lines.join('\n');
}
