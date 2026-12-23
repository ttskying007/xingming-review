/**
 * B2399：渊海子平《论母》@18119 3 判（非运域）
 *  - muJiaErFu 母嫁二夫：正印透干+克印五行干支计≥2（见多）→「见多，主母嫁二夫」
 *  - muCiShuChangShou 印长生姜淑寿长：印星五行四支见长生支 →「母慈淑寿长、益和子母」
 *  - muBuXianYinJue 印临绝墓不贤：印透+印星五行支只见绝墓（无长生禄旺）→「主母不贤或有残疾不睦」
 * 查重：B2381 yinJianCaiKeMu（印财同透克母语境）独立；B2397 论父偏财语境独立。
 * 诚实不装：「一戊失地母伤前夫」（例证干甲日戊字具体化，泛化为克印单现与判①近域）；「印临桃花沐浴外情」（桃花口径未定）；「临阳刃杀地」（刃/杀地口径未定）；运域句。
 */
export interface LunMuYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };
const JUEMU: Record<string, string> = { 木: '未', 火: '戌', 土: '戌', 金: '丑', 水: '辰' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };

export function assessYuanhaiLunMu(pillars: Array<{ gan: string; zhi: string }>): LunMuYHNote[] {
  const out: LunMuYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const shengWo: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  const yinWx = shengWo[dayWx]; // 生我=印
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const yinGan = gans.find((g) => WX[g] === yinWx);
  const yinZhiCang = zhis.some((z) => ZHI_WX[z] === yinWx);
  if (!yinGan && !yinZhiCang) return out;
  const keYin: Record<string, string> = { 木: '土', 火: '水', 土: '木', 金: '火', 水: '土' };
  const keWx = keYin[yinWx];
  const keCount = gans.filter((g) => WX[g] === keWx).length + zhis.filter((z) => ZHI_WX[z] === keWx).length;
  if (yinGan && keCount >= 2) {
    out.push({ verse: '克印见多母嫁二夫', verdict: '克印之字见多，主母嫁二夫。', quote: '主母嫁二夫' });
  }
  const hasSheng = zhis.includes(SHENG[yinWx]);
  const hasJueMu = zhis.includes(JUEMU[yinWx]);
  if (hasSheng) {
    out.push({ verse: '印长生姜淑寿长', verdict: '印临长生，母慈淑寿长、益和子母。', quote: '母慈淑寿长' });
  } else if (hasJueMu) {
    out.push({ verse: '印临绝墓不贤', verdict: '印值绝墓，主母不贤或有残疾不睦。', quote: '主母不贤' });
  }
  return out;
}
