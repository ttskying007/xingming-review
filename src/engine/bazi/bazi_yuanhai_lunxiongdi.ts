/**
 * B2401：渊海子平《论兄弟姐妹》@18257 4 判（非运域）
 *  - jianGengKeXiong 见杀剋兄：七杀透干+比劫存在（干或支藏）→「见庚则剋兄」（甲例庚=七杀）
 *  - jianXinShangDi 见官伤弟：正官透干+比劫存在 →「见辛则伤弟」（甲例辛=正官）
 *  - biJieDuoCai 比劫多夺财：比劫五行干支计≥3 →「兄弟姊妹夺财不和，争斗是非」
 *  - yueLuXiongWang 月禄兄旺弟衰：月支=日干禄支 →「甲木寅月，乙木受制，主兄旺弟衰」
 * 查重：B2381 bijianKefu（偏财现+比劫透+无官杀→克父语境）独立；B2325 论劫财域（劫财专篇）独立；B2399 论母印语境独立。
 * 诚实不装：己合甲兄姊不正/见庚弟妹不正（合化归属例证干具体化）；杀多乙得局兄不若弟（杀多口径未定+三合局泛化复杂）；休旺死绝总括句。
 */
export interface LunXiongDiYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '子', 癸: '亥' };

export function assessYuanhaiLunXiongDi(pillars: Array<{ gan: string; zhi: string }>): LunXiongDiYHNote[] {
  const out: LunXiongDiYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const sameYin = GANS.indexOf(dayGan) % 2;
  const gans = pillars.filter((_, i) => i !== 2).map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const biWx = dayWx;
  const biGan = gans.find((g) => WX[g] === biWx);
  const biZhi = zhis.some((z) => ZHI_WX[z] === biWx);
  if (biGan || biZhi) {
    const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
    const shaWx = keWo[biWx];
    const shaGan = gans.find((g) => WX[g] === shaWx && GANS.indexOf(g) % 2 === sameYin);
    const guanGan = gans.find((g) => WX[g] === shaWx && GANS.indexOf(g) % 2 !== sameYin);
    if (shaGan) out.push({ verse: '见杀剋兄', verdict: '见杀则剋兄。', quote: '则剋兄' });
    if (guanGan) out.push({ verse: '见官伤弟', verdict: '见官则伤弟。', quote: '则伤弟' });
  }
  const biCount = gans.filter((g) => WX[g] === biWx).length + zhis.filter((z) => ZHI_WX[z] === biWx).length;
  if (biCount >= 3) {
    out.push({ verse: '比劫多夺财', verdict: '比劫既多，兄弟姊妹夺财不和，争斗是非。', quote: '夺财不和' });
  }
  if (pillars[1].zhi === LU[dayGan]) {
    out.push({ verse: '月禄兄旺弟衰', verdict: '月临禄地，兄旺弟衰。', quote: '主兄旺弟衰' });
  }
  return out;
}
