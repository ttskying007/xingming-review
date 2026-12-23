/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字流日事件窗（P2 增强；B326 语料对拍勘误）
 *
 * ★B326 勘误：旧头注以《渊海子平》《三命通会》书名＋自造篇名形式引用规则
 * 依据——两篇名 grep 语料零命中，实锤伪造篇名引用，已删（篇名不在此复述
 * 以免误用）。真实语料锚（机制层）：
 * - 伏吟/反吟引动：《三命通会》「伏吟反吟阴错阳差天冲地击」；《渊海子平》
 *   「反吟伏吟，忌魁罡」——伏吟/反吟为应期敏感点明文。
 * - 太岁冲合应期：《三命通会》「太岁冲运其祸重」「与太岁和合」「与太岁生尅
 *   刑冲言之」——流日支与太岁冲/合定位应期语义（本模块用于应期定位，非吉凶
 *   评分，方向性与语料凶象表述不同属用途差异）。
 * - 流日批断结构：《陈掺神数秘旨》「七、流日：取此人30岁辛酉年卯月的重要
 *   流日事件批断」——流日层级批断先例。
 *
 * developer_note（自研工程启发，古籍无数值明文，不锁死）：
 * - 敏感度权重（冲太岁/合太岁/冲流月各2、合流月1、伏吟/冲日支2、天合/天克1）、
 *   触发阈值≥3、±3日窗宽、合并相邻窗、最多取3窗——均为自研参数；
 * - 月首干支锚定用农历初一近似（findGanzhiIndexApprox 以月干支六十甲子序
 *   求解 CRT 同余，余数性约束奇偶一致否则回退0）。
 *
 * ⚠️B326 审计标注：休眠孤库——src/server/批命/tests 全域零消费（流日窗未
 * 接入事件链主流程），头注诚实化标注休眠状态；若未来接线须补消费方测试。
 *
 * 输出：{ month, dayWindows: [{ startDay, endDay, label, basis }] }
 */

import type { BaziEventContext } from './event_rule_common.ts';
import {
  isChong, isLiuhe, isGanHe, isGanChong, getBranchRelationText,
} from './event_rule_common.ts';
import { TIANGAN, BRANCHES } from '../constants.ts';

export interface BaziDayWindow {
  /** 窗口起始日（当月第几天，1-31） */
  startDay: number;
  /** 窗口结束日 */
  endDay: number;
  /** 窗口标签（如 "3日-7日 高概率窗"） */
  label: string;
  /** 触发依据 */
  basis: string[];
}

export interface BaziDayWindowResult {
  month: number;
  monthGanZhi: string;
  dayWindows: BaziDayWindow[];
  /** B3918：月干支无法解析时为 `false`（此时 `dayWindows` 必为空，不会给出"看起来正常"的 30 天） */
  resolved: boolean;
  /** B3918：未解析原因（正常时缺省） */
  unresolvedReason?: string;
}

/**
 * 计算某月的事件日窗。
 * 以该月农历初一对应的公历日为基础，按日干支顺排 30 天，
 * 找出与"流年地支/日主"形成 冲/合/伏吟 的高敏感日。
 */
export function calculateBaziDayWindows(
  ctx: BaziEventContext,
  /** 该月农历初一的公历日（1-31），缺省按 1 号近似 */
  monthStartDay = 1,
): BaziDayWindowResult {
  const month = ctx.month ?? 1;
  const monthZhi = ctx.monthZhi ?? '';
  const monthGanZhi = ctx.monthGanZhi ?? '';

  // 该月首日干支索引（近似：以立春月首甲子日 0 推算太粗，改用"月支+月干"锚定）
  // 实际工程中以农历初一为锚，这里用月干支的序数做锚定近似
  // B3918：月干支非法（空串/拼错/不存在的甲子组合）时**不做日窗推算**。
  // 旧写法 `findGanzhiIndexApprox` 会返回 0（= 甲子），于是整月 30 天的干支全按"甲子月首"排，
  // 而且报告里看不出来 —— 这是"缺数据落成一整张表"的一版。
  const anchorIdx = findGanzhiIndexApprox(monthGanZhi);
  if (anchorIdx === null) {
    return {
      month,
      monthGanZhi,
      dayWindows: [],
      resolved: false,
      unresolvedReason: `月干支「${monthGanZhi}」无法解析为六十甲子序，本月日窗不作推算`,
    };
  }

  const windows: BaziDayWindow[] = [];

  // 逐日扫描 30 天
  for (let day = 1; day <= 30; day++) {
    const gzIdx = (anchorIdx + day - 1) % 60;
    const dayGan = TIANGAN[gzIdx % 10];
    const dayZhi = BRANCHES[gzIdx % 12];

    const basis: string[] = [];
    let sensitivity = 0;

    // 1. 流日地支与流年地支冲合（岁运应期）
    const yearZhi = ctx.yearZhi;
    if (isChong(dayZhi, yearZhi)) {
      sensitivity += 2;
      basis.push(`流日【${dayGan}${dayZhi}】冲流年太岁【${yearZhi}】，应期引爆`);
    } else if (isLiuhe(dayZhi, yearZhi)) {
      sensitivity += 2;
      basis.push(`流日【${dayGan}${dayZhi}】合流年太岁【${yearZhi}】，应期聚合`);
    }

    // 2. 流日地支与事件月支冲合（月内应期）
    if (monthZhi) {
      if (isChong(dayZhi, monthZhi)) {
        sensitivity += 2;
        basis.push(`流日【${dayGan}${dayZhi}】冲流月【${monthZhi}】`);
      } else if (isLiuhe(dayZhi, monthZhi)) {
        sensitivity += 1;
        basis.push(`流日【${dayGan}${dayZhi}】合流月【${monthZhi}】`);
      }
    }

    // 3. 流日地支与命局日支伏吟/冲（本命引动）
    const natalDayZhi = ctx.dayZhi;
    if (dayZhi === natalDayZhi) {
      sensitivity += 2;
      basis.push(`流日【${dayGan}${dayZhi}】伏吟日支【${natalDayZhi}】，本命应事`);
    } else if (isChong(dayZhi, natalDayZhi)) {
      sensitivity += 2;
      basis.push(`流日【${dayGan}${dayZhi}】冲日支【${natalDayZhi}】，本命触动`);
    }

    // 4. 流日天干与日主合冲（天干引动）
    const natalDayGan = ctx.dayGan;
    if (isGanHe(dayGan, natalDayGan)) {
      sensitivity += 1;
      basis.push(`流日天干【${dayGan}】与日主【${natalDayGan}】天合`);
    } else if (isGanChong(dayGan, natalDayGan)) {
      sensitivity += 1;
      basis.push(`流日天干【${dayGan}】与日主【${natalDayGan}】天克`);
    }

    // 高敏感日（≥3）→ 生成 ±3 日窗口
    if (sensitivity >= 3) {
      const startDay = Math.max(1, day - 3);
      const endDay = Math.min(30, day + 3);
      windows.push({
        startDay,
        endDay,
        label: `${startDay}日-${endDay}日 高概率窗`,
        basis,
      });
    }
  }

  // 合并相邻窗口
  const merged = mergeWindows(windows);

  return {
    month,
    monthGanZhi,
    dayWindows: merged.slice(0, 3), // 最多 3 个窗口
    resolved: true,
  };
}

/** 相邻窗口合并 */
function mergeWindows(windows: BaziDayWindow[]): BaziDayWindow[] {
  if (windows.length === 0) return [];
  const sorted = [...windows].sort((a, b) => a.startDay - b.startDay);
  const merged: BaziDayWindow[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur.startDay <= last.endDay + 1) {
      last.endDay = Math.max(last.endDay, cur.endDay);
      last.basis.push(...cur.basis);
      last.label = `${last.startDay}日-${last.endDay}日 高概率窗`;
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

/**
 * 用干支字符串求 60 甲子索引
 *
 * B3918：解析失败 ⇒ **null**（旧写法返回 0 = 甲子）。
 * 失败有三种：长度不足（空串/单字）、天干或地支不在表内、干支组合不在六十甲子里（如"甲丑"）。
 * 返回一个合法索引（甲子）等于凭空造出一整月的日柱序列。
 */
export function findGanzhiIndexApprox(ganzhi: string): number | null {
  if (typeof ganzhi !== 'string' || ganzhi.length < 2) return null;
  const ganIdx = TIANGAN.indexOf(ganzhi[0]);
  const zhiIdx = BRANCHES.indexOf(ganzhi[1]);
  if (ganIdx < 0 || zhiIdx < 0) return null;
  // 求解 i：i%10=ganIdx, i%12=zhiIdx
  for (let i = 0; i < 60; i++) {
    if (i % 10 === ganIdx && i % 12 === zhiIdx) return i;
  }
  return null;
}
