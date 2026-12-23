/**
 * B1750 三奇组合条件论（《三命通会》卷三 论三奇 L568-569）
 *
 * 古籍要点（L568-569）：
 *  - 三奇序列：天上三奇乙丙丁、地下三奇甲戊庚、人中三奇壬癸辛，「三干相连而无间」，
 *    「顺十干神」以顺布为贵（L569 诗：顺十干神乙丙丁神童及第播声名／甲戊庚兼得长生两府名／
 *    名仙多诞癸壬辛——注：癸壬辛为逆举，正序壬癸辛）。
 *  - 组合条件论（L569）：
 *    ①「三奇须是重逢贵，方是荣华福寿人」——三奇柱支带天乙贵人→勲业超羣/荣华福寿；
 *    ②「只有空奇无贵地，贫穷下贱被欺陵」——三奇无贵人支→空奇负向；
 *    ③「三奇太岁不带而月日时带者孤独」——年干不属三奇组而月日时干带→孤独注记；
 *    ④「带天月二徳者防灾不犯／带六仪者才智出类／带三合入局者国家柱石」——组合加成登记；
 *    ⑤「値元辰咸池冲破天罗地网者为无用」——负向条件登记。
 *
 * 诚实登记（不实装）：④⑤组合加成/负向冲破（涉多神联动评分，主干评分口径外）；
 * 「兼得长生两府名」长生联动登记；miaoxuan_geju B284 已有三奇拱贵（组合变体，重叠登记）。
 */

import { GAN_MAP } from "./shensha_calc.ts";

/** 三奇序列（顺布）：组名 → 干序 */
export const SANQI_SEQUENCES: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
  ["天上三奇", ["乙", "丙", "丁"]],
  ["地下三奇", ["甲", "戊", "庚"]],
  ["人中三奇", ["壬", "癸", "辛"]],
];

export interface SanqiResult {
  hit: boolean;
  /** 命中组名 */
  group: string;
  /** 三干齐全 */
  complete: boolean;
  /** 顺布（按年月日时序递进） */
  ordered: boolean;
  /** 三奇柱支是否带天乙贵人 */
  withTianyi: boolean;
  /** 年干不在组内（太岁不带）而月日时带 */
  sansTaishui: boolean;
  detail: string;
}

/**
 * 三奇判定：以日干起首组为准（或四柱干含全组三干）。
 */
export function assessSanqi(pillars: Array<{ gan: string; zhi: string }>): SanqiResult {
  if (pillars.length < 4) {
    return { hit: false, group: "", complete: false, ordered: false, withTianyi: false, sansTaishui: false, detail: "" };
  }
  const gans = pillars.map(p => p.gan);
  for (const [name, seq] of SANQI_SEQUENCES) {
    if (!seq.every(g => gans.includes(g))) continue;
    const ordered = seq.every((g, i) => {
      if (i === 0) return true;
      return gans.indexOf(g) > gans.indexOf(seq[i - 1]);
    });
    const qiZhis = pillars.filter(p => seq.includes(p.gan)).map(p => p.zhi);
    const withTianyi = qiZhis.some(z => (GAN_MAP.tianyi[gans[0]] ?? []).includes(z)) ||
      pillars.some(p => seq.includes(p.gan) && (GAN_MAP.tianyi[p.gan] ?? []).includes(p.zhi));
    const sansTaishui = !seq.includes(gans[0]);
    const parts: string[] = [];
    if (withTianyi) {
      parts.push(`${name}${seq.join("")}（三奇重逢贵，方是荣华福寿人，《三命通会》L569）`);
    } else {
      parts.push(`${name}${seq.join("")}（只有空奇无贵地，贫穷下贱被欺陵，《三命通会》L569）`);
    }
    if (sansTaishui) parts.push("太岁不带而月日时带者孤独（《三命通会》L569）");
    return {
      hit: true, group: name, complete: true, ordered, withTianyi, sansTaishui,
      detail: parts.join("；"),
    };
  }
  return { hit: false, group: "", complete: false, ordered: false, withTianyi: false, sansTaishui: false, detail: "" };
}
