/**
 * B2041 元理赋批九（三命通会卷十二·元理赋收尾+真宝赋开篇段五判据）
 * 语证①（@440360）：「丁坐酉金丙辛遇之絶嗣财临煞位父死而不归家」
 * 语证②（@440477）：「八专干支同类煞运煞年多防」
 * 语证③（@440605）：「官星带刃无尅破掌兵刑之大权」
 * 语证④（@440618）：「财印相资没刑冲登黄阁三公之贵」
 * 语证⑤（@440722）：「伤官逢煞刃兼将相于明时印绶若相扶登龙门于早歳」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①丁坐酉绝嗣——丁日+日支酉（壬败于酉丙死于酉，子星既败且死）→ 绝嗣定性；
 *   财临煞位——日干之财与七煞同支（支藏干同宫）→ 父死不归家警示。
 * ②八专同类——日柱∈{甲寅,乙卯,丙午,丁未,戊午,己未,戊戌,己未,庚申,辛酉,壬子,癸丑}（干支同类）→ 恃强与煞相争定性（岁运煞细法不展开）。
 * ③官星带刃——正官透+刃支在（无伤官透克破）→ 掌兵刑大权定性。
 * ④财印相资——财+印齐透无刑冲（柱内无冲）→ 三公之贵定性。
 * ⑤伤官逢煞刃——伤官透+七煞透+刃支在 → 将相定性；印绶相扶——印透 → 登龙门定性（同批可并出）。
 * 与既有实现差异（查重 2026-10-03）：
 * - 绝嗣仅 p0 条文桶/source_passages 存储（本批首批实装判据）；八专已有 `bazi_engine.ts`/`bazi_liushi_rishiduan.ts` 神煞域（本批为「煞运恃强相争」定性语境不同）；
 * - 官星带刃/财印相资/伤官逢煞刃无任何实装（本批首批）。
 * 诚实不实装：①「如有嗣则父必不禄」引申细法②「歳运煞旺主父死他乡/煞劫煞财坐劫煞」岁运字段不可得③「克破/刑冲」仅按伤官透/柱内冲简化（六冲全表未展开——柱内简化口径已注明）④「登黄阁五马诸侯」官阶映射。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu9Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu9Report {
  hits: YuanliFu9Hit[];
  summary: string | null;
}

const Q1 = '丁坐酉金丙辛遇之絶嗣财临煞位父死而不归家';
const Q2 = '八专干支同类煞运煞年多防';
const Q3 = '官星带刃无尅破掌兵刑之大权';
const Q4 = '财印相资没刑冲登黄阁三公之贵';
const Q5 = '伤官逢煞刃兼将相于明时印绶若相扶登龙门于早歳';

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
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
// 八专干支同类（原文列举）
const BAZHUAN = new Set(['甲寅', '乙卯', '丙午', '丁未', '戊午', '己未', '庚申', '辛酉', '壬子', '癸丑', '戊戌', '己丑']);

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu9(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu9Report {
  const empty: YuanliFu9Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: YuanliFu9Hit[] = [];
  const has = (s: string) => shiShens.includes(s);
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const zhiSet = new Set(zhis);

  // ①a 丁坐酉绝嗣
  if (dayGan === '丁' && pillars[2].zhi === '酉') {
    hits.push({ rank: '丁酉绝嗣', verdict: '丁坐酉——丙辛遇之（子星败死）绝嗣定性', quote: Q1 });
  }
  // ①b 财临煞位（财与七煞同支藏干宫）
  const caiWu = KE[WU[dayGan]];
  const caiGans = otherGans.filter((g) => WU[g] === caiWu);
  let caiShaTongGong = false;
  for (const p of pillars) {
    if (!caiGans.includes(p.gan)) continue;
    const cang = ZHI_CANG[p.zhi] || [];
    // 煞=克日干者（如庚日煞=火）；财干坐支藏干中有克日干者 → 财煞同宫
    const shaIn = cang.some((cg) => cg !== dayGan && KE[WU[cg]] === WU[dayGan]);
    if (shaIn) { caiShaTongGong = true; break; }
  }
  if (caiShaTongGong) {
    hits.push({ rank: '财临煞位', verdict: '财临煞位——财煞同宫（父死而不归家警示）', quote: Q1 });
  }
  // ②八专同类
  if (BAZHUAN.has(dayPillar)) {
    hits.push({ rank: '八专同类', verdict: `八专（${dayPillar}干支同类）——恃强与煞相争定性（煞运防不禄；岁运细法不展开）`, quote: Q2 });
  }
  // ③官星带刃（正官透+刃支在+无伤官透）
  const renZhi = YANGREN[dayGan];
  const hasGuan = has('正官');
  const hasShang = has('伤官');
  if (hasGuan && renZhi && zhis.includes(renZhi) && !hasShang) {
    hits.push({ rank: '官星带刃', verdict: `官星带刃（正官透+刃${renZhi}在+无伤官克破）——掌兵刑大权定性`, quote: Q3 });
  }
  // ④财印相资（财+印齐透+柱内无冲）
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  let chongIn = false;
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      if (CHONG[zhis[i]] === zhis[j]) { chongIn = true; break; }
    }
    if (chongIn) break;
  }
  if (hasCai && hasYin && !chongIn) {
    hits.push({ rank: '财印相资', verdict: '财印相资（财印齐透+柱内无刑冲）——三公之贵定性', quote: Q4 });
  }
  // ⑤伤官逢煞刃/印绶相扶
  const hasSha = has('七煞');
  if (hasShang && hasSha && renZhi && zhiSet.has(renZhi)) {
    hits.push({ rank: '伤官逢煞刃', verdict: '伤官逢煞刃——将相定性（身弱喜刃印相资扶口径）', quote: Q5 });
  }
  if (hasShang && hasYin) {
    hits.push({ rank: '印绶相扶', verdict: '伤官得印绶相扶——登龙门于早岁定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批九（定性注记不评总分）：丁酉绝嗣财临煞位/八专同类/官星带刃/财印相资/伤官煞刃印扶';
  return { hits, summary };
}
