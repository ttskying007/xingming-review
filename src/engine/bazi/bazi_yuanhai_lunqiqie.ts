/**
 * B2403：渊海子平《论妻妾》@18443 6 判（非运域）
 *  - biJianKeQi 比劫透剋妻：比劫任一柱透干（非日柱）→「甲寅剋妻也，更主妻不正」
 *  - caiShuaiJiBuXian 财衰妻疾：正财透+财五行支无禄无长生 →「主妻有疾不贤，否则年高再嫁」
 *  - qiQieHeShun 财旺妻妾和顺：财透+财五行支见禄或长生 →「妻妾和顺，是得妻力」（与②互斥 else-if）
 *  - guanShaZhongJian 官杀重见招蛊：官杀干计≥2 →「妻招干蛊可畏」
 *  - pianCaiDeWei 偏财得位妾胜妻：偏财透+正财不透 →「妾胜于妻」
 *  - caiDuoShenRuo 财多身弱：财干支计≥3+比劫干支计0 →「财多身弱，妻反胜夫」
 * 查重：B2383 比劫局伤妻（三合局全+财透）独立、日坐财官（日支藏财官）不重装；B2381 比劫克父/印见财克母独立；B2397 论父偏财（父语境）独立。
 * 诚实不装：见癸妾不正（合化归属例证干具体化）；见己土丑未主自安（例证干）；财临沐浴桃花私通（桃花口径未定，B2399 已登记同因）；孤鸾/阴错阳差（@20728 专段留后续批）；财官并美怕妻（泛象复合）。
 */
export interface LunQiQieYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
const LU: Record<string, string> = { 木: '寅', 火: '巳', 土: '巳', 金: '申', 水: '亥' };
const SHENG: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };

export function assessYuanhaiLunQiQie(pillars: Array<{ gan: string; zhi: string }>): LunQiQieYHNote[] {
  const out: LunQiQieYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const sameYin = GANS.indexOf(dayGan) % 2;
  const gans = pillars.filter((_, i) => i !== 2).map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const woKe: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const caiWx = woKe[dayWx];
  const biWx = dayWx;
  const biGan = gans.find((g) => WX[g] === biWx);
  if (biGan) out.push({ verse: '比劫透剋妻', verdict: '比劫透干，剋妻也，更主妻不正。', quote: '剋妻也' });
  const zhengCaiGan = gans.find((g) => WX[g] === caiWx && GANS.indexOf(g) % 2 !== sameYin);
  const pianCaiGan = gans.find((g) => WX[g] === caiWx && GANS.indexOf(g) % 2 === sameYin);
  const hasCaiTou = !!(zhengCaiGan || pianCaiGan);
  const caiLuZhi = zhis.includes(LU[caiWx]);
  const caiShengZhi = zhis.includes(SHENG[caiWx]);
  if (hasCaiTou && !(caiLuZhi || caiShengZhi)) {
    out.push({ verse: '财衰妻疾', verdict: '财衰败墓绝，主妻有疾不贤，否则年高再嫁。', quote: '主妻有疾不贤' });
  } else if (hasCaiTou && (caiLuZhi || caiShengZhi)) {
    out.push({ verse: '财旺妻妾和顺', verdict: '财命有气，妻妾和顺，是得妻力。', quote: '妻妾和顺' });
  }
  const keWo2: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  const guanWx = keWo2[dayWx];
  const gsCount = gans.filter((g) => WX[g] === guanWx).length;
  if (gsCount >= 2) out.push({ verse: '官杀重见招蛊', verdict: '官杀重见，妻招干蛊可畏。', quote: '妻招干蛊' });
  if (pianCaiGan && !zhengCaiGan) out.push({ verse: '偏财得位妾胜妻', verdict: '偏财得位，妾胜于妻。', quote: '妾胜于妻' });
  const caiCount = gans.filter((g) => WX[g] === caiWx).length + zhis.filter((z) => ZHI_WX[z] === caiWx).length;
  const biCount = gans.filter((g) => WX[g] === biWx).length + zhis.filter((z) => ZHI_WX[z] === biWx).length;
  if (caiCount >= 3 && biCount === 0) out.push({ verse: '财多身弱', verdict: '财多身弱，妻反胜夫。', quote: '妻反胜夫' });
  return out;
}
