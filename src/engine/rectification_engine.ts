import { AstroChart, TimingPeriod, KnownHistoryEvent, MansionSystemVal, SiyuAlgorithmVal, SystemVersionConfig, RealityContext, BacktestMatchNode } from "./types.ts";
import { generateAstroChart, calculateSimulatedTimeline } from "./processor.ts";
import { EventInferenceEngine } from "./event_inference_engine.ts";

export interface RectificationCandidate {
  candidateTime: string;       
  offsetMinutes: number;       
  mansionSystem: MansionSystemVal;
  siyuAlgorithm: SiyuAlgorithmVal;
  bazi: string;                
  lifePalace: string;          
  moonMansion: string;         
  changedFactors: string[];    
  overallScore: number;        
}

export interface RectificationReport {
  candidates: RectificationCandidate[];
  bestTimeOffset: number;
  bestMansionSystem: MansionSystemVal;
  bestSiyuAlgorithm: SiyuAlgorithmVal;
  isConclusive: boolean;
  verdictReason: string;
  advice: string;
  /** B4496：0–1 吻合率；`null` = 无回测样本（此前 `|| 0.0` 会显示「0%」「评分 0 → 0」） */
  originalScore: number | null;
  /** B4496：`null` = 无样本、未做格点搜索 */
  bestScore: number | null;
  originalMansionSystem: MansionSystemVal;
  originalSiyuAlgorithm: SiyuAlgorithmVal;
}

function addMinutesToLocalIso(localIso: string, minutes: number): string {
  const normalized = localIso.replace(" ", "T");
  const [datePart, timePart] = normalized.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const timeClean = timePart.split(".")[0];
  const [hh, mm, ss = 0] = timeClean.split(":").map(Number);

  const temp = new Date(Date.UTC(y, m - 1, d, hh, mm, Number(ss)));
  temp.setUTCMinutes(temp.getUTCMinutes() + minutes);

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${temp.getUTCFullYear()}-${pad(temp.getUTCMonth() + 1)}-${pad(temp.getUTCDate())} ${pad(temp.getUTCHours())}:${pad(temp.getUTCMinutes())}:${pad(temp.getUTCSeconds())}`;
}

/**
 * 运行多维自适应星历参数自校正核准引擎 (3D Astro-Grid Calibration Engine)
 * 对 13 个时间点、3 种宿表系统、3 种四余算法进行组合格点搜索 (117种组合)
 */
export function runBirthTimeRectification(
  dateTimeStr: string,
  longitude: number,
  latitude: number,
  config: SystemVersionConfig,
  timeZone: string,
  gender: string,
  maritalStatus: string,
  knownEvents: KnownHistoryEvent[],
  reality: RealityContext
): RectificationReport {
  const offsets = [-30, -25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30];
  const mansionSystems: MansionSystemVal[] = ["CLASSICAL_LIMIT", "MODERN_ECLIPTIC", "CHINESE_EQUATORIAL"];
  const siyuAlgorithms: SiyuAlgorithmVal[] = ["CONSTANT_DRIVE", "PULSATING_EPHEMERIS", "GEOCENTRIC_CORRECTED"];
  
  const allCandidates: RectificationCandidate[] = [];
  const baseDate = new Date(dateTimeStr);
  const birthYear = baseDate.getFullYear();

  // 基准原始参量
  const baselineMansion: MansionSystemVal = config.mansionSystem || "CLASSICAL_LIMIT";
  const baselineSiyu: SiyuAlgorithmVal = config.siyuAlgorithm || "GEOCENTRIC_CORRECTED";

  // 1. 检查历史大事样本数，如果不足则直接短路返回原始参量，不进行耗时的多维格点搜索
  if (!knownEvents || knownEvents.length < 2) {
    const originalChart = generateAstroChart(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);
    const originalTimeline = calculateSimulatedTimeline(originalChart);
    const originalBacktest = EventInferenceEngine.runBacktest(originalChart, originalTimeline, knownEvents || [], birthYear, reality, config);
    // B4496：无回测样本时 `overallExplanationAccuracy` 为 null ⇒ 一直是 `|| 0.0` 让面板显示「评分 0 → 0」「0%」
    const originalScore = typeof originalBacktest.overallExplanationAccuracy === 'number' ? originalBacktest.overallExplanationAccuracy : null;
    
    return {
      candidates: [],
      bestTimeOffset: 0,
      bestMansionSystem: baselineMansion,
      bestSiyuAlgorithm: baselineSiyu,
      isConclusive: false,
      verdictReason: `历史回测大事样本不足（当前共 ${knownEvents ? knownEvents.length : 0} 个，最少需要 2 个大事才能定盘校正）。`,
      advice: "仅提供原局大事吻合率，暂不对生时进行格点搜索校正。",
      originalScore,
      bestScore: originalScore,
      originalMansionSystem: baselineMansion,
      originalSiyuAlgorithm: baselineSiyu
    };
  }

  // 2. 先计算原盘 baseline (供格点搜索参考)
  const originalChart = generateAstroChart(dateTimeStr, longitude, latitude, config, timeZone, gender, maritalStatus);
  const originalTimeline = calculateSimulatedTimeline(originalChart);
  const originalBacktest = EventInferenceEngine.runBacktest(originalChart, originalTimeline, knownEvents, birthYear, reality, config);
  // 本条路径 knownEvents ≥ 2 ⇒ 回测必然给出数值吻合率（null 只出现在「样本不足」短路分支）
  const originalScore = originalBacktest.overallExplanationAccuracy || 0.0;

  // 2. 运行 3D 参数格点循环搜索
  for (const offset of offsets) {
    const candTimeStr = addMinutesToLocalIso(dateTimeStr, offset);
    for (const ms of mansionSystems) {
      for (const sa of siyuAlgorithms) {
        const candConfig = {
          ...config,
          mansionSystem: ms,
          siyuAlgorithm: sa
        };

        try {
          const candChart = generateAstroChart(candTimeStr, longitude, latitude, candConfig, timeZone, gender, maritalStatus);
          const candTimeline = calculateSimulatedTimeline(candChart);
          const backtest = EventInferenceEngine.runBacktest(candChart, candTimeline, knownEvents, birthYear, reality, candConfig);
          const score = backtest.overallExplanationAccuracy || 0.0;

          // 计算相较于原盘的差异因子
          const changedFactors: string[] = [];
          if (candChart.mingGongName !== originalChart.mingGongName) {
            changedFactors.push(`命宫: ${originalChart.mingGongName}➔${candChart.mingGongName}`);
          }
          if (candChart.mingDuName !== originalChart.mingDuName) {
            changedFactors.push(`命度: ${originalChart.mingDuName}➔${candChart.mingDuName}`);
          }
          if (ms !== baselineMansion) {
            changedFactors.push(`宿表: ${baselineMansion}➔${ms}`);
          }
          if (sa !== baselineSiyu) {
            changedFactors.push(`四余: ${baselineSiyu}➔${sa}`);
          }

          allCandidates.push({
            candidateTime: candTimeStr,
            offsetMinutes: offset,
            mansionSystem: ms,
            siyuAlgorithm: sa,
            bazi: `${candChart.bazi?.year?.ganzhi} ${candChart.bazi?.month?.ganzhi} ${candChart.bazi?.day?.ganzhi} ${candChart.bazi?.hour?.ganzhi}`,
            lifePalace: candChart.mingGongName,
            moonMansion: candChart.stars["太阴"]?.mansionName || "",
            changedFactors,
            overallScore: score
          });
        } catch (e) {
          console.error(`Grid search combination offset=${offset} ms=${ms} sa=${sa} failed:`, e);
        }
      }
    }
  }

  // 3. 对搜索候选者进行时间偏移聚合：每个 offset 只选出分数最高的那个参量配置输出给前台
  const candidates: RectificationCandidate[] = [];
  for (const offset of offsets) {
    const candsForOffset = allCandidates.filter(c => c.offsetMinutes === offset);
    if (candsForOffset.length > 0) {
      candsForOffset.sort((a, b) => b.overallScore - a.overallScore);
      candidates.push(candsForOffset[0]);
    }
  }

  // 排序寻找全局最优
  const sorted = [...allCandidates].sort((a, b) => b.overallScore - a.overallScore);
  const bestCandidate = sorted[0];
  const bestScore = bestCandidate ? bestCandidate.overallScore : 0.0;

  // 校验原盘与候选盘是否包含吉凶反向严重冲突
  const originalHasSevereConflict = originalBacktest.backtestResults.some(
    (node: BacktestMatchNode) => node.fixHint?.includes("反向校验冲突")
  );

  let bestHasSevereConflict = false;
  if (bestCandidate) {
    const candConfig = {
      ...config,
      mansionSystem: bestCandidate.mansionSystem,
      siyuAlgorithm: bestCandidate.siyuAlgorithm
    };
    try {
      const candChart = generateAstroChart(bestCandidate.candidateTime, longitude, latitude, candConfig, timeZone, gender, maritalStatus);
      const candTimeline = calculateSimulatedTimeline(candChart);
      const candBacktest = EventInferenceEngine.runBacktest(candChart, candTimeline, knownEvents, birthYear, reality, candConfig);
      bestHasSevereConflict = candBacktest.backtestResults.some((node: BacktestMatchNode) => node.fixHint?.includes("反向校验冲突"));
    } catch (e) {
      console.error("Failed to verify best candidate conflicts:", e);
    }
  }

  const conflictResolved = originalHasSevereConflict && !bestHasSevereConflict && bestScore > originalScore;

  let isConclusive = false;
  let verdictReason = "不满足定盘约束条件，系统保留原始参量运行。";
  let advice = "仅提供各个参数组合的历史大事契合度打分，供学术探讨。";

  // 自适应可用性判定矩阵
  const eventCount = knownEvents.length;
  const scoreDelta = bestScore - originalScore;

  if (eventCount < 2) {
    verdictReason = `历史回测大事样本过低 (当前仅 ${eventCount} 个，最少需要 2 个大事才能进行自适应参数核算)。`;
  } else if (bestScore < 0.50 && !conflictResolved) {
    verdictReason = `即使是最高契合时段，其大事吻合率仍低于 50% (当前为 ${(bestScore * 100).toFixed(0)}%)，且未能有效解决吉凶反冲，无法建立自校正。`;
  } else if (scoreDelta < 0.10 && !conflictResolved) {
    verdictReason = `黄金时段大事吻合度 ${(bestScore * 100).toFixed(0)}% 与原始参数吻合度 ${(originalScore * 100).toFixed(0)}% 差距不足 10% (实际提升 ${(scoreDelta * 100).toFixed(0)}%)，且原局无严重方向反冲，无需进行微调。`;
  } else {
    isConclusive = true;
    if (conflictResolved) {
      verdictReason = `自适应多维参量自校正成功！检测到原盘存在严重的吉凶方向反相冲突（即命盘行限与历史实际经历吉凶相背），黄金参数组合 [时间偏差 ${bestCandidate.offsetMinutes > 0 ? "+" : ""}${bestCandidate.offsetMinutes} 分钟]、宿表系统 [${bestCandidate.mansionSystem}]、四余算法 [${bestCandidate.siyuAlgorithm}] 成功清除了此冲突，大事吻合率相对提升 ${(scoreDelta * 100).toFixed(0)}% (从 ${(originalScore * 100).toFixed(0)}% 提升至 ${(bestScore * 100).toFixed(0)}%)。系统已强制确立该时辰为校正黄金时辰重算全盘。`;
    } else {
      verdictReason = `自适应多维参量自校正成功！在黄金生时偏差 [${bestCandidate.offsetMinutes > 0 ? "+" : ""}${bestCandidate.offsetMinutes} 分钟]、宿表系统 [${bestCandidate.mansionSystem}]、四余算法 [${bestCandidate.siyuAlgorithm}] 下，大事吻合率相对提升 ${(scoreDelta * 100).toFixed(0)}% (吻合率从 ${(originalScore * 100).toFixed(0)}% 提升至 ${(bestScore * 100).toFixed(0)}%)。已用此黄金参量重算全盘。`;
    }
    advice = `已自动应用黄金参量组合自适应校正：时间 ${bestCandidate.candidateTime}、宿表系统 ${bestCandidate.mansionSystem}、四余算法 ${bestCandidate.siyuAlgorithm}。全盘核心星体落宫、大限分期及流年批断皆已完成了全量重算。`;
  }

  return {
    candidates,
    bestTimeOffset: isConclusive && bestCandidate ? bestCandidate.offsetMinutes : 0,
    bestMansionSystem: isConclusive && bestCandidate ? bestCandidate.mansionSystem : baselineMansion,
    bestSiyuAlgorithm: isConclusive && bestCandidate ? bestCandidate.siyuAlgorithm : baselineSiyu,
    isConclusive,
    verdictReason,
    advice,
    originalScore,
    bestScore,
    originalMansionSystem: baselineMansion,
    originalSiyuAlgorithm: baselineSiyu
  };
}
