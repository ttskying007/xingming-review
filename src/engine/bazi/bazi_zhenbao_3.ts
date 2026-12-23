/**
 * B2047 真宝赋批三（三命通会卷十二·真宝赋朝阳/鼠贵/遥巳/禄逢财印/金白水清段五判据）
 * 语证①@442085「朝阳带印资马宿青黄门柱无财印职居民牧歳运最嫌填实」
 * 语证②@442189「鼠贵带食资印曜薇垣藩省柱有官煞贫穷下贱运途不喜刑冲」
 * 语证③@442239「子丑遥合巳宫柱印财而为极寳歳运若无辅佐登卑秩而坐寒氊」
 * 语证④@442566「禄逢财印青年及第登科歳运刑冲官煞逢之不妙」
 * 语证⑤@442622「金水清沉被伤文章显达而夀筭难延」
 * 判据（定性注记不评总分）：
 * ①六阴朝阳——六阴日（乙丁己辛癸）+时柱庚子（朝阳格）+岁月透印 → 清朝达士定性；柱无财印 → 职居民牧减分警示（二分支）。
 * ②六乙鼠贵——乙日+丙子时（鼠贵格）+食神重见/印透 → 薇垣藩省吉定性；官煞透 → 贫穷下贱警示（二分支）。
 * ③子丑遥巳——乙日子时（子遥巳：子丑合遥巳中丙戊）+柱透财印 → 极贵定性；无财印 → 卑秩寒毡警示（二分支）。
 * ④禄逢财印——归禄格（日干禄支在柱）+财透+印透 → 青年及第定性。
 * ⑤金白水清被伤——巳酉丑/申子辰会局齐+天干丙丁戊己混克 → 文章显达而寿算难延警示。
 * 查重（2026-10-03）：六乙鼠贵/归禄已有 `bazi_guilu_ge.ts`（B 归禄格局域注明「六乙鼠贵 bazi_patterns 已有不重复实装」——本批为「带食资印/官煞二分支」真宝赋定性语境不同）；子遥巳已有 `bazi_liushi_rishiduan.ts` @2462（甲子时+日支子+庚辛申酉丑绊破域）——本批为乙日子时「柱印财二分支」语境不同；金白水清已有 `bazi_miaoxuan_geju.ts` @319（剑锋金段贵格域）——本批为「被伤寿短」警示语境不同；朝阳已有 `bazi_jiechi_qianlima.ts` 等域——本批「岁月印透/柱无财印二分支」语境不同。
 * 诚实不实装：①「六阴朝阳」通行六丁日辛丑时口径与原注未详核（按六阴日庚子时简化登记）②「歳运最嫌填实/运遇财印亦发」岁运细法③「吴岳尚书/谭论尚书/胡宗宪尚书」命例四柱逐柱推演④「三奇自旺自生」（正官正印正财长生域另批）⑤「火劫兼岁运不和反作贫穷」岁运字段⑥「调元赞化」格域。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao3Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao3Report { hits: Zhenbao3Hit[]; summary: string | null; }

const Q1 = '朝阳带印资马宿黄门柱无财印职居民牧歳运最嫌填实';
const Q2 = '鼠贵带食资印曜薇垣藩省柱有官煞贫穷下贱运途不喜刑冲';
const Q3 = '子丑遥合巳宫柱印财而为极寳歳运若无辅佐登卑秩而坐寒氊';
const Q4 = '禄逢财印青年及第登科歳运刑冲官煞逢之不妙';
const Q5 = '金水清沉被伤文章显达而夀筭难延';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao3(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao3Report {
  const empty: Zhenbao3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao3Hit[] = [];
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const has = (s: string) => count(s) > 0;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const guanSha = has('正官') || has('七煞');

  // ①六阴朝阳（简化口径：六阴日+时柱庚子；岁月印透+财→达士；柱无财印→居民牧警示）
  if (['乙', '丁', '己', '辛', '癸'].includes(dayGan) && pillars[3].gan === '庚' && pillars[3].zhi === '子') {
    if (hasYin && hasCai) {
      hits.push({ rank: '朝阳带印', verdict: '六阴朝阳（时柱庚子）+印绶财星岁月——清朝达士定性（青黄门之荣）', quote: Q1 });
    } else if (!hasCai && !hasYin) {
      hits.push({ rank: '朝阳无财印', verdict: '六阴朝阳柱无财印——职居民牧减分警示（歳运最嫌填实）', quote: Q1 });
    }
  }
  // ②六乙鼠贵（乙日丙子时+食神重见/印透→吉；官煞透→贫贱警示）
  if (dayGan === '乙' && pillars[3].gan === '丙' && pillars[3].zhi === '子') {
    const shiCnt = count('食神');
    if ((shiCnt >= 1 || hasYin) && !guanSha) {
      hits.push({ rank: '鼠贵带食印', verdict: '六乙鼠贵（丙子时）+食神重见/印绶——薇垣藩省吉定性（忌官煞冲刑）', quote: Q2 });
    } else if (guanSha) {
      hits.push({ rank: '鼠贵官煞', verdict: '六乙鼠贵柱有官煞——贫穷下贱警示（运途不喜刑冲）', quote: Q2 });
    }
  }
  // ③子遥巳（乙日子时+丑合遥巳；柱透财印→极贵；无财印→卑秩寒毡）
  if (dayGan === '乙' && pillars[3].zhi === '子' && zhis.includes('丑')) {
    if (hasCai && hasYin) {
      hits.push({ rank: '子遥巳财印', verdict: '子丑遥合巳宫+柱印财——为至宝贵定性（歳运无辅佐则卑秩寒毡）', quote: Q3 });
    } else if (!hasCai && !hasYin) {
      hits.push({ rank: '遥巳无辅', verdict: '子丑遥合巳宫无财印辅佐——登卑秩坐寒毡警示', quote: Q3 });
    }
  }
  // ④禄逢财印（归禄格：日干禄支在柱+财印齐透）
  const luZhi = LU[dayGan];
  if (luZhi && zhis.includes(luZhi) && hasCai && hasYin) {
    hits.push({ rank: '禄逢财印', verdict: '禄逢财印（归禄格+财印齐透）——青年及第登科定性（刑冲官煞破格不妙）', quote: Q4 });
  }
  // ⑤金白水清被伤（简化口径：巳酉丑金局全+子水帝旺在柱+丙丁戊己混克——柱内 4 支无法同含两组三合，二局全条件诚实登记为放宽近似）
  const jinJu = ['巳', '酉', '丑'].every((z) => zhis.includes(z));
  const shuiJu = zhis.includes('子');
  const hunKe = otherGans.some((g) => ['丙', '丁', '戊', '己'].includes(g));
  if (jinJu && shuiJu && hunKe) {
    hits.push({ rank: '金白水清被伤', verdict: '金白水清被伤（金水二局全+丙丁戊己混克）——文章显达而寿算难延警示（颜子秀而不实）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批三（定性注记不评总分）：朝阳带印/鼠贵食印/遥巳财印/禄逢财印/金水被伤';
  return { hits, summary };
}
