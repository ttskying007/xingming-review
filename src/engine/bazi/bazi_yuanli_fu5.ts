/**
 * B2033 元理赋批五（三命通会卷十二·元理赋女命/煞财显伏段五判据）
 * 语证①（@438337）：「逢伤官反见夫财命有气遇枭神而丧子福气无依」
 * 语证②（@438445）：「天干煞显无制者贱地支财伏暗生者竒」
 * 语证③（@438548）：「三戌冲辰祸不浅」
 * 语证④（@438654）：「丙子辛卯相刑荒淫滚浪」
 * 语证⑤（@438701）：「子午卯酉全备酒色昏迷」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①伤官反见夫——女命语境：伤官透+财透（伤官生财）+官透（财生官为夫）→ 财命有气反见夫（不凶定性）；
 *   对照②枭神丧子——伤官/食神透（子星）+偏印透（枭夺食）→ 子星被夺无依警示（通用注记）。
 * ③a天干煞显无制——七煞透+无刃合（日刃支缺）+无食神制+非从煞（日支藏有比或印）→ 煞为无情贫贱警示；
 *   ③b地支财伏——干无财+财藏支中（藏干含财五行）→ 暗生丰厚定性。
 * ④三戌冲辰——四支戌×3+辰×1 → 地网冲天罗祸浅警示（相停财官库不忌口径：辰戌各恰一不触发）。
 * ⑤丙子辛卯相刑——柱「丙子」与「辛卯」齐现（干合支刑，丙辛合+子卯刑）→ 荒淫滚浪警示（女命尤忌）。
 *   子午卯酉全备——四支=子午卯酉各一 → 四败局遍野桃花酒色昏迷警示（多贵但主酒色）。
 * 与既有实现差异（查重 2026-10-02）：
 * - 两干不杂已由 bazi_patterns.ts B1301 实装（本批不重复）；遍野桃花语境 mingtong_geju10 仅注解（诚实不实装②）；财伏暗生仅 p0 条文桶 BXXLF_057 存储（本批首批实装判据）；煞显无制仅 BXXLF_056 存储（本批首批实装）；三戌冲辰仅 p0 桶存储（本批首批实装）；荒淫滚浪无任何实装（本批首批）；女命伤官枭神已有 female_analysis 子息篇语境（食伤为子女口径），本批为元理赋「反见夫/丧子」对举语境不同。
 * 诚实不实装：①「内有伤而反见夫者乃财命有气」女命性别字段不可得（通用注记口径）②「滚浪桃花/遍野桃花」岁运细法（mingtong_geju10 已登记）③「魁罡」星判定（本批按支象直取不引入魁罡格判定）④「甲辰日主贪财生祸」日柱特例⑤「四败之局多贵」贵格分层。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu5Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu5Report {
  hits: YuanliFu5Hit[];
  summary: string | null;
}

const Q1 = '逢伤官反见夫财命有气遇枭神而丧子福气无依';
const Q2 = '天干煞显无制者贱地支财伏暗生者竒';
const Q3 = '三戌冲辰祸不浅';
const Q4 = '丙子辛卯相刑荒淫滚浪';
const Q5 = '子午卯酉全备酒色昏迷';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const ZHI_WU: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '木' };
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
  辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu5(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu5Report {
  const empty: YuanliFu5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: YuanliFu5Hit[] = [];

  const has = (s: string) => shiShens.includes(s);
  const hasShang = has('伤官');
  const hasShi = has('食神');
  const hasSha = has('七煞');
  const hasGuan = has('正官');
  const hasPianYin = has('偏印');
  const hasCai = has('正财') || has('偏财');
  const caiWu = KE[WU[dayGan]];
  const ganCai = otherGans.some((g) => WU[g] === caiWu);
  const renZhi = REN[dayGan];
  const zhiSet = new Set(zhis);

  // ①伤官反见夫（伤官生财+财生官→财命有气）vs 枭神丧子（枭夺食）
  if (hasShang && hasCai && hasGuan) {
    hits.push({ rank: '伤官反见夫', verdict: '伤官反见夫——伤官生财财生官（财命有气反见夫定性，通用注记）', quote: Q1 });
  }
  if ((hasShang || hasShi) && hasPianYin) {
    hits.push({ rank: '枭神丧子', verdict: '遇枭神而丧子——枭印夺食子星被夺（福气无依警示，通用注记）', quote: Q1 });
  }
  // ③a 天干煞显无制（刃合/食制/从煞三路皆无→贱）
  if (hasSha) {
    const youRen = renZhi && zhiSet.has(renZhi);
    const youShiZhi = hasShi;
    const dayZhi = pillars[2].zhi;
    const dayRoot = ZHI_CANG[dayZhi].some((c) => WU[c] === WU[dayGan]) || ZHI_CANG[dayZhi].some((c) => shiShen(dayGan, c) === '正印' || shiShen(dayGan, c) === '偏印');
    const congSha = !dayRoot && !(shiShens.includes('正印') || hasPianYin);
    if (!youRen && !youShiZhi && !congSha) {
      hits.push({ rank: '天干煞显无制', verdict: '天干煞显无制——煞透无刃合无食制不从煞（煞为无情贫贱警示）', quote: Q2 });
    }
  }
  // ③b 地支财伏暗生（干无财+财藏支）
  if (!ganCai && caiWu) {
    const fuZhi = zhis.some((z) => ZHI_CANG[z].some((c) => WU[c] === caiWu));
    if (fuZhi) {
      hits.push({ rank: '地支财伏暗生', verdict: '地支财伏暗生——财藏不露（丰厚奇特定性）', quote: Q2 });
    }
  }
  // ③三戌冲辰（地网冲天罗；辰戌各恰一=财官库相停不忌）
  const xuCount = zhis.filter((z) => z === '戌').length;
  const chenCount = zhis.filter((z) => z === '辰').length;
  if (xuCount >= 3 && chenCount >= 1) {
    hits.push({ rank: '三戌冲辰', verdict: `三戌冲辰（戌×${xuCount}+辰×${chenCount}）——地网冲天罗祸不浅警示`, quote: Q3 });
  }
  // ⑤a 丙子+辛卯干合支刑
  const ganZhis = pillars.map((p) => p.gan + p.zhi);
  if (ganZhis.includes('丙子') && ganZhis.includes('辛卯')) {
    hits.push({ rank: '丙子辛卯相刑', verdict: '丙子辛卯相刑——干合（丙辛）支刑（子卯）荒淫滚浪警示（女命尤忌）', quote: Q4 });
  }
  // ⑤b 子午卯酉全备（四败局遍野桃花）
  const baiZhis = ['子', '午', '卯', '酉'];
  if (baiZhis.every((z) => zhis.includes(z)) && new Set(zhis).size === 4) {
    hits.push({ rank: '子午卯酉全备', verdict: '子午卯酉全备——四败局遍野桃花（多贵但主酒色昏迷警示，女命尤忌）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批五（定性注记不评总分）：伤官反见夫枭神丧子/煞显无制财伏暗生/三戌冲辰/干合支刑/四败局';
  return { hits, summary };
}
