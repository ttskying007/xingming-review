/**
 * B1752 太极贵变体：文星贵+天印贵（《三命通会》卷三 论太极贵 L586-587）
 *
 * ① 文星贵（L586）：「甲马乙蛇丙戊猴，酉台丁己亥辛求，庚逢戌狗壬逢虎，十位文星癸游」
 *    ——甲→午、乙→巳、丙→申、戊→申、丁→亥、己→亥、庚→戌、辛→酉（「酉台…辛求」辛居酉）、
 *    壬→寅、癸→卯（末句「癸游」通行本作「癸卯游」，OCR 脱字校正登记）。
 * ② 天印贵（L587）：「甲子在寅中，乙逢亥亦同，丁酉戊申位，丙戌己羊宫，
 *    庚辛马蛇足，癸卯与壬龙」——年干×柱支：甲→寅、乙→亥、丙→戌、丁→酉、戊→申、
 *    己→未（羊宫）、庚→午、辛→巳（蛇足）、壬→辰（龙）、癸→卯。荣达受皇封。
 *
 * 诚实登记（不实装/重叠登记）：
 *  - 太极本义（L583）=GAN_MAP.taiji 在库；文昌贵（L584）=GAN_MAP.wenchang 在库（B571）；
 *  - 文誉贵（L585「甲子人见壬戌丙寅禄前禄后」）=规则残缺仅例证，义理域登记不臆造；
 *  - 「魁星科名附」（L588 学堂词馆节首注）=随学堂词馆域另批。
 */

/** 文星贵表：日干 → 文星支 */
export const WENXING_GUI: Readonly<Record<string, string>> = {
  甲: "午", 乙: "巳", 丙: "申", 戊: "申", 丁: "亥",
  己: "亥", 庚: "戌", 辛: "酉", 壬: "寅", 癸: "卯",
};

/** 天印贵表：年干 → 天印支 */
export const TIANYIN_GUI: Readonly<Record<string, string>> = {
  甲: "寅", 乙: "亥", 丙: "戌", 丁: "酉", 戊: "申",
  己: "未", 庚: "午", 辛: "巳", 壬: "辰", 癸: "卯",
};

export interface WenGuiHit {
  wenxing: string;
  tianyin: string;
  detail: string;
}

/**
 * 文星贵+天印贵判定：文星取日干×柱支；天印取年干×柱支。
 */
export function assessWengui(
  dayStem: string,
  yearStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): WenGuiHit {
  const empty: WenGuiHit = { wenxing: "", tianyin: "", detail: "" };
  if (pillars.length < 4) return empty;
  const allZhis = pillars.map(p => p.zhi);
  const notes: string[] = [];

  const wx = WENXING_GUI[dayStem] ?? "";
  if (wx && allZhis.includes(wx)) {
    notes.push(`文星贵（${dayStem}日见${wx}，主公卿名誉，《三命通会》L586）`);
  }
  const ty = TIANYIN_GUI[yearStem] ?? "";
  if (ty && allZhis.includes(ty)) {
    notes.push(`天印贵（${yearStem}年见${ty}，荣达受皇封，《三命通会》L587）`);
  }
  return { wenxing: wx, tianyin: ty, detail: notes.join("；") };
}
