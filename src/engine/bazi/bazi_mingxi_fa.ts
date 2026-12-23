/**
 * B2429：渊海子平《论命细法》@30945 1 判
 * duo_tou_qicai 多透妻财：正/偏财透干数≥2（年/月/时干）→「多透妻财须怕妇」
 * 查重（诚实不装 21 句）：过房/偷生/父死见血/离妻再娶/顶双灵/对偏生/背父而生=玄断；妻归绝地/印归杀地=需十二长生详表（引擎未固化，简化判已在他处注明）；比肩三合族人害/妻带三合=三合口径复杂；身旺食强=旺衰口径未定。
 */
export interface XifaNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };

export function assessMingXiFa(pillars: Array<{ gan: string; zhi: string }>): XifaNote[] {
  const out: XifaNote[] = [];
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const ke: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const caiCnt = [pillars[0].gan, pillars[1].gan, pillars[3].gan].filter((g) => {
    const w = WX[g];
    return w === ke[dayWx];
  }).length;
  if (caiCnt >= 2) {
    out.push({ verse: '多透妻财', verdict: '多透妻财须怕妇——正偏财两透以上，主惧内。', quote: '多透妻财须怕妇' });
  }
  return out;
}
