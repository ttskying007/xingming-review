/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微流昌/流曲/流魁/流钺（B582 补全，B116 ziwei_liuliuyangtuo 同构先例）
 *
 * 古籍来源：《紫微斗数全书》卷二「安流昌曲流魁钺诀」通行诀：
 *   流文昌：「甲巳乙午报君知，丙戊申宫丁己鸡（酉），庚猪辛鼠壬逢虎，癸人见卯」
 *   流文曲：「甲酉乙申丙戊午（火逢），丁己蛇乡（巳），庚卯辛寅同，壬子癸亥地」
 *   流魁钺：与安天魁天钺诀同法（按流年干查 KUIYUE_QUANSHU）。
 *
 * 外部参照：iztro v2.6.1 getChangQuIndexByHeavenlyStem（B581 资料补充轮抓取
 *   package/lib/star/location.js L760-799）逐干全等；流层经 horoscopeStar
 *   以流年干调用。流魁钺 horoscopeStar 同样按流年干复用命盘魁钺律。
 *
 * 差异化：现行紫微流年盘有流禄/流羊/流陀（B116）+ 流年四化（B487），
 *   缺流昌/流曲/流魁/流钺——本模块补全供流年吉曜判定（流昌曲主科名文书，
 *   临宫主试禄之喜，流年层）。
 */

import { KUIYUE_QUANSHU, HONGLUAN_TABLE, TIANMA_TABLE } from './ziwei_stars.ts';

/** 流年干 → 流昌宫位（0=子…11=亥） */
const LIUCHANG: Record<string, number> = {
  甲: 5, 乙: 6, 丙: 8, 丁: 9, 戊: 8,
  己: 9, 庚: 11, 辛: 0, 壬: 2, 癸: 3,
};

/** 流年干 → 流曲宫位 */
const LIUQU: Record<string, number> = {
  甲: 9, 乙: 8, 丙: 6, 丁: 5, 戊: 6,
  己: 5, 庚: 3, 辛: 2, 壬: 0, 癸: 11,
};

export interface LiuChangQu {
  /** B3912：年干查不到时为 `null`（旧写法兜 5/9/1/7，等于把四颗星摆到编出来的宫位） */
  liuChang: number | null; // 流昌宫位
  liuQu: number | null;    // 流曲宫位
  liuKui: number | null;   // 流魁宫位（复用安天魁天钺诀）
  liuYue: number | null;   // 流钺宫位
}

/** B3912：流昌曲魁钺因年干未解析而跳过的星名（正常为空） */
export const liuChangQuSkips: string[] = [];

/** 流鸾流喜流马（B585 补全：iztro horoscopeStar 同律——流鸾=流年支查 HONGLUAN_TABLE、
 *  流喜=流鸾对宫、流马=流年支三合局查 TIANMA_TABLE；全复用命盘单源表） */
export interface LiuLuanXi {
  liuLuan: number | null; // 流鸾宫位（B3972：年支未解析 ⇒ null，不再兜 卯位=3）
  liuXi: number | null;   // 流喜宫位 = 流鸾 + 6
  liuMa: number | null;   // 流马宫位（旧写法兜 2）
}

/** B3972：流鸾/流喜/流马未解析的星名登记（与 calcLiuChangQu 的 liuChangQuSkips 同手法） */
export const liuLuanXiSkips: string[] = [];

/** 按流年干算流昌/流曲/流魁/流钺（全书安流昌曲流魁钺诀 ≡ iztro v2.6.1 全等） */
export function calcLiuChangQu(yearGan: string): LiuChangQu {
  const liuChang = LIUCHANG[yearGan];
  const liuQu = LIUQU[yearGan];
  const liuKui = KUIYUE_QUANSHU.kui[yearGan];
  const liuYue = KUIYUE_QUANSHU.yue[yearGan];
  for (const [name, v] of [
    ["流昌", liuChang],
    ["流曲", liuQu],
    ["流魁", liuKui],
    ["流钺", liuYue],
  ] as const) {
    if (v === undefined && !liuChangQuSkips.includes(name)) liuChangQuSkips.push(name);
  }
  return {
    liuChang: liuChang ?? null,
    liuQu: liuQu ?? null,
    liuKui: liuKui ?? null,
    liuYue: liuYue ?? null,
  };
}

/** 按流年支算流鸾/流喜/流马（B585：iztro getLuanXiIndex + getLuYangTuoMaIndex 流层同律） */
export function calcLiuLuanXi(yearZhi: string): LiuLuanXi {
  const zh = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const zhiIdx = zh.indexOf(yearZhi);
  // B3972：年支不在十二支表 ⇒ 三颗流曜均不落（旧写法把流鸾/流喜/流马摆到卯/酉位）
  if (zhiIdx < 0) {
    for (const n of ['流鸾', '流喜', '流马']) if (!liuLuanXiSkips.includes(n)) liuLuanXiSkips.push(n);
    return { liuLuan: null, liuXi: null, liuMa: null };
  }
  const liuLuan = HONGLUAN_TABLE[zhiIdx] ?? null;
  return {
    liuLuan,
    liuXi: liuLuan === null ? null : (liuLuan + 6) % 12,
    liuMa: TIANMA_TABLE[((zhiIdx % 4) + 4) % 4] ?? null,
  };
}
