/**
 * B2393：渊海子平《论魁罡》@16612 2 判（非运域）
 *  - kuiGangJianCaiGuan 魁罡见财官：日柱∈{壬辰,庚戌,戊戌,庚辰}+官/财星透年月时干→「一见财官，祸患立至」
 *  - kuiGangZhong 魁罡重见：魁罡日+其余三支又见辰/戌→「日位加临者众，必是福」吉判
 * 查重：B2373 日贵/日德 4 判（日德忌官财对象为日德格语境；本判对象为魁罡四日，语证独立）。运行身旺/运至魁罡=运域不装。
 * 诚实不装：性格句（聪明文章振发临事有断惟是好杀）；「身旺」条件（无身旺口径，历批不装）；运域句（运行身旺发福百端/运至魁罡其死必矣）。
 */
export interface KuiGangNote { verse: string; verdict: string; quote: string }

const KUI: Record<string, string[]> = {
  壬辰: ['壬', '癸'], 庚戌: ['庚', '辛'], 戊戌: ['戊', '己'], 庚辰: ['庚', '辛'],
};
const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

function isGuanCai(dayGan: string, other: string): boolean {
  const dw = WX[dayGan], ow = WX[other];
  const keWo = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[dw];
  const woKe = ({ 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' } as Record<string, string>)[dw];
  return ow === keWo || ow === woKe;
}

export function assessYuanhaiKuiGang(pillars: Array<{ gan: string; zhi: string }>): KuiGangNote[] {
  const out: KuiGangNote[] = [];
  const day = pillars[2].gan + pillars[2].zhi;
  if (!KUI[day]) return out;
  const tou = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  if (tou.some((g) => isGuanCai(pillars[2].gan, g))) {
    out.push({ verse: '魁罡见财官', verdict: '魁罡格一见财官，祸患立至。', quote: '祸患立至' });
  }
  const zhis = [pillars[0].zhi, pillars[1].zhi, pillars[3].zhi];
  if (zhis.some((z) => z === '辰' || z === '戌')) {
    out.push({ verse: '魁罡重见', verdict: '魁罡日位加临者众，必是福。', quote: '日位加临' });
  }
  return out;
}
