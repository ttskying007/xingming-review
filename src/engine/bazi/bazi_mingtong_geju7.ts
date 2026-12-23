/**
 * B1995 明通赋·格局七篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第九段中二句）
 * 语证①（@427100）：「阳德阴贵旺则荣显而弱可保名」
 *   （注：阳徳天月二德及日徳阴贵天乙贵神及日贵格也弱虽不如强亦可自守）
 * 语证②（@427170）：「天罡地魁衰则贫寒而强当絶世」
 *   （注：即罡魁格也喜强恶衰忌财官要并踏）
 * 判据（四柱结构可计算项）：
 * ①阳德阴贵——天德/月德贵人（月支查天德表+月支三合局查月德干）或天乙贵人（日干查贵人表）在年月时干透出
 *   ——旺=得月令生扶（贵人干五行=印或比劫于月支）；弱=贵人失令（弱亦可保名仍登记）
 * ②天罡地魁（罡魁格）——日柱=庚辰（天罡）/庚戌（地魁）+身强（月令生扶）+忌财官（天干无正官七煞正财偏财）
 * 天德贵人表（按月支）：正月丁/二月申/三月壬/四月辛/五月亥/六月甲/七月癸/八月寅/九月丙/十月乙/十一月巳/十二月庚
 * 月德贵人表（按三合局）：寅午戌月丙/申子辰月壬/亥卯未月甲/巳酉丑月庚
 * 天乙贵人表（按日干）：甲戊庚丑未/乙己子申/丙丁亥酉/壬癸巳卯/辛午寅
 * 诚实不实装：①日德/日贵格逐柱全表（日德=甲寅丙辰乙未戊辰己丑等按纳音——另批）；②「旺/弱」分层仅注记不评分；
 * ③魁罡「并踏」（罡魁并见于日时两柱）细法；④命例引证扩展。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj7Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj7Report {
  hits: MingTongGj7Hit[];
  summary: string | null;
}

const Q1 = '阳德阴贵旺则荣显而弱可保名';
const Q2 = '天罡地魁衰则贫寒而强当絶世';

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
// 天德贵人（按月支）——子丑寅卯辰巳午未申酉戌亥
const TIAN_DE: Record<string, string> = {
  子: '巳', 丑: '庚', 寅: '丁', 卯: '申', 辰: '壬', 巳: '辛',
  午: '亥', 未: '甲', 申: '癸', 酉: '寅', 戌: '丙', 亥: '乙',
};
// 月德贵人（按月支三合局）
const YUE_DE: Record<string, string> = {
  寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬',
  亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚',
};
// 天乙贵人（按日干）
const TIAN_YI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
};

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

export function assessMingTongGeJu7(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj7Report {
  const empty: MingTongGj7Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const hits: MingTongGj7Hit[] = [];

  // ①阳德阴贵：天德/月德/天乙在年月时干透出
  const monthZhi = zhis[1];
  const deGans = new Set<string>();
  const td = TIAN_DE[monthZhi];
  const yd = YUE_DE[monthZhi];
  if (td && ZHU[td]) deGans.add(td);
  if (yd) deGans.add(yd);
  const yiZhis = TIAN_YI[dayGan] || [];
  const found: string[] = [];
  for (let i = 0; i < 4; i++) {
    if (i === 2) continue;
    const g = gans[i];
    if (deGans.has(g)) {
      const isTd = g === td;
      const isYd = g === yd;
      found.push(`${isTd ? '天德' : isYd ? '月德' : '贵人'}${g}（${['年', '月', '时'][i < 2 ? i : 2]}干）`);
    }
    if (yiZhis.includes(zhis[i])) {
      found.push(`天乙贵${zhis[i]}（${['年', '月', '时'][i < 2 ? i : 2]}支）`);
    }
  }
  if (found.length > 0) {
    // 旺/弱：贵人干五行在月支得生扶（印比）=旺，否则弱可保名
    const deGanList = Array.from(deGans).filter((g) => otherGans.includes(g));
    let wang = false;
    for (const g of deGanList) {
      const s = ss(dayGan, g);
      const gw = ZHU[g];
      const monthWu = ZHU[CANG[monthZhi]];
      if ((SHENG[monthWu] === gw || monthWu === gw) && (s === '正印' || s === '偏印' || s === '比肩')) {
        wang = true;
        break;
      }
      if (SHENG[gw] === monthWu || gw === monthWu) wang = true;
    }
    hits.push({
      rank: wang ? '阳德阴贵（旺则荣显）' : '阳德阴贵（弱可保名）',
      verdict: `阳德阴贵——${found.join('、')}透见（${wang ? '得月令生扶旺则荣显' : '失令弱虽不如强亦可自守'}）`,
      quote: Q1,
    });
  }

  // ②天罡地魁（罡魁格）：日柱庚辰/庚戌+身强（月令生扶）+忌财官（天干无官煞财）
  const riZhu = dayGan + zhis[2];
  if (riZhu === '庚辰' || riZhu === '庚戌') {
    const monthWu = ZHU[CANG[monthZhi]];
    const bodyQiang = monthWu === '金' || SHENG[monthWu] === '金';
    const hasCaiGuan = otherGans.some((g) => {
      const s = ss(dayGan, g);
      return s === '正官' || s === '七煞' || s === '正财' || s === '偏财';
    });
    if (bodyQiang && !hasCaiGuan) {
      hits.push({
        rank: '天罡地魁',
        verdict: `天罡地魁——日柱${riZhu}（${riZhu === '庚辰' ? '天罡' : '地魁'}）+月令${monthZhi}生扶身强+天干无财官（忌财官要并踏；强当绝世）`,
        quote: Q2,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局七篇（定性注记不评总分）：阳德阴贵/天罡地魁';
  return { hits, summary };
}
