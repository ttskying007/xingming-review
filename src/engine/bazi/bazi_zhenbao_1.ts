/**
 * B2043 真宝赋批一（三命通会卷十二·真宝赋七煞印财/时上偏财/福德/趋艮趋干段五判据）
 * 语证①（@440842）：「财资七煞威权独压万人印若相扶断定官居极品」
 * 语证②（@440894）：「煞刃英名俦汉室之霍光」（时歳复带印财髙位埓中兴之邓禹）
 * 语证③（@441001）：「印司令而煞相扶再见财而官翰苑」
 * 语证④（@441074）：「偏财时上见官早歳名标金榜更得食神相辅少年日近天顔」
 * 语证⑤（@441226）：「六壬趋艮透财印以为竒官煞相侵反贫穷而下贱」+「六甲趋干喜财印而位重名髙」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①财资七煞——七煞透+财透（财资助）→ 威权独压万人定性；印若相扶（+印透）→ 官居极品定性（同批并出）。
 * ②煞刃月令带印财——月支藏干含七煞+刃支在+年时透财印 → 霍光邓禹贵定性。
 * ③印司令煞扶——月支藏干含印（司令）+七煞透+财透一字 → 官翰苑定性（财印两停常流不注）。
 * ④时上偏财见官——时干偏财+年月官星透+食神透 → 名标金榜定性；比劫透 → 不触发（忌比劫）。
 * ⑤六壬趋艮——壬日+壬寅时+岁月再寅+透丁或辛 → 富贵双全定性；官煞透 → 贫贱警示（二分支）。
 *   六甲趋干——甲日+乙亥时+岁月再亥+财印齐资 → 位重名高定性；巳刑冲/官煞破 → 灾祸警示（二分支）。
 * 与既有实现差异（查重 2026-10-03）：
 * - 时上偏财已有 `bazi_liushi_rishiduan.ts` @2518 时柱断语域（戊辰时特指商贾语境）+B1985 明通赋格局篇（日禄归时域）——本批为真宝赋「见官+食神辅」组合定性语境不同；
 * - 趋艮已有 `bazi_jiechi_qianlima.ts`（壬寅时日支寅特指+壬趋乾甲趋艮条文桶）、`bazi_liushi_rishiduan.ts` @1928（壬寅时+日支寅）——本批为「岁月再寅+透丁辛/官煞二分支」真宝赋口径语境不同；
 * - 六甲趋干无独立实装（本批首批）；财资七煞/煞刃月令/印司令/福德见财无实装（本批首批）。
 * 诚实不实装：①「福徳见财」（壬癸冬三月福德格取象复杂——喜财官资助/火局/辰戌丑未一字为妙，格域判定口径未定）②「歳运行财煞则吉」岁运细法③「倒冲禄马格」丙午丁巳辛亥癸亥日柱+偏印+财食运（岁运字段不可得）④「刑妻尅子孤寡贫贱」六亲量化⑤「六亲骨肉分散」引申。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZhenbaoHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZhenbaoReport {
  hits: ZhenbaoHit[];
  summary: string | null;
}

const Q1 = '财资七煞威权独压万人印若相扶断定官居极品';
const Q2 = '月会既同煞刃英名俦汉室之霍光时歳复带印财髙位埓中兴之邓禹';
const Q3 = '印司令而煞相扶再见财而官翰苑';
const Q4 = '偏财时上见官早歳名标金榜更得食神相辅少年日近天顔';
const Q5 = '六壬趋艮透财印以为竒官煞相侵反贫穷而下贱';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'],
  巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
  戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao1(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): ZhenbaoReport {
  const empty: ZhenbaoReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: ZhenbaoHit[] = [];
  const has = (s: string) => shiShens.includes(s);
  const monthCang = ZHI_CANG[zhis[1]] || [];
  // 煞五行=克日干者（如庚金日煞=火）；KE[x]===dayWu 的 x
  const shaWu = (() => { for (const [, w] of Object.entries(WU)) { if (KE[w] === WU[dayGan]) return w; } return ''; })();

  // ①财资七煞（七煞透+财透）/印若相扶（+印透）
  const hasSha = has('七煞');
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  if (hasSha && hasCai) {
    hits.push({ rank: '财资七煞', verdict: '财资七煞——威权独压万人定性（七煞喜财资助）', quote: Q1 });
    if (hasYin) {
      hits.push({ rank: '煞印相扶', verdict: '财资七煞+印若相扶——断定官居极品定性（得印化煞最吉）', quote: Q1 });
    }
  }
  // ②煞刃月令带印财（月支藏煞+刃支在+年时透财印）
  const renZhi = YANGREN[dayGan];
  const shaInMonth = monthCang.some((cg) => cg !== dayGan && WU[cg] === shaWu);
  const yearHourGans = [gans[0], gans[3]];
  const yhCaiYin = yearHourGans.some((g) => {
    const s = shiShen(dayGan, g);
    return s === '正财' || s === '偏财' || s === '正印' || s === '偏印';
  });
  if (shaInMonth && renZhi && zhis.includes(renZhi) && yhCaiYin) {
    hits.push({ rank: '煞刃月令带印财', verdict: '煞刃同在月令+时岁带印财——英名俦霍光高位埓邓禹贵定性', quote: Q2 });
  }
  // ③印司令煞扶（月支藏印+煞透+财透一字）
  // 印=生日干者：如金日印=土
  const dayWu = WU[dayGan];
  const yinWuFinal = (() => { for (const [, w] of Object.entries(WU)) { if (SHENG[w] === dayWu) return w; } return ''; })();
  const yinInMonth = monthCang.some((cg) => WU[cg] === yinWuFinal);
  if (yinInMonth && hasSha && hasCai) {
    hits.push({ rank: '印司令煞扶', verdict: '印司令而煞相扶再见财——官翰苑定性（稍得一煞一财为妙）', quote: Q3 });
  }
  // ④时上偏财见官（时干偏财+年月官星透+食神透；比劫透不触发）
  const shiGan = gans[3];
  const shiSS = shiShen(dayGan, shiGan);
  const ymGans = [gans[0], gans[1]];
  const ymGuan = ymGans.some((g) => shiShen(dayGan, g) === '正官');
  const hasJie = has('比肩') || has('劫财');
  const hasShi = has('食神');
  if (shiSS === '偏财' && ymGuan && hasShi && !hasJie) {
    hits.push({ rank: '时上偏财见官', verdict: '时上偏财+岁月官星+食神相辅——名标金榜日近天颜定性（忌比劫）', quote: Q4 });
  }
  // ⑤六壬趋艮/六甲趋干（二分支）
  if (dayGan === '壬' && pillars[3].gan === '壬' && pillars[3].zhi === '寅') {
    const ymYinCount = zhis.slice(0, 2).filter((z) => z === '寅').length;
    const dingOrXin = otherGans.includes('丁') || otherGans.includes('辛');
    const guanSha = has('正官') || has('七煞');
    if (ymYinCount >= 1 && dingOrXin && !guanSha) {
      hits.push({ rank: '六壬趋艮', verdict: '六壬趋艮（壬寅时+岁月再寅+透丁辛）——富贵双全定性（最忌官煞）', quote: Q5 });
    } else if (guanSha) {
      hits.push({ rank: '趋艮官煞侵', verdict: '六壬趋艮官煞相侵——贫穷下贱警示（六亲分散引申不注）', quote: Q5 });
    }
  }
  if (dayGan === '甲' && pillars[3].gan === '乙' && pillars[3].zhi === '亥') {
    const ymHaiCount = zhis.slice(0, 2).filter((z) => z === '亥').length;
    const guanSha2 = has('正官') || has('七煞');
    const siIn = zhis.includes('巳');
    if (ymHaiCount >= 1 && hasCai && hasYin && !guanSha2 && !siIn) {
      hits.push({ rank: '六甲趋干', verdict: '六甲趋干（乙亥时+岁月再亥+财印齐资）——位重名高定性（忌巳刑冲官煞破）', quote: Q5 });
    } else if (guanSha2 || siIn) {
      hits.push({ rank: '趋干破格', verdict: '六甲趋干歳运冲刑并煞官——灾兴祸至警示（巳字刑冲/官煞克破/甲乙劫夺）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批一（定性注记不评总分）：财资七煞/煞刃月令/印司令/时上偏财/趋艮趋干';
  return { hits, summary };
}
