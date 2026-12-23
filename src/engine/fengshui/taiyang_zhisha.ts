/**
 * 太阳制煞择日模块（KYSY_043/044 落地）
 *
 * 《堪舆说原》："太阳到方到向可制百煞"；"太阳过宫四格：本宫到方为最，
 * 对照次之，三方又次之，四正亦可用"。
 *
 * 实现：低精度太阳黄经 → 当前节气 → 节气环查太阳到山（与罗盘"太阳到向盘"
 * 层数据一致，index 与二十四山壬起对齐）→ 与坐山作四格判定。
 * 精度说明：太阳黄经用低阶公式（误差 < 0.02°），节气判定足够。
 */

import { TWENTY_FOUR_MOUNTAINS } from './constants';

/** 节气环（index 与 TWENTY_FOUR_MOUNTAINS 壬起对齐，同 luopan_data 太阳到向盘） */
const TAIYANG_TERM_RING = [
  '雨水', '春分', '谷雨', '小满', '夏至', '大暑',
  '处暑', '秋分', '霜降', '小雪', '冬至', '大寒',
  '立春', '惊蛰', '清明', '立夏', '芒种', '小暑',
  '立秋', '白露', '寒露', '立冬', '大雪', '小寒',
] as const;

/** 二十四节气按太阳黄经排序（春分 0°，每 15° 一气） */
const TERMS_BY_LONGITUDE = [
  '春分', '清明', '谷雨', '立夏', '小满', '芒种',
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
] as const;

export type TaiyangGrade = '本宫到方' | '对照' | '三方' | '四正' | '无关';

export interface TaiyangZhishaResult {
  solarLongitude: number;   // 太阳黄经（0-360，春分起）
  solarTerm: string;        // 当前节气
  sunMountain: string;      // 太阳到山
  grade: TaiyangGrade;      // 四格判定（相对坐山）
  bonus: number;            // 择日加分建议（0-8）
  analysis: string;         // 断语（人读）
}

/** 低精度太阳黄经（度，0=春分点；误差约 0.01-0.02°，节气判定足够） */
export function getSolarLongitude(date: Date): number {
  // 自 J2000.0 起算的儒略日数
  const n = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const L = 280.460 + 0.9856474 * n;           // 平黄经
  const g = ((357.528 + 0.9856003 * n) * Math.PI) / 180; // 平近点角
  const lambda = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
  return ((lambda % 360) + 360) % 360;
}

/** 太阳黄经 → 当前节气（该气起点已过、下一气未至） */
export function getSolarTerm(longitude: number): string {
  const idx = Math.floor((((longitude % 360) + 360) % 360) / 15) % 24;
  return TERMS_BY_LONGITUDE[idx];
}

/** 节气 → 太阳到山（查节气环） */
export function getSunMountain(term: string): string | null {
  const idx = TAIYANG_TERM_RING.indexOf(term as (typeof TAIYANG_TERM_RING)[number]);
  if (idx < 0) return null;
  return TWENTY_FOUR_MOUNTAINS[idx];
}

/**
 * 太阳制煞四格评估（KYSY_044）：
 * 本宫到方（太阳到坐山）为最，对照（到向山）次之，
 * 三方（拱照 120°）又次之，四正（横天交气 90°）亦可用。
 */
export function evaluateTaiyangZhisha(date: Date, sitting: string): TaiyangZhishaResult {
  const solarLongitude = Math.round(getSolarLongitude(date) * 100) / 100;
  const solarTerm = getSolarTerm(solarLongitude);
  // B3921：节气不在太阳到山环上 ⇒ **不作判定**（旧写法 `?? '子'` 会把"太阳到子山"当事实，
  // 进而给出"本宫到方 +8"这类可执行加分）
  const sunMountain = getSunMountain(solarTerm);

  if (!sunMountain) {
    return {
      solarLongitude,
      solarTerm,
      sunMountain: '',
      grade: '无关',
      bonus: 0,
      analysis: `节气「${solarTerm}」未在太阳到山环上，本条不作太阳制煞判定`,
    };
  }
  const sunIdx = TWENTY_FOUR_MOUNTAINS.indexOf(sunMountain as (typeof TWENTY_FOUR_MOUNTAINS)[number]);
  const sitIdx = TWENTY_FOUR_MOUNTAINS.indexOf(sitting as (typeof TWENTY_FOUR_MOUNTAINS)[number]);

  let grade: TaiyangGrade = '无关';
  let bonus = 0;
  if (sunIdx >= 0 && sitIdx >= 0) {
    const diff = ((sunIdx - sitIdx) % 24 + 24) % 24;
    if (diff === 0) { grade = '本宫到方'; bonus = 8; }
    else if (diff === 12) { grade = '对照'; bonus = 5; }
    else if (diff === 8 || diff === 16) { grade = '三方'; bonus = 3; }
    else if (diff === 6 || diff === 18) { grade = '四正'; bonus = 1; }
  }

  const gradeText: Record<TaiyangGrade, string> = {
    本宫到方: '太阳到坐山（本宫到方为最），诸事大利，可制百煞',
    对照: '太阳对照向山（对照次之），制煞有力',
    三方: '太阳三方拱照（又次之），可借光辅照',
    四正: '太阳四正到位（亦可用），略有辅益',
    无关: '太阳未照坐山三方四正，此日不借太阳制煞',
  };
  const analysis = `${solarTerm}节气太阳到${sunMountain}山，坐${sitting}山：${gradeText[grade]}`;

  return { solarLongitude, solarTerm, sunMountain, grade, bonus, analysis };
}
