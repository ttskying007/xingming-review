/**
 * B2329 渊海子平·论性情（yuanhai_ziping.txt @3486 起《论　　性　　情》专论）
 * 3 判（日主五行主德 × 得令多寡）：zhongHe 中和主德 / taiGuo 太过 / buJi 不及。
 * 口径：帮身 cnt=比肩+劫财+正印+偏印（全盘干+支藏，排除日主本身，同 B2323 论七杀口径）；
 *   cnt≥5 太过；≤1 不及；2~4 中和主德。「日干弱退缩怕羞/强妄诞自傲」并入注记。
 * 与 B1959 憎爱赋性情篇（三命通会语源）无重复。
 * 诚实不装：体貌玄断段（人物清秀/印堂窄/坐则摇膝等形貌细节）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface XqNote { key: string; verse: string; quote: string; verdict: string }

const WX_OF: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHU: Record<string, { quote: string; verse: string; zhong: string; tai: string; bu: string }> = {
  木: { quote: '木曰曲直，味酸，主仁', verse: '木曰曲直主仁', zhong: '木主仁：惻隐之心、慈祥愷悌、恬静清高（木盛多仁）', tai: '木太过则折，执物性偏', bu: '木不及少仁、心生妒意' },
  火: { quote: '火曰炎上，味苦，主礼', verse: '火曰炎上主礼', zhong: '火主礼：辞让之心、恭敬威仪、质重淳朴', tai: '火太过则足恭聪明、性燥鬚赤', bu: '火不及则黄瘦、尖巧妒毒、有始无终' },
  金: { quote: '金曰从革，味辛辣也，主义', verse: '金曰从革主义', zhong: '金主义：羞恶之心、仗义疏财、刚毅有决', tai: '金太过则自无仁心、好斗贪欲', bu: '金不及则多三思、少果决慳吝' },
  水: { quote: '水曰润下，味咸，主智', verse: '水曰润下主智', zhong: '水主智：是非之心、志足多谋、文学聪明', tai: '水太过则孤介硬吝、沉毒狠戾', bu: '水不及则胆小无谋、人物瘦小' },
  土: { quote: '土曰稼穡勾陈，味甘，主信', verse: '土曰稼穡主信', zhong: '土主信：诚实敦厚、言行相顾、度量宽厚', tai: '土太过则愚朴、古执如痴', bu: '土不及则朴实执拗、声重浊' },
};

export function assessLunXingQing(pillars: JieCaiPillar[], dayGan: string): XqNote[] {
  const out: XqNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan || !WX_OF[dayGan]) return out;
  const wx = WX_OF[dayGan];
  const names = ['比肩', '劫财', '正印', '偏印'];
  const god = (g: string) => getTenGod(dayGan, g);
  let cnt = 0;
  for (let pi = 0; pi < pillars.length; pi++) {
    const p = pillars[pi];
    if (pi === 2) {
      // 日柱：干为日主本身不计，支藏干仍计（同 B2323 论七杀口径）
      for (const g of ZHI_CANG_GAN[p.zhi] || []) {
        if (g === dayGan) { if (names.includes('比肩')) cnt++; }
        else if (names.includes(god(g) || '')) cnt++;
      }
      continue;
    }
    if (p.gan && p.gan === dayGan) { if (names.includes('比肩')) cnt++; }
    else if (p.gan && names.includes(god(p.gan) || '')) cnt++;
    for (const g of ZHI_CANG_GAN[p.zhi] || []) {
      if (g === dayGan) { if (names.includes('比肩')) cnt++; }
      else if (names.includes(god(g) || '')) cnt++;
    }
  }
  const z = ZHU[wx];
  const push = (key: string, extra: string) => out.push({ key, verse: z.verse, quote: z.quote, verdict: extra });
  if (cnt >= 5) push('taiGuo', z.tai + '；日干强则妄诞，执一自傲（帮身 ' + cnt + '）');
  else if (cnt <= 1) push('buJi', z.bu + '；日干弱则退缩怕羞（帮身 ' + cnt + '）');
  else push('zhongHe', z.zhong + '（帮身 ' + cnt + '，轻重以原文「自以轻重言之」为准）');
  return out;
}
