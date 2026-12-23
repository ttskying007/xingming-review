/**
 * B2051 真宝赋批五（三命通会卷十二·真宝赋一气相生/父传子道/伤官透正官隐/天地交感/金白水清长生段五判据）
 * 语证①@443360「一气相生称五行之顺食位近三台」
 * 语证②@443486「父传子道兼文武将相而显朝廷」
 * 语证③@443600「伤官透而正官隠运煞印而位重权髙」
 * 语证④@443643「地天交而隂阳感得戊巳而三台八座」
 * 语证⑤@443746「金白水清遇长生而聪眀出众」
 * 判据（定性注记不评总分）：
 * ①一气顺食——天干连环相生链≥3（如岁甲→月丙→日戊→时庚）→ 位近三台大贵（支互益/天元一气解不注）。
 * ②父传子道——乙日+时柱壬午（原文：乙青帝+午火帝+壬水反生乙木=青赤相投）→ 功高一世定性；水盛（壬癸再透/亥子多）泛木→忌（二分支简化）。
 * ③伤官透正官隐——伤官透岁月时干+正官藏地支（藏干含正官）+财印煞全 → 位重权高定性。
 * ④天地交感——日时支亥（干天）+岁月支申（坤地）+戊己透 → 三台八座大贵定性。
 * ⑤金白水清长生——庚辛日+申子辰月+日支巳+壬癸透+无丙丁戊己杂 → 聪明出众定性。
 * 查重（2026-10-03）：一气相生/顺食仅 bazi_zhenbao_4.ts（本批 B2049 诚实不实装清单内提过「另批」）+bazi_shishen_lun.ts（天厨禄语境）——本批「干连生链≥3」首批实装；父传子道/青赤相投/天地交感全无实现——首批；伤官透正官隐（liushi_rishiduan 伤官域语境不同）；金白水清遇长生与 B2047 金白水清被伤（Q5）/miaoxuan 贵格域语境不同（本批=申子辰月+坐巳+无杂口径）。
 * 诚实不实装：①「地支互益」「天元一气解」②「不宜水盛乙木泛」完整岁运细法（仅简化二分支）③「运至西南官居极品」（岁运）④「火明木秀/水木春生/金逢火炼/木得金裁」等五行相济短句（总论式无具体结构，另批归总）⑤「金多失火/木盛无金/土重无木/水盛无土/火盛无水」五行偏党五句（总论式）⑥「煞官两露遇二徳」（与 B2045 二德配官语境近，另批合并）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao5Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao5Report { hits: Zhenbao5Hit[]; summary: string | null; }

const Q1 = '一气相生称五行之顺食位近三台';
const Q2 = '父传子道兼文武将相而显朝廷';
const Q3 = '伤官透而正官隠运煞印而位重权髙';
const Q4 = '地天交而隂阳感得戊巳而三台八座';
const Q5 = '金白水清遇长生而聪眀出众';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
// 地支藏干表（简化：只取本气+中气，用于正官隐判定）
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸'], 寅: ['甲', '丙'], 卯: ['乙'], 辰: ['戊', '乙'],
  巳: ['丙', '庚'], 午: ['丁', '己'], 未: ['己', '丁'], 申: ['庚', '壬'], 酉: ['辛'],
  戌: ['戊', '辛'], 亥: ['壬', '甲'],
};

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao5(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao5Report {
  const empty: Zhenbao5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao5Hit[] = [];
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const has = (s: string) => count(s) > 0;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const hasSha = has('七煞');
  void monthZhi;

  // ①一气顺食（天干连环相生链≥3：相邻干依次相生）
  let chain = 1;
  for (let i = 0; i < 3; i++) {
    if (SHENG[WU[gans[i]]] === WU[gans[i + 1]]) chain++;
    else break;
  }
  if (chain >= 3) {
    hits.push({ rank: '一气顺食', verdict: '天干连环相生链' + chain + '（五行顺食）——位近三台大贵定性（支互益/天元一气解不注）', quote: Q1 });
  }
  // ②父传子道（乙日+时柱壬午；水盛→忌二分支）
  if (dayGan === '乙' && pillars[3].gan === '壬' && pillars[3].zhi === '午') {
    const shuiCnt = otherGans.filter((g) => WU[g] === '水').length + zhis.filter((z, i) => i !== 3 && (z === '亥' || z === '子')).length;
    if (shuiCnt >= 2) {
      hits.push({ rank: '父传子道水泛', verdict: '乙日壬午时父传子道+柱中水盛乙木有泛——忌（防午震离明不成立）警示', quote: Q2 });
    } else {
      hits.push({ rank: '青赤相投', verdict: '乙日壬午时（青帝+火帝+壬水反生乙木）——父传子道功髙一世宠压千官定性', quote: Q2 });
    }
  }
  // ③伤官透正官隐（伤官透干+正官藏支+财印煞全）
  const shangTou = shiShens.includes('伤官');
  const zhengGuanHidden = zhis.some((z, i) => i !== 2 && (ZHI_CANG[z] || []).some((c) => shiShen(dayGan, c) === '正官'));
  // 原文「柱内财印七煞全」未限定透/藏——按全口径（透干或支藏）判财印煞
  const hiddenSS = zhis.flatMap((z, i) => (i !== 2 ? ZHI_CANG[z] || [] : [])).map((c) => shiShen(dayGan, c));
  const allSS = [...shiShens, ...hiddenSS];
  const allCai = allSS.includes('正财') || allSS.includes('偏财');
  const allYin = allSS.includes('正印') || allSS.includes('偏印');
  const allSha = allSS.includes('七煞');
  if (shangTou && zhengGuanHidden && allCai && allYin && allSha) {
    hits.push({ rank: '伤官透官隐', verdict: '伤官透岁月时干+正官隐地支+财印煞全——煞印运位重权高定性', quote: Q3 });
  }
  // ④天地交感（日时支亥+岁月支申+戊己透）
  const haiAt = zhis[2] === '亥' || zhis[3] === '亥';
  const shenAt = zhis[0] === '申' || zhis[1] === '申';
  const wuJiTou = otherGans.some((g) => g === '戊' || g === '己');
  if (haiAt && shenAt && wuJiTou) {
    hits.push({ rank: '天地交感', verdict: '日时亥（干天）+岁月申（坤地）+戊巳透——天地交感三台八座大贵定性', quote: Q4 });
  }
  // ⑤金白水清长生（庚辛日+申子辰月+日支巳+壬癸透+无火土杂）
  if (dayGan === '庚' || dayGan === '辛') {
    const monthOk = ['申', '子', '辰'].includes(monthZhi);
    const siZhi = zhis[2] === '巳';
    const renGui = otherGans.some((g) => g === '壬' || g === '癸');
    const noHun = !otherGans.some((g) => ['丙', '丁', '戊', '己'].includes(g));
    if (monthOk && siZhi && renGui && noHun) {
      hits.push({ rank: '金白水清长生', verdict: '庚辛日申子辰月+日坐巳+壬癸透+无火土杂——金白水清聪明出众定性', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批五（定性注记不评总分）：一气顺食/青赤相投/伤官透官隐/天地交感/金白水清长生';
  return { hits, summary };
}
