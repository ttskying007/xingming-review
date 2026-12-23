/**
 * B4504 —— 择日 / 风水**多家庭成员**参与（第一版：**只提示，不改分**）
 *
 * 用户要求：「择日、风水都要支持多个家庭人员的八字或属相类的元素资料综合」。
 *
 * 本模块只做**可核对的冲煞提示**（advisory），**不参与评分**——理由：
 * "谁为主、他人如何加权、冲煞该扣多少分"属领域/产品裁定，擅自改分等于改结论（B4410/B4497 教训）。
 *
 * 判定规则（全部为传统固定对应，不引入新口诀）：
 * - 六冲：子午、丑未、寅申、卯酉、辰戌、巳亥
 * - 六害：子未、丑午、寅巳、卯辰、申亥、酉戌
 * - 三刑（取最常见的自刑/互刑对）：子卯、寅巳、巳申、寅申、丑戌、戌未、丑未、辰辰、午午、酉酉、亥亥
 * - 太岁：与当年太岁支相同 ⇒「值太岁」；与太岁相冲 ⇒「冲太岁」（只在该年范围内提示）
 *
 * 年支来源：优先 `birthDateTime`（走 `solarToLunar` 的农历年，**与立春口径差异登记在 note**），
 * 其次显式 `zodiac`；两者都无 ⇒ 该成员被跳过并计入 `skipped`（**不猜**）。
 */
import { solarToLunar, yearGanZhi } from './date_selection_engine.ts';

export interface FamilyMemberInput {
  /** 显示名（如"父亲""长子"）；缺省用"成员N" */
  label?: string;
  /** 出生时间（`YYYY-MM-DD` 或 `YYYY-MM-DD HH:mm[:ss]`）；优先于 `zodiac` */
  birthDateTime?: string;
  /** 属相（子鼠/丑牛…或 鼠/牛…） */
  zodiac?: string;
  gender?: 'male' | 'female' | '男' | '女';
}

export interface FamilyMemberResolved {
  label: string;
  /** 十二支（子丑寅…）；解析不出为 null */
  zhi: string | null;
  /** 生肖字（鼠牛虎…） */
  zodiac: string | null;
  source: 'birth' | 'zodiac' | 'none';
  /** 立春口径提示（birth 来源时给出） */
  note?: string;
}

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

const CLASH: Record<string, string> = {};
const HAI: Record<string, string> = {};
const XING: Record<string, string[]> = {};
for (const [a, b] of [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']]) {
  CLASH[a] = b; CLASH[b] = a;
}
for (const [a, b] of [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']]) {
  HAI[a] = b; HAI[b] = a;
}
for (const [a, b] of [['子', '卯'], ['寅', '巳'], ['巳', '申'], ['寅', '申'], ['丑', '戌'], ['戌', '未'], ['丑', '未']]) {
  (XING[a] ??= []).push(b);
  (XING[b] ??= []).push(a);
}
for (const z of ['辰', '午', '酉', '亥']) XING[z] = [z];   // 自刑

export const CLASH_MAP = CLASH;
export const HAI_MAP = HAI;
export const XING_MAP = XING;
export const ZHI_LIST = ZHI;
export const ZODIAC_LIST = ZODIAC;

/** 生肖字/「子鼠」两写法 → 十二支；不认识返回 null */
export function zodiacToZhi(input: string | undefined): string | null {
  const s = String(input ?? '').trim();
  if (!s) return null;
  if (ZHI.includes(s)) return s;
  const ch = s.replace(/^[子丑寅卯辰巳午未申酉戌亥]/, '');
  const i = ZODIAC.indexOf(ch.length ? ch[0] : s[0]);
  if (i >= 0) return ZHI[i];
  const i2 = ZODIAC.indexOf(s[0]);
  return i2 >= 0 ? ZHI[i2] : null;
}

export function zhiToZodiac(zhi: string | null): string | null {
  const i = zhi ? ZHI.indexOf(zhi) : -1;
  return i >= 0 ? ZODIAC[i] : null;
}

/** 出生时间 → 年支（走引擎既有 `solarToLunar` / `yearGanZhi`；口径差异写进 note） */
export function memberZhiFromBirth(birthDateTime: string): { zhi: string | null; note: string } {
  const d = new Date(String(birthDateTime).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return { zhi: null, note: '出生时间无法解析' };
  try {
    const lunar = solarToLunar(d);
    const gz = yearGanZhi(lunar.year);
    const zhi = gz?.[1] ?? null;
    return {
      zhi: ZHI.includes(zhi ?? '') ? zhi : null,
      note: '年支按农历年（正月初一换年）；若需立春换年口径请改用属相输入',
    };
  } catch {
    return { zhi: null, note: '农历换算失败' };
  }
}

export interface FamilyResolveResult {
  members: FamilyMemberResolved[];
  skipped: Array<{ index: number; label: string; reason: string }>;
}

/** 规范成员（最多 8 人；解析不出年支的不猜、计入 skipped） */
export function resolveFamilyMembers(inputs: FamilyMemberInput[] | undefined): FamilyResolveResult {
  const list = Array.isArray(inputs) ? inputs.slice(0, 8) : [];
  const members: FamilyMemberResolved[] = [];
  const skipped: FamilyResolveResult['skipped'] = [];
  list.forEach((raw, index) => {
    const label = String(raw?.label ?? '').trim() || `成员${index + 1}`;
    if (raw?.birthDateTime) {
      const { zhi, note } = memberZhiFromBirth(raw.birthDateTime);
      if (zhi) { members.push({ label, zhi, zodiac: zhiToZodiac(zhi), source: 'birth', note }); return; }
    }
    const zhi = zodiacToZhi(raw?.zodiac);
    if (zhi) { members.push({ label, zhi, zodiac: zhiToZodiac(zhi), source: 'zodiac' }); return; }
    skipped.push({ index, label, reason: '既无可用出生时间也无有效属相' });
  });
  return { members, skipped };
}

export type FamilyConflictType = '日冲' | '日害' | '日刑' | '值太岁' | '冲太岁';
export interface FamilyConflictHit {
  label: string;
  zodiac: string;
  type: FamilyConflictType;
  detail: string;
  /**
   * B4542b —— `值太岁`/`冲太岁` 是**年级**条件，不是"这一天"的条件。
   * 实测：属相鼠 + 2026（太岁午）⇒ 每个候选日都命中"冲太岁" ⇒ 小结变成"15/15 天建议另择"，
   * 读者会以为整年没有吉日。现在这类命中仍**如实列出**，但**不参与逐日等级判定**。
   */
  yearLevel?: boolean;
}

export interface FamilyDayFit {
  /** none=无冲煞；caution=有刑/害；avoid=有日冲或冲太岁 */
  level: 'none' | 'caution' | 'avoid';
  hits: FamilyConflictHit[];
  /** 人类可读总结（**只作提示，不参与评分**） */
  note: string;
  /**
   * B4580 —— **资料不全的成员**（`resolveFamilyMembers().skipped`）。
   * 择日两条链此前只在 `fam.members.length` 时附 `familyFit` ⇒ 那位家人**整条消失**，
   * 用户以为"择日没算我家人"。
   */
  unresolved?: Array<{ label: string; reason: string }>;
}

/**
 * 某日（日干支）对全家的冲煞提示。
 * @param dayGanZhi 日干支，如「甲子」
 * @param members 已解析成员
 * @param taiSuiZhi 当年太岁支（可选；给了才判值/冲太岁）
 */
export function familyDayConflicts(
  dayGanZhi: string,
  members: FamilyMemberResolved[],
  taiSuiZhi?: string,
  /** B4580：解析失败的成员（`resolveFamilyMembers().skipped`），原样透出成 `unresolved` */
  skipped?: Array<{ label?: string; reason?: string }>,
): FamilyDayFit {
  const unresolved = (skipped ?? [])
    .map((k) => ({ label: String(k?.label ?? '家人'), reason: String(k?.reason ?? '资料不全') }))
    .slice(0, 8);
  const dayZhi = String(dayGanZhi ?? '')[1] ?? '';
  const hits: FamilyConflictHit[] = [];
  for (const m of members) {
    if (!m.zhi) continue;
    const zod = m.zodiac ?? (zhiToZodiac(m.zhi) ?? m.zhi);
    if (CLASH[dayZhi] === m.zhi) {
      hits.push({ label: m.label, zodiac: zod, type: '日冲', detail: `日支${dayZhi}冲${m.zhi}（${zod}）` });
    } else if ((XING[dayZhi] ?? []).includes(m.zhi)) {
      hits.push({ label: m.label, zodiac: zod, type: '日刑', detail: `日支${dayZhi}刑${m.zhi}（${zod}）` });
    } else if (HAI[dayZhi] === m.zhi) {
      hits.push({ label: m.label, zodiac: zod, type: '日害', detail: `日支${dayZhi}害${m.zhi}（${zod}）` });
    }
    if (taiSuiZhi && m.zhi === taiSuiZhi) {
      hits.push({ label: m.label, zodiac: zod, type: '值太岁', detail: `${zod}年属相与太岁同支（${taiSuiZhi}）`, yearLevel: true });
    } else if (taiSuiZhi && CLASH[taiSuiZhi] === m.zhi) {
      hits.push({ label: m.label, zodiac: zod, type: '冲太岁', detail: `属相${zod}与太岁${taiSuiZhi}相冲`, yearLevel: true });
    }
  }
  const dayHits = hits.filter((h) => !h.yearLevel);
  const level: FamilyDayFit['level'] = dayHits.some((h) => h.type === '日冲')
    ? 'avoid'
    : dayHits.length ? 'caution' : 'none';
  const yearHits = hits.filter((h) => h.yearLevel);
  const yearNote = yearHits.length ? `；年级：${yearHits.map((h) => `${h.label}${h.type}`).join('、')}` : '';
  const dayDescr = dayHits.map((h) => `${h.label}${h.type}`).join('、');
  const note = (level === 'none'
    ? (members.length ? `本日与 ${members.length} 位成员属相无日冲刑害` : '未提供可解析的家庭成员')
    : `${level === 'avoid' ? '建议另择' : '宜斟酌'}：${dayDescr}`) + yearNote + '（仅提示，不改日课评分）';
  return {
    level,
    hits,
    note: unresolved.length ? `${note}；另有 ${unresolved.length} 人资料不全未参与判定` : note,
    ...(unresolved.length ? { unresolved } : {}),
  };
}
/** 当年太岁支（公历年 → 十二支；与 `yearGanZhi` 同口径：不做立春细分，调用方需已知这是近似） */
export function taiSuiZhiForYear(year: number): string | null {
  if (!Number.isFinite(year)) return null;
  const i = ((Math.trunc(year) - 4) % 12 + 12) % 12;
  return ZHI[i] ?? null;
}
/**
 * B4505 —— **风水侧（坐山）× 家庭成员**的冲煞提示（同样 advisory，不改分）。
 *
 * 只用"坐山支 vs 属相支"这两条最通行的对应：
 * - 同支 ⇒「坐太岁」（民俗上宜避，属**提示**）；
 * - 相冲 ⇒「坐山冲属相」。
 * 干维（癸/艮/甲/巽/丙/丁/坤/庚/辛/乾）**不判**：它们没有对应生肖，硬套会编出结论（B3864 口径），
 * 返回值里 `sittingZhi: null` + `note` 明说"该坐山为干维，未作属相冲煞判定"。
 */
export interface FamilySittingFit {
  sittingZhi: string | null;
  level: 'none' | 'caution' | 'avoid' | 'unjudged';
  hits: FamilyConflictHit[];
  note: string;
  /**
   * B4579 —— **资料不全的成员**（既无出生时间也无有效属相）逐条列出。
   * 此前这些人在阴宅/阳宅的 `familyFit` 里**整条消失**（`members.length` 过滤），
   * 用户以为"系统没算我家人"，其实是我们判不了却没说话。
   */
  unresolved?: Array<{ label: string; reason: string }>;
}

export function familySittingConflicts(
  sitting: string | undefined,
  members: FamilyMemberResolved[],
  /** B4579：解析失败的成员（`resolveFamilyMembers().skipped`），原样透出成 `unresolved` */
  skipped?: Array<{ label?: string; reason?: string }>,
): FamilySittingFit {
  const unresolved = (skipped ?? [])
    .map((k) => ({ label: String(k?.label ?? '家人'), reason: String(k?.reason ?? '资料不全') }))
    .slice(0, 8);
  const raw0 = String(sitting ?? '').trim();
  const sittingZhi = ZHI.includes(raw0) ? raw0 : null;
  if (!sittingZhi) {
    return {
      sittingZhi: null,
      level: 'unjudged',
      hits: [],
      note: raw0 ? `坐山「${raw0}」为干维，未作属相冲煞判定（只对十二支坐山判定）` : '未提供坐山，未作属相冲煞判定',
      ...(unresolved.length ? { unresolved } : {}),
    };
  }
  const hits: FamilyConflictHit[] = [];
  for (const m of members) {
    if (!m.zhi) continue;
    const zod = m.zodiac ?? zhiToZodiac(m.zhi) ?? m.zhi;
    if (m.zhi === sittingZhi) {
      hits.push({ label: m.label, zodiac: zod, type: '值太岁', detail: `坐山${sittingZhi}与属相${zod}同支（坐太岁）` });
    } else if (CLASH[sittingZhi] === m.zhi) {
      hits.push({ label: m.label, zodiac: zod, type: '冲太岁', detail: `坐山${sittingZhi}冲属相${zod}` });
    }
  }
  const level: FamilySittingFit['level'] = hits.some((h) => h.type === '冲太岁')
    ? 'avoid'
    : hits.length ? 'caution' : 'none';
  const base = level === 'none'
    ? `坐山${sittingZhi}与 ${members.length} 位成员属相无同支/相冲`
    : `${level === 'avoid' ? '坐山与成员属相相冲' : '坐山与成员属相同支'}：${hits.map((h) => `${h.label}${h.type}`).join('、')}（仅提示，不改风水评分）`;
  const note = unresolved.length ? `${base}；另有 ${unresolved.length} 人资料不全未参与判定` : base;
  return { sittingZhi, level, hits, note, ...(unresolved.length ? { unresolved } : {}) };
}
/**
 * B4542 —— **合家选择的小结**（用户要的是"综合"，不只是逐日备注）。
 *
 * 输入一批候选日各自的 `familyFit`，输出：
 * - `total` / `withConflict` / `avoid`：多少天有冲煞、多少天"建议另择"；
 * - `byMember`：每位成员被冲几天（便于用户看清"主要是谁不方便"）；
 * - `note`：一句可读结论（**仍不改任何日期的分数**）。
 */
export interface FamilyFitSummary {
  total: number;
  withConflict: number;
  avoid: number;
  byMember: Array<{ label: string; days: number }>;
  /** B4542b：**年级**（值/冲太岁）命中，单独列出，不计入"多少天建议另择" */
  yearWarnings: Array<{ label: string; type: string }>;
  /** B4580：资料不全、未参与判定的成员（去重） */
  unresolved: Array<{ label: string; reason: string }>;
  note: string;
}

export function summarizeFamilyFit(fits: Array<FamilyDayFit | undefined>): FamilyFitSummary {
  const list = fits.filter((f): f is FamilyDayFit => !!f);
  const total = list.length;
  const withConflict = list.filter((f) => f.level !== 'none').length;
  const avoid = list.filter((f) => f.level === 'avoid').length;
  const counts = new Map<string, number>();
  const yearWarnings: Array<{ label: string; type: string }> = [];
  for (const f of list) {
    for (const h of f.hits) {
      if (h.yearLevel) {
        if (!yearWarnings.some((y) => y.label === h.label && y.type === h.type)) yearWarnings.push({ label: h.label, type: h.type });
        continue;
      }
      counts.set(h.label, (counts.get(h.label) ?? 0) + 1);
    }
  }
  const byMember = [...counts.entries()].map(([label, days]) => ({ label, days })).sort((a, b) => b.days - a.days);
  // B4580：资料不全的成员（同一个人每天重复一次，这里去重）
  const unresolvedMap = new Map<string, string>();
  for (const f of list) for (const u of f.unresolved ?? []) if (!unresolvedMap.has(u.label)) unresolvedMap.set(u.label, u.reason);
  const unresolved = [...unresolvedMap.entries()].map(([label, reason]) => ({ label, reason }));
  const unresolvedNote = unresolved.length ? `；另有 ${unresolved.length} 人资料不全未参与判定（${unresolved.map((u) => u.label).join('、')}）` : '';
  const yearNote = yearWarnings.length
    ? `；年级提示：${yearWarnings.map((y) => `${y.label}${y.type}`).join('、')}（按年不按日）`
    : '';
  const note = (total === 0
    ? '未提供可解析的家庭成员'
    : withConflict === 0
      ? `共 ${total} 个候选日，与家庭成员无日冲刑害`
      : `共 ${total} 个候选日，其中 ${withConflict} 天有位份冲突${avoid ? `（${avoid} 天建议另择）` : ''}`
        + (byMember.length ? `：${byMember.map((m) => `${m.label} ${m.days} 天`).join('、')}` : '')) + yearNote + unresolvedNote;
  return { total, withConflict, avoid, byMember, yearWarnings, unresolved, note };
}

/**
 * B4634 —— **把"家人冲煞是否计分"做成可配置的纯函数，默认 0 = 不改分。**
 *
 * 为什么要先做这一步：③ 的处置需要产品裁定（主命是谁 / 扣几分 / 封顶），
 * 但"接线"本身是机械工作。先把口径写成显式策略对象：
 *  - 默认 `FAMILY_SCORE_POLICY` 全 0 ⇒ **行为与现在完全一致**（B4630 的不变量继续成立）；
 *  - 用户给定数值后，只需改这里的常量并接到三条链的各一处（阴宅/阳宅 overallScore、择日 adjustedScore）。
 *
 * 口径（写死在这里，避免下一个人凭感觉改）：
 *  1. **只降不升**（冲煞不可能加分）；
 *  2. **年级（值/冲太岁）默认不计**：它是"整年"的属性，不该按日/按站点反复扣；
 *  3. **封顶**：`capPerSystem` 是单个体系（风水/择日）最多扣多少，防止"家人多就必然低分"；
 *  4. `unjudged` 与"无冲煞"一律 0。
 */
export interface FamilyScorePolicy {
  /** 冲太岁（avoid）扣多少分 */
  avoidPenalty: number;
  /** 同支/刑/害（caution）扣多少分 */
  cautionPenalty: number;
  /** 年级命中（值/冲太岁）是否也扣（默认 false：只提示） */
  yearLevelPenalizes: boolean;
  /** 单体系封顶（0 = 不封顶，但本函数仍取 min(总扣, cap) 当 cap>0） */
  capPerSystem: number;
}

/** 默认策略：**全 0，行为不变**。产品裁定后改这里的数字即可。 */
export const FAMILY_SCORE_POLICY: FamilyScorePolicy = {
  avoidPenalty: 0,
  cautionPenalty: 0,
  yearLevelPenalizes: false,
  capPerSystem: 0,
};

/** 依据冲煞等级算"应扣分"（**永远 ≥0**；未判定/无冲煞/默认策略 ⇒ 0） */
export function familyScorePenalty(
  level: 'none' | 'caution' | 'avoid' | 'unjudged' | undefined,
  policy: FamilyScorePolicy = FAMILY_SCORE_POLICY,
): number {
  if (!level || level === 'none' || level === 'unjudged') return 0;
  const raw = level === 'avoid' ? policy.avoidPenalty : policy.cautionPenalty;
  const p = Number.isFinite(raw) && raw > 0 ? raw : 0;
  if (p <= 0) return 0;
  return policy.capPerSystem > 0 ? Math.min(p, policy.capPerSystem) : p;
}
