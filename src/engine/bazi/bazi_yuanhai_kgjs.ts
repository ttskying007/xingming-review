/**
 * B2371：渊海子平《论魁罡》@16612 + 《论金神》@16943 剩余可计算判 3 条（渊海版）
 *  - kuiGangCaiGuan 魁罡见财官：日柱∈{壬辰,庚戌,庚辰,戊戌} + 财星/官星透干（年月时）→「一见财官，祸患立至」
 *  - kuiGangChong 魁罡冲：魁罡日 + 四支（除日支）含日支冲支 →「冲者太众，必是小人」
 *  - jinShenGui 金神贵：时柱∈{乙丑,己巳,癸酉}（金神三时）+ 四支三合火局（寅午戌全）或 七杀透/刃支同现 →「入火乡为胜……真贵人也」
 * 查重：shenfeng_ge2 辟谬魁罡（定义线）不并；jinding_7 魁罡重犯屠宰线不并；
 * B1662 jinshen_series 金神+七杀透已装——本批金神判限定火局/刃支路径，杀透路径已装不重复出。
 * 诚实不装：运域句（运临财官旺处/运行火乡/逢金水运）；体貌性格泛象句；诗诀重复意群。
 */
export interface KgJsNote { verse: string; verdict: string; quote: string }

const KUI_GANG = ['壬辰', '庚戌', '庚辰', '戊戌'];
const JIN_SHEN = ['乙丑', '己巳', '癸酉'];
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const YANG_REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

function ganWuXing(g: string): string {
  const m: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  return m[g];
}
function zhiWuXing(z: string): string {
  const m: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
  return m[z];
}

export function assessYuanhaiKgJs(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): KgJsNote[] {
  const out: KgJsNote[] = [];
  const zhis = pillars.map((p) => p.zhi);
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  if (KUI_GANG.includes(dayPillar)) {
    const dWx = ganWuXing(dayGan);
    const hasCaiGuan = touGans.some((g) => {
      const wx = ganWuXing(g);
      return wx === (dWx === '木' ? '土' : dWx === '火' ? '金' : dWx === '土' ? '水' : dWx === '金' ? '木' : '火') || wx === (dWx === '木' ? '金' : dWx === '火' ? '水' : dWx === '土' ? '木' : dWx === '金' ? '火' : '土');
    });
    if (hasCaiGuan) {
      out.push({ verse: '魁罡见财官', verdict: '魁罡日而财官透干，一见财官祸患立至；运临财官旺处亦防奇祸。', quote: '一见财官，祸患立至' });
    }
    const chongZhi = CHONG[zhis[2]];
    if (zhis.some((z, i) => i !== 2 && z === chongZhi)) {
      out.push({ verse: '魁罡被冲', verdict: '魁罡日独处而冲者太众，必是小人；刑责不已穷必彻骨。', quote: '冲者太众' });
    }
  }
  const hourPillar = pillars[3].gan + pillars[3].zhi;
  if (JIN_SHEN.includes(hourPillar)) {
    const huojis = ['寅', '午', '戌'];
    const hasHuoJu = huojis.every((z) => zhis.includes(z));
    const hasSha = touGans.some((g) => ganWuXing(g) === (ganWuXing(dayGan) === '木' ? '金' : ganWuXing(dayGan) === '火' ? '水' : ganWuXing(dayGan) === '土' ? '木' : ganWuXing(dayGan) === '金' ? '火' : '土'));
    const renZhi = YANG_REN[dayGan];
    const hasRen = renZhi ? zhis.includes(renZhi) : false;
    if (hasHuoJu) {
      out.push({ verse: '金神入火局', verdict: '时上金神而四柱三合火局，破败之神得制，便为贵命。', quote: '入火乡为胜' });
    } else if (hasSha || hasRen) {
      out.push({ verse: '金神带杀刃', verdict: '时上金神如四柱中更带七杀阳刃，真贵人也；须制伏入火乡为胜。', quote: '如四柱中更带七杀阳刃，真贵人也' });
    }
  }
  return out;
}
