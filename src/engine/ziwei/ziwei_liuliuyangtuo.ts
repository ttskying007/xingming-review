/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微流禄/流羊/流陀（B116 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二「安流禄流羊流陀诀」（zwds_full.txt）：
 * 「安流禄流羊流陀诀 论流年太岁 假如己丑流年流禄在午、流羊在未、流陀在巳」
 * —— 流禄 = 按流年干取禄存位（与安禄存诀「丁己禄存停午方」一致），
 *    流羊 = 流禄 + 1、流陀 = 流禄 - 1（与安擎羊陀罗「禄前擎羊后陀罗」同法）。
 *
 * 差异化：现行紫微流年盘无流禄/流羊/流陀——补全供流年煞曜判定。
 * 注：流羊流陀为流年煞曜，临事件宫主破耗/血光之象（流年层）。
 */

/** 流年干 → 流禄宫位（复用安禄存诀口径） */
const LIUNIAN_LU: Record<string, number> = {
  "甲": 2, "乙": 3, "丙": 5, "丁": 6, "戊": 5,
  "己": 6, "庚": 8, "辛": 9, "壬": 11, "癸": 0,
};

export interface LiuLiuYangTuo {
  liuLu: number;   // 流禄宫位（0=子…11=亥）
  liuYang: number; // 流羊宫位 = 流禄 + 1
  liuTuo: number;  // 流陀宫位 = 流禄 - 1
}

/** 按流年干算流禄/流羊/流陀（紫微全书安流禄流羊流陀诀） */
export function calcLiuLiuYangTuo(yearGan: string): LiuLiuYangTuo {
  const liuLu = LIUNIAN_LU[yearGan] ?? 0;
  return {
    liuLu,
    liuYang: (liuLu + 1) % 12,
    liuTuo: (liuLu - 1 + 12) % 12,
  };
}

/** 流年干取（公历年 → 天干） */
export function liunianGanOfYear(year: number): string {
  return ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"][((year - 4) % 10 + 10) % 10];
}
