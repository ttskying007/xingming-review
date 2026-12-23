/**
 * B2397：渊海子平《论父》@17949 2 判（非运域，B2381 六亲总篇比劫克父增量）
 *  - fuShuaiJiKao 父星衰绝疾少靠：偏财透干+偏财五行四支无禄无长生（只临衰绝）→「如甲旺戊衰，亦主有疾少靠」
 *  - fuShengWang 父临生旺享福：偏财透干+偏财五行四支见禄或长生支 →「更得丙丁生助，享父之福无穷」
 * 查重：B2381 bijianKefu（偏财现+比劫透+无官杀→克父）为比劫语境，本批为偏财自身旺衰语境，独立。
 * 诚实不装：临杀地父死他乡（杀地口径未定）；居衰败受制墓绝父平常（与判①同域异语证，取一）；木局全/冲刑细化；运域「以岁运见何字」。
 */
export interface LunFuYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const LU: Record<string, string> = { 木: '寅', 火: '巳', 土: '巳', 金: '申', 水: '亥' };
const SHENG: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };

export function assessYuanhaiLunFu(pillars: Array<{ gan: string; zhi: string }>): LunFuYHNote[] {
  const out: LunFuYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const keWo: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const caiWx = keWo[dayWx]; // 我克=财
  const tongYinGan = '甲乙丙丁戊己庚辛壬癸';
  const pianCai = pillars.slice(0, 2).concat(pillars.slice(3)).map((p) => p.gan).find((g) => WX[g] === caiWx && tongYinGan.indexOf(g) % 2 === tongYinGan.indexOf(dayGan) % 2);
  if (!pianCai) return out;
  const zhis = pillars.map((p) => p.zhi);
  const hasLu = zhis.includes(LU[caiWx]);
  const hasSheng = zhis.includes(SHENG[caiWx]);
  if (!hasLu && !hasSheng) {
    out.push({ verse: '父星衰绝疾少靠', verdict: '偏财衰绝（甲旺戊衰），主有疾少靠。', quote: '主有疾少靠' });
  } else if (hasLu || hasSheng) {
    out.push({ verse: '父临生旺享福', verdict: '偏财临生旺贵人地，享父之福无穷。', quote: '享父之福' });
  }
  return out;
}
