/**
 * B1748 驿马逐干乘变体+干支合马（《三命通会》卷三 论驿马 L527-533）
 *
 * 古籍结构：年支三合组定马位，「五阳干/五阴干乘之」分变体断语：
 *  寅午戌马在申（五阳干，L527）：甲申截路空日马／丙申大败马／戊申福星伏马／
 *    庚申逢天关马／壬申大败马【又名劣马，主平生奔走财帛歇灭】
 *  申子辰马在寅（五阳干，L528）：甲寅正禄文星马／丙寅福星马／戊寅伏马／
 *    庚寅破禄马／壬寅截路马
 *  己酉丑马在亥（五阴干，L529）：乙亥天德马【又名劣马/绝马，马中支生干主汨没无成】／
 *    丁亥天乙马【马临官】／己亥旺禄马【长生马】／辛亥正禄马【病马】／癸亥大败马【临官马】
 *  亥卯未马在巳（五阴干，L530）：乙巳正禄马／丁巳旺气马／己巳九天禄库马／
 *    辛巳截路马【一云值贵人半吉】／癸巳天乙伏马
 *
 * 干支合马（L533）：「申子辰马在寅，甲寅见己亥合、丙寅见辛亥合，主官职崇重」
 *  ——四柱同现马位柱与马位六合支。
 *
 * 诚实登记（不实装）：
 *  - L526 驿马先天三合数推源=义理说明；
 *  - L531-532 十二驿马（欵叚/蹶蹄/折足/无粮/不出厩等十二名目及灾福消息）=长篇
 *    描述性体系，发应域登记；
 *  - L534 马头带劒（马上见庚辛或纳音见金主名振边疆）=纳音域登记；
 *  - L535-544 马骤天庭/九地马/天马贵神/一木系双马/御防/有驿有马/马克身/马财库/
 *    英灵贯马/南方离明马=格级或遁干域登记；
 *  - L545-548 驿马清浊/专旺空亡/倒食互换=岁运细详域登记。
 */

/** 年支三合组 → 马位 */
export const MA_BRANCH: Readonly<Record<string, string>> = {
  寅: "申", 午: "申", 戌: "申",
  申: "寅", 子: "寅", 辰: "寅",
  巳: "亥", 酉: "亥", 丑: "亥",
  亥: "巳", 卯: "巳", 未: "巳",
};

/** 逐干乘马变体表：马位 → 乘干 → 断语 */
export const MA_VARIANTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  申: {
    甲: "甲申截路空日马",
    丙: "丙申大败马",
    戊: "戊申福星伏马",
    庚: "庚申逢天关马",
    壬: "壬申大败马，又名劣马，主平生奔走财帛歇灭（《三命通会》L527）",
  },
  寅: {
    甲: "甲寅正禄文星马",
    丙: "丙寅福星马",
    戊: "戊寅伏马",
    庚: "庚寅破禄马",
    壬: "壬寅截路马",
  },
  亥: {
    乙: "乙亥天德马，又名劣马/绝马，马中支生干主汨没无成徒自聪明（《三命通会》L529）",
    丁: "丁亥天乙马，是马临官",
    己: "己亥旺禄马，是长生马",
    辛: "辛亥正禄马，又病马",
    癸: "癸亥大败马，又临官马",
  },
  巳: {
    乙: "乙巳正禄马",
    丁: "丁巳旺气马",
    己: "己巳九天禄库马",
    辛: "辛巳截路马，一云值贵人半吉",
    癸: "癸巳天乙伏马",
  },
};

/** 干支合马原例（L533）：马位寅 × 合支亥 */
export const GANZHI_HE_MA = { maZhi: "寅", heZhi: "亥", note: "干支合马，主官职崇重（《三命通会》L533）" };

export interface MaVariantHit {
  pillar: string;
  reading: string;
}

/**
 * 驿马变体判定：年支定马位，扫四柱「马位×乘干」组合。
 */
export function assessMaVariants(
  yearBranch: string,
  pillars: Array<{ gan: string; zhi: string }>,
): MaVariantHit[] {
  const maZhi = MA_BRANCH[yearBranch];
  if (!maZhi) return [];
  const table = MA_VARIANTS[maZhi];
  if (!table) return [];
  const hits: MaVariantHit[] = [];
  for (const p of pillars) {
    if (p.zhi !== maZhi) continue;
    const reading = table[p.gan];
    if (reading) hits.push({ pillar: `${p.gan}${p.zhi}`, reading });
  }
  return hits;
}

/**
 * 干支合马判定：年支申子辰（马在寅）且四柱含马位柱与亥支柱。
 */
export function assessGanzhiHeMa(
  yearBranch: string,
  pillars: Array<{ gan: string; zhi: string }>,
): string {
  const maZhi = MA_BRANCH[yearBranch] ?? "";
  if (maZhi !== GANZHI_HE_MA.maZhi) return "";
  const hasMa = pillars.some(p => p.zhi === maZhi);
  const hasHe = pillars.some(p => p.zhi === GANZHI_HE_MA.heZhi);
  return hasMa && hasHe ? GANZHI_HE_MA.note : "";
}
