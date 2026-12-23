/**
 * B1999 明通赋·格局九篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十一段）
 * 语证①（@428140）：「十干背禄喜见财丰败逢比肩逐马官煞俱有犹如去煞留官印助身强必定收功拜职」
 *   （注：此言伤官格也喜忌篇云十干背禄岁时喜见财星运至比肩号曰背禄逐马是也）
 * 语证②（@428280）：「五行食神许乘马盛祸生正印枭神官煞一来误致反贤败德枭神印旺立见破败伤身」
 *   （注：此言食神格也食神喜财怕枭官煞生印则枭愈旺）
 * 语证③（@428470）：「戊日午月勿作刃看时岁火多转为印绶」
 *   （注：羊刃与印同宫火多则印强故能转弱从强……如有己字透出仍以刃断……如癸亥戊午戊午戊午此命正合此论）
 * 语证④（@428710）：「丙日丑时非为背禄支干金旺反作赀财」
 *   （注：丙日生逢丑月丑中巳土伤官背禄主贫得干支庚辛金气旺盛土能生金却为财断须丙日健旺或寅午戌火局）
 * 判据（四柱结构可计算项）：
 * ①背禄喜财——月支主气=伤官+财星透干+无比肩透（比肩逐马则败）
 * ②食神怕枭——月支主气=食神+财星透（乘马盛）+偏印透（祸生枭神）→ 喜财与怕枭并见分层注记；
 *   官煞一来（官或煞透）则枭愈旺凶断
 * ③戊午转印——戊日午月+巳午未/火多（时支或岁支火）+己土不透 → 转印绶断；己透仍作刃断
 * ④丙丑转财——丙日丑月（伤官背禄）+庚辛透干或巳酉丑金局（支干金旺）→ 反作赀财
 * 诚实不实装：①「印助身强收功拜职」身强评分；②「运至比肩」岁运细法；③「官坐刃头刑/贵压三刑执政」段（另批）；
 * ④「德葢七煞安禅/花迎六合淫荡」段（另批）；⑤命例癸亥戊午戊午戊午全例推演扩展。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj9Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj9Report {
  hits: MingTongGj9Hit[];
  summary: string | null;
}

const Q1 = '十干背禄喜见财丰败逢比肩逐马官煞俱有犹如去煞留官印助身强必定收功拜职';
const Q2 = '五行食神许乘马盛祸生正印枭神官煞一来误致反贤败德枭神印旺立见破败伤身';
const Q3 = '戊日午月勿作刃看时岁火多转为印绶';
const Q4 = '丙日丑时非为背禄支干金旺反作赀财';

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

export function assessMingTongGeJu9(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj9Report {
  const empty: MingTongGj9Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj9Hit[] = [];
  const monthZhi = zhis[1];
  const monthSS = ss(dayGan, CANG[monthZhi]);

  // ①背禄喜财：月令伤官+财透+无比肩
  if (monthSS === '伤官' && (has('正财') || has('偏财')) && !has('比肩')) {
    hits.push({
      rank: '背禄喜财',
      verdict: `背禄喜财——月令${monthZhi}伤官（背禄）+财星透干（喜见财丰）+无比肩逐马（败逢比肩）`,
      quote: Q1,
    });
  }

  // ②食神怕枭：月令食神+财透（乘马盛）+枭印透（祸生）——官煞透则枭愈旺
  if (monthSS === '食神') {
    const hasCai = has('正财') || has('偏财');
    const hasXiao = has('偏印');
    const hasGuanSha = has('正官') || has('七煞');
    if (hasCai && hasXiao) {
      hits.push({
        rank: '食神怕枭',
        verdict: `食神怕枭——月令${monthZhi}食神+财透乘马盛（因财致富）+枭神透（祸生正印）${hasGuanSha ? '+官煞透枭愈旺（反贤败德破败伤身）' : ''}`,
        quote: Q2,
      });
    }
  }

  // ③戊午转印：戊日午月+火多（时支火）+己不透
  if (dayGan === '戊' && monthZhi === '午') {
    const jiTou = otherGans.includes('己');
    const huoZhi = zhis.filter((z) => ZHU[CANG[z]] === '火' || z === '巳' || z === '午' || z === '未').length;
    if (!jiTou && huoZhi >= 3) {
      hits.push({
        rank: '戊午转印',
        verdict: `戊日午月勿作刃看——火多（火支${huoZhi}位）转为印绶+己土不透（火多印强转弱从强；己透仍作刃断）`,
        quote: Q3,
      });
    }
  }

  // ④丙丑转财：丙日丑月+庚辛透或巳酉丑全（支干金旺）
  if (dayGan === '丙' && monthZhi === '丑') {
    const jinTou = otherGans.some((g) => g === '庚' || g === '辛');
    const zhiSet = new Set(zhis);
    const jinJuQuan = ['巳', '酉', '丑'].every((z) => zhiSet.has(z));
    if (jinTou || jinJuQuan) {
      hits.push({
        rank: '丙丑转财',
        verdict: `丙日丑时非为背禄——${jinTou ? '庚辛透干' : '巳酉丑金局全'}支干金旺（土能生金却为赀财；须丙日健旺）`,
        quote: Q4,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局九篇（定性注记不评总分）：背禄喜财/食神怕枭/戊午转印/丙丑转财';
  return { hits, summary };
}
