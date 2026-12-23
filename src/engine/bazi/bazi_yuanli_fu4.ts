/**
 * B2031 元理赋批四（三命通会卷十二·元理赋伤官/财官段五判据）
 * 语证①（@437856）：「伤官无财可倚虽巧必贫食神制煞逢枭不贫则夭」
 * 语证②（@437934）：「男多阳刃必重婚女犯伤官须再嫁」
 * 语证③（@438004）：「贫贱者皆因官处遭伤孤寡者只为财神被刼」
 * 语证④（@438188）：「去煞留官方论福去官留煞不为卑」
 * 语证⑤（@438260）：「岂知遇正官却终俸禄逢七煞乃有声名」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①食神制煞逢枭——食神透+七煞透+偏印透→枭神夺食煞无制克身（不贫则夭警示）；对照食煞透无枭→制煞成格
 * ②阳刃重婚/伤官再嫁——刃≥2（多则伤妻重婚警示）；伤官≥2（多则伤夫再嫁警示）
 * ③背禄/逐马——正官透+伤官透（官处遭伤背禄）→贫贱警示；正财透+劫财透（财神被劫逐马）→孤寡警示
 * ④官煞去留——官煞混杂（齐透）+伤官透去官留煞（清）→吉；+刃现/煞合去煞留官→吉
 * ⑤正官俸禄/七煞声名——正官透无伤无混→俸禄定性；七煞透有制（食制/印化/刃合）→声名定性
 * 与既有实现差异（查重 2026-10-02）：
 * - ①后半（伤官无财虽巧必贫）已由 bazi_shangguan_lun.ts L7 实装（无财无印无官无煞口径），本批不重复，仅实装食神制煞逢枭；
 * - ③官煞混杂已由 bazi_mingtong_xiongsha.ts ④实装（印/食分层），本批④为去留细法（伤官去官/刃合去煞方向性），语境不同；
 * - ⑤与 bazi_zhengguan_lun（正官格总纲）、bazi_pianguan_lun（专煞格）语境不同：本条为正官/七煞定性对举。
 * 诚实不实装：①「男以财为妻/女以官为夫」性别字段不可得（通用注记中性别口径）②「复行伤官运/劫财运」岁运细法③「甲用戊巳居巳午为旺/甲用庚辛居巳子为生」（取象举例非通则）④「俸禄」官阶映射。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu4Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu4Report {
  hits: YuanliFu4Hit[];
  summary: string | null;
}

const Q1 = '伤官无财可倚虽巧必贫食神制煞逢枭不贫则夭';
const Q2 = '男多阳刃必重婚女犯伤官须再嫁';
const Q3 = '贫贱者皆因官处遭伤孤寡者只为财神被刼';
const Q4 = '去煞留官方论福去官留煞不为卑';
const Q5 = '岂知遇正官却终俸禄逢七煞乃有声名';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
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

export function assessYuanliFu4(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu4Report {
  const empty: YuanliFu4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: YuanliFu4Hit[] = [];

  const has = (s: string) => shiShens.includes(s);
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const hasShi = has('食神');
  const hasShang = has('伤官');
  const hasSha = has('七煞');
  const hasGuan = has('正官');
  const hasPianYin = has('偏印');
  const hasJieCai = has('劫财');
  const hasCai = has('正财') || has('偏财');
  const renZhi = REN[dayGan];
  const renCount = renZhi ? zhis.filter((z) => z === renZhi).length : 0;
  const shangCount = count('伤官');

  // ①食神制煞逢枭（伤官无财已由 shangguan_lun L7 实装不重复）
  if (hasShi && hasSha && hasPianYin) {
    hits.push({ rank: '食神制煞逢枭', verdict: '食神制煞逢枭——枭神夺食煞无制克身（不贫则夭警示）', quote: Q1 });
  } else if (hasShi && hasSha) {
    hits.push({ rank: '食神制煞', verdict: '食神制煞成格——制煞为权（不逢枭则贵）', quote: Q1 });
  }
  // ②阳刃重婚/伤官再嫁（多则尅制细法）
  if (renZhi && renCount >= 2) {
    hits.push({ rank: '阳刃重婚', verdict: `阳刃多见（${dayGan}刃${renZhi}×${renCount}）——多则伤妻重婚警示（通用注记）`, quote: Q2 });
  }
  if (shangCount >= 2) {
    hits.push({ rank: '伤官再嫁', verdict: `伤官多见（×${shangCount}）——多则伤夫再嫁警示（通用注记）`, quote: Q2 });
  }
  // ③背禄/逐马
  if (hasGuan && hasShang) {
    hits.push({ rank: '背禄', verdict: '官处遭伤（正官透+伤官透）——背禄无官贫贱警示', quote: Q3 });
  }
  if (hasCai && hasJieCai) {
    hits.push({ rank: '逐马', verdict: '财神被劫（财透+劫财透）——逐马无妻孤寡警示', quote: Q3 });
  }
  // ④官煞去留（混杂已由 mingtong_xiongsha ④分层实装；本批为去留方向细法）
  if (hasGuan && hasSha) {
    if (hasShang) {
      hits.push({ rank: '去官留煞', verdict: '官煞混杂得伤官去官留煞——去留清纯不作混杂论（吉）', quote: Q4 });
    } else if (renZhi && zhiSet.has(renZhi)) {
      hits.push({ rank: '去煞留官', verdict: '官煞混杂得刃合去煞留官——去留清纯方论福（吉）', quote: Q4 });
    }
  }
  // ⑤正官俸禄/七煞声名（定性对举）
  if (hasGuan && !hasShang && !(hasGuan && hasSha)) {
    hits.push({ rank: '正官俸禄', verdict: '遇正官却终俸禄——正官清纯定性', quote: Q5 });
  }
  if (hasSha && (hasShi || hasPianYin || (renZhi && zhiSet.has(renZhi)))) {
    hits.push({ rank: '七煞声名', verdict: '逢七煞乃有声名——煞有制化（食制/印化/刃合）定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批四（定性注记不评总分）：食神制煞逢枭/阳刃重婚伤官再嫁/背禄逐马/官煞去留/正官七煞对举';
  return { hits, summary };
}
