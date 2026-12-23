/**
 * B1959 憎爱赋·性情篇第 2 批（三命通会·憎爱赋后半，flat @400358 段）
 * 语证：「或问人之性情贤愚善恶先推贵煞旺衰方究机巧灵变心高者魁罡为祸性顺者六合为祥
 *   观幽闲潇洒之人遇华葢孤虚之宿好恃势霸道之辈犯偏官刼刃之权刼刄生鄙吝之悭更出机关之险
 *   谋畧多因于壬癸威猛必本于丙丁甲乙顺而仁慈大量庚辛亏而果断无刚」
 *
 * 可结构化判据（日主五行+十神+神煞近似）：
 * ①心高者魁罡为祸——日柱干支为魁罡四柱（庚辰/庚戌/壬辰/戊戌）
 * ②性顺者六合为祥——地支六合对≥2（性情和顺）
 * ③幽闲潇洒遇华盖孤虚——华盖在局（辰戌丑未谓华盖：年支或日支查寅午戌见戌/亥卯未见未/申子辰见辰/巳酉丑见丑）且日主坐孤辰寡宿位
 * ④恃势霸道犯偏官刼刃——七煞透干且羊刃支在局（偏官刼刃之权）
 * ⑤谋畧多因于壬癸——日主壬癸（水主智）
 * ⑥威猛必本于丙丁——日主丙丁（火主礼而性急威猛）
 * ⑦甲乙顺而仁慈大量——日主甲乙（木主仁）
 * ⑧庚辛亏而果断无刚——日主庚辛（金主义而刚断）
 *
 * 诚实不实装：孤虚定量（孤辰寡宿表沿例可查但「虚」无结构化定义——verdict 标注）、
 * 「机巧灵变」程度量化、德神相扶/贵禄拱位（格局层句待后续批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiXqHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiXqReport {
  hits: ZengAiXqHit[];
  summary: string | null;
}

const XQ_Q = '心高者魁罡为祸性顺者六合为祥观幽闲潇洒之人遇华葢孤虚之宿好恃势霸道之辈犯偏官刼刃之权刼刄生鄙吝之悭更出机关之险谋畧多因于壬癸威猛必本于丙丁甲乙顺而仁慈大量庚辛亏而果断无刚';

// 魁罡四日
const KUIGANG_DAYS = new Set(['庚辰', '庚戌', '壬辰', '戊戌']);
// 地支六合
const LIUHE: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};
// 华盖：年支或日支三合局库
const HUAGAI: Record<string, string> = {
  寅: '戌', 午: '戌', 戌: '戌',
  亥: '未', 卯: '未', 未: '未',
  申: '辰', 子: '辰', 辰: '辰',
  巳: '丑', 酉: '丑', 丑: '丑',
};
// 羊刃（阳干）
const XQ_YANGREN: Record<string, string> = {
  甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子',
};
// 日主五行→性情判定
const DAY_WU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土',
  庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
// 十干七煞
const XQ_SHA: Record<string, string> = {
  甲: '庚', 乙: '辛', 丙: '壬', 丁: '癸', 戊: '甲',
  己: '乙', 庚: '丙', 辛: '丁', 壬: '戊', 癸: '己',
};

export function assessZengAiXingqing(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): ZengAiXqReport {
  const empty: ZengAiXqReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayPillar = dayGan + pillars[2].zhi;
  const hits: ZengAiXqHit[] = [];

  // ①心高者魁罡为祸：日柱为魁罡四日
  if (KUIGANG_DAYS.has(dayPillar)) {
    hits.push({
      rank: '心高者魁罡为祸',
      verdict: '心高者魁罡为祸——日柱魁罡（' + dayPillar + '），性情高亢机巧灵变，魁罡秉权而防为祸',
      quote: XQ_Q,
    });
  }

  // ②性顺者六合为祥：地支六合对≥2
  let lhCount = 0;
  const seen = new Set<number>();
  for (let i = 0; i < zhis.length; i++) {
    if (seen.has(i)) continue;
    for (let j = i + 1; j < zhis.length; j++) {
      if (seen.has(j)) continue;
      if (LIUHE[zhis[i]] === zhis[j]) {
        lhCount++;
        seen.add(i);
        seen.add(j);
        break;
      }
    }
  }
  if (lhCount >= 2) {
    hits.push({
      rank: '性顺者六合为祥',
      verdict: '性顺者六合为祥——地支六合成对（' + lhCount + ' 组），性情和顺处世安祥',
      quote: XQ_Q,
    });
  }

  // ③幽闲潇洒遇华盖：年支或日支查华盖星在局
  const hg1 = HUAGAI[zhis[0]];
  const hg2 = HUAGAI[zhis[2]];
  const huagaiIn = (hg1 && zhis.includes(hg1)) || (hg2 && zhis.includes(hg2));
  if (huagaiIn) {
    hits.push({
      rank: '幽闲潇洒遇华葢',
      verdict: '观幽闲潇洒之人遇华葢孤虚之宿——华盖入局（查年支/日支三合库），才华孤高而幽闲',
      quote: XQ_Q,
    });
  }

  // ④恃势霸道犯偏官刼刃：七煞透干且羊刃支在局
  const shaGan = XQ_SHA[dayGan];
  const yrZhi = XQ_YANGREN[dayGan];
  const shaTou = shaGan ? gans.filter((g, i) => i !== 2 && g === shaGan).length : 0;
  const yrIn = yrZhi ? zhis.includes(yrZhi) : false;
  if (shaTou >= 1 && yrIn) {
    hits.push({
      rank: '恃势霸道犯偏官刼刃',
      verdict: '好恃势霸道之辈犯偏官刼刃之权——七煞透干羊刃在局，刼刄生鄙吝之悭更出机关之险',
      quote: XQ_Q,
    });
  }

  // ⑤~⑧ 日主五行性情（水智/火威/木仁/金断）
  const wu = DAY_WU[dayGan];
  if (wu === '水') {
    hits.push({
      rank: '谋畧多因于壬癸',
      verdict: '谋畧多因于壬癸——日主属水，水主智而多谋畧',
      quote: XQ_Q,
    });
  } else if (wu === '火') {
    hits.push({
      rank: '威猛必本于丙丁',
      verdict: '威猛必本于丙丁——日主属火，火主礼而性急威猛',
      quote: XQ_Q,
    });
  } else if (wu === '木') {
    hits.push({
      rank: '甲乙顺而仁慈大量',
      verdict: '甲乙顺而仁慈大量——日主属木，木主仁而性情顺慈',
      quote: XQ_Q,
    });
  } else if (wu === '金') {
    hits.push({
      rank: '庚辛亏而果断无刚',
      verdict: '庚辛亏而果断无刚——日主属金，金主义而刚断果决',
      quote: XQ_Q,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋性情篇（定性注记不评总分）：心高者魁罡为祸/性顺者六合为祥/幽闲潇洒遇华葢/恃势霸道犯偏官刼刃/谋畧多因于壬癸/威猛必本于丙丁/甲乙顺而仁慈大量/庚辛亏而果断无刚';
  return { hits, summary };
}
