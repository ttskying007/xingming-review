/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余年度评分公共纯函数（R6）
 * 供 K线面板（LifeKlinePanel）与 QizhengLiunianPanel 复用，
 * 避免两处各自实现导致评分口径不一致。
 */

import type { AstroChart } from "../types.ts";
import { analyzeQizhengLiunianYear } from "./qizheng_liunian_engine.ts";
import { evaluateGuolaoClassics } from "./guolao_classic_link.ts";
// G42 兜底审计打点：七政年度评分数据缺失/异常回退中性分 50（后台 FallbackAuditTab 审计）
import { recordAndFlush } from "../audit/fallback_log.ts";

/**
 * 计算七政四余指定年份的年度综合评分（0-100）。
 * 复用 qizheng_liunian_engine 的单年分析（太岁+行限度+恩用仇难），
 * 失败或数据缺失时返回中性分 50，保证 K 线合成的稳定性。
 */
/**
 * B5649（审计 SCORE-07 的**可核对部分**）—— 带元信息的年度分。
 *
 * `computeQizhengYearScore` 只能返回数字：调用方分不清"真的是 50 分"与"数据缺失回填 50"。
 * 审计要的"中性填充与真实分区分"就从这里开始：**不改权重、不改方向语义**，只暴露 `fallback`。
 */
export interface QizhengYearScoreDetail {
  score: number;
  /** true ⇒ 属于缺盘/缺值/异常的回填中性分（不是算出来的 50） */
  fallback: boolean;
  reason?: string;
}

export function computeQizhengYearScoreDetailed(
  chart: AstroChart | undefined,
  year: number,
): QizhengYearScoreDetail {
  if (!chart) {
    recordAndFlush('qizheng-year', '缺少七政星盘数据', '中性分 50', `year=${year}`);
    return { score: 50, fallback: true, reason: '缺七政星盘' };
  }
  try {
    const r = analyzeQizhengLiunianYear(chart, year);
    // B5645（审计 SIG-05）：`typeof x === 'number'` **放不过 NaN/Infinity**
    //   NaN ⇒ Math.min/max 传播 ⇒ 返回 NaN（K 线整段塌成空）；
    //   Infinity ⇒ 被钳成 100（把"数据坏"渲染成"满分"）。
    // 非有限值一律走审计回退中性分，而不是"看起来像有效分"。
    if (!r || !Number.isFinite(r.score)) {
      recordAndFlush('qizheng-year', '单年分析无结果/评分缺失或非有限值', '中性分 50', `year=${year} score=${String(r?.score)}`);
      return { score: 50, fallback: true, reason: '单年分析缺值/非有限' };
    }
    let score = Math.max(0, Math.min(100, Math.round(r.score)));
    // ═══ Phase C 古籍条文接线：果老星宗/星学大成证据链（±5，数十年逐年调用限幅收紧）═══
    try {
      const classic = evaluateGuolaoClassics(chart);
      // B5645（SIG-05）：修正量同样要验有限性——NaN 修正会把有效基础分一起毁掉；
      // 无效修正只记审计、**保留基础分**（不许把"修正坏了"变成"这年不能看"）
      const adj = classic.netAdjustment;
      if (classic.evidences.length > 0 && adj !== 0) {
        if (!Number.isFinite(adj)) {
          recordAndFlush('qizheng-year', '果老修正量非有限值', '保留基础分', `year=${year} adj=${String(adj)}`);
        } else {
          const clamped = Math.max(-5, Math.min(5, adj));
          score = Math.max(0, Math.min(100, score + clamped));
        }
      }
    } catch (err) {
      console.warn('[Qizheng] 果老经典证据链评估失败，已跳过：', err);
    }
    return { score, fallback: false };
  } catch {
    recordAndFlush('qizheng-year', '单年分析异常', '中性分 50', `year=${year}`);
    return { score: 50, fallback: true, reason: '单年分析异常' };
  }
}

/** 数字版（旧签名，保持零改动给其它调用方）：内部走 `computeQizhengYearScoreDetailed` */
export function computeQizhengYearScore(chart: AstroChart | undefined, year: number): number {
  return computeQizhengYearScoreDetailed(chart, year).score;
}
