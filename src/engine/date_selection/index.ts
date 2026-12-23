/**
 * 择日11流派 — 注册表 + 综合评分引擎
 *
 * 架构位置：src/engine/date_selection/index.ts
 */
import type { DateSelectionMethod, DateSelectionContext, ComprehensiveResult, DateCandidate, MethodResult } from './types';
import { evaluateZeriClassics } from './zeri_classic_link';
import { sanheMethod } from './sanhe';
import { sanyuanMethod } from './sanyuan';
import { congchenMethod } from './congchen';
import { lumingMethod } from './luming';
import { tianxingMethod } from './tianxing';
import { zibaiMethod } from './zibai';
import { zhengwuxingMethod } from './zhengwuxing';
import { hongfanMethod } from './hongfan';
import { doushouMethod } from './doushou';
import { sanshiMethod } from './sanshi';
import { nayinMethod } from './nayin';
import { huangdaoMethod } from './huangdao';
import { jianchuMethod } from './jianchu';
import { zodiacMethod } from './wuxing_zodiac';
import { mingfeiMethod } from './mingfei'; // B654：鸣吠法接入（葬事专用面）
import { donggongMethod } from './donggong'; // B905：董公法（逐月逐日，正月/五月先行）
import { resolveFamilyMembers, familyDayConflicts } from '../family_members.ts';
import { dayGanZhi } from '../date_selection_engine.ts';

/** 16流派注册表 */
export const ALL_METHODS: DateSelectionMethod[] = [
  sanheMethod,
  sanyuanMethod,
  congchenMethod,
  lumingMethod,
  tianxingMethod,
  zibaiMethod,
  zhengwuxingMethod,
  hongfanMethod,
  doushouMethod,
  sanshiMethod,
  nayinMethod,
  huangdaoMethod,
  jianchuMethod,
  zodiacMethod,
  mingfeiMethod, // B654：鸣吠法（安葬/破土专用）
  donggongMethod, // B905：董公法（正月/五月逐月逐日已实装，余月中性待取证）
];

/** 按id获取流派 */
export function getMethodById(id: string): DateSelectionMethod | undefined {
  return ALL_METHODS.find(m => m.id === id);
}

/** 生成日期范围内的所有日期 */
function* dateRange(startYear: number, startMonth: number, endYear: number, endMonth: number): Generator<{ year: number; month: number; day: number }> {
  for (let y = startYear; y <= endYear; y++) {
    const mStart = y === startYear ? startMonth : 1;
    const mEnd = y === endYear ? endMonth : 12;
    for (let m = mStart; m <= mEnd; m++) {
      const daysInMonth = new Date(y, m, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        yield { year: y, month: m, day: d };
      }
    }
  }
}

/**
 * 综合择日：多流派并行评分 → 综合排序
 *
 * 流程：
 * 1. 在日期范围内逐日调用各流派评分
 * 2. 流派投票吉凶一致日加权
 * 3. 冲突裁决（吉凶相反的流派列出分歧）
 * 4. 输出推荐日子+各流派理由+条文
 */
export function comprehensiveSelection(
  ctx: DateSelectionContext,
  methodIds?: string[],
): ComprehensiveResult {
  const methods = methodIds
    ? methodIds.map(id => getMethodById(id)).filter((m): m is DateSelectionMethod => m !== undefined)
    : ALL_METHODS;

  if (methods.length === 0) {
    return {
      candidates: [],
      methodResults: [],
      conflicts: [],
      overallScore: 0,
    };
  }

  const [startYear, endYear] = ctx.yearRange;
  const [startMonth, endMonth] = ctx.monthRange;

  // 收集所有流派对所有日期的评分
  const dateScores = new Map<string, { candidates: DateCandidate[]; scores: number[] }>();
  const methodResults: MethodResult[] = [];

  for (const method of methods) {
    const candidates: DateCandidate[] = [];

    for (const { year, month, day } of dateRange(startYear, startMonth, endYear, endMonth)) {
      const cand = method.score(ctx, year, month, day);
      candidates.push(cand);

      const key = cand.date;
      if (!dateScores.has(key)) {
        dateScores.set(key, { candidates: [], scores: [] });
      }
      dateScores.get(key)!.candidates.push(cand);
      dateScores.get(key)!.scores.push(cand.score);
    }

    // 按评分降序排列
    candidates.sort((a, b) => b.score - a.score);
    const overallScore = candidates.length > 0
      ? candidates.reduce((s, c) => s + c.score, 0) / candidates.length
      : 0;

    methodResults.push({
      methodId: method.id,
      methodName: method.name,
      candidates: candidates.slice(0, 10), // 取前10（面板用）
      allCandidates: candidates,           // B5593：导出完整报告用（未截断）
      totalCandidates: candidates.length,  // B5591：截断前的真实数量
      overallScore,
      description: method.description,
    });
  }

  // 综合排序：每日期望评分 = 各流派评分的加权平均
  const comprehensiveCandidates: { date: string; candidates: DateCandidate[]; avgScore: number; methodCount: number }[] = [];

  for (const [date, data] of dateScores) {
    const avgScore = data.scores.reduce((s, v) => s + v, 0) / data.scores.length;
    const methodCount = data.scores.length;
    comprehensiveCandidates.push({ date, candidates: data.candidates, avgScore, methodCount });
  }

  // 按综合评分降序
  comprehensiveCandidates.sort((a, b) => b.avgScore - a.avgScore);

  // 构建冲突信息
  const conflicts: { date: string; methods: { id: string; score: number }[]; reason: string }[] = [];
  for (const cc of comprehensiveCandidates.slice(0, 20)) {
    const high = cc.candidates.filter(c => c.score >= 60);
    const low = cc.candidates.filter(c => c.score < 40);
    if (high.length > 0 && low.length > 0) {
      conflicts.push({
        date: cc.date,
        methods: cc.candidates.map(c => ({
          id: methods.find(m => m.name === c.auspiciousFactors[0]?.replace(/[：:].*$/, '') || c.overallAnalysis.split('：')[0])?.id ?? 'unknown',
          score: c.score,
        })),
        reason: `${high.length}流派推荐（评分≥60），${low.length}流派反对（评分<40），建议综合考量`,
      });
    }
  }

  // 生成综合推荐候选日
  /** B5593：**全部**天先 enriched（familyFit / 古籍调整都在这层），再截前 15 给面板 */
  const enrichedAll: DateCandidate[] = comprehensiveCandidates.map(cc => {
    const best = cc.candidates.reduce((a, b) => a.score > b.score ? a : b);
    // 聚合所有流派的分析
    const allAuspicious = [...new Set(cc.candidates.flatMap(c => c.auspiciousFactors))];
    const allInauspicious = [...new Set(cc.candidates.flatMap(c => c.inauspiciousFactors))];
    // 命中流派：该日期下评分≥60的流派（candidates 按 methods 注册顺序 push，索引一一对应）
    const hitMethods = cc.candidates
      .map((c, i) => ({ method: methods[i], score: c.score }))
      .filter(x => x.method && x.score >= 60)
      .map(x => x.method!.name);
    return {
      ...best,
      score: Math.round(cc.avgScore),
      auspiciousFactors: allAuspicious,
      inauspiciousFactors: allInauspicious,
      methods: hitMethods,
      overallAnalysis: `综合评分${Math.round(cc.avgScore)}分（${cc.methodCount}流派）。吉：${allAuspicious.join('，')}。${allInauspicious.length > 0 ? `忌：${allInauspicious.join('，')}。` : ''}${cc.avgScore >= 60 ? '多数流派一致推荐，可用。' : '多数流派评分偏低，慎用。'}`,
    };
  });

  /**
   * B4504 —— **多家庭成员冲煞提示**（用户要求"择日支持家人的八字或属相"）。
   * 只附 `familyFit`，**不动 `score`**（`adjustedScore` 也只由条文 ±3 影响）：
   * "谁为主、他人如何加权" 属产品裁定，擅自改分等于改结论。
   */
  if (ctx.familyMembers?.length) {
    const fam = resolveFamilyMembers(ctx.familyMembers);
    // B4580：只要有人（能解析的 + 解析失败的）就附 familyFit —— 解析失败者此前整条消失
    if (fam.members.length || fam.skipped.length) {
      for (const tc of enrichedAll) {
        const dayGZ = dayGanZhi(new Date(`${tc.date}T12:00:00`));
        tc.familyFit = familyDayConflicts(dayGZ, fam.members, ctx.taiSuiZhi, fam.skipped);
      }
    }
  }

  // ═══ Phase C 古籍条文接线：《協紀辨方書》义例/宜忌证据链 ═══
  // adjustedScore = avgScore + clamp(±3)；排序键 avgScore 不变（回归安全）
  for (const tc of enrichedAll) {
    try {
      const classic = evaluateZeriClassics(tc);
      if (classic.evidences.length > 0 && classic.netAdjustment !== 0) {
        const clamped = Math.max(-3, Math.min(3, classic.netAdjustment));
        tc.adjustedScore = Math.max(0, Math.min(100, tc.score + clamped));
      }
    } catch (err) {
      console.warn('[Zeri] 古籍经典层评估失败，已跳过：', err);
    }
  }

  const topCandidates = enrichedAll.slice(0, 15);   // B5593：面板仍只看前 15（导出用 allCandidates）
  const overallScore = enrichedAll.length > 0
    ? enrichedAll.reduce((s, c) => s + c.score, 0) / enrichedAll.length
    : 0;

  return {
    candidates: topCandidates,
    allCandidates: enrichedAll,   // B5593：导出完整版用（未截断）
    totalDays: comprehensiveCandidates.length,  // B5591：范围内参与综合排序的总天数
    methodResults,
    conflicts,
    overallScore,
  };
}

export * from './types';
export * from './utils';
export * from './mingfei';