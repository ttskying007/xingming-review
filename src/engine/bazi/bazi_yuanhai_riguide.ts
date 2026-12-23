/**
 * B2373：渊海子平《论日贵》@15865 + 《论日德》@16193 4 判（渊海版）
 *  - 日贵忌刑冲：日柱∈{丁酉,丁亥,癸巳,癸卯}+四支（除日支）含日支冲支→「刑冲太甚，贵人生怒」
 *  - 日贵忌空亡：日贵日+年支或时支落日柱旬空→「空亡大忌」
 *  - 日德忌官财：日柱∈{甲寅,戊辰,丙辰,庚辰,壬戌}+官/财星透年月时干→「恶官星，憎财旺，别寻他格」
 *  - 日德忌魁罡重见：日德日+年/月/时支又见辰或戌→「局中重见须还疾」
 * 查重：shenfeng_ge2 辟谬定义线不并；geju7 诚实不装登记由本批补齐（渊海版）。运域句/泛象句/诗诀不装。
 */
export interface RiGuiDeNote { verse: string; verdict: string; quote: string }

const RI_GUI = ['丁酉', '丁亥', '癸巳', '癸卯'];
const RI_DE = ['甲寅', '戊辰', '丙辰', '庚辰', '壬戌'];
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function xunKong(dayGan: string, dayZhi: string): [string, string] {
  const g = GANS.indexOf(dayGan), z = ZHIS.indexOf(dayZhi);
  const shou = ((z - g) % 12 + 12) % 12;
  return [ZHIS[(shou + 10) % 12], ZHIS[(shou + 11) % 12]];
}

export function assessYuanhaiRiGuiDe(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): RiGuiDeNote[] {
  const out: RiGuiDeNote[] = [];
  const zhis = pillars.map((p) => p.zhi);
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const luGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const dWx = ganWuXing(dayGan);
  const caiWx = dWx === '木' ? '土' : dWx === '火' ? '金' : dWx === '土' ? '水' : dWx === '金' ? '木' : '火';
  const guanWx = dWx === '木' ? '金' : dWx === '火' ? '水' : dWx === '土' ? '木' : dWx === '金' ? '火' : '土';
  if (RI_GUI.includes(dayPillar)) {
    const chongZhi = CHONG[zhis[2]];
    if (zhis.some((z, i) => i !== 2 && z === chongZhi)) {
      out.push({ verse: '日贵忌刑冲', verdict: '日贵格最怕刑冲破害；刑冲太甚，贵人生怒，反成其祸。', quote: '刑冲太甚，贵人生怒' });
    }
    const kong = xunKong(dayGan, zhis[2]);
    if (zhis[0] === kong[0] || zhis[0] === kong[1] || zhis[3] === kong[0] || zhis[3] === kong[1]) {
      out.push({ verse: '日贵忌空亡', verdict: '日贵格空亡大忌；贵神聚日而年时落旬空，崇贵减力。', quote: '空亡大忌带官冲' });
    }
  }
  if (RI_DE.includes(dayPillar)) {
    if (luGans.some((g) => { const w = ganWuXing(g); return w === caiWx || w === guanWx; })) {
      out.push({ verse: '日德忌官财', verdict: '日德恶官星憎财旺；若有财官加临，别寻他格，方能免非横之祸。', quote: '恶官星，憎财旺' });
    }
    if (zhis.some((z, i) => i !== 2 && (z === '辰' || z === '戌'))) {
      out.push({ verse: '日德忌魁罡重见', verdict: '日德而年月时支重见辰戌（魁罡临四墓），局中重见须还疾。', quote: '局中重见须还疾' });
    }
  }
  return out;
}

function ganWuXing(g: string): string {
  const m: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  return m[g];
}
