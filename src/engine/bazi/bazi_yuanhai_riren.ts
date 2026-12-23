/**
 * B2369：渊海子平《论日刃》@15509 + 《论阳刃》@14573 怕冲阳刃 2 判（渊海版）
 *  - riRen 日刃三柱：日柱=戊午/丙午/壬子 →「日刃与阳刃同……不喜刑冲破害，不喜会合；要行官乡，便为贵命」
 *  - chongRenCai 怕冲阳刃：日干取刃支（甲卯/丙午/戊午/庚酉/壬子，阴干无刃）且四支含刃支又含其冲支（子午/卯酉）→「四柱中不要入财乡，怕冲阳刃」
 * 查重：B1987 明通赋三刃格（日/月/时支羊刃+官煞透）为官煞制化线，与本批冲刃凶线不重复；
 * B1851 阳刃总论（三命通会）攒凶聚煞以「刃冲年支」近似，本批以日干刃支对四支全查，口径不同不并。
 * 诚实不装：运域句（戊日忌行子正财运等十干财运方向表——依赖大运）；体貌句（眼大鬚长）；命例（葛参政）。
 */
export interface RiRenNote { verse: string; verdict: string; quote: string }

const RI_REN: Record<string, string> = { 戊: '午', 丙: '午', 壬: '子' };
const REN_ZHI: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯' };

export function assessYuanhaiRiRen(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): RiRenNote[] {
  const out: RiRenNote[] = [];
  const zhis = pillars.map((p) => p.zhi);
  const rz = RI_REN[dayGan];
  if (rz && zhis[2] === rz) {
    const chongZhi = CHONG[rz];
    const hasChong = zhis.some((z, i) => i !== 2 && z === chongZhi);
    out.push({
      verse: '日刃成立',
      verdict: hasChong
        ? '日刃坐支而四柱见冲刃之支，刑冲破害会合皆忌，必主奇祸；须先审察救神。'
        : '日刃与阳刃同法，其人性刚果毅；不喜刑冲破害会合，要行官乡便为贵命。',
      quote: '日刃与阳刃同',
    });
  }
  const ren = REN_ZHI[dayGan];
  if (ren) {
    const chongZhi = CHONG[ren];
    const hasRen = zhis.includes(ren);
    const hasChong = zhis.includes(chongZhi);
    if (hasRen && hasChong) {
      out.push({
        verse: '怕冲阳刃',
        verdict: `日主${dayGan}刃在${ren}，四柱${ren}${chongZhi}对冲相并，忌入财乡怕冲阳刃；逢之为灾，去之为福。`,
        quote: '四柱中不要入财乡，怕冲阳刃',
      });
    }
  }
  return out;
}
