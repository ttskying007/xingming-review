/**
 * B2035 元理赋批六（三命通会卷十二·元理赋财食致祸/门户/阴克阳克/得局归垣段五判据）
 * 语证①（@438752）：「因财致祸贪食种疾」
 * 语证②（@438894）：「日时相冲卯酉始生必主迁移造化因逢戌亥平生敬信神祗」
 * 语证③（@438961）：「隂尅阴阳尅阳财神有用官无官鬼无鬼太旺倾危」
 * 语证④（@439068）：「得局失垣平生不遂归垣得局早歳轩昻」
 * 语证⑤（@439180）：「命遇枭神而与富家营运」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①因财致祸——财透（正/偏财）+羊刃或劫财透 → 因财致祸警示（财者众所争，见刃劫不可专）；
 *   对照因食生疾——食神透+枭神透 → 因食生疾警示（食者人所食，枭神夺之）。
 * ②日时卯酉——日支或时支为卯/酉（日月门户）→ 迁移不定定性；日支或时支为戌/亥（天门）→ 敬信神祗定性。
 * ③阴克阴阳克阳——阴日干见阴偏财或阳日干见阳偏财（偏财胜正财定性）；对照官多反无官——正官透≥3 → 官多反主无官警示。
 * ④得局失垣——四支成三合局（三支齐三合且不含日干五行局）+日干禄支不在四支 → 平生不遂警示；
 *   得局归垣——三合成局+禄支在四支 → 早岁轩昂定性（三合局口径：亥卯未木/寅午戌火/巳酉丑金/申子辰水，土无局按辰戌丑未半会不取）。
 * ⑤枭神营运——枭神透+财透（枭能生财，如甲用丙食丙生戊财壬枭…小人得之有用）→ 与富家营运定性（非凶）。
 * 与既有实现差异（查重 2026-10-03）：
 * - 因财致祸/因食生疾：无任何判据实装（本批首批）；得局失垣仅 p0 条文桶 BXXLF_4760 存储（本批首批实装判据）；归禄已有 bazi_guilu_ge（日禄归时语境），本批为得局+归垣对举语境不同；枭神 female_analysis 子息语境已有，本批「与富家营运」语境不同。
 * 诚实不实装：①「侄男为嗣/义女为妻」（官煞为兄弟所用/财寄生别宫的取象引申，性别与亲属字段不可得）②「戌亥僧道」引申（仅按敬信神祗定性）③「五星升殿入垣」星命语境④「贪食种疾」具体疾病映射⑤曲直润下等格专论（已有格局引擎）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu6Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu6Report {
  hits: YuanliFu6Hit[];
  summary: string | null;
}

const Q1 = '因财致祸贪食种疾';
const Q2 = '日时相冲卯酉始生必主迁移造化因逢戌亥平生敬信神祗';
const Q3 = '隂尅阴阳尅阳财神有用官无官鬼无鬼太旺倾危';
const Q4 = '得局失垣平生不遂归垣得局早歳轩昻';
const Q5 = '命遇枭神而与富家营运';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const SANHE: Array<{ name: string; zhis: string[]; wu: string }> = [
  { name: '木局', zhis: ['亥', '卯', '未'], wu: '木' },
  { name: '火局', zhis: ['寅', '午', '戌'], wu: '火' },
  { name: '金局', zhis: ['巳', '酉', '丑'], wu: '金' },
  { name: '水局', zhis: ['申', '子', '辰'], wu: '水' },
];

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu6(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu6Report {
  const empty: YuanliFu6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: YuanliFu6Hit[] = [];

  const has = (s: string) => shiShens.includes(s);
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const hasCai = has('正财') || has('偏财');
  const renZhiMap: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
  const jieZhiMap: Record<string, string> = { 甲: '辰', 乙: '巳', 丙: '未', 丁: '申', 戊: '未', 己: '申', 庚: '戌', 辛: '亥', 壬: '丑', 癸: '寅' };

  // ①因财致祸（财透+羊刃/劫财透）
  if (hasCai) {
    const youJie = has('劫财');
    const renZhi = renZhiMap[dayGan];
    const youRenZhi = renZhi ? zhis.includes(renZhi) : false;
    if (youJie || youRenZhi) {
      hits.push({ rank: '因财致祸', verdict: `因财致祸——财透而${youJie ? '劫财透' : '羊刃支现'}（财者众所争警示）`, quote: Q1 });
    }
  }
  // ①b 因食生疾（食神+枭神齐透）
  if (has('食神') && has('偏印')) {
    hits.push({ rank: '因食生疾', verdict: '因食生疾——食神透而枭神透（食者人所食枭夺之警示）', quote: Q1 });
  }
  // ②日时卯酉迁移 / 戌亥敬信
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;
  if (dayZhi === '卯' || dayZhi === '酉' || hourZhi === '卯' || hourZhi === '酉') {
    hits.push({ rank: '日时卯酉', verdict: `日时遇卯酉（日月门户，日支${dayZhi}/时支${hourZhi}）——迁移不定造化定性`, quote: Q2 });
  }
  if (dayZhi === '戌' || dayZhi === '亥' || hourZhi === '戌' || hourZhi === '亥') {
    hits.push({ rank: '日时戌亥', verdict: `日时逢戌亥（天门，日支${dayZhi}/时支${hourZhi}）——平生敬信神祗定性`, quote: Q2 });
  }
  // ③阴克阴/阳克阳（偏财有用）
  const dayYY = YIN_YANG[dayGan];
  const pianCaiSame = otherGans.some((g) => {
    if (shiShen(dayGan, g) !== '偏财') return false;
    return YIN_YANG[g] === dayYY;
  });
  if (pianCaiSame) {
    hits.push({ rank: '阴克阴阳克阳', verdict: '阴克阴阳克阳——偏财与日干同阴阳（财神有用偏财胜正财定性）', quote: Q3 });
  }
  const guanCount = count('正官');
  if (guanCount >= 3) {
    hits.push({ rank: '官多无官', verdict: `官多反主无官（正官透${guanCount}位）——太旺身衰倾危警示`, quote: Q3 });
  }
  // ④得局失垣/归垣得局
  const dayWu = WU[dayGan];
  const luZhi = LU[dayGan];
  const zhiSet = new Set(zhis);
  const matched = SANHE.find((s) => s.zhis.every((z) => zhis.includes(z)));
  if (matched) {
    const luIn = zhiSet.has(luZhi);
    if (matched.wu !== dayWu && !luIn) {
      hits.push({ rank: '得局失垣', verdict: `得局失垣（${matched.name}成而日干休囚禄支不在）——平生不遂警示`, quote: Q4 });
    } else if (luIn) {
      hits.push({ rank: '归垣得局', verdict: `归垣得局（${matched.name}成+禄支在）——早岁轩昂定性`, quote: Q4 });
    }
  }
  // ⑤枭神营运（枭+财透→与富家营运定性）
  if (has('偏印') && hasCai) {
    hits.push({ rank: '枭神营运', verdict: '命遇枭神而与富家营运——枭能生财小人得之有用（非凶定性）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批六（定性注记不评总分）：因财致祸因食生疾/日时卯酉戌亥/阴克阴阳克阳/得局归垣/枭神营运';
  return { hits, summary };
}
