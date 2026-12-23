/**
 * B2419：渊海子平《造微论》@43312 五行偏枯 5 判
 * 口径：日干五行同类（干+支本气）计数≥4 且四柱干支无克我五行（官杀）→ 偏枯反判。
 *  - muFanWuJin 木繁无金：纵荣而末岁孤穷
 *  - huoYanWuShui 火炎无水：纵发而早年夭折
 *  - shuiFanWuTu 水泛无土：惟凭土以隄防（无土则浮泛）
 *  - tuZhongWuMu 土重无木：遂归愚浊
 *  - jinJianWuHuo 金坚无火：终是兇顽
 * 查重：B2329 论性情=五行体性域（不同语域并存）；B2415 从杀论根气判不同触发；六段五行性情句（水居壬癸/木乘甲乙等）与本判重叠且泛——不装。
 * 诚实不装：马头带剑/印绶逢华盖（神煞组合）、桃花临帝座（帝座口径含混）、空亡寡宿/孤虚（神煞依赖）、华盖逢空僧道、运限流年段。
 */
export interface ZaoweiNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export function assessZaoweiLun(pillars: Array<{ gan: string; zhi: string }>): ZaoweiNote[] {
  const out: ZaoweiNote[] = [];
  const dayWx = WX[pillars[2].gan];
  const keWoWx = (Object.keys(KE) as Array<keyof typeof KE>).find((w) => KE[w] === dayWx)!;
  let same = 0;
  const allWx: string[] = [];
  for (const p of pillars) { allWx.push(WX[p.gan], ZHI_WX[p.zhi]); }
  same = allWx.filter((w) => w === dayWx).length;
  const hasKeWo = allWx.includes(keWoWx);
  if (same < 4 || hasKeWo) return out;
  const M: Record<string, [string, string]> = {
    木: ['木繁无金', '木繁而无金断削，纵荣而末岁孤穷。'],
    火: ['火炎无水', '火炎而无水淘溶，纵发而早年夭折。'],
    水: ['水泛无土', '水之浮泛，惟凭土以隄防；柱中无土，浮泛无制。'],
    土: ['土重无木', '土重而无木疏通，遂归愚浊。'],
    金: ['金坚无火', '金坚而无火煆炼，终是兇顽。'],
  };
  const [verse, verdict] = M[dayWx];
  const quotes: Record<string, string> = { 木: '末岁孤穷', 火: '早年夭折', 水: '土以隄防', 土: '遂归愚浊', 金: '终是兇顽' };
  out.push({ verse, verdict, quote: quotes[dayWx] });
  void SHENG;
  return out;
}
