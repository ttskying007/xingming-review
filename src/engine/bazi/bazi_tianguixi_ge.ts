/**
 * B1749 天乙贵人细分格：干夹贵神+夹贵逢六合（《三命通会》卷三 论天乙贵人 L559-560）
 *
 * ① 干夹贵神（L559）：「甲戊庚人得丑未日时上却带甲戊庚一字主显异」
 *    ——日干为甲/戊/庚（贵人在丑未），日柱或时柱天干再带甲/戊/庚一字。
 * ② 夹贵逢六合（L560）：「壬癸人见辰而得癸酉合、丙丁人见戌而得丁卯合，
 *    取前后各有天乙贵，更禄马临身主大富贵」
 *    ——日干壬/癸：柱见辰支且见癸酉柱（辰酉合）；日干丙/丁：柱见戌支且见丁卯柱（卯戌合）。
 *
 * 诚实登记（不实装）：
 *  - L552-557 天乙本义/阎东叟五行喜忌/八字金书/林开贵合/三命提要贵神六合上=主干
 *    天乙贵人 j001 在库（重叠登记）；贵合贵食（L556）=六十甲子逐柱吉凶表域登记；
 *  - L558 天乙扶身（宝鉴夹拥太岁）=夹拥结构涉岁干遁贵排布，登记；
 *  - L561 活禄贵人（转干支兼生时胎月）=登记；
 *  - L562 福星贵人/壬骑龙背=例证描述登记；L563 贵人拥马=登记；
 *  - L564 干将支帅/正天乙/两天乙合=主干贵人计数重叠，登记；
 *  - L565-566 天乙遇生旺死绝性情/与劫煞官符建禄并=与主干 shensha 性情体系重叠，登记。
 */

/** 天乙贵人细分格判定 */
export interface TianguixiHit {
  ge: string;
  detail: string;
}

export function assessTianguixi(
  dayStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): TianguixiHit[] {
  if (pillars.length < 4) return [];
  const hits: TianguixiHit[] = [];
  const dayHour = [pillars[2], pillars[3]];

  // ① 干夹贵神：甲戊庚人，日/时柱干再带甲戊庚一字
  if (dayStem === "甲" || dayStem === "戊" || dayStem === "庚") {
    const extra = dayHour.find(p => p.gan === "甲" || p.gan === "戊" || p.gan === "庚");
    if (extra) {
      hits.push({
        ge: "干夹贵神",
        detail: `${dayStem}日得${extra.gan}${extra.zhi}日时带${extra.gan}字（干夹贵神，主显异，《三命通会》L559）`,
      });
    }
  }

  // ② 夹贵逢六合
  const allZhi = pillars.map(p => p.zhi);
  if (dayStem === "壬" || dayStem === "癸") {
    if (allZhi.includes("辰") && pillars.some(p => p.gan === "癸" && p.zhi === "酉")) {
      hits.push({
        ge: "夹贵逢六合",
        detail: "见辰得癸酉合（夹贵逢六合，取前后各有天乙贵主大富贵，《三命通会》L560）",
      });
    }
  }
  if (dayStem === "丙" || dayStem === "丁") {
    if (allZhi.includes("戌") && pillars.some(p => p.gan === "丁" && p.zhi === "卯")) {
      hits.push({
        ge: "夹贵逢六合",
        detail: "见戌得丁卯合（夹贵逢六合，取前后各有天乙贵主大富贵，《三命通会》L560）",
      });
    }
  }
  return hits;
}
