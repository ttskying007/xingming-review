/**
 * B2425：渊海子平《渊源集说》@49039 5 判（原局结构通论判，不含运依赖/神煞依赖）
 * ① guan_yu_jie 官星遇劫：正官透干且劫财透干 → 「官星若遇劫财，虽官无贵」
 * ② cai_yu_jieduo 用财劫夺：正/偏财透干且劫财透干 → 「用财若遇劫夺，一生贫困」
 * ③ shangguan_pei_yin 伤官佩印：伤官透干且印绶（正/偏）透干 → 「伤官要见印綬，贵不可言」
 * ④ cai_sheng_guan 财旺生官：正/偏财透干且正官透干 → 「财旺生官，少年承业」
 * ⑤ yin_de_jie 印绶得劫：印绶透干且劫财透干 → 「露形印綬，得劫财为贵」
 * 查重（同触发/同域已装，诚实不重复）：伤官见官=jingfang_1+mingtong_xiongsha；杀印相生=B2141 人鉴论；伤官佩印运域=dayun_detail（本批为原局结构判，语域并存）；阳刃域=B2391/B1851；归禄格=B2343 域。
 * 诚实不装：七杀临身逢天月二德（神煞）、三合六合运至逢荣（运依赖）、七冲七击会藏、金神运入水乡（运依赖）、身弱徒然入格（旺衰口径未定）、流运消长段（运依赖）、三偏三正/四柱四合（泛象）、暗中藏杀月下刑神（玄断）。
 */
export interface YuanyuanNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessYuanyuanJishuo(pillars: Array<{ gan: string; zhi: string }>): YuanyuanNote[] {
  const out: YuanyuanNote[] = [];
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const dayYy = YY[day];
  const shiShen = (g: string): string => {
    const w = WX[g], yy = YY[g];
    if (w === dayWx) return yy === dayYy ? '比肩' : '劫财';
    if (w === SHENG[dayWx]) return yy === dayYy ? '食神' : '伤官';
    if (w === KE[dayWx]) return yy === dayYy ? '偏财' : '正财';
    if (KE[w] === dayWx) return yy === dayYy ? '七杀' : '正官';
    return yy === dayYy ? '偏印' : '正印';
  };
  const others = [pillars[0].gan, pillars[1].gan, pillars[3].gan].map(shiShen);
  const has = (s: string) => others.includes(s);
  if (has('正官') && has('劫财')) {
    out.push({ verse: '官星遇劫', verdict: '官星若遇劫财，虽官无贵。', quote: '虽官无贵' });
  }
  if ((has('正财') || has('偏财')) && has('劫财')) {
    out.push({ verse: '用财劫夺', verdict: '用财若遇劫夺，一生贫困。', quote: '一生贫困' });
  }
  if (has('伤官') && (has('正印') || has('偏印'))) {
    out.push({ verse: '伤官佩印', verdict: '伤官要见印綬，贵不可言。', quote: '伤官要见印綬' });
  }
  if ((has('正财') || has('偏财')) && has('正官')) {
    out.push({ verse: '财旺生官', verdict: '财旺生官，少年承业。', quote: '财旺生官，少年承业' });
  }
  if ((has('正印') || has('偏印')) && has('劫财')) {
    out.push({ verse: '印绶得劫', verdict: '露形印綬，得劫财为贵。', quote: '得劫财为贵' });
  }
  return out;
}
