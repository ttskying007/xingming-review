/**
 * 事件回测校准集成（P1）
 *
 * 将 event_backtest_engine（八字定盘校准）接入事件融合系统。
 * 当前状态诚实标注：
 * - 回测引擎仅为八字体系实现（BaziChart + BaziScoring 输入）
 * - 多体系校准（紫微/神数）待 P2 扩展
 * - 无 knownEvents 时校准因子默认 1.0
 */
import type { FullXMSYReport, CalibrationReport } from "../types.ts";
import { runEventBacktestCalibration } from "../event_backtest_engine.ts";
import type { BacktestEvent } from "../event_backtest_engine.ts";

export type { BacktestEvent };

export interface MultiSystemCalibration {
  /** 八字校准报告 */
  bazi: CalibrationReport;
  /** 各体系校准因子（默认 1.0，仅八字有实际校准） */
  factors: Record<string, number>;
  /** 覆盖范围说明 */
  note: string;
}

/**
 * 从报告 + knownEvents 运行多体系校准
 * 诚实化：仅八字有实际校准；其他体系 factor=1.0
 */
export function runCalibration(
  report: FullXMSYReport,
  knownEvents: BacktestEvent[],
): MultiSystemCalibration {
  const factors: Record<string, number> = {
    bazi: 1.0, ziwei: 1.0, qizheng: 1.0,
    tieban: 1.0, shaozi: 1.0, huangji: 1.0, dading: 1.0,
  };
  let baziCal: CalibrationReport;
  /**
   * B5661（复审 CAL-01）—— **不许用"当前年−30"近似出生年**。
   * 旧实现让 `findDayunForYear(year - birthYear)` 用错年龄 ⇒ 大运错位、与流年不配。
   * 现在只认报告里的合法出生日期；缺失/非法 ⇒ 拒绝校准（factor 保持 1.0 并说明原因）。
   */
  const bdt = (report as unknown as { inputData?: { birthDateTime?: string } }).inputData?.birthDateTime;
  const parsedYear = bdt ? new Date(bdt).getFullYear() : NaN;
  const birthYear = Number.isFinite(parsedYear) ? parsedYear : null;
  if (report.baziChart && report.baziScoring && knownEvents.length > 0 && birthYear !== null) {
    baziCal = runEventBacktestCalibration(
      report.baziChart,
      report.baziScoring,
      knownEvents,
      birthYear,
    );
    factors.bazi = baziCal.calibrationFactor ?? 1.0;
  } else if (report.baziChart && report.baziScoring && knownEvents.length > 0 && birthYear === null) {
    baziCal = {
      overallAccuracy: null,
      explanationScore: null,
      scoreMeaning: 'rule-explanation',
      calibrationFactor: 1.0,
      timeLockRating: "基本拟合",
      rectificationCritique: "缺少可核对的出生日期（inputData.birthDateTime），事件校准未执行——不采用“当前年−30”的近似出生年。",
      matchNodes: [],
    };
  } else {
    baziCal = {
      overallAccuracy: null,
      calibrationFactor: 1.0,
      timeLockRating: "基本拟合",
      rectificationCritique: "无可用于校准的个人重大经历。",
      matchNodes: [],
    };
  }
  return {
    bazi: baziCal,
    factors,
    note: "校准引擎当前仅八字体系实现（BaziChart + BaziScoring 定盘）。紫微/神数/七政校准待 P2 扩展；已知事件（婚育/搬迁/大病等）越丰富，校准因子越可信。",
  };
}