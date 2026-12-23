import type { PatternLevel } from '../engine/ziwei/ziwei_patterns';
import type { MansionSchool } from '../engine/mansion_config';
import type { TiebanDomain, SourceVerification } from '../engine/tieban/tieban_clause_index';
import type { ShaoziSourceVerification } from '../engine/shaozi/shaozi_clause_index';
import type { DiagnosticStatus, EventDiagnosisCode } from '../engine/types';

/**
 * B5336 —— 展示层共用枚举标签（避免「每个出口各写一遍映射」）。
 * 紫微格局等级是当前第一个共用项；后续同类枚举也放这里。
 *
 * B5583 —— **穷尽性交给编译器**：这些枚举都是闭合 union（`PatternLevel` / `MansionSchool` /
 * `TiebanDomain`），而映射此前是 `Record<string, string>` + `?? key` ⇒
 * 少一个键就在屏幕上直出英文。现在 `satisfies Record<Union,string> & Record<string,string>`：
 * 少键 ⇒ tsc 红；多余键（历史值）仍允许，但必须写注释说明。
 */
export const PATTERN_LEVEL_LABEL = {
  superior: '上格',
  middle: '中格',
  inferior: '下格',
  special: '特殊格',
} satisfies Record<PatternLevel, string> & Record<string, string>;

export function formatPatternLevel(level: string | null | undefined): string {
  const key = String(level ?? '').trim();
  if (!key) return '—';
  return (PATTERN_LEVEL_LABEL as Record<string, string>)[key] ?? key;
}

/**
 * B5338：铁板条文领域枚举 → 中文
 *
 * B5583 —— **补 `special`、删 `lifetime`**：
 * - 条文库里 `TiebanDomain` 的 `special` 有 **6,899 条**（皇极天书补充，id 12001+），
 *   旧映射没有它 ⇒ 域列直出英文 `special`；
 * - `lifetime` 既不在 `TiebanDomain` 里、也不在条文数据里（引擎/数据全库 0 命中）⇒ 删除，
 *   免得读者以为这是有效域。
 */
export const CLAUSE_DOMAIN_LABEL = {
  father: '父亲', mother: '母亲', spouse: '配偶', children: '子女', sibling: '兄弟姐妹',
  destiny: '命运', annual: '流年', special: '皇极天书',
} satisfies Record<TiebanDomain, string> & Record<string, string>;

export function formatClauseDomain(domain: string | null | undefined): string {
  const key = String(domain ?? '').trim();
  if (!key) return '—';
  return (CLAUSE_DOMAIN_LABEL as Record<string, string>)[key] ?? key;
}

/** B5342：系统版本配置（宿表/四余算法）枚举 → 中文 */
const MANSION_SYSTEM_LABEL = {
  CLASSICAL_LIMIT: '古典宿限', MODERN_ECLIPTIC: '现代黄道', CHINESE_EQUATORIAL: '中国赤道',
  GUOLAO_SONG: '果老星宗', SHOUSHI: '授时',
} satisfies Record<MansionSchool, string> & Record<string, string>;
const SIYU_ALGORITHM_LABEL: Record<string, string> = {
  GEOCENTRIC_CORRECTED: '地心校正', TOPOCENTRIC: '地平视差', SIMPLIFIED: '简化',
};

export function formatMansionSystem(v: string | null | undefined): string {
  const k = String(v ?? '').trim();
  return k ? ((MANSION_SYSTEM_LABEL as Record<string, string>)[k] ?? k) : '未标注';
}
export function formatSiyuAlgorithm(v: string | null | undefined): string {
  const k = String(v ?? '').trim();
  return k ? (SIYU_ALGORITHM_LABEL[k] ?? k) : '未标注';
}

/**
 * B5343 —— 引擎规则断语里混着 `(positive)/(negative)` 与实现路径
 * （`（bazi_dayun_full_report liunianFanyinSummary）`），深批面板会原样显示。
 * 只替换词与路径，不删原文（`（positive；尾句…）` → `（吉；尾句…）`）。
 */
export function formatRuleVerdict(text: string | null | undefined): string {
  return String(text ?? '')
    .replace(/breakConditions/g, '破格条件')
    .replace(/conditionSchema/g, '条件结构')
    .replace(/sourceVerification/g, '来源校验')
    .replace(/ruleId/g, '规则编号')
    .replace(/canScore/g, '可评分')
    .replace(/positive/g, '吉')
    .replace(/negative/g, '凶')
    .replace(/=false/g, '=否')
    .replace(/=true/g, '=是')
    .replace(/\(false\)/g, '（否）')
    .replace(/\(true\)/g, '（是）')
    .replace(/false/g, '否')
    .replace(/true/g, '是')
    .replace(/\s*（bazi_dayun_full_report[^）]*）/g, '')
    .replace(/\s*\(bazi_dayun_full_report[^)]*\)/g, '');
}

/** B5345：报告时间字段统一成本地可读时间（ISO/UTC 不上屏） */
export function formatDateTimeZh(v: string | null | undefined): string {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', { hour12: false });
}

/**
 * B5346：报告闸门原因码 → 中文（内部码不上屏）
 *
 * B5584 —— **码集是 `DiagnosticStatus ∪ 4 个闸门专有码`**：`deriveReportGates` 的
 * `reasonCodes` 在有规则覆盖问题时直接塞 `report.diagnosis.status`（任意状态），
 * 所以映射必须覆盖**整个** `DiagnosticStatus`，否则 `RULE_COVERAGE_LOW` 之外的状态会印英文。
 * 同时删掉幽灵键 `RULE_MISMATCH`（全库仅此一行，从未被产出）。
 */
type GateReasonCode = DiagnosticStatus | 'NO_BACKTEST' | 'NO_VERIFIED_RULES' | 'SIMULATED_TIMELINE' | 'EPHEMERIS_WEAK';
const GATE_REASON_LABEL = {
  NO_BACKTEST: '无回测样本',
  NO_VERIFIED_RULES: '无可信规则',
  SIMULATED_TIMELINE: '实验性时间线',
  EPHEMERIS_WEAK: '星历精度不足',
  NOT_EVALUABLE: '不可评估',
  BIRTH_TIME_UNCERTAIN: '出生时刻不确定',
  CHART_ALGORITHM_WEAK: '排盘算法较弱',
  RULE_COVERAGE_LOW: '规则覆盖不足',
  RULE_CATALOG_LOW: '规则库不足',
  EVIDENCE_ACTIVATION_LOW: '证据激活不足',
  EVENT_MAPPING_WEAK: '事件映射较弱',
  TIMING_ENGINE_WEAK: '时机引擎较弱',
  PARTIAL_MATCH: '部分匹配',
  HIGH_MATCH: '高度匹配',
  LIKELY_WRONG_BIRTH_TIME: '生辰可能错误',
} satisfies Record<GateReasonCode, string> & Record<string, string>;
export function formatGateReason(code: string | null | undefined): string {
  const k = String(code ?? '').trim();
  if (!k) return '';
  return (GATE_REASON_LABEL as Record<string, string>)[k] ?? k;
}

/**
 * B5347 —— 置信度在引擎里存在两种量纲（0–1 与 0–100 混用）：
 * 直接 `*100` 会印出 `8600%`，直接比较 `>0.2` 会把 2 个百分点的差异判成"高严重"。
 */
export function normalizeConfidence01(c: number | null | undefined): number | null {
  if (typeof c !== 'number' || !Number.isFinite(c)) return null;
  return c > 1 ? c / 100 : c;
}
export function formatConfidencePct(c: number | null | undefined): string {
  const n = normalizeConfidence01(c);
  return n == null ? '—' : `${Math.round(n * 100)}%`;
}

/**
 * B5348：诊断状态枚举 → 中文（CalibrationDashboard 等）
 *
 * B5584 —— `DiagnosticStatus` 有 **11** 个成员，旧映射只有 6 个（还多了不在 union 里的 `MISMATCH`）：
 * 引擎真实会产出的 `EVIDENCE_ACTIVATION_LOW`（`diagnosis_engine.ts` 证据激活不足分支）与
 * `EVENT_MAPPING_WEAK`（`event_inference_engine.ts` 未支持事件类型分支）此前都直出英文。
 * 现在 `satisfies Record<DiagnosticStatus, string>`：少一个成员 ⇒ tsc 红。
 */
const DIAGNOSIS_STATUS_LABEL = {
  NOT_EVALUABLE: '不可评估',
  BIRTH_TIME_UNCERTAIN: '出生时刻不确定',
  CHART_ALGORITHM_WEAK: '排盘算法较弱',
  RULE_COVERAGE_LOW: '规则覆盖不足',
  RULE_CATALOG_LOW: '规则库不足',
  EVIDENCE_ACTIVATION_LOW: '证据激活不足',
  EVENT_MAPPING_WEAK: '事件映射较弱',
  TIMING_ENGINE_WEAK: '时机引擎较弱',
  PARTIAL_MATCH: '部分匹配',
  HIGH_MATCH: '高度匹配',
  LIKELY_WRONG_BIRTH_TIME: '生辰可能错误',
} satisfies Record<DiagnosticStatus, string> & Record<string, string>;
export function formatDiagnosisStatus(v: string | null | undefined): string {
  const k = String(v ?? '').trim();
  return k ? ((DIAGNOSIS_STATUS_LABEL as Record<string, string>)[k] ?? k) : '—';
}

/**
 * B5584 —— **回测节点诊断码（事件层）**：`BacktestMatchNode.diagnosis` 有 9 种码，
 * `CaseComparisonTool` 曾直接 `` `回测: ${bt.diagnosis}` `` ⇒ 屏幕上出现 `DIRECTION_MISMATCH`。
 * 与 `DiagnosticStatus` 不是同一套（见 `EventDiagnosisCode` 注释）。
 */
const EVENT_DIAGNOSIS_LABEL = {
  PERFECT: '完美吻合',
  DOMAIN_ONLY: '仅领域吻合',
  TIMING_ONLY: '仅时间吻合',
  DIRECTION_MISMATCH: '方向相反',
  MISMATCH: '不吻合',
  EVENT_MAPPING_WEAK: '事件类型未覆盖',
  RULE_MISSING: '缺已核验规则',
  TIMING_ENGINE_WEAK: '时机引擎较弱',
  UNEXPLAINED_NEEDS_RECTIFICATION: '未解释·待定盘',
} satisfies Record<EventDiagnosisCode, string> & Record<string, string>;

export function formatMismatchDiagnosis(code: string | null | undefined): string {
  const k = String(code ?? '').trim();
  if (!k) return '—';
  return (EVENT_DIAGNOSIS_LABEL as Record<string, string>)[k] ?? '未登记诊断';
}

/**
 * B5588 —— **条文来源校勘 → 中文（含"合成/改写"的诚实标注）**。
 *
 * 现场：`NumerologyPanel` 与 `NumerologyVisualization` 各自声明了一个**局部 4 成员**
 * `type VerificationState = verified|verified_original|traditional|unverified`，
 * 再把引擎的 `SourceVerification`（**5** 成员）用 `as VerificationState` 强转，
 * 缺的 `synthetic` / `paraphrased` 走到 `|| 传统体系` 兜底 —— 合成/改写条文会被标成「传统体系」。
 * 红线 5 要求模拟/合成必须明示，因此：类型用引擎的 5 成员 union，标签分开写。
 */
/** 铁板 5 成员 ∪ 邵子 6 成员 = 7 个码（两套各自都有 synthetic/paraphrased，邵子多 systematic_extrapolation）。 */
export type ClauseSourceVerification = SourceVerification | ShaoziSourceVerification;

export const SOURCE_VERIFICATION_LABEL = {
  verified: '原文校勘',
  verified_original: '原文校勘',
  traditional: '传统体系',
  unverified: '待考',
  synthetic: '合成（实验推演）',
  paraphrased: '改写（非古籍原文）',
  systematic_extrapolation: '系统外推（非古籍）',
} satisfies Record<ClauseSourceVerification, string> & Record<string, string>;

export function formatSourceVerification(v: string | null | undefined): string {
  const k = String(v ?? '').trim();
  if (!k) return '未标注';
  return (SOURCE_VERIFICATION_LABEL as Record<string, string>)[k] ?? '未登记来源';
}
