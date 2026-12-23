/**
 * B2045 真宝赋批二（三命通会卷十二·真宝赋岁德/二德/德秀/伤官段五判据）
 * 语证①@441484「歳徳扶干喜财星而嫌制伏印星在运会羊刃而掌兵刑」②@441571「二徳配官王陵为汉朝之相」
 * ③@441676「财星徳秀谢安为晋代之公」④@441785「伤官多而见官顽石产玉原有官而再见灾祸连绵」⑤@441849「伤官如带煞刃出将相而入公侯」
 * 判据（定性注记不评总分）：
 * ①岁德扶干——年干=七煞（岁德）+财透生煞/印透化煞/刃支在（三支线合一）→ 大贵定性。
 * ②二德配官——辛日+戌月+丙透（天月二德又为正官）+财透+无伤官 → 王陵为汉相定性。
 * ③财星德秀——戊己日+寅卯月（德秀之辰）+甲乙官透或壬癸财透+无庚辛制伏 → 谢安为公定性。
 * ④伤官多见官——伤官透≥2+正官恰一位 → 顽石产玉贵定性；正官透≥2（原有官再见）→ 灾祸连绵警示（二分支）。
 * ⑤伤官带煞刃印——伤官+七煞透+刃支在+印透 → 将相公侯极贵定性。
 * 查重（2026-10-03）：德秀已有 bazi_dexiu_chongya.ts B1755（破冲克压域）——本批「戊己寅卯月无制伏」语境不同；岁德已有 bazi_mingtong_geju5.ts（年本偏官制化减凶域）——本批「财生煞得用」贵定性语境不同；二德已有 bazi_liushen_pian.ts 等神煞域——本批「辛戌丙」特定组合语境不同；四仲子午卯酉 B2033 已实装不重复；顽石产玉/伤官煞刃印本批首批（B2041「伤官逢煞刃」无印条件，本批加印透强化，差异化登记）。
 * 诚实不实装：①岁德例四柱（甲申己巳戊子癸亥）逐柱推演②官变徳/财变徳/印变徳细分③乙日巳酉丑月德秀余例④四孟巳亥寅申（奇仪口径未定）⑤木火通明格（岁运字段）⑥朝阳带印后段另批。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao2Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao2Report { hits: Zhenbao2Hit[]; summary: string | null; }

const Q1 = '歳徳扶干喜财星而嫌制伏印星在运会羊刃而掌兵刑';
const Q2 = '二徳配官王陵为汉朝之相';
const Q3 = '财星徳秀谢安为晋代之公';
const Q4 = '伤官多而见官顽石产玉原有官而再见灾祸连绵';
const Q5 = '伤官如带煞刃出将相而入公侯';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao2(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao2Report {
  const empty: Zhenbao2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao2Hit[] = [];
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const has = (s: string) => count(s) > 0;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const renZhi = YANGREN[dayGan];
  const renIn = !!renZhi && zhis.includes(renZhi);

  // ①岁德扶干（年干=七煞+财生煞/印化煞/刃扶身三支线合一）
  if (shiShen(dayGan, gans[0]) === '七煞' && (hasCai || hasYin || renIn)) {
    const parts: string[] = [];
    if (hasCai) parts.push('财生煞得用');
    if (hasYin) parts.push('有印化煞助身');
    if (renIn) parts.push('有刃合煞扶身');
    hits.push({ rank: '岁德扶干', verdict: `岁德扶干——${parts.join('，')}故大贵定性（歳徳无制）`, quote: Q1 });
  }
  // ②二德配官（辛日戌月丙透=天月二德正官+财透+无伤官）
  if (dayGan === '辛' && monthZhi === '戌' && otherGans.includes('丙') && hasCai && !has('伤官')) {
    hits.push({ rank: '二德配官', verdict: '二德配官（辛日戌月丙为天月二德又为正官）+财星资助——王陵为汉相定性（忌伤官克制）', quote: Q2 });
  }
  // ③财星德秀（戊己日+寅卯月+甲乙官或壬癸财透+无庚辛制伏）
  const dej = (dayGan === '戊' || dayGan === '己') && (monthZhi === '寅' || monthZhi === '卯');
  const gxZhi = otherGans.some((g) => g === '庚' || g === '辛');
  const guanCaiTou = otherGans.some((g) => ['甲', '乙', '壬', '癸'].includes(g));
  if (dej && guanCaiTou && !gxZhi) {
    hits.push({ rank: '财星德秀', verdict: '财星德秀（戊己日寅卯月德秀之辰+官财透+无庚辛制伏）——谢安为公定性（不被比劫争夺）', quote: Q3 });
  }
  // ④伤官多见官（二分支：顽石产玉贵 / 灾祸连绵警示）
  const sgCnt = count('伤官');
  const guanCnt = count('正官');
  if (sgCnt >= 2 && guanCnt === 1) {
    hits.push({ rank: '伤官多见官', verdict: '伤官多而见官——顽石产玉贵定性（伤官如石正官如玉；无官喜行官运引申不注）', quote: Q4 });
  } else if (guanCnt >= 2) {
    hits.push({ rank: '再见官灾', verdict: '原有官而再见官——灾祸连绵警示（柱内重见近似岁运口径）', quote: Q4 });
  }
  // ⑤伤官带煞刃印（极贵强化）
  if (has('伤官') && has('七煞') && renIn && hasYin) {
    hits.push({ rank: '伤官煞刃印', verdict: '伤官带煞刃+印绶当时得令——出将相入公侯极贵定性（掌兵符重任；不被刑冲）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批二（定性注记不评总分）：岁德扶干/二德配官/财星德秀/顽石产玉/伤官煞刃印';
  return { hits, summary };
}
