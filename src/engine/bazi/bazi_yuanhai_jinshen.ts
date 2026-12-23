/**
 * B2395：渊海子平《论金神》@16943 2 判（非运域，B1662 金神+杀增量）
 *  - jinShenShaRen 金神杀刃真贵人：时柱∈{乙丑,己巳,癸酉}（金神三时）+七杀透年月干+日主五阳刃支现（禄前一支）→「四柱中更带七杀阳刃，真贵人也」
 *  - jinShenHuoJu 金神火局贵命：时金神+四支成火局全（寅午戌或巳午未）→「四柱有火局，便为贵命」
 * 查重：B1662 神峰通考金神带杀（无刃分支/无火局分支，本批独立增量）。
 * 诚实不装：威猛玄论段（狠暴如虎动/群兽慑/刚断明敏倔强）；运域句（运行火乡/惧水乡/火木运中/若逢水运贫而疾）；「遇水相生立困穷」运偏。
 */
export interface JinShenYHNote { verse: string; verdict: string; quote: string }

const JINSHEN_SHI = ['乙丑', '己巳', '癸酉'];
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const HUOJU: Array<[string, string, string]> = [['寅', '午', '戌'], ['巳', '午', '未']];

export function assessYuanhaiJinShen(pillars: Array<{ gan: string; zhi: string }>): JinShenYHNote[] {
  const out: JinShenYHNote[] = [];
  const shi = pillars[3].gan + pillars[3].zhi;
  if (!JINSHEN_SHI.includes(shi)) return out;
  const dayGan = pillars[2].gan;
  const tou = [pillars[0].gan, pillars[1].gan];
  const keWo = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[WX[dayGan]];
  const hasSha = tou.some((g) => WX[g] === keWo && '甲乙丙丁戊己庚辛壬癸'.indexOf(g) % 2 === '甲乙丙丁戊己庚辛壬癸'.indexOf(dayGan) % 2);
  const zhis = pillars.map((p) => p.zhi);
  if (hasSha && REN[dayGan] && zhis.includes(REN[dayGan])) {
    out.push({ verse: '金神杀刃真贵人', verdict: '金神四柱中更带七杀阳刃，真贵人也。', quote: '更带七杀' });
  }
  const huo = HUOJU.some(([a, b, c]) => zhis.includes(a) && zhis.includes(b) && zhis.includes(c));
  if (huo) {
    out.push({ verse: '金神火局贵命', verdict: '金神四柱有火局，便为贵命。', quote: '四柱有火局' });
  }
  return out;
}
