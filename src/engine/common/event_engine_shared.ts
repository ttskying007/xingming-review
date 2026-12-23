/**
 * 事件引擎共享工具（P2 去重）
 *
 * 供 铁板/邵子/皇极/大定 四体系的事件引擎共用：
 * - NEGATIVE_EVENTS：凶向事件集合（方向一致性调制用）
 * - clampEventProbability：概率上限钳制（诚实化：绝不输出 1）
 * - buildEventSystemDetail：统一构造 EventSystemDetail 证据链
 *
 * 纯逻辑，无 Node 依赖（引擎层红线：不得 import scripts）。
 */
import type { EventSystemDetail, EventType } from "../types.ts";

/** 凶向事件（低分/凶曜/凶判级时放大，诚实化：凶向不夸大） */
export const NEGATIVE_EVENTS = new Set<EventType>([
  "WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT",
  "HEALTH_EVENT", "LEGAL_CONFLICT",
  // B1125：PARENT_EVENT 固有负型（尊长刑伤：八字 kinship/health 规则全为
  // 冲克刑伤义、紫微 zw-parent-001/002 auspicious=false、七政父母宫凶照
  // 引动）——漏计则八字父母宫逢冲 p=0.60 被读作吉向（B537 CHILD_RISK 同病）
  "PARENT_EVENT",
]);

/** 概率上限钳制（默认 0.95；月级等更高不确定性场景可传更低上限） */
export function clampEventProbability(p: number, max = 0.95): number {
  return Math.max(0, Math.min(max, p));
}

/**
 * B533（P1，同 B531/B532 病）：融合出口方向语义映射——融合层（event_fusion.ts
 * 方向轴 >0.5 吉向/<0.5 凶向）把 probability 当方向轴，而四神数原始概率
 * （base 0.26-0.5 × 置信/判级因子）全落低带（探针实测吉向占比 0-6%），
 * 被系统性编码为凶向。内部原始概率保持「发生可能性/条文强度」语义不变，
 * 仅在 EventWindow 出口按 NEGATIVE_EVENTS 方向映射：
 *   吉向：p = 0.5 + p_raw × 0.45；凶向：p = 0.5 − p_raw × 0.45
 * 与紫微 MALEFIC_SET（B532）、七政 starWeight 公式（B531）同一量纲口径；
 * 同向相对排序不变。事件类型即方向载体（条文/判级 → 正/负事件类型）。
 */
export function toDirectionalProbability(eventType: EventType, pRaw: number): number {
  const s = NEGATIVE_EVENTS.has(eventType) ? -1 : 1;
  return Math.max(0.05, Math.min(0.95, 0.5 + s * pRaw * 0.45));
}

/**
 * B535：八字主轴出口方向符号校正。与 toDirectionalProbability（低带系适用）不同：
 * 八字规则 baseProbability 0.38-0.72 × 流年调制，原始概率带宽本就跨越 0.5 中线，
 * 强度信息在 |p−0.5| 中。故仅按 NEGATIVE_EVENTS 校正方向符号、强度与同向相对排序
 * 完全保持：p_out = 0.5 + s×|p_raw−0.5|（正向型 raw<0.5 的弱规则映射后靠近中线，
 * 语义正确：弱正向信号）。内部 match.probability 保持「规则强度×流年调制」原语义。
 */
export function alignDirectionSign(eventType: EventType, pRaw: number): number {
  // B537：八字负型全集 = NEGATIVE_EVENTS + CHILD_RISK——子女宫逢冲/食伤受克类规则
  // （bazi_kinship_06/07 base 0.4）本身是风险语义，漏计会被符号校正反推到吉向
  // （探针实录 CHILD_RISK p=0.60 吉向——子女宫逢冲被读作吉向子女缘，方向反转）。
  // 注意 qizheng 男命男女宫吉照 CHILD_RISK（子女缘弱信号）不受此影响：七政出口
  // 自控方向符号（B128/B536 口径）。
  const neg = NEGATIVE_EVENTS.has(eventType) || eventType === 'CHILD_RISK';
  const s = neg ? -1 : 1;
  return Math.max(0.05, Math.min(0.95, 0.5 + s * Math.abs(pRaw - 0.5)));
}

/** 体系名称（与 EventSystemDetail.system 对齐） */
export type EventSystemName = 'bazi' | 'ziwei' | 'qizheng' | 'tieban' | 'shaozi' | 'huangji' | 'dading';

/** 统一构造 EventSystemDetail */
export function buildEventSystemDetail(params: {
  system: EventSystemName;
  probability: number;
  confidence: number;
  basis: string[];
  detail: string;
}): EventSystemDetail {
  return {
    system: params.system,
    probability: params.probability,
    confidence: params.confidence,
    basis: params.basis,
    detail: params.detail,
  };
}
