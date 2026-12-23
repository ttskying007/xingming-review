/**
 * B2073 金鼎神秘赋批二（三命通会卷十二·金鼎神秘赋第二批五判据）
 * 语证①@449825「炎炎火秀在离宫（玉堂拜相）」②@449836「洋洋水徳宅坎位（金阙朝元→云水之仙）」
 * 语证③@449853「累犯纯阳定作空门之子」④@449879「父母难靠年月俱空」⑤@449889「妻子易亏日时并临」
 * 判据（定性注记不评总分）：
 * ①火秀离宫——丙/丁日+月支巳/午（离宫火位）+木透（木生火秀气）→ 玉堂拜相定性。
 * ②水德坎位——壬/癸日+月支亥/子（坎位水位）→ 金阙朝元/云水之仙定性。
 * ③纯阳空门——四柱天干全阳（甲丙戊庚壬，无阴干）→ 定作空门之子定性（liushi_rishiduan 纯阳条为庚申日时域细法——本批全四柱干纯阳口径语境不同首批）。
 * ④年月空亡——年支或月支落日柱旬空（六旬口径复用 jinsheng_4 推法）→ 父母难靠定性（kongwang 统一域 B1871 为总域——金鼎赋六亲断语语境首批）。
 * ⑤日时空亡——日支或时支落本旬空 → 妻子易亏定性（jinsheng_4「空亡却损于妻子」同构——金鼎赋「并临孤寡」加重语境首批，B2067 域共振合法）。
 * 查重（2026-10-04）：火秀/坎位——jinding_1 头注不实装名单提及（本批实装）+jinsheng_5 曲直域引注——首批；纯阳——liushi_rishiduan 庚申日时域细法——四柱全阳口径语境不同首批；华葢——nayin_annotation 引注——华葢孤寡僧道（@449810）留另批；空亡——kongwang 统一域+jinsheng_4——金鼎赋六亲断语双条首批。
 * 诚实不实装：①贵神入命遇竒仪必是公卿（@449812 竒仪域另批）②华葢临时值孤寡定为僧道（@449815 华葢域另批）③遇长生聪明/逢死败愚顽（十二长生域另批）④孤寡卯酉克战（孤寡域另批）⑤子午全居死墓走他乡（批三候选）⑥子午最嫌巳亥/卯酉切忌寅申（批三候选）⑦宅墓受煞/时落天中子少/合逢干头妻多/年中无气/月内逢空门户/日临絶位多离/时在墓中后嗣（批三候选）⑧合地秀天时/五行无气/四柱有伤/阴阳纯一/支干刑害/用神休囚/秀气浅薄（批三四候选）⑨刑尅军徒/辰戌狱吏/金水清贫/驿马红尘/魁罡屠宰/酉戌奴仆（批三四候选）⑩子午双包/干支一气/纯阳独尅/满盘印绶（批三候选）⑪年月并伤父母/年时并伤怙恃/年冲日/时冲年（六亲冲域批三候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding2Hit { rank: string; verdict: string; quote: string; }
export interface Jinding2Report { hits: Jinding2Hit[]; summary: string | null; }

const Q1 = '炎炎火秀在离宫';
const Q2 = '洋洋水徳宅坎位';
const Q3 = '累犯纯阳定作空门';
const Q4 = '父母难靠年月俱防空亡';
const Q5 = '妻子易亏日时并临';

const GAN_ORDER = '甲乙丙丁戊己庚辛壬癸';
const ZHI_ORDER = '子丑寅卯辰巳午未申酉戌亥';
const YANG_GANS = ['甲', '丙', '戊', '庚', '壬'];

export function assessJinding2(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding2Report {
  const empty: Jinding2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding2Hit[] = [];

  // ①火秀离宫（丙丁日+月巳午+木透）
  if ((dayGan === '丙' || dayGan === '丁') && (monthZhi === '巳' || monthZhi === '午')) {
    if (gans.some((g, i) => i !== 2 && (g === '甲' || g === '乙'))) {
      hits.push({ rank: '火秀离宫', verdict: dayGan + '火日+月支' + monthZhi + '（离宫）+木透生秀——玉堂拜相定性', quote: Q1 });
    }
  }
  // ②水德坎位（壬癸日+月亥子）
  if ((dayGan === '壬' || dayGan === '癸') && (monthZhi === '亥' || monthZhi === '子')) {
    hits.push({ rank: '水德坎位', verdict: dayGan + '水日+月支' + monthZhi + '（坎位）——金阙朝元云水之仙定性', quote: Q2 });
  }
  // ③纯阳空门（四柱天干全阳）
  if (gans.every((g) => YANG_GANS.includes(g))) {
    hits.push({ rank: '纯阳空门', verdict: '四柱天干全阳（' + gans.join('') + '）——累犯纯阳定作空门之子定性', quote: Q3 });
  }
  // 旬空推算（复用 jinsheng_4 口径：日柱定旬首）
  const dGi = GAN_ORDER.indexOf(dayGan);
  const dZi = ZHI_ORDER.indexOf(zhis[2]);
  let kong: string[] = [];
  if (dGi >= 0 && dZi >= 0 && (dZi - dGi + 12) % 2 === 0) {
    const xunIdx = (((dZi - dGi + 12) % 12) / 2) % 6;
    kong = [ZHI_ORDER[(10 + xunIdx * 2) % 12], ZHI_ORDER[(11 + xunIdx * 2) % 12]];
  }
  // ④年月空亡（年支或月支落日柱旬空）
  if (kong.length && (kong.includes(zhis[0]) || kong.includes(zhis[1]))) {
    hits.push({ rank: '年月空亡', verdict: '年支/月支落日柱旬空（空' + kong.join('') + '）——父母难靠定性', quote: Q4 });
  }
  // ⑤日时空亡（日支或时支落本旬空）
  if (kong.length && (kong.includes(zhis[2]) || kong.includes(zhis[3]))) {
    hits.push({ rank: '日时空亡', verdict: '日支/时支落本旬空（空' + kong.join('') + '）——妻子易亏定性（并临孤寡加重）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批二（定性注记不评总分）：火秀离宫/水德坎位/纯阳空门/年月空亡/日时空亡';
  return { hits, summary };
}
