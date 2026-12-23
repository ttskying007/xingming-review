/**
 * B3923 — 皇极「时令修正」的**单一真源**。
 *
 * 由来：`huangji_engine.ts` 与 `huangji_dayun.ts` 各自写过一份同名的 `calcSeasonalModifier`，
 * B3865 只修了 dayun 那份（月份越界 ⇒ 季节恒土 ⇒ 可能 +8），engine 那份一直带着旧 bug，
 * 直到 B3922 才被普查发现。**两份同名函数 = 同一条不变量修一处、漏一处。**
 *
 * 现在两份都改为 import 本模块；任何改动只在这里发生一次。
 */
import { SHENG, KE } from './huangji_utils';

/** 月支（1-12）→ 当令五行 */
const SEASON_ELEMENT_BY_MONTH: Record<number, string> = {
  1: '水', 2: '水', 3: '木', 4: '木', 5: '土', 6: '火',
  7: '火', 8: '土', 9: '金', 10: '金', 11: '土', 12: '水',
};

/**
 * 计算时令修正（卦气与月令关系）
 *
 * 月份越界（0/13/NaN）⇒ **返回 0**（不作时令修正）。
 * 旧写法 `seasonMap[month] || '土'` 会让越界输入的季节恒为「土」，
 * 若卦气也是土 ⇒ 判「同气」+8 —— 越界输入反而拿最高分（B3865）。
 */
export function calcSeasonalModifier(guaElement: string, month: number): number {
  const seasonElement = SEASON_ELEMENT_BY_MONTH[month];
  if (!seasonElement) return 0;
  if (guaElement === seasonElement) return 8;
  if (SHENG[seasonElement] === guaElement) return 4;
  if (KE[seasonElement] === guaElement) return -4;
  if (KE[guaElement] === seasonElement) return -2;
  return 0;
}

/** 供测试/自证：月支 → 当令五行（越界返回 undefined） */
export function seasonElementForMonth(month: number): string | undefined {
  return SEASON_ELEMENT_BY_MONTH[month];
}
