/**
 * B2427：渊海子平《论八字撮要法》@55895 1 判 + 《格局生死引用》@56083 五行太过段 5 判
 * ① bijian_feng_sha 比肩逢杀：比肩透干且七杀透干 → 「比肩要逢七杀制」
 * 五行太过段：四柱八字（4 干 + 4 支主气）五行计数 ≥5 → 该行太过判：
 * ② jin_duo 金多夭折 ③ shui_sheng 水盛飘流 ④ mu_wang 木旺则夭 ⑤ tu_duo 土多痴呆 ⑥ huo_duo 火多顽愚
 * 查重（诚实不装）：用官不可伤=伤官见官 jingfang_1；用财不可劫=B2425 用财劫夺；用印不可破=gusui_ge1 B2159；用食神不可破=论倒食 B2389；伤官怕官运/岁运相併/格局生死引用主体=运依赖；正官忌财星/有禄怕官到=语义存疑；阳刃怕冲=B2391 阳刃域；印绶好杀嫌财=B2141+gusui_ge1；七杀喜食神=食神制杀格 patterns 已装；用禄不可冲=禄域 B1863 口径不同暂缓。
 */
export interface CuoyaoNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };

export function assessCuoyaoFa(pillars: Array<{ gan: string; zhi: string }>): CuoyaoNote[] {
  const out: CuoyaoNote[] = [];
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const dayYy = YY[day];
  const ganList = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const sheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const ke: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const cls = (g: string): string => {
    const w = WX[g], yy = YY[g];
    if (w === dayWx) return yy === dayYy ? '比肩' : '劫财';
    if (w === sheng[dayWx]) return yy === dayYy ? '食神' : '伤官';
    if (w === ke[dayWx]) return yy === dayYy ? '偏财' : '正财';
    if (ke[w] === dayWx) return yy === dayYy ? '七杀' : '正官';
    return yy === dayYy ? '偏印' : '正印';
  };
  const ss = ganList.map(cls);
  if (ss.includes('比肩') && ss.includes('七杀')) {
    out.push({ verse: '比肩逢杀', verdict: '比肩要逢七杀制，方成器宇。', quote: '比肩要逢七杀制' });
  }
  // 五行太过段
  const cnt: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    cnt[WX[p.gan]] += 1;
    cnt[ZHI_WX[p.zhi]] += 1;
  }
  if (cnt['金'] >= 5) out.push({ verse: '金多夭折', verdict: '金多夭折，太过不及之象。', quote: '金多夭折' });
  if (cnt['水'] >= 5) out.push({ verse: '水盛飘流', verdict: '水盛飘流，太过不及之象。', quote: '水盛飘流' });
  if (cnt['木'] >= 5) out.push({ verse: '木旺则夭', verdict: '木旺则夭，太过不及之象。', quote: '木旺则夭' });
  if (cnt['土'] >= 5) out.push({ verse: '土多痴呆', verdict: '土多痴呆，太过不及之象。', quote: '土多痴呆' });
  if (cnt['火'] >= 5) out.push({ verse: '火多顽愚', verdict: '火多顽愚，太过不及之象。', quote: '火多顽愚' });
  return out;
}
