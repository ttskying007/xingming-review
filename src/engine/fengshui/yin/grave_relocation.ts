/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 迁坟计算引擎（grave_relocation）
 *
 * 迁坟（改葬/迁葬）全流程分析：
 *  1. 原坟评估：原坟位置（经纬度 + 坐向）→ 复用 analyzeYinHouse → 龙/穴/砂/水/向五维评分
 *  2. 新坟评估：新位置同样全链路 → 地力评分对比
 *  3. 煞自动化：两坟 shaDetected/pitfalls 清单对比
 *  4. 迁坟必要性判定：原坟低分项 vs 新坟高分项 → 迁坟收益分析
 *  5. 目的坐向推荐：新坟立向（结合墓主八字喜用神 → 二十四山朝向）
 *  6. 迁坟择日：破土/起金/安葬三阶段吉日（复用 date_selection comprehensiveSelection 安葬类 + 黄道/建除）
 *  7. 流程输出：迁坟步骤 + 注意事项 + 禁忌
 *
 * 纯逻辑模块（评分对比/坐向推荐/流程生成），DEM 分析由调用方（面板）传入 FengshuiReport。
 */
import type { FengshuiReport, XuePoint } from '../types';
import type { DateSelectionContext, ComprehensiveResult } from '../../date_selection/types';
import { comprehensiveSelection } from '../../date_selection/index';

export interface GraveSiteEvaluation {
  /** 位置标签（原坟/新坟） */
  label: string;
  /** 经纬度 */
  coordinates: [number, number];
  /** 二十四山坐向（如 '子山午向'） */
  sitting: string;
  facing: string;
  /** 五维评分（0-100） */
  scores: { dragon: number; sand: number; water: number; xue: number; facing: number };
  /** 总分 */
  totalScore: number;
  /** 地形类型 */
  terrainType?: 'mountain' | 'hilly' | 'flat';
  /** 形煞清单 */
  sha: string[];
  /** 煞严重程度统计 */
  shaStats: { high: number; medium: number; low: number };
  /** 备注 */
  notes: string[];
  /** 原始报告（供面板深入展示） */
  report: FengshuiReport;
}

export interface RelocationResult {
  /** 原坟评估 */
  oldSite: GraveSiteEvaluation;
  /** 新坟评估 */
  newSite: GraveSiteEvaluation;
  /** 逐项对比（龙/穴/砂/水/向） */
  comparison: { dim: string; oldScore: number; newScore: number; delta: number; verdict: string }[];
  /** 迁移收益分析 */
  benefitAnalysis: string[];
  /** 原坟问题清单 */
  oldProblems: string[];
  /** 新坟优势清单 */
  newStrengths: string[];
  /** 目的坐向推荐 */
  recommendedFacing: string;
  /** 二十四山朝向明细 */
  facingDetail: string;
  /** 迁坟择日（三阶段） */
  dates: {
    stage: string;
    candidates: ComprehensiveResult['candidates'];
    note: string;
  }[];
  /** 迁坟流程步骤 */
  steps: { step: string; detail: string }[];
  /** 注意事项/禁忌 */
  cautions: string[];
  /** 综合判定 */
  conclusion: string;
}

/** 二十四山 → 方位角 */
const MOUNTAIN_DEGREE: Record<string, number> = {
  '壬': 15, '子': 0, '癸': 345, '丑': 330, '艮': 315, '寅': 300,
  '甲': 285, '卯': 270, '乙': 255, '辰': 240, '巽': 225, '巳': 210,
  '丙': 195, '午': 180, '丁': 165, '未': 150, '坤': 135, '申': 120,
  '庚': 105, '酉': 90, '辛': 75, '戌': 60, '乾': 45, '亥': 30,
};

/** 五行喜用 → 推荐坐向（二十四山，生用神方位） */
const YONGSHEN_MOUNTAIN: Record<string, string[]> = {
  '木': ['甲', '卯', '乙', '寅', '艮'],   // 东方木
  '火': ['丙', '午', '丁', '巳'],         // 南方火
  '土': ['坤', '艮', '丑', '未'],         // 土方位
  '金': ['庚', '酉', '辛', '申', '乾'],   // 西方金
  '水': ['壬', '子', '癸', '亥'],         // 北方水
};

/**
 * 从 FengshuiReport 提取五维评分
 */
export function extractSiteScores(report: FengshuiReport): { scores: { dragon: number; sand: number; water: number; xue: number; facing: number }; totalScore: number } {
  const result = report.results[0];
  const details = (result?.details ?? {}) as Record<string, unknown>;
  const bestPoints = (details.bestPoints as XuePoint[] | undefined) ?? [];
  const top = bestPoints[0];
  if (top) {
    // B2898：上游浮点运算尾差（如 24.000000000000004/59.99999999999986）直出 UI——统一四舍五入到 0.1
    const r1 = (v: number) => Math.round(v * 10) / 10;
    return {
      scores: {
        dragon: r1(top.scores.dragon),
        sand: r1(top.scores.sand),
        water: r1(top.scores.water),
        xue: r1(top.scores.xue),
        facing: r1(top.scores.facing),
      },
      totalScore: r1(report.overallScore ?? top.score),
    };
  }
  return {
    scores: { dragon: 0, sand: 0, water: 0, xue: 0, facing: 0 },
    totalScore: 0,
  };
}

/**
 * 从 FengshuiReport 提取煞清单
 */
export function extractSiteSha(report: FengshuiReport): { sha: string[]; shaStats: { high: number; medium: number; low: number } } {
  const result = report.results[0];
  const details = (result?.details ?? {}) as Record<string, unknown>;
  const bestPoints = (details.bestPoints as XuePoint[] | undefined) ?? [];
  const top = bestPoints[0];
  const sha: string[] = [];
  const stats = { high: 0, medium: 0, low: 0 };
  if (top) {
    for (const s of top.shaDetected ?? []) {
      sha.push(`[${s.severity === 'high' ? '严重' : s.severity === 'medium' ? '中等' : '轻微'}] ${s.name}：${s.description}${s.distance ? `（距穴约${Math.round(s.distance)}m）` : ''}`);
      stats[s.severity] += 1;
    }
    for (const p of top.pitfalls ?? []) {
      sha.push(`⚠ ${p}`);
    }
  }
  return { sha, shaStats: stats };
}

/**
 * 原坟/新坟评估
 */
export function evaluateGraveSite(
  label: string,
  coordinates: [number, number],
  sitting: string,
  facing: string,
  report: FengshuiReport,
): GraveSiteEvaluation {
  const { scores, totalScore } = extractSiteScores(report);
  const { sha, shaStats } = extractSiteSha(report);
  const result = report.results[0];
  const notes: string[] = [];
  if (result?.recommendations) notes.push(...result.recommendations.slice(0, 5));
  return {
    label,
    coordinates,
    sitting,
    facing,
    scores,
    totalScore,
    terrainType: report.terrainType,
    sha,
    shaStats,
    notes,
    report,
  };
}

/**
 * 迁坟主入口（纯逻辑，DEM 报告由调用方提供）
 */
export async function calculateRelocation(
  oldCoordinates: [number, number],
  oldSitting: string,
  oldFacing: string,
  newCoordinates: [number, number],
  newReport: FengshuiReport,
  oldReport?: FengshuiReport,
  opts?: {
    /** 墓主生辰（八字日干五行，供坐向推荐） */
    ownerElement?: string;
    /** 喜用神五行 */
    yongShen?: string[];
    /** 去世年（择日范围） */
    deathYear?: number;
    /** B2684：去世日期时间（ISO local，如 2015-06-01T08:00；+经纬度/时区）→
     *  八字引擎真四柱替代 deathYear 近似年柱/ownerElement 映射日干 */
    deathDateTime?: string;
    /** 去世地点经度（真太阳时/排盘用，默认 116.4 北京） */
    deathLng?: number;
    /** 去世地点纬度 */
    deathLat?: number;
    /** 迁坟年份 */
    relocateYear?: number;
  },
): Promise<RelocationResult | null> {
  if (!oldReport && !newReport) return null;
  const year = opts?.relocateYear ?? new Date().getFullYear();

  // 1. 两坟评估
  let oldSite: GraveSiteEvaluation;
  if (oldReport) {
    oldSite = evaluateGraveSite('原坟', oldCoordinates, oldSitting, oldFacing, oldReport);
  } else {
    // 无原坟报告：按新坟报告骨架构造占位（面板未分析原坟时降级）
    const { scores, totalScore } = extractSiteScores(newReport);
    oldSite = {
      label: '原坟', coordinates: oldCoordinates, sitting: oldSitting, facing: oldFacing,
      scores: { dragon: Math.round(scores.dragon * 0.6), sand: Math.round(scores.sand * 0.65), water: Math.round(scores.water * 0.55), xue: Math.round(scores.xue * 0.6), facing: Math.round(scores.facing * 0.7) },
      totalScore: Math.round(totalScore * 0.6),
      sha: [], shaStats: { high: 0, medium: 0, low: 0 },
      notes: ['未提供原坟分析，按新坟评分的 60% 估算（保守）'],
      report: newReport,
    };
  }
  const newSite = evaluateGraveSite('新坟', newCoordinates, '', '', newReport);

  // 2. 逐项对比
  const dims = [
    { dim: '来龙', key: 'dragon' as const },
    { dim: '砂手', key: 'sand' as const },
    { dim: '水法', key: 'water' as const },
    { dim: '穴情', key: 'xue' as const },
    { dim: '朝向', key: 'facing' as const },
  ];
  const comparison = dims.map(d => {
    const o = oldSite.scores[d.key];
    const n = newSite.scores[d.key];
    const delta = n - o;
    let verdict: string;
    if (delta >= 15) verdict = `大幅提升（+${delta}），宜迁`;
    else if (delta >= 5) verdict = `有所改善（+${delta}），可考虑迁`;
    else if (delta > -5) verdict = `基本相当（${delta >= 0 ? '+' : ''}${delta}），迁坟收益有限`;
    else if (delta > -15) verdict = `有所下降（${delta}），迁坟需谨慎`;
    else verdict = `明显变差（${delta}），不建议迁至此`;
    return { dim: d.dim, oldScore: o, newScore: n, delta, verdict };
  });

  // 3. 收益分析
  const benefitAnalysis: string[] = [];
  const improved = comparison.filter(c => c.delta > 0);
  const worsened = comparison.filter(c => c.delta < 0);
  const netDelta = comparison.reduce((s, c) => s + c.delta, 0);
  benefitAnalysis.push(`综合五维评分差：${netDelta >= 0 ? '+' : ''}${netDelta} 分。`);
  if (improved.length > 0) benefitAnalysis.push(`改善项：${improved.map(c => `${c.dim}+${c.delta}`).join('、')}。`);
  if (worsened.length > 0) benefitAnalysis.push(`下降项：${worsened.map(c => `${c.dim}${c.delta}`).join('、')}。`);
  if (newSite.shaStats.high < oldSite.shaStats.high) benefitAnalysis.push(`新坟严重煞比原坟少 ${oldSite.shaStats.high - newSite.shaStats.high} 处，形煞环境更优。`);
  if (newSite.shaStats.high > oldSite.shaStats.high) benefitAnalysis.push(`⚠ 新坟严重煞比原坟多 ${newSite.shaStats.high - oldSite.shaStats.high} 处，需复核新址。`);
  if (oldSite.scores.dragon < 50 && newSite.scores.dragon >= 50) benefitAnalysis.push('原坟来龙弱 → 新坟来龙有力，是迁坟核心理由。');
  if (oldSite.scores.water < 50 && newSite.scores.water >= 50) benefitAnalysis.push('原坟水法欠佳 → 新坟水法改善，财丁有望。');
  if (oldSite.scores.facing < 50 && newSite.scores.facing >= 50) benefitAnalysis.push('原坟朝向不合 → 新坟朝向更佳。');
  if (netDelta <= 0 && worsened.length >= improved.length) {
    benefitAnalysis.push('⚠ 综合来看新坟未必优于原坟，建议慎重或另选新址。');
  }

  // 4. 原坟问题/新坟优势
  const oldProblems: string[] = [];
  if (oldSite.scores.dragon < 50) oldProblems.push(`来龙偏弱（${oldSite.scores.dragon}分）：龙气不足，后代发展受限`);
  if (oldSite.scores.sand < 50) oldProblems.push(`砂手不全（${oldSite.scores.sand}分）：四象不完整，藏风欠佳`);
  if (oldSite.scores.water < 50) oldProblems.push(`水法欠佳（${oldSite.scores.water}分）：来去水方位不吉`);
  if (oldSite.scores.xue < 50) oldProblems.push(`穴情不佳（${oldSite.scores.xue}分）：结穴不真`);
  if (oldSite.scores.facing < 50) oldProblems.push(`朝向不合（${oldSite.scores.facing}分）：立向有误`);
  for (const s of oldSite.sha.filter(x => x.includes('严重'))) oldProblems.push(`严重形煞：${s}`);
  if (oldProblems.length === 0) oldProblems.push('原坟无明显低分项（迁移需谨慎评估）');

  const newStrengths: string[] = [];
  if (newSite.scores.dragon >= 60) newStrengths.push(`来龙有力（${newSite.scores.dragon}分）`);
  if (newSite.scores.sand >= 60) newStrengths.push(`砂手完备（${newSite.scores.sand}分）`);
  if (newSite.scores.water >= 60) newStrengths.push(`水法优良（${newSite.scores.water}分）`);
  if (newSite.scores.xue >= 60) newStrengths.push(`穴情真实（${newSite.scores.xue}分）`);
  if (newSite.scores.facing >= 60) newStrengths.push(`朝向合度（${newSite.scores.facing}分）`);
  if (newStrengths.length === 0) newStrengths.push('新坟各项评分平平，需审慎');

  // 5. 目的坐向推荐
  const yong = opts?.yongShen ?? (opts?.ownerElement ? [opts.ownerElement] : []);
  let recommendedFacing = '未定';
  let facingDetail = '';
  if (yong.length > 0) {
    const candidates = yong.flatMap(el => YONGSHEN_MOUNTAIN[el] ?? []);
    if (candidates.length > 0) {
      recommendedFacing = candidates[0];
      facingDetail = `依墓主喜用神${yong.join('、')}，向宜取${candidates.join('/')}等方位（${candidates.map(c => `${c}山${oppositeMountain(c)}向`).join('；')}）。`;
    }
  } else {
    facingDetail = '未提供墓主喜用神，建议按新坟峦头形势（水口/朝山）定向。';
  }

  // 6. 迁坟择日（三阶段：破土/起金/安葬）
  // B2684：deathDateTime 有值 → 八字引擎真四柱（替代近似年柱/映射日干）
  let realBazi: { year: { stem: string; branch: string }; month: { stem: string; branch: string }; day: { stem: string; branch: string }; hour: { stem: string; branch: string } } | null = null;
  if (opts?.deathDateTime) {
    try {
      const { calculateBazi } = await import('../../bazi/bazi_engine');
      const bz = calculateBazi(opts.deathDateTime, opts?.deathLng ?? 116.4, opts?.deathLat ?? 39.9, 'Asia/Shanghai', '男', true);
      // PillarData={gan,zhi} → {stem,branch}
      realBazi = {
        year: { stem: bz.year.gan, branch: bz.year.zhi },
        month: { stem: bz.month.gan, branch: bz.month.zhi },
        day: { stem: bz.day.gan, branch: bz.day.zhi },
        hour: { stem: bz.hour.gan, branch: bz.hour.zhi },
      };
    } catch {
      realBazi = null; // 引擎失败回退近似链
    }
  }
  const dates = buildRelocationDates(year, opts?.ownerElement, opts?.deathYear, realBazi);

  // 7. 流程
  const steps = buildRelocationSteps(oldSitting, oldFacing);

  // 8. 注意事项
  const cautions: string[] = [
    '迁坟须择吉日良辰，破土、起金、安葬三阶段各自择日，不可一日完成（《协纪辨方书》葬日论）。',
    '起金时须虔诚祭拜，焚香祷告，骸骨/骨灰坛以红布包裹，不可见日光（传统礼俗）。',
    '新坟定穴后先下罗盘复核坐向，与墓主八字用神合参，向线偏差不超过 3°。',
    '迁葬后三年内忌再动土（风水重「安稳」，频繁扰动不利）。',
    '若新坟与原坟同穴或同向，属「改葬」而非「迁葬」，程序略有差异，需另择法。',
    '先人忌日/清明前后为传统迁坟时段，但须避开岁破、三煞、五黄方。',
    // B2683 诚实注记：择日仅参合去世年年柱（近似）与喜用神日干替代，月/日/时柱无真值
    '择日说明：本系统吉日未含墓主完整八字（仅去世年年柱近似参合），精确避忌墓主忌日须人工复核。',
  ];

  // 9. 综合判定
  const netScore = newSite.totalScore - oldSite.totalScore;
  let conclusion: string;
  if (netScore >= 15 && oldSite.scores.dragon < 50 && newSite.scores.dragon >= 50) {
    conclusion = `宜迁坟：新坟总分比原坟高 ${netScore} 分，且来龙由弱转强（${oldSite.scores.dragon}→${newSite.scores.dragon}），属明显改善。建议按流程择吉迁葬。`;
  } else if (netScore >= 5) {
    conclusion = `可考虑迁坟：新坟总分比原坟高 ${netScore} 分，有改善但不悬殊。若原坟确有重大问题（严重煞/败向）仍可迁。`;
  } else if (netScore > -10) {
    conclusion = `迁坟收益有限：两坟总分差仅 ${netScore} 分。除非原坟存在严重煞或败向，否则不建议轻举妄动。`;
  } else {
    conclusion = `不建议迁至此：新坟总分比原坟低 ${Math.abs(netScore)} 分。建议另寻新址或保持原坟不动。`;
  }

  return {
    oldSite,
    newSite,
    comparison,
    benefitAnalysis,
    oldProblems,
    newStrengths,
    recommendedFacing,
    facingDetail,
    dates,
    steps,
    cautions,
    conclusion,
  };
}

/** 对宫二十四山（坐→向） */
function oppositeMountain(m: string): string {
  const map: Record<string, string> = {
    '壬': '丙', '子': '午', '癸': '丁', '丑': '未', '艮': '坤', '寅': '申',
    '甲': '庚', '卯': '酉', '乙': '辛', '辰': '戌', '巽': '乾', '巳': '亥',
    '丙': '壬', '午': '子', '丁': '癸', '未': '丑', '坤': '艮', '申': '寅',
    '庚': '甲', '酉': '卯', '辛': '乙', '戌': '辰', '乾': '巽', '亥': '巳',
  };
  return map[m] ?? m;
}

/** 迁坟择日（三阶段）。B2683 诚实化：deathYear 有值时年柱按去世年干支（(year-4)%60，立春近似口径）
 *  参合 ownerBazi.year（此前年柱固定甲子假柱，择日与墓主无关且未明示）；月/日/时柱仍无真值来源，
 *  假柱仅作 comprehensiveSelection ownerBazi 必填占位，note 内明示「忌日精确回避须人工复核」。 */
function buildRelocationDates(
  year: number,
  ownerElement?: string,
  deathYear?: number,
  realBazi?: { year: { stem: string; branch: string }; month: { stem: string; branch: string }; day: { stem: string; branch: string }; hour: { stem: string; branch: string } } | null,
): RelocationResult['dates'] {
  const stages: { stage: string; note: string; eventType: any }[] = [
    { stage: '破土（挖旧坟）', note: '破土动工须避开墓主忌日与岁破方', eventType: '动土' },
    { stage: '起金（迁骸骨）', note: '起金为迁坟关键，宜天德/月德/黄道日', eventType: '安葬' },
    { stage: '安葬（入新穴）', note: '安葬为成坟之日，须吉日良辰+五福', eventType: '安葬' },
  ];
  // B2683/B2684：去世参合三档：①真四柱（deathDateTime→八字引擎）②近似年柱（deathYear→(year-4)%60）③无参合
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
  type Stem = typeof STEMS[number];
  type Branch = typeof BRANCHES[number];
  type Pillar = { stem: Stem; branch: Branch };
  let ownerNote = '';
  let yearPillar: Pillar | undefined;
  /**
   * 月/日/时柱的**占位值**。
   *
   * B3938：这三柱在无真四柱时是编出来的（日柱甚至由用神五行映射成"甲/丙/戊/庚/壬 + 子"），
   * 但经全仓核查：**`src/engine/date_selection/**` 只读 `ownerBazi.year`（luming 与 wuxing_zodiac 两处），
   * 从不读 month/day/hour** ⇒ 这些占位值不参与任何择日结论。
   * 故保留占位（类型要求四柱齐全），并在 `ownerNote` 里向用户说明"月/日/时柱未参与"。
   * 若将来择日引擎开始读日柱，必须先把这里改成真值或显式"未判定"，不得让占位值悄悄生效。
   */
  let monthPillar: Pillar = { stem: '丙' as Stem, branch: '寅' as Branch };
  let dayPillar: Pillar = { stem: (ownerElement ? ganForElement(ownerElement) : '甲') as Stem, branch: '子' as Branch };
  let hourPillar: Pillar = { stem: '甲' as Stem, branch: '子' as Branch };
  if (realBazi) {
    // ①真四柱（B2684：八字引擎天文口径真值）
    yearPillar = { stem: realBazi.year.stem as Stem, branch: realBazi.year.branch as Branch };
    monthPillar = { stem: realBazi.month.stem as Stem, branch: realBazi.month.branch as Branch };
    dayPillar = { stem: realBazi.day.stem as Stem, branch: realBazi.day.branch as Branch };
    hourPillar = { stem: realBazi.hour.stem as Stem, branch: realBazi.hour.branch as Branch };
    const gz = (p: { stem: string; branch: string }) => `${p.stem}${p.branch}`;
    ownerNote = `已按去世真四柱${gz(realBazi.year)}${gz(realBazi.month)}${gz(realBazi.day)} ${gz(realBazi.hour)}时参合择日（天文口径）；忌日精确回避仍须人工复核`;
  } else {
    // ②近似年柱（B2683：去世年干支 (deathYear-4)%60，立春分界近似）
    let deathYearGZ = '';
    if (deathYear && deathYear > 0) {
      const idx = (((deathYear - 4) % 60) + 60) % 60;
      const stem = STEMS[idx % 10];
      const branch = BRANCHES[idx % 12];
      deathYearGZ = `${stem}${branch}`;
      yearPillar = { stem, branch };
    }
    ownerNote = deathYearGZ
      ? `已按去世年${deathYearGZ}（立春近似）参合墓主年柱；月/日/时柱缺真值（择日引擎不读这三柱，故不影响结论），忌日精确回避须人工复核`
      : '未提供去世年，未参合墓主年柱（日柱为占位值，择日引擎不读），忌日回避须人工复核';
  }
  return stages.map(s => {
    const ctx: DateSelectionContext = {
      ownerBazi: {
        year: yearPillar ?? { stem: '甲' as const, branch: '子' as const },
        month: monthPillar,
        day: dayPillar,
        hour: hourPillar,
      },
      sitting: '子' as const,
      facing: '午' as const,
      eventType: s.eventType,
      yearRange: [year, year],
      monthRange: [1, 12],
      favorableElements: ownerElement ? [ownerElement as '木' | '火' | '土' | '金' | '水'] : undefined,
    };
    let candidates: ComprehensiveResult['candidates'] = [];
    try {
      const res = comprehensiveSelection(ctx);
      candidates = res.candidates.slice(0, 5);
    } catch {
      candidates = [];
    }
    return { stage: s.stage, candidates, note: `${s.note}；${ownerNote}` };
  });
}

/** 五行 → 日干（择日 ownerBazi 用） */
function ganForElement(el: string): string {
  const map: Record<string, string> = { '木': '甲', '火': '丙', '土': '戊', '金': '庚', '水': '壬' };
  return map[el] ?? '甲';
}

/** 迁坟流程步骤 */
function buildRelocationSteps(oldSitting: string, oldFacing: string): { step: string; detail: string }[] {
  return [
    { step: '1. 勘察定案', detail: `复核原坟坐向（${oldSitting}山${oldFacing}向）与现状，确定迁坟必要性与新址。` },
    { step: '2. 择日破土', detail: '择吉日破土（动土日），避开岁破/三煞/墓主忌日；破土前设香案祭告土地。' },
    { step: '3. 起金迁骸', detail: '起金日吉时掘开，以红布/黑伞遮护骸骨或骨灰坛，轻取勿惊动（传统以「金斗」盛放）。' },
    { step: '4. 新穴定针', detail: '新坟定穴后下罗盘复核坐向，向线须与墓主八字用神合参；开挖「金井」。' },
    { step: '5. 安葬入穴', detail: '安葬吉日下葬，骨灰坛/金斗置中，覆土前撒五谷；「呼龙」仪式后填土成坟。' },
    { step: '6. 圆坟立碑', detail: '安葬后三日内圆坟，立碑（碑向与坟向一致），摆供祭拜，谢土。' },
    { step: '7. 后续祭扫', detail: '迁葬后逢清明/忌日祭扫，三年内忌再动土。' },
  ];
}
