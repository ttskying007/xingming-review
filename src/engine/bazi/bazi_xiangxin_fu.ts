/**
 * B2417：渊海子平《相心赋》@34744 十神心性 6 判（性情注记）
 * 查重：B2329 论性情域=五行体性 5 判（不同语域并存）；魁罡=B2393、日德/日贵=B2373、金神=B2395、
 * 六甲趋乾=sigong_ge/shenfeng_ge2 域、乙巳鼠贵/壬骑龙背/井栏飞天=B2343 已登记——均勿重装。
 * 诚实不装：偏印劫刃出祖离家（内心玄断）、偏正财露（嗜酒贪花玄断+判词含混）、五阴会局佛口蛇心（会局口径未定）、
 * 二德印生（神煞组合口径）、火炎土燥/金白水清等四段（失时反此双向未定）、鼠贵遇午冲/龙背逢丁破（已装格反例域）。
 */
export interface XiangxinNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessXiangxinFu(pillars: Array<{ gan: string; zhi: string }>): XiangxinNote[] {
  const out: XiangxinNote[] = [];
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const dayYy = YY[day];
  const others = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const shiShen = (g: string): string => {
    const w = WX[g], yy = YY[g];
    if (w === dayWx) return yy === dayYy ? '比肩' : '劫财';
    if (w === SHENG[dayWx]) return yy === dayYy ? '食神' : '伤官';
    if (w === KE[dayWx]) return yy === dayYy ? '偏财' : '正财';
    if (KE[w] === dayWx) return yy === dayYy ? '七杀' : '正官';
    return yy === dayYy ? '偏印' : '正印';
  };
  const ss = others.map(shiShen);
  const guanShaWx = (Object.keys(KE) as Array<keyof typeof KE>).find((w) => KE[w] === dayWx)!;
  if (ss.includes('正官')) out.push({ verse: '官星恺悌', verdict: '官星恺悌，贵气轩昂，性优游而仁慈宽大、性格敏而聪明。', quote: '仁慈宽大' });
  if (ss.includes('正印')) out.push({ verse: '正印主智', verdict: '印绶主多智慧、丰身自在心慈。', quote: '丰身自在心慈' });
  if (ss.includes('食神')) out.push({ verse: '食神体厚', verdict: '食神善能饮食、体厚而喜讴歌。', quote: '善能饮食' });
  if (ss.includes('七杀')) out.push({ verse: '七杀如虎', verdict: '偏官七杀，势压三公，情性如虎、急躁如风。', quote: '急躁如风' });
  if (ss.includes('偏印')) out.push({ verse: '枭印当权', verdict: '枭印当权，使心机而始勤终惰、好学艺而多学少成。', quote: '始勤终惰' });
  if (ss.includes('伤官') && !others.some((g) => WX[g] === guanShaWx)) {
    out.push({ verse: '伤官伤尽', verdict: '伤官伤尽，多艺多能，使心机而傲物气高。', quote: '多艺多能' });
  }
  return out;
}
