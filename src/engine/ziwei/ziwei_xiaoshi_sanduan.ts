/**
 * B2447 《紫微斗数全书》第348篇「定小儿生时诀·安命吉凶·小儿克亲」三段实装
 * 语料：docs/gj/txt/ziwei_doushu_quanshu.txt @58854 起（「一、定小儿生时诀」至「四、论小儿克亲」）。
 *
 * 三判（注记级输出，与 ziwei_patterns 格级体系不重复、无评分，B1877 同形态）：
 * ①定小儿生时诀（原文：子午卯酉单顶门，或偏左边二三分 / 子午卯酉面向天，寅申巳亥侧身眠 /
 *   辰戌丑未脸伏地，临盆当试用心坚）——按时支输出顶门/睡姿定盘辅助特征；
 *   原注「参考使用」，语料整理者明示「并不完全准确」→ 输出附带参考性声明（诚实化原则）。
 * ②论人生时安命吉凶（原文：凡男女生在寅午戌、申子辰六阳时，安命在此六宫者吉；
 *   生在巳酉丑、亥卯未六阴时，安命在此六宫者吉；反此则少遂）——
 *   阳时生人命宫落阳支六宫吉、阴时生人命宫落阴支六宫吉，反此少遂。
 * ③论小儿克亲（原文：如辰戌丑未生人，见辰戍丑未时最毒【OCR 异体「戍」照录】；
 *   如子寅卯巳生人，见午申酉亥时，主先克父，出十六岁则不论；
 *   如辰巳丑未生人，见子午卯巳亥申酉时生者，主先克母）——
 *   按生年支+时支 first-hit 链（最毒 > 先克父 > 先克母，避免辰戌丑未年三判重叠）。
 *
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ZiweiChart } from './ziwei_engine';

export interface XiaoShiNote {
  /** 段落名 */
  duan: string;
  verdict: string;
  quote: string;
  /** 参考性声明（定盘诀原注「参考使用」） */
  note?: string;
}

/** 地支序（索引 0-11 对应时辰索引，0=子时） */
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 六阳支（原文「寅午戌、申子辰六阳时」） */
const YANG_ZHI = ['子', '寅', '辰', '午', '申', '戌'];
/** 六阴支（原文「巳酉丑、亥卯未六阴时」） */
const YIN_ZHI = ['亥', '卯', '未', '巳', '酉', '丑'];

/** 墓库四支（辰戌丑未） */
const MU_KU = ['辰', '戌', '丑', '未'];

/** 顶门/睡姿定盘表（按时支索引 0-11） */
const DINGPAN: Record<string, { dingmen: string; shuizi: string }> = {
  子: { dingmen: '单顶门，或偏左边二三分', shuizi: '面向天' },
  午: { dingmen: '单顶门，或偏左边二三分', shuizi: '面向天' },
  卯: { dingmen: '单顶门，或偏左边二三分', shuizi: '面向天' },
  酉: { dingmen: '单顶门，或偏左边二三分', shuizi: '面向天' },
  寅: { dingmen: '亦单顶，偏居右去始为真', shuizi: '侧身眠' },
  申: { dingmen: '亦单顶，偏居右去始为真', shuizi: '侧身眠' },
  巳: { dingmen: '亦单顶，偏居右去始为真', shuizi: '侧身眠' },
  亥: { dingmen: '亦单顶，偏居右去始为真', shuizi: '侧身眠' },
  辰: { dingmen: '双顶', shuizi: '脸伏地' },
  戌: { dingmen: '双顶', shuizi: '脸伏地' },
  丑: { dingmen: '双顶', shuizi: '脸伏地' },
  未: { dingmen: '双顶', shuizi: '脸伏地' },
};

function dizhiOf(chart: ZiweiChart, palaceIdx: number): string {
  return chart.palaces[palaceIdx]?.dizhi ?? '';
}

export function assessXiaoShiSanduan(
  chart: ZiweiChart,
  yearZhi: string,
  hourIndex: number,
): XiaoShiNote[] {
  const out: XiaoShiNote[] = [];
  if (!Number.isInteger(hourIndex) || hourIndex < 0 || hourIndex > 11) return out;
  const hourZhi = ZHI[hourIndex];

  // 判① 定小儿生时诀（定盘辅助提示，参考使用）
  const dp = DINGPAN[hourZhi];
  if (dp) {
    out.push({
      duan: '定小儿生时诀',
      verdict: `【${hourZhi}时】顶门特征：${dp.dingmen}；睡姿特征：${dp.shuizi}。`,
      quote: hourZhi === '子' || hourZhi === '午' || hourZhi === '卯' || hourZhi === '酉'
        ? '子午卯酉单顶门，或偏左边二三分'
        : '子午卯酉面向天，寅申巳亥侧身眠',
      note: '原注「参考使用」——头旋/睡姿定盘为辅助校时法，不作命盘评分依据。',
    });
  }

  // 判② 论人生时安命吉凶（阳时安阳宫吉 / 阴时安阴宫吉，反此少遂）
  const mingZhi = dizhiOf(chart, chart.mingGong);
  if (mingZhi) {
    const sameGroup = YANG_ZHI.includes(hourZhi) === YANG_ZHI.includes(mingZhi);
    out.push({
      duan: '论人生时安命吉凶',
      verdict: sameGroup
        ? `${hourZhi}时生人安命在${mingZhi}宫，与时同气，吉。`
        : `${hourZhi}时生人安命在${mingZhi}宫，与时异气，反此则少遂。`,
      quote: '凡男女生在寅午戌、申子辰六阳时，安命在此六宫者吉',
    });
  }

  // 判③ 论小儿克亲（first-hit：最毒 > 先克父 > 先克母）
  if (yearZhi) {
    if (MU_KU.includes(yearZhi) && MU_KU.includes(hourZhi)) {
      out.push({
        duan: '论小儿克亲',
        verdict: `${yearZhi}年生人见${hourZhi}时，墓库重逢，最毒。`,
        quote: '如辰戌丑未生人，见辰戍丑未时最毒',
        note: '原文「辰戍丑未」之「戍」为 OCR 异体，照录（义同「戌」）。',
      });
    } else if (['子', '寅', '卯', '巳'].includes(yearZhi) && ['午', '申', '酉', '亥'].includes(hourZhi)) {
      out.push({
        duan: '论小儿克亲',
        verdict: `${yearZhi}年生人见${hourZhi}时，主先克父（出十六岁则不论）。`,
        quote: '主先克父，出十六岁则不论',
      });
    } else if (['辰', '巳', '丑', '未'].includes(yearZhi) && ['子', '午', '卯', '巳', '亥', '申', '酉'].includes(hourZhi)) {
      out.push({
        duan: '论小儿克亲',
        verdict: `${yearZhi}年生人见${hourZhi}时，主先克母。`,
        quote: '主先克母',
      });
    }
  }

  return out;
}
