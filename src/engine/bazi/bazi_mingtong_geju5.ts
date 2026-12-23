/**
 * B1991 明通赋·格局五篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第八段）
 * 语证①（@426260）：「胎生元命无财星为赤子承恩之宠」
 *   （注：此庚寅辛卯甲申乙酉等日皆本主天元自坐絶地为胎生之宫即胞胎格也其生甚微所以喜印绶怕财尅）
 * 语证②（@426320）：「岁月正官七煞混淆人下贱时日独强专制职重权高月时七煞正官杂乱病交侵岁运冲开合去官清名显犹嫌过制最忌争强」
 *   （注：四柱纯煞有制定居一品之尊畧见一位正官官煞混杂反贱类有去官留煞亦有去煞留官）
 * 语证③（@426650）：「天元无气却宜中下兴隆」
 *   （注：此印绶格也如甲乙生于冬月天元无气地支有亥子水生木为兴隆）
 * 语证④（@426830）：「年本偏官须忌始终尅害」
 *   （注：此岁德格也如甲日逢庚申太岁为年上偏官一名元神一名孤辰）
 * 判据（四柱结构可计算项）：
 * ①胞胎格——日柱干支自坐绝地（注列庚寅/辛卯/甲申/乙酉）+天干无财星（喜印怕财）
 * ②官煞混杂有制——月支主气=正官或七煞+官煞两见（混杂）+合去在位（他柱干合煞干或支合）→ 官清名显
 * ③天元无气印扶——月令失令（日主不得月令生扶）+地支印星（正偏印主气支）≥2（中下兴隆）
 * ④年本偏官——年干=七煞+日主无财星生煞（忌始终克害：须印或食制在位则减凶）
 * 诚实不实装：①岁运冲开合去/行官旺运变鬼为官（须大运）；②命例引证（壬子甲辰己卯壬申/乙酉乙酉乙酉甲申）
 * 扩展；③张侍郎例「庚旺辛衰去煞留官」逐字推演（按传文四柱不可考）；④岁德格纳音细辨。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj5Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj5Report {
  hits: MingTongGj5Hit[];
  summary: string | null;
}

const Q1 = '胎生元命无财星为赤子承恩之宠';
const Q2 = '岁运冲开合去官清名显犹嫌过制最忌争强';
const Q3 = '天元无气却宜中下兴隆';
const Q4 = '年本偏官须忌始终尅害';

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
const GAN_KE: Record<string, string> = { 甲: '己', 乙: '庚', 丙: '辛', 丁: '壬', 戊: '癸', 己: '甲', 庚: '乙', 辛: '丙', 壬: '丁', 癸: '戊' };
// 日主五行 => 印星五行（生我）
const YIN_WU: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };

// 注列胞胎（自坐绝地）日柱
const BAO_TAI = new Set(['庚寅', '辛卯', '甲申', '乙酉']);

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

export function assessMingTongGeJu5(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj5Report {
  const empty: MingTongGj5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj5Hit[] = [];

  // ①胞胎格：日柱自坐绝地（庚寅/辛卯/甲申/乙酉）+天干无财星
  const riZhu = dayGan + zhis[2];
  const hasCai = has('正财') || has('偏财');
  if (BAO_TAI.has(riZhu) && !hasCai) {
    hits.push({
      rank: '胞胎格',
      verdict: `胞胎格——日柱${riZhu}天元自坐绝地+四柱天干无财星（喜印绶怕财尅；赤子承恩之宠）`,
      quote: Q1,
    });
  }

  // ②官煞混杂有制：月支主气=官/煞+混杂（年月时干官煞两见）+合去在位
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if (monthSS === '正官' || monthSS === '七煞') {
    const hasGuan = has('正官');
    const hasSha = has('七煞');
    if (hasGuan && hasSha) {
      // 合去在位：四柱有与他干相合的官/煞干（隔四合简化：官煞干被日干以外相合——按甲己/乙庚/丙辛/丁壬/戊癸）
      const HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
      const guanShaGans = otherGans.filter((g) => {
        const s = ss(dayGan, g);
        return s === '正官' || s === '七煞';
      });
      const heZai = guanShaGans.some((g) => otherGans.some((h) => h !== g && HE[h] === g));
      if (heZai) {
        hits.push({
          rank: '官煞混杂有制',
          verdict: `官煞混杂有制——月令${monthSS}+官煞两见混杂+合去在位（去官留煞/去煞留官；官清名显）`,
          quote: Q2,
        });
      }
    }
  }

  // ③天元无气印扶：月令失令（月支主气非印非比劫）+印星主气支≥2
  const dayWu = ZHU[dayGan];
  const yinWu = YIN_WU[dayWu];
  const monthMain = CANG[zhis[1]];
  const monthIsBang = ZHU[monthMain] === dayWu || SHENG[ZHU[monthMain]] === dayWu;
  const yinZhiCount = zhis.filter((z) => ZHU[CANG[z]] === yinWu).length;
  if (!monthIsBang && yinZhiCount >= 2) {
    hits.push({
      rank: '天元无气印扶',
      verdict: `天元无气印扶——月令${zhis[1]}失令+地支${yinWu}印星主气${yinZhiCount}支（中下兴隆；天元太弱内有弱处复生）`,
      quote: Q3,
    });
  }

  // ④年本偏官：年干=七煞+制化在位（印透化煞或食伤制煞）则减凶为岁德
  if (ss(dayGan, gans[0]) === '七煞') {
    const zhiHua = has('正印') || has('偏印') || has('食神') || has('伤官');
    if (zhiHua) {
      hits.push({
        rank: '年本偏官',
        verdict: `年本偏官——年干${gans[0]}七煞（岁德/元神/孤辰）+印食制化在位（忌始终克害得制减凶）`,
        quote: Q4,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局五篇（定性注记不评总分）：胞胎格/官煞混杂有制/天元无气印扶/年本偏官';
  return { hits, summary };
}
