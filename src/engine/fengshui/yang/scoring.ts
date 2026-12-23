/**
 * 多流派评分融合引擎
 *
 * 核心功能：
 * 1. 汇总各流派评分
 * 2. 加权平均（可配置权重）
 * 3. 冲突仲裁（流派结论矛盾时的处理策略）
 */

import type { SchoolResult, SchoolDimension, FengshuiReport, YangHouseInput, FengshuiSchool } from '../types';
import type { LiunianShenshaResult, BusshaResult, LiunianFeixingResult } from '../types';
import { solarToLunarAccurate } from '../../utils/lunar_calendar';
import { getMonthFlyingStar } from './yuefeixing';
import { executePassageRules, calculateYangAdjustment } from '../passage_rule_engine';
import { resolveFamilyMembers, familySittingConflicts } from '../../family_members.ts';

// ===== 常量 =====

/** 默认流派权重 */
const DEFAULT_WEIGHTS: Record<string, number> = {
  bazhai: 15,     // 八宅
  xuankong: 25,   // 玄空（权重最高）
  qimen: 8,       // 奇门
  heluo: 8,       // 河洛
  sanhe: 12,      // 三合
  fangua: 10,     // 翻卦
  jinsuo: 10,     // 金锁
  luantou: 10,    // 峦头
  mingli: 8,      // 命理
  xingxiang: 6,   // 星象
  xingfa: 6,      // 星法
  dayuanyuan: 7,  // 大玄元
  yanggong: 12,   // 杨公
  jiangxuankong: 10, // 蒋玄空
  zhengwuxing: 8, // 正五行
  jiuxingfeipo: 8, // 九星飞泊
  nianshantou: 6, // 念山头
  xingxiu: 6,     // 星宿
  xinsanhe: 5,    // 新三合
  xuankongdagua: 8, // 玄空大卦
  bagua: 5,       // 八卦
  yangzhaiSanyaoPai: 8, // 阳宅三要派
  liunian: 10,          // 流年维度
};

/** 流年维度权重（神煞/布杀/飞星） */
export const LIUNIAN_WEIGHTS = {
  shensha: 25,   // 流年神煞
  bussha: 35,    // 布杀系统
  feixing: 40,   // 流年飞星
};

// ===== 核心算法 =====

/** 加权平均评分 */
export function calculateWeightedScore(
  results: SchoolResult[],
  weights?: Record<string, number>,
): number {
  const w = weights || DEFAULT_WEIGHTS;
  let totalWeight = 0;
  let weightedSum = 0;

  for (const r of results) {
    /**
     * B5658（复审 NUM-01）—— **权重 0 是"关闭"，不是"没配"**。
     *
     * 旧写法 `w[r.school] || 5` 把合法的 0 退回默认 5 ⇒ 用户禁用某派后该派仍按 5 加权
     * （复审反例：A=100/B=0、B 权重置 0，期望 100，旧实现给 50）。
     * 现在：只有 undefined/非有限才用默认 5；≤0 直接跳过（不参与分母）。
     */
    const raw = w[r.school];
    const weight = typeof raw === 'number' && Number.isFinite(raw) ? raw : 5;
    if (weight <= 0) continue;
    weightedSum += r.score * weight;
    totalWeight += weight;
  }

  /**
   * 总权重 0 ⇒ 当前返回 0 仅为**兼容契约**；它表示"无可评估项"，不是"证据显示极差"。
   * 调用方若要区分，用 `calculateWeightedScoreDetail` 的 `evaluable`（见下）。
   */
  if (totalWeight === 0) return 0;
  return Math.round(weightedSum / totalWeight);
}

/**
 * B5658 —— 带"可评估性"的加权分（复审 NUM-01 的"总权重 0 不等于很差"）。
 * `score` 为 null 表示没有任何有效权重项 ⇒ 上层应显示"不可评估"，不要写成 0 分。
 */
export function calculateWeightedScoreDetail(
  results: SchoolResult[],
  weights?: Record<string, number>,
): { score: number | null; totalWeight: number; usedSchools: string[] } {
  const w = weights || DEFAULT_WEIGHTS;
  let totalWeight = 0;
  let weightedSum = 0;
  const usedSchools: string[] = [];
  for (const r of results) {
    const raw = w[r.school];
    const weight = typeof raw === 'number' && Number.isFinite(raw) ? raw : 5;
    if (weight <= 0) continue;
    weightedSum += r.score * weight;
    totalWeight += weight;
    usedSchools.push(r.school);
  }
  if (totalWeight === 0) return { score: null, totalWeight: 0, usedSchools: [] };
  return { score: Math.round(weightedSum / totalWeight), totalWeight, usedSchools };
}

/**
 * B5668（用户裁定）—— **五维分离**（方向/强度/完整度/来源/冲突）。
 * 只做"拆语义"，**不改任何分数**：`overallScore` 仍按权重与条文调整计算。
 */
export function evaluateSchoolDimensions(
  results: SchoolResult[],
  weights?: Record<string, number>,
): SchoolDimension[] {
  const w = weights || DEFAULT_WEIGHTS;
  const dims = results.map((r) => {
    const aus = r.auspicious?.length ?? 0;
    const inaus = r.inauspicious?.length ?? 0;
    const direction = aus > 0 && inaus > 0 ? 'mixed' : aus > 0 ? 'auspicious' : inaus > 0 ? 'inauspicious' : 'unknown';
    const hasDetails = !!r.details && Object.keys(r.details).length > 0;
    const completeness = (hasDetails && (aus + inaus) > 0) ? 'complete' : (hasDetails || (aus + inaus) > 0) ? 'partial' : 'missing';
    const raw = w[r.school];
    const weight = typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 0;
    return {
      school: r.school,
      schoolName: r.schoolName,
      score: r.score,
      weight,
      direction,
      strength: Math.round(Math.min(100, Math.abs(r.score - 50) * 2)),
      dataCompleteness: completeness,
      sourceLevel: r.sourceVerification ?? 'unknown',
      conflictWith: [] as string[],
    } as SchoolDimension;
  });
  // 冲突：方向相反（auspicious vs inauspicious）互记；mixed/unknown 不参与
  for (let i = 0; i < dims.length; i += 1) {
    for (let j = 0; j < dims.length; j += 1) {
      if (i === j) continue;
      const a = dims[i].direction; const b = dims[j].direction;
      if ((a === 'auspicious' && b === 'inauspicious') || (a === 'inauspicious' && b === 'auspicious')) {
        dims[i].conflictWith.push(dims[j].schoolName || dims[j].school);
      }
    }
  }
  return dims;
}

/** 冲突检测与仲裁 */
export function detectConflicts(results: SchoolResult[]): {
  conflicts: Array<{
    type: string;
    schools: string[];
    description: string;
  }>;
  arbitration: string[];
} {
  const conflicts: Array<{
    type: string;
    schools: string[];
    description: string;
  }> = [];
  const arbitration: string[] = [];

  // 1. 吉凶方位冲突检测
  const allAuspicious = new Set<string>();
  const allInauspicious = new Set<string>();
  const auspiciousSchools: Record<string, string[]> = {};
  const inauspiciousSchools: Record<string, string[]> = {};

  for (const r of results) {
    for (const a of r.auspicious) {
      allAuspicious.add(a);
      if (!auspiciousSchools[a]) auspiciousSchools[a] = [];
      auspiciousSchools[a].push(r.schoolName);
    }
    for (const ia of r.inauspicious) {
      allInauspicious.add(ia);
      if (!inauspiciousSchools[ia]) inauspiciousSchools[ia] = [];
      inauspiciousSchools[ia].push(r.schoolName);
    }
  }

  // 检测同一方位被不同流派给出矛盾判定
  for (const dir of allAuspicious) {
    if (allInauspicious.has(dir)) {
      const goodSchools = auspiciousSchools[dir] || [];
      const badSchools = inauspiciousSchools[dir] || [];
      conflicts.push({
        type: 'direction_conflict',
        schools: [...goodSchools, ...badSchools],
        description: `${dir}方位：${goodSchools.join('、')}认为吉，${badSchools.join('、')}认为凶`,
      });
      arbitration.push(`${dir}方位存在流派分歧，建议以玄空飞星和八宅派的判断为主`);
    }
  }

  // 2. 评分差异过大
  if (results.length >= 2) {
    const scores = results.map(r => r.score);
    const max = Math.max(...scores);
    const min = Math.min(...scores);
    if (max - min > 40) {
      conflicts.push({
        type: 'score_divergence',
        schools: results.map(r => r.schoolName),
        description: `评分差异过大（最高${max}，最低${min}），各流派结论存在较大分歧`,
      });
      arbitration.push('各流派评分差异较大，建议以权重较高的流派为主，综合考虑');
    }
  }

  // 3. 高分/低分流派数量对比
  const highScoreSchools = results.filter(r => r.score >= 70);
  const lowScoreSchools = results.filter(r => r.score <= 30);
  if (highScoreSchools.length > 0 && lowScoreSchools.length > 0) {
    conflicts.push({
      type: 'mixed_verdict',
      schools: [...highScoreSchools.map(r => r.schoolName), ...lowScoreSchools.map(r => r.schoolName)],
      description: `${highScoreSchools.map(r => r.schoolName).join('、')}评价较高，但${lowScoreSchools.map(r => r.schoolName).join('、')}评价较低`,
    });
    arbitration.push('部分流派评价矛盾，建议以理气（玄空、八宅）为主、形势为辅综合判断');
  }

  return { conflicts, arbitration };
}

/** 生成综合建议 */
export function generateRecommendations(
  results: SchoolResult[],
  overallScore: number,
  conflicts: Array<{ description: string }>,
): string[] {
  const recs: string[] = [];

  // 总评
  if (overallScore >= 75) {
    recs.push(`综合评分${overallScore}分，风水格局良好，宜居住`);
  } else if (overallScore >= 60) {
    recs.push(`综合评分${overallScore}分，风水格局中等，可通过微调改善`);
  } else if (overallScore >= 40) {
    recs.push(`综合评分${overallScore}分，风水格局欠佳，建议进行理气调整`);
  } else {
    recs.push(`综合评分${overallScore}分，风水格局较差，建议重新选址或大幅调整`);
  }

  // 冲突提示
  for (const c of conflicts) {
    recs.push(`注意：${c.description}`);
  }

  // 各流派关键建议
  for (const r of results) {
    if (r.recommendations.length > 0) {
      recs.push(`【${r.schoolName}】${r.recommendations[0]}`);
    }
  }

  return recs;
}

/** 汇总完整报告 */
export function compileFengshuiReport(
  input: YangHouseInput,
  results: SchoolResult[],
  weights?: Record<string, number>,
): FengshuiReport {
  const overallScore = calculateWeightedScore(results, weights);
  const { conflicts, arbitration } = detectConflicts(results);
  const recommendations = generateRecommendations(results, overallScore, conflicts);

  // 收集古籍引用
  const passages: string[] = [];
  for (const r of results) {
    if (r.passages) passages.push(...r.passages);
  }

  // 条文驱动规则引擎 — 阳宅场景
  const passageEvidence = executePassageRules({
    type: 'yang',
    sitting: input.sitting,
    facing: input.facing,
    schools: results.map(r => r.school),
    yangFeatures: extractYangFeatures(input, results),
  });
  const passageAdjustment = calculateYangAdjustment(passageEvidence);
  const finalScore = Math.max(0, Math.min(100, overallScore + passageAdjustment));

  /**
   * B4505 —— **家庭成员冲煞提示**（用户要求"风水也支持家人属相"）。
   * 只写在报告上、**不参与 finalScore**：`finalScore` 的组成（八宅/玄空/三元…加权 + 条文 ±均分）
   * 一行不改；"家人冲煞是否该影响评分、影响多少"须由产品裁定。
   */
  const family = resolveFamilyMembers(input.familyMembers);
  // B4579：只要有人（能解析的 + 解析失败的）就产出 familyFit —— 解析失败的人此前整条消失
  const familyFit = (family.members.length || family.skipped.length)
    ? familySittingConflicts(input.sitting, family.members, family.skipped)
    : undefined;

  return {
    type: 'yang',
    timestamp: new Date().toISOString(),
    input,
    results,
    overallScore: finalScore,
    // B5668：五维分离（只新增字段，不改 overallScore）
    schoolDimensions: evaluateSchoolDimensions(results, weights),
    ancientReferences: [...new Set(passages)],
    sourceVerification: 'systematic_extrapolation',
    passageEvidence: passageEvidence.length > 0 ? passageEvidence : undefined,
    passageScoreAdjustment: passageAdjustment !== 0 ? passageAdjustment : undefined,
    ...(familyFit ? { familyFit } : {}),
  };
}

/** 从阳宅输入和分析结果中提取特征标签 */
export function extractYangFeatures(input: YangHouseInput, results: SchoolResult[]): string[] {
  const features: string[] = [];
  // 从各流派的 inauspicious 中提取反弓水等特征
  for (const r of results) {
    if (r.inauspicious.some(s => s.includes('反弓') || s.includes('直冲'))) {
      features.push('reverse_bow_water');
    }
  }
  if (input.buildingDescription?.includes('路冲')) features.push('reverse_bow_water');
  if (input.surroundingDescription?.includes('河流弯曲背向')) features.push('reverse_bow_water');
  // E2.4 形家外环境特征词（面板 OSM 判定后经 input.environFeatures 注入）
  if (Array.isArray(input.environFeatures)) {
    for (const f of input.environFeatures) {
      if (typeof f === 'string' && !features.includes(f)) features.push(f);
    }
  }
  // E2.1 玄空特征标记（pattern_*/combo_ms*_xs*）→ 接通 genXuankongMethod 条文规则
  for (const r of results) {
    const xkFeatures = (r.details as Record<string, unknown> | undefined)?.xuankongFeatures;
    if (Array.isArray(xkFeatures)) {
      for (const f of xkFeatures) {
        if (typeof f === 'string' && !features.includes(f)) features.push(f);
      }
    }
  }
  // B1390：月紫白入中星 token 接通——genYearMonth month_{星}_{农历月}（GEN_YEARMONTH_001-108 108 条，
  // 静态星性论 delta：1/4/6/8/9 +5、2 -5、3/7 -3、5 -8）此前幽灵死规则零产出。
  // 依据：入住择日以月紫白入中星论当月吉凶（三元年白歌：子午卯酉八年正月起八白，逐月逆数）。
  // 诚实缺省：无 moveInDate/moveInYear 不产；公历早于 1857-01-26 农历表基准不产；闰月并入本月生 token（简化登记）。
  {
    const moveDate = input.moveInDate ? new Date(input.moveInDate) : input.moveInYear ? new Date(input.moveInYear, 0, 15) : null;
    if (moveDate && !isNaN(moveDate.getTime())) {
      try {
        const ld = solarToLunarAccurate(moveDate);
        const monthNum = ld.month;
        const branchIdx = ((ld.year - 4) % 12 + 12) % 12;
        const yearBranch = '子丑寅卯辰巳午未申酉戌亥'[branchIdx];
        const star = getMonthFlyingStar(yearBranch, monthNum);
        features.push(`month_${star}_${monthNum}`);
      } catch {
        // 农历转换失败（超表/非法日期）诚实缺省不产（防伪证据）
      }
    }
  }
  return features;
}

/**
 * 流年维度评分融合
 *
 * 将流年神煞/布杀/飞星结果融入评分体系。
 */
export function calculateLiunianScore(
  shensha?: LiunianShenshaResult,
  bussha?: BusshaResult,
  feixing?: LiunianFeixingResult,
): { score: number; adjustments: string[] } {
  const adjustments: string[] = [];
  let score = 60; // 基准分

  // === 流年神煞评分 ===
  if (shensha) {
    // 向煞扣分
    if (shensha.xiangSha?.isSha) {
      score -= 8;
      adjustments.push(`向煞：${shensha.xiangSha.description}`);
    }
    // 坐煞扣分
    if (shensha.zuoSha?.isSha) {
      score -= 8;
      adjustments.push(`坐煞：${shensha.zuoSha.description}`);
    }
    // 吉神数量加分
    const jiCount = shensha.twelveShensha.filter(s => s.type === 'ji').length;
    score += jiCount * 2;
    if (jiCount >= 3) {
      adjustments.push(`流年有${jiCount}个吉神，加分`);
    }
  }

  // === 布杀系统评分 ===
  if (bussha) {
    // 风险等级扣分
    switch (bussha.riskLevel) {
      case 'critical': score -= 20; adjustments.push('布杀风险等级：极危'); break;
      case 'high': score -= 12; adjustments.push('布杀风险等级：高危'); break;
      case 'medium': score -= 5; adjustments.push('布杀风险等级：中等'); break;
      case 'low': score += 5; adjustments.push('布杀风险等级：低'); break;
    }
    // 迭杀额外扣分
    for (const ds of bussha.dieSha) {
      score -= Math.round(ds.combinedSeverity);
      adjustments.push(`迭杀：${ds.location}方${ds.shaList.length}杀叠加`);
    }
  }

  // === 流年飞星评分 ===
  if (feixing) {
    // 收山出煞
    if (feixing.shouShanChuSha.shanOk) { score += 8; adjustments.push('收山佳：旺星到坐山'); }
    if (feixing.shouShanChuSha.xiangOk) { score += 8; adjustments.push('出煞佳：吉星到朝向'); }
    // 旺星到向
    if (feixing.wangXingDaoXiang.isActive) { score += 10; adjustments.push(feixing.wangXingDaoXiang.description); }
    // 同宫杀
    for (const tgs of feixing.tongGongSha) {
      score -= tgs.severity * 2;
      adjustments.push(`同宫杀：${tgs.name}`);
    }
    // 衰死重临
    for (const scl of feixing.shuaiChongLin) {
      score -= 8;
      adjustments.push(`衰死重临：${scl.description}`);
    }
  }

  return { score: Math.max(0, Math.min(100, score)), adjustments };
}
