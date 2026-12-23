/**
 * B2375：渊海子平《论官杀混杂要制伏》@12235 2 判
 *  - guanChun 官星纯一：官星透干+官禄支现四支+七杀不透干→「官星要纯，纯一儘好」
 *  - guanShaHunZa 官杀混杂：官星透干+（七杀透干或杀禄支现）→「混杂为杀，以伤其身」
 * 查重：女命混杂（female_analysis）/将明捷径（jiangming）/洛义③（luoyi_2）各域线不并；本批为渊海通用主判。
 * 诚实不装：制伏运域句（要行火乡制伏则发福——B2323 论七杀制伏线已覆盖运域口径）。
 */
export interface HunZaNote { verse: string; verdict: string; quote: string }

const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

function wx(g: string): string {
  const m: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  return m[g];
}
// 克我者为官杀：金克木→木之官杀为金；火克金；水克火；土克水；木克土
function guanShaWx(dWx: string): string {
  const m: Record<string, string> = { 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' };
  return m[dWx];
}
function isYang(g: string): boolean { return '甲丙戊庚壬'.includes(g); }

export function assessYuanhaiHunZa(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): HunZaNote[] {
  const out: HunZaNote[] = [];
  const dWx = wx(dayGan), dYang = isYang(dayGan);
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const gsWx = guanShaWx(dWx);
  // 官/杀干由日干固定推导（克我者：异阴阳=官，同阴阳=杀）
  const gsGans = '甲乙丙丁戊己庚辛壬癸'.split('').filter((g) => wx(g) === gsWx);
  const guanGan = gsGans.find((g) => isYang(g) !== dYang) || null;
  const shaGan = gsGans.find((g) => isYang(g) === dYang) || null;
  const guanTou = guanGan ? touGans.includes(guanGan) : false;
  const shaTou = shaGan ? touGans.includes(shaGan) : false;
  const zhis = pillars.map((p) => p.zhi);
  if (!guanTou) return out;
  const shaLu = shaGan ? LU[shaGan] : null;
  const shaLuPresent = shaLu ? zhis.includes(shaLu) : false;
  // 官杀混杂：七杀透干，或（七杀不透而杀禄支现）
  if (shaTou || shaLuPresent) {
    out.push({ verse: '官杀混杂', verdict: '官星要纯不要杂；官杀并见则混杂为杀，以伤其身。', quote: '则混杂为杀，以伤其身' });
    return out;
  }
  // 官星纯一：官禄支现且杀不透
  const guanLu = guanGan ? LU[guanGan] : null;
  if (guanLu && zhis.includes(guanLu)) {
    out.push({ verse: '官星纯一', verdict: '官星要纯，不要杂；官星纯一儘好，虽多儘不妨。', quote: '官星要纯，不要杂' });
  }
  return out;
}
