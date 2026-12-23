/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数引擎 Runner
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import { solarToLunarAccurate } from "../utils/lunar_calendar.ts";
import { calculateShaozi, kaoKeShaozi } from "../shaozi/index.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";

export interface ShaoziRunnerResult {
  shaoziResult?: ReturnType<typeof calculateShaozi>;
  timing: number;
}

export function runShaozi(
  baziChart: BaziChart | undefined,
  birthDate: Date,
  lunarDate?: { year: number; month: number; day: number; isLeap?: boolean },
  extraBirthData?: {
    fatherAge?: number;
    motherAge?: number;
    lunarMonth?: number;
    lunarDay?: number;
    lunarIsLeap?: boolean;
    gender?: "male" | "female";
    /** 起运虚岁（可选，混天流年/寿元扫描用；默认 3） */
    qiyunAge?: number;
    knownKinship?: {
      fatherZodiac?: string;
      motherZodiac?: string;
      spouseZodiac?: string;
      childrenZodiac?: string;
      siblingZodiac?: string;
      friendZodiac?: string;
    };
  },
): ShaoziRunnerResult {
  const start = performance.now();
  let shaoziSkipReason: string | null = null;
  let shaoziResult: ReturnType<typeof calculateShaozi> | undefined;

  perfStart("[perf] 邵子神数");
  try {
    if (baziChart) {
      shaoziResult = calculateShaozi({
        yearGan: baziChart.year.gan,
        yearZhi: baziChart.year.zhi,
        monthGan: baziChart.month.gan,
        monthZhi: baziChart.month.zhi,
        dayGan: baziChart.day.gan,
        dayZhi: baziChart.day.zhi,
        hourGan: baziChart.hour.gan,
        hourZhi: baziChart.hour.zhi,
        birthHour: birthDate.getHours(),
        birthMinute: birthDate.getMinutes(),
        birthYear: birthDate.getFullYear(),
        age: Math.max(0, new Date().getFullYear() - birthDate.getFullYear()),
        gender: extraBirthData?.gender,
        fatherAge: extraBirthData?.fatherAge,
        motherAge: extraBirthData?.motherAge,
        qiyunAge: extraBirthData?.qiyunAge,
        knownKinship: extraBirthData?.knownKinship,
        // B605：兜底改单源精确农历（B589/B598 同类——原公历冒充农历残留）
        lunarMonth: extraBirthData?.lunarMonth ?? (lunarDate ? lunarDate.month : solarToLunarAccurate(birthDate).month),
        lunarDay: extraBirthData?.lunarDay ?? (lunarDate ? lunarDate.day : solarToLunarAccurate(birthDate).day),
        // B597：闰月标志透传——邵子附表6 闰月行此前不可达（主链丢 isLeap，人命数闰月错查非闰行）
        // B605：兜底路径同源透传 isLeap（原仅主链透传，兜底缺失）
        isLeapMonth: extraBirthData?.lunarIsLeap ?? lunarDate?.isLeap ?? solarToLunarAccurate(birthDate).isLeap,
      });
      // Phase D3 考刻：声明已知六亲事实时校验时辰刻分（96 组合命中率排序）
      if (extraBirthData?.knownKinship && shaoziResult) {
        try {
          const kk = kaoKeShaozi({
            yearGan: baziChart.year.gan, yearZhi: baziChart.year.zhi,
            monthGan: baziChart.month.gan, monthZhi: baziChart.month.zhi,
            dayGan: baziChart.day.gan, dayZhi: baziChart.day.zhi,
            hourGan: baziChart.hour.gan, hourZhi: baziChart.hour.zhi,
            birthHour: birthDate.getHours(), birthMinute: birthDate.getMinutes(),
            birthYear: birthDate.getFullYear(),
            gender: extraBirthData?.gender,
            knownKinship: extraBirthData.knownKinship,
          });
          if (kk.best && kk.ranked.length > 0) {
            shaoziResult.kaoKe = {
              bestHourGan: kk.best.hourGan,
              bestHourZhi: kk.best.hourZhi,
              bestKe: kk.best.keInShichen,
              hitCount: kk.best.hitCount,
              currentRank: kk.currentRank,
              total: kk.ranked.length,
            };
          }
        } catch (kkErr) {
          logger.warn("runner:shaozi", "邵子考刻校准失败，已跳过：", kkErr);
        }
      }
    }
  } catch (err) {
    // B3998：跳过原因随结果返回（报告层汇总为 moduleSkips）
    shaoziSkipReason = String((err as Error)?.message ?? err).slice(0, 200);
    logger.warn("runner:shaozi", "邵子神数引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 邵子神数");

  return { shaoziResult, timing: performance.now() - start, ...(shaoziSkipReason ? { shaoziSkippedReason: shaoziSkipReason } : {}) };
}
