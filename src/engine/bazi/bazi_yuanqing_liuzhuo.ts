// ===================================================================
// B3306（六百九十六）《三命通会》卷六「源清流浊 / 源浊流清」机判
//
// 语证（docs/gj/txt/sanming_tonghui.txt 卷六，紧接「当忧不忧」后）：
//   「源清流浊：天干用神年月通气生旺得助，日时引日主用神无力或衰败死絶之地，
//    或早年运吉后运无气，必主晚年孤穷。」
//   「源浊流清：年月财官用神败絶或空亡早年艰苦，日时却引财官用神生旺之地，
//    必主中末荣华。月令运元主初年得失，日主中年时为结果。月令力轻，日时引旺，
//    故主先贫后富。」
//
// 判据（本批简化实装，口径见下，登记项见文件尾）：
//   · 源 = 年月两柱（月令在内）；流 = 日时两柱。
//   · 「见用神」＝ 干五行 = 用神，或 支本气五行 = 用神，或 支本气生用神（得助）。
//   · 「引死絶」＝ 流支中至少一支令用神五行处 衰/病/死/墓/绝（五行十二宫表）。
//   · 「引生旺」＝ 流支中至少一支令用神五行处 长生/冠带/临官/帝旺。
//   · 源清流浊：源见用神 且 流不见用神 且 流引死絶 → 晚年孤穷（初旺末衰）。
//   · 源浊流清：(源不见用神 或 年月用神支落旬空) 且 流见用神 且 流引生旺 → 先贫后富。
//   · 两面互斥（同一命局只出一面）；两面皆不成立则不注（不臆断）。
//
// 诚实登记（不实装）：
//   · 「或早年运吉后运无气」——大运级判断（本批只做命局年月/日时结构面）；
//   · 「月令运元主初年得失」运元细节——月令已计入源柱，但「运元」专指行运起点，另评；
//   · 与《兰台妙选》「源清流浊，天乙星嗔」（水命土多，bazi_miaoxuan_geju）为**同名异义**，
//     两处并存不合并（语料各自独立）。
// ===================================================================

import { getElement, generates } from './bazi_wuxing_utils.ts';
import { ZHI_CANG_GAN } from './bazi_engine.ts';
import { WX12 } from './bazi_juan6_zage2.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const WEAK_STATES = new Set(['衰', '病', '死', '墓', '绝']);
const STRONG_STATES = new Set(['长生', '冠带', '临官', '帝旺']);

export const YUAN_QING_QUOTE =
  '源清流浊天干用神年月通气生旺得助日时引日主用神无力或衰败死絶之地或早年运吉后运无气必主晚年孤穷';
export const YUAN_ZHUO_QUOTE =
  '源浊流清年月财官用神败絶或空亡早年艰苦日时却引财官用神生旺之地必主中末荣华';

export interface YuanQingHit {
  grid: '源清流浊' | '源浊流清';
  verdict: string;
  quote: string;
}

/** 该柱是否「见用神」（干透 / 支本气 / 支本气生助） */
function seesYong(p: PillarLite, yong: string): boolean {
  const ganEl = getElement(p.gan);
  if (ganEl === yong) return true;
  const benqi = (ZHI_CANG_GAN[p.zhi] || [])[0];
  if (!benqi) return false;
  const benqiEl = getElement(benqi);
  return benqiEl === yong || generates(benqiEl, yong);
}

/** 该柱支是否令用神五行处指定状态集合 */
function zhiStateIn(p: PillarLite, yong: string, states: Set<string>): string | null {
  const idx = ZHI.indexOf(p.zhi);
  if (idx < 0) return null;
  const st = WX12[yong]?.[idx];
  return st && states.has(st) ? st : null;
}

/**
 * B3306：源清流浊 / 源浊流清判定（命局年月/日时结构面）。
 *
 * @param pillars 四柱（年/月/日/时）
 * @param dayGan 日干（预留：现判据以用神五行为主，未直接用日干）
 * @param yongShen 正用神五行（如「木」）
 * @param kongwangBranches 日柱旬空双支
 */
export function assessYuanQingLiuZhuo(
  pillars: PillarLite[],
  dayGan: string,
  yongShen: string,
  kongwangBranches: string[],
): YuanQingHit[] {
  void dayGan;
  const hits: YuanQingHit[] = [];
  if (pillars.length < 4 || !yongShen) return hits;
  const [y, m, d, h] = pillars;
  const source = [y, m];
  const flow = [d, h];

  const sourceSees = source.some((p) => seesYong(p, yongShen));
  const flowSees = flow.some((p) => seesYong(p, yongShen));
  // 「日时引…之地」按诗「年月生旺日时枯」「日时生旺过年月」取**日时俱至**（两支皆中）
  const flowWeak = flow
    .map((p) => zhiStateIn(p, yongShen, WEAK_STATES))
    .filter((s): s is string => !!s);
  const flowStrong = flow
    .map((p) => zhiStateIn(p, yongShen, STRONG_STATES))
    .filter((s): s is string => !!s);
  const flowWeakAll = flowWeak.length === flow.length;
  const flowStrongAll = flowStrong.length === flow.length;
  // 年月用神支落旬空（「败絶或空亡」）
  const sourceKong = source.some(
    (p) => kongwangBranches.includes(p.zhi) && (ZHI_CANG_GAN[p.zhi] || []).some((g) => getElement(g) === yongShen || generates(getElement(g), yongShen)),
  );

  // ① 源清流浊：源旺流弱（初旺末衰）
  // 日时纵有藏干残根，若引至衰/病/死/墓/绝之地仍属「流浊」（语料「引至衰败死絶之地」为主判）
  if (sourceSees && flowWeakAll) {
    hits.push({
      grid: '源清流浊',
      verdict: `用神${yongShen}于年月通气得助，而日时俱引至${flowWeak.join('/')}之地——晚年孤穷（初旺末衰）`,
      quote: YUAN_QING_QUOTE,
    });
    return hits;
  }

  // ② 源浊流清：源弱/源空而流旺（先贫后富）
  if ((!sourceSees || sourceKong) && flowSees && flowStrongAll) {
    hits.push({
      grid: '源浊流清',
      verdict: `年月用神${yongShen}${sourceKong ? '落旬空' : '不见'}（早年艰苦），日时引至${flowStrong.join('/')}之地——中末荣华（先贫后富）`,
      quote: YUAN_ZHUO_QUOTE,
    });
  }

  return hits;
}
