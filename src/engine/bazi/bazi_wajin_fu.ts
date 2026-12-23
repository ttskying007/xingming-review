/**
 * B2423：渊海子平《万金赋》@47264 2 判（结构通论判，不含运依赖）
 * ① cai_dai_sha 财带杀来：日干或时干透财（我克者）且其余他干透七杀 → 「日时偏正问何财，生怕干头带杀来」
 * ② guan_wu_shang_jie 官不逢伤：正官透干且四柱他干无伤官（我生异性）且无劫财（同我异性） → 「官不逢伤财不劫，寿山高耸岂能摧」
 * 查重：印不逢财=已装 bazi_gusui_ge1（B2159 骨髓歌域）；官杀混杂=已装 bazi_jiangming_jiejing；食神有气伤残=B2389 论倒食域；劫若重逢=B2325 论劫财域；财生杀党=baofa_1/luoyi_fu3 域（不同触发位置判，本批语域并存）；逢官看财/逢杀看印=p0_passages+宝法 baofa_2 已装；年月官星=jingfang_1 已装。
 * 诚实不装：运依赖段（运行先布十二宫/官星怕行七杀运/食神大忌财官死绝/飞天拱禄填实/子运行年甲子/流年丙申等全段——历史纪律）、月德日贵逢克战（神煞组合）、戊己土四季分定数（依赖定数推演）、命例推演。
 */
export interface WajinNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessWajinFu(pillars: Array<{ gan: string; zhi: string }>): WajinNote[] {
  const out: WajinNote[] = [];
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
  const all = pillars.map((p) => shiShen(p.gan));
  // ① 财带杀来：日/时干透财 + 其余干（年/月或另一处）透七杀
  const caiAt = [2, 3].filter((i) => all[i] === '偏财' || all[i] === '正财');
  const shaElse = all.some((s, i) => s === '七杀' && !caiAt.includes(i));
  if (caiAt.length > 0 && shaElse) {
    out.push({ verse: '财带杀来', verdict: '日时偏正问何财，生怕干头带杀来，财生杀党为灾更重。', quote: '生怕干头带杀来' });
  }
  // ② 官不逢伤：正官透干 + 他干无伤官且无劫财（干序：财官印绶分明，寿山高耸）
  const rest = all.filter((_, i) => i !== 2);
  if (rest.includes('正官') && !rest.includes('伤官') && !rest.includes('劫财')) {
    out.push({ verse: '官不逢伤', verdict: '官不逢伤财不劫，寿山高耸岂能摧。', quote: '寿山高耸岂能摧' });
  }
  return out;
}
