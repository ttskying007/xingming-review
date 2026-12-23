/**
 * B2013 明通赋·凶煞诸忌篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十八段·沐浴逢煞/阳关阴关/伤官见官/官煞混杂/官库冲开）
 * 语证①（@432340）：「若也沐浴逢煞魄徃酆都元犯再伤魂归岳府」（注：怕裸形逢煞柱无食神可解岁运再见则死）
 * 语证②（@432500）：「畏煞逢煞则夭忧关落关即亡」（注：甲见辰壬见丑庚见戌丙见未申皆阳关曰重；乙见辰癸见丑辛见戌丁见未申为阴关稍轻）
 * 语证③（@433060）：「伤官见官祸患百端逐马逢马劳苦千般」（注：伤官见官惟有财星可以解伤之毒劝官之怒转祸为祥）
 * 语证④（@433300）：「官煞混杂贱患兮兄弟太多分防兮喜印无制能文喜制无印能武制印俱有碌碌难成」（注：有化莫制有制莫化制化太多则煞无气）
 * 语证⑤（@433960）：「官禄尅破夭死兮库墓冲防无食兮」（注：甲以丑为官库要得未字冲开用未不可见二丑有丑不可见二未又忌丁丑丁未丁伤辛官见癸未癸丑癸水能制丁火己丑己未巳土能生辛官）
 * 判据（四柱结构可计算项·严格口径）：
 * ①沐浴逢煞——日支=日干沐浴（败地）+七煞透+柱无食神制无印化（裸形逢煞；岁运细法不实装）
 * ②阳关阴关——四支见关字：甲/壬/庚/丙日→阳关（重）；乙/癸/辛/丁日→阴关（轻）；关字表=辰丑戌未申（依注各干所犯）
 * ③伤官见官——月令藏主气=伤官+官星透；财透→财解分层（转祸为祥）；无财→祸患百端
 * ④官煞混杂——官星与七煞并透；印透→喜印能文；食制→喜制能武；制印俱有→碌碌难成
 * ⑤官库冲开——甲日+支丑（辛官之库）+支未冲开+丑未各恰一+干无丁（丁伤辛官）；癸/己透→制丁/生官解救注记
 * 诚实不实装：①「元犯再伤魂归岳府」岁运再犯细法；②「引合关煞」丙辛合+壬克横夭例（含命例丙戌丁酉辛酉乙未壬申）；③「中下灭绝倒冲」壬戌行壬辰运例（运细法）；④「逐马逢马」官煞制刃细法（与 B1851 羊刃带刃批重复口径）；⑤「枭印相杂财马盗气」偏正强弱分法；⑥「日主最宜健旺用神不可损伤」总评语（评分项）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongXiongHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongXiongReport {
  hits: MingTongXiongHit[];
  summary: string | null;
}

const Q1 = '若也沐浴逢煞魄徃酆都元犯再伤魂归岳府';
const Q2 = '畏煞逢煞则夭忧关落关即亡';
const Q3 = '伤官见官祸患百端逐马逢马劳苦千般';
const Q4 = '喜印无制能文喜制无印能武制印俱有碌碌难成';
const Q5 = '官禄尅破夭死兮库墓冲防无食兮';

// 十干沐浴（败地）
const MU_YU: Record<string, string> = { 甲: '子', 乙: '巳', 丙: '卯', 丁: '申', 戊: '卯', 己: '申', 庚: '午', 辛: '亥', 壬: '酉', 癸: '寅' };
// 十干我克/克我五行（用于十神判定）
const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
// 支藏主气
const ZHI_ZHU: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
// 官库（注：甲以丑为官库——辛金库于丑）
const GUAN_KU: Record<string, string> = { 甲: '丑', 乙: '辰', 丙: '未', 丁: '戌', 戊: '未', 己: '戌', 庚: '丑', 辛: '辰', 壬: '辰', 癸: '戌' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

// 阳关阴关字表（依注：辰丑戌未申；各干犯不同字，此处按注列全表）
const YANG_GUAN: Record<string, string[]> = { 甲: ['辰'], 丙: ['未', '申'], 庚: ['戌'], 壬: ['丑'] };
const YIN_GUAN: Record<string, string[]> = { 乙: ['辰'], 丁: ['未', '申'], 辛: ['戌'], 癸: ['丑'] };

export function assessMingTongXiongSha(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): MingTongXiongReport {
  const empty: MingTongXiongReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const dayZhi = zhis[2];
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));

  const hits: MingTongXiongHit[] = [];

  // ①沐浴逢煞：日支=沐浴+七煞透+无食制无印化
  if (dayZhi === MU_YU[dayGan] && shiShens.includes('七煞')) {
    const hasShi = shiShens.includes('食神');
    const hasYin = shiShens.includes('正印') || shiShens.includes('偏印');
    if (!hasShi && !hasYin) {
      hits.push({
        rank: '沐浴逢煞',
        verdict: `沐浴逢煞——${dayGan}日坐${dayZhi}（沐浴裸形之地）+七煞透+柱无食神制无印化（魄往酆都；岁运细法不实装）`,
        quote: Q1,
      });
    }
  }

  // ②阳关阴关：支见关字
  if (YANG_GUAN[dayGan]) {
    const guan = YANG_GUAN[dayGan].filter((z) => zhiSet.has(z));
    if (guan.length > 0) {
      hits.push({
        rank: '阳关',
        verdict: `阳关——${dayGan}日支见${guan.join('')}（阳关曰重；忧关落关即亡）`,
        quote: Q2,
      });
    }
  } else if (YIN_GUAN[dayGan]) {
    const guan = YIN_GUAN[dayGan].filter((z) => zhiSet.has(z));
    if (guan.length > 0) {
      hits.push({
        rank: '阴关',
        verdict: `阴关——${dayGan}日支见${guan.join('')}（阴关稍轻）`,
        quote: Q2,
      });
    }
  }

  // ③伤官见官：月令藏主气=伤官+官透；财透解
  if (ZHI_ZHU[monthZhi] && shiShen(dayGan, ZHI_ZHU[monthZhi]) === '伤官' && shiShens.includes('正官')) {
    const hasCai = shiShens.includes('正财') || shiShens.includes('偏财');
    hits.push({
      rank: '伤官见官',
      verdict: hasCai
        ? '伤官见官（有解）——月令伤官+官星透+财星透（财可解伤之毒劝官之怒转祸为祥）'
        : '伤官见官（无解）——月令伤官+官星透+柱无财星（祸患百端）',
      quote: Q3,
    });
  }

  // ④官煞混杂：官+煞并透；印/食分层
  const hasGuan = shiShens.includes('正官');
  const hasSha = shiShens.includes('七煞');
  if (hasGuan && hasSha) {
    const hasYin = shiShens.includes('正印') || shiShens.includes('偏印');
    const hasShi = shiShens.includes('食神') || shiShens.includes('伤官');
    const split = hasYin && hasShi
      ? '制印俱有（制化太多煞无气碌碌难成）'
      : hasYin
        ? '喜印无制（印能化煞）能文'
        : hasShi
          ? '喜制无印（食能制煞）能武'
          : '混杂无制化（贱患）';
    hits.push({
      rank: '官煞混杂',
      verdict: `官煞混杂——官星七煞并透（${split}）`,
      quote: Q4,
    });
  }

  // ⑤官库冲开：甲日+丑+未冲开+丑未各恰一+干无丁
  const ku = GUAN_KU[dayGan];
  if (ku) {
    const chongKu = ku === '丑' ? '未' : ku === '未' ? '丑' : ku === '辰' ? '戌' : ku === '戌' ? '辰' : null;
    if (chongKu) {
      const kuCount = zhis.filter((z) => z === ku).length;
      const chongCount = zhis.filter((z) => z === chongKu).length;
      const hasDing = ganSet.has('丁');
      if (kuCount === 1 && chongCount === 1 && !hasDing) {
        const hasGui = ganSet.has('癸');
        const hasJi = ganSet.has('己');
        hits.push({
          rank: '官库冲开',
          verdict: `官库冲开——${dayGan}日支${ku}（官库）+${chongKu}冲开+库冲各恰一+干无丁伤${ku === '丑' ? '辛' : ''}官${hasGui || hasJi ? '（癸制丁/己生官有救注记）' : ''}（库墓冲防）`,
          quote: Q5,
        });
      }
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋凶煞诸忌篇（定性注记不评总分）：沐浴逢煞/阳关阴关/伤官见官/官煞混杂/官库冲开';
  return { hits, summary };
}
