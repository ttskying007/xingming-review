/**
 * B1997 明通赋·格局八篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十段）
 * 语证①（@427490）：「惟官印最宜相防德政加封」
 *   （注：此官印格也如甲日得辛为官又有癸为印或地支有酉子字皆是官印于身二尅一生阴阳配合……要本身与官印相等乃极品贵也）
 * 语证②（@427640）：「有禄马极喜同居官能称职」
 *   （注：此财官格也如甲日见巳丑巳酉及壬午癸巳等日之类是禄马同居……须要本身力旺）
 * 语证③（@427770）：「印绶逢煞则发逢合则晦逢财则灾破合去财亦发」
 *   （注：逢煞谓之印頼煞生功名显达若遇偏财合去正财尅去皆主灾晦）
 * 语证④（@427910）：「建禄遇官则贵遇财则富遇印则秀败财破印尤吉」
 *   （注：建禄则身旺故用官用印用财皆吉有败财羊刃比肩则身太旺皆足以刼我之财）
 * 语证⑤（@428040）：「官煞两停喜者存之憎者去之」
 *   （注：官煞不可并用……或去煞留官或去官留煞各从其有力而重者用之）
 * 判据（四柱结构可计算项）：
 * ①官印相函——官星透干+印星透干（二尅一生：官生印印生身）+无财星坏印（逢财则灾）
 * ②禄马同居——日支=日主禄位（临官）+日支藏财星（禄马同宫）；或官财两透+身强
 * ③印绶逢煞则发——月支主气=正印/偏印+七煞透干+无财星透（赖煞生）
 * ④建禄三吉——月支=禄位（建禄）+官/财/印透干≥1（用官用印用财皆吉）+无比劫败财破格
 * ⑤去留舒配——官煞两透（两停）+有合去其一（干五合在位）→ 存官去煞或存煞去官
 * 诚实不实装：①飞天禄马格（倒冲禄马须查地支暗合——本段赋文「日月倒冲官禄无填无绊」注无展开，另批）；
 * ②官印「极品贵/随力量升降」评分；③印绶「比肩破合去财」细法；④岁运生扶（岁遇命强进爵）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj8Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj8Report {
  hits: MingTongGj8Hit[];
  summary: string | null;
}

const Q1 = '惟官印最宜相防德政加封';
const Q2 = '有禄马极喜同居官能称职';
const Q3 = '印绶逢煞则发逢合则晦逢财则灾破合去财亦发';
const Q4 = '建禄遇官则贵遇财则富遇印则秀败财破印尤吉';
const Q5 = '官煞两停喜者存之憎者去之';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
// 禄位（临官）：甲寅/乙卯/丙戊巳/丁己午/庚申/辛酉/壬亥/癸子
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu8(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj8Report {
  const empty: MingTongGj8Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj8Hit[] = [];

  // ①官印相函：官透+印透+无财星透（财坏印则灾）
  if (has('正官') && (has('正印') || has('偏印')) && !has('正财') && !has('偏财')) {
    hits.push({
      rank: '官印相函',
      verdict: `官印相函——官星透干+印星透干（二尅一生官生印印生身）+无财星坏印（德政加封；本身与官印相等乃极品贵）`,
      quote: Q1,
    });
  }

  // ②禄马同居：日支=禄位+日支藏干含财星
  const riZhi = zhis[2];
  const cangRi = CANG[riZhi];
  const riCai = ss(dayGan, cangRi);
  const luZhi = LU[dayGan];
  if (riZhi === luZhi && (riCai === '正财' || riCai === '偏财')) {
    hits.push({
      rank: '禄马同居',
      verdict: `禄马同居——日支${riZhi}为${dayGan}日禄位+支藏${cangRi}财星（禄马同宫本身力旺官能称职）`,
      quote: Q2,
    });
  }

  // ③印绶逢煞则发：月支主气=印+七煞透+无财透
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if ((monthSS === '正印' || monthSS === '偏印') && has('七煞') && !has('正财') && !has('偏财')) {
    hits.push({
      rank: '印绶逢煞',
      verdict: `印绶逢煞则发——月令${zhis[1]}印绶格+七煞透干（印赖煞生功名显达）+无财星坏印`,
      quote: Q3,
    });
  }

  // ④建禄三吉：月支=禄位+官/财/印透≥1+无比劫
  if (zhis[1] === luZhi) {
    const yongJi = has('正官') || has('正财') || has('偏财') || has('正印') || has('偏印');
    const hasBiJian = has('比肩') || has('劫财');
    if (yongJi && !hasBiJian) {
      hits.push({
        rank: '建禄三吉',
        verdict: `建禄三吉——月支${zhis[1]}建禄身旺+官/财/印透干可用（遇官贵遇财富遇印秀）+无比劫败财`,
        quote: Q4,
      });
    }
  }

  // ⑤去留舒配：官煞两停（两透）+干五合合去其一
  if (has('正官') && has('七煞')) {
    const guanShaGans = otherGans.filter((g) => {
      const s = ss(dayGan, g);
      return s === '正官' || s === '七煞';
    });
    const heZai = guanShaGans.some((g) => otherGans.some((h) => h !== g && HE[h] === g));
    if (heZai) {
      hits.push({
        rank: '去留舒配',
        verdict: `去留舒配——官煞两停混杂+干五合合去其一（或去煞留官或去官留煞各从有力而重者）`,
        quote: Q5,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局八篇（定性注记不评总分）：官印相函/禄马同居/印绶逢煞/建禄三吉/去留舒配';
  return { hits, summary };
}
