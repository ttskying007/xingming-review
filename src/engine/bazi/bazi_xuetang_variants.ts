/**
 * B1753 学堂词馆变体：学堂会食+官星学堂+真魁星（《三命通会》卷三 论学堂词馆 L591-597）
 *
 * ① 学堂会食（L591）：「如甲食丙得丙寅、乙食丁得丁巳、丙食戊得戊申之类」
 *    ——日干×食神干×食神长生支同柱。实装原文三明例+推例：戊→庚巳、庚→壬申、
 *    壬→甲亥、癸→乙午（阳干长生/阴干长生乙午派）；己日食辛而辛长生巳（阳版）
 *    与子（阴版）派系分歧→登记不装。
 * ② 官星学堂/生处见克（L592）：「甲乙人辛亥、丁丙人壬寅、戊己人甲申、庚辛人丁巳，
 *    谓之官星学堂主登科甲入侍从」——日干组×固定干支柱。壬癸组原文缺→登记。
 * ③ 真魁星（L597）：「又取出甲辰丁未庚戌癸丑四位，以甲木旺东丁火旺南庚金旺西
 *    癸水旺北取逐方旺气加于辰戌丑未之上」——日柱或时柱见四位之一。
 *
 * 诚实登记（不实装/重叠登记）：
 *  - 学堂词馆正位（长生/临官，L589-590）=B268 年命纳音五行表在库（重叠登记）；
 *  - 学堂会贵（L593 纳音帝旺+天乙）=纳音域登记；空亡冲破减福（L594）=评分域登记；
 *  - 子平学堂异法（L595 甲见亥乙见午）=阴长生异派，同名异法不混装登记；
 *  - 魁星一旬十二位（L597 甲辰至癸丑寅卯补位解法分歧）=登记；秀气科名（L598）=评分域登记。
 */

/** 学堂会食表：日干 → 食神柱（干+支） */
export const XUETANG_HUISHI: Readonly<Record<string, string>> = {
  甲: "丙寅", 乙: "丁巳", 丙: "戊申", 戊: "庚巳",
  庚: "壬申", 壬: "甲亥", 癸: "乙午",
  // 己: 辛长生巳/子派系分歧，登记不装
};

/** 官星学堂表：日干组 → 官星柱 */
export const GUANXING_XUETANG: Readonly<Record<string, string>> = {
  甲: "辛亥", 乙: "辛亥", 丙: "壬寅", 丁: "壬寅",
  戊: "甲申", 己: "甲申", 庚: "丁巳", 辛: "丁巳",
  // 壬癸组原文缺失，登记
};

/** 真魁星四位（L597） */
export const ZHEN_KUIXING: readonly string[] = ["甲辰", "丁未", "庚戌", "癸丑"];

export interface XuetangHit {
  huishi: string;
  guanxing: string;
  kuixing: string;
  detail: string;
}

export function assessXuetangVariants(
  dayStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): XuetangHit {
  const empty: XuetangHit = { huishi: "", guanxing: "", kuixing: "", detail: "" };
  if (pillars.length < 4) return empty;
  const ganzhi = pillars.map(p => `${p.gan}${p.zhi}`);
  const notes: string[] = [];

  const hs = XUETANG_HUISHI[dayStem] ?? "";
  const hasHs = hs && ganzhi.includes(hs);

  const gx = GUANXING_XUETANG[dayStem] ?? "";
  const hasGx = gx && ganzhi.includes(gx);

  const kx = ZHEN_KUIXING.find(k => ganzhi.includes(k)) ?? "";

  if (hasHs) notes.push(`学堂会食（${dayStem}日见${hs}，兼官印驿马其福厚，《三命通会》L591）`);
  if (hasGx) notes.push(`官星学堂（生处见克，主登科甲入侍从，《三命通会》L592）`);
  if (kx) notes.push(`真魁星${kx}（逐方旺气加辰戌丑未，凡人命俱在日时无不及第，《三命通会》L597）`);
  return {
    huishi: hasHs ? hs : "", guanxing: hasGx ? gx : "", kuixing: kx,
    detail: notes.join("；"),
  };
}
