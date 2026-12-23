/**
 * B2431：渊海子平《人鑑论》@44247 4 判（十神位置结构判）
 * shi_zhi_piancai 时值偏财：时干透偏财→「时值偏财，家富又添好业」
 * nian_feng_guangui 年逢官贵：年干透正官→「年逢官贵，才高立解成名」
 * suiyue_jieduo 岁月劫夺：年/月干透劫财→「岁月若临劫夺，百岁孤寒」
 * jiecai_duoma 劫财夺马：时干透劫财→「劫财夺马岁时逢，而蓬门瓮牖」
 * 查重（诚实不装 40+ 句）：孤鸾已装（jinding_22 等）、杀印重旺=B2141 杀印相生域、禄马同乡=需禄位+驿马双表、西施长生=需十二长生表、绿珠七杀/财入财窠/妻宫有剋/官星透露杀星下攻=口径泛象或语义存疑、行运背禄等=运依赖、历史典故例证=不可结构化。
 */
export interface RenjianNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };

export function assessRenjianLun(pillars: Array<{ gan: string; zhi: string }>): RenjianNote[] {
  const out: RenjianNote[] = [];
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const dayYy = YY[day];
  const ke: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const cls = (g: string) => {
    const w = WX[g], yy = YY[g];
    if (w === dayWx) return yy === dayYy ? '比肩' : '劫财';
    if (w === ke[dayWx]) return yy === dayYy ? '偏财' : '正财';
    if (ke[w] === dayWx) return yy === dayYy ? '七杀' : '正官';
    return yy === dayYy ? '偏印' : '正印';
  };
  const year = cls(pillars[0].gan), month = cls(pillars[1].gan), hour = cls(pillars[3].gan);
  if (hour === '偏财') out.push({ verse: '时值偏财', verdict: '时值偏财，家富又添好业——偏财透时干，晚年家业丰隆。', quote: '时值偏财' });
  if (year === '正官') out.push({ verse: '年逢官贵', verdict: '年逢官贵，才高立解成名——正官透年干，早岁成名。', quote: '年逢官贵' });
  if (year === '劫财' || month === '劫财') out.push({ verse: '岁月劫夺', verdict: '岁月若临劫夺，百岁孤寒——劫财透年/月干，一生孤寒。', quote: '岁月若临劫夺' });
  if (hour === '劫财') out.push({ verse: '劫财夺马', verdict: '劫财夺马岁时逢，而蓬门瓮牖——劫财透时干，晚岁贫寒。', quote: '劫财夺马岁时逢' });
  return out;
}
