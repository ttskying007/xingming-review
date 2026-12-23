/**
 * B3065 金声玉振赋批六收官（三命通会卷十二·金声玉振赋，清偿 B2065/B2067/B2069「另批」挂账六判）
 * 语料锚（现行 docs/古籍原文/三命通会_殆知阁.txt 偏移）：继善篇末段@461500-462435（=B2065-B2069 金声玉振赋段现行坐标，旧锚 448300-449460 为语料重排前偏移）。
 * 语证①「壬水坐下阳土透煞切勿透官」（注：水固頼土止亦恶混杂也）
 * 语证②「偏财见官兼食神荣华有凖」③「身主用神或入墓进取无縁」
 * 语证④「六害多逢辜恩负义」（注：带六害多者为人必以薄为道）
 * 语证⑤「地天泰故斯人挺生」⑥「云雷屯则经纶显设」（注：地天泰乃戊申见辛亥云雷屯乃壬子见乙卯即妙选地天交泰雷雨迎春二格——通会本句给具体柱对，与妙选纳音义理格不重复，机判首批）
 * 判据（定性注记不评总分）：
 * ①壬坐煞清——壬日+日支辰/戌（阳土）+戊透（七煞）+己官不透 → 水赖土止定性；己官同透 → 官煞混杂警示（两态）。
 * ②偏财食官——偏财（克我五行异阴阳干）+正官+食神（我生同阴阳干）三透 → 荣华有准定性。
 * ③用神入墓——财/官/食任一透干且其五行墓库支（火墓戌/金墓丑/木墓未/水土墓辰）在四支 → 进取无缘警示。
 * ④六害辜恩——六害支组（子未/丑午/寅巳/卯辰/申亥/酉戌）≥2 → 辜恩负义定性（为人以薄为道）。
 * ⑤地天泰——日柱戊申+柱见辛亥 → 挺生定性（通会注柱对）。
 * ⑥云雷屯——日柱壬子+柱见乙卯 → 经纶显设定性（通会注柱对）。
 * 查重（2026-10-16）：木火相照/金水相涵=bazi_jishan_pian4 木火通明（B2021）+bazi_miaoxuan_geju 金白水清同象已布不重装；隔角=B3028 隔角煞 shensha 全域已布（jinsheng_4 隔角兄弟注记语境不同维持）；三刑失合/空亡损妻/满路异香/一旬和气等 13 判=B2065-B2069 jinsheng_3/4/5 在库。
 * 诚实不实装（维持另批）：①归禄格岁运细法②官令「印不如财」对比语义量化③从革「庚日甲戊/辛日壬癸」外干头组合④曲直仁闻义理展开（细法量化域）；⑤贵人干贵配对表壬贵巳/卯两说差异（维持登记）；⑥「是知术数无穷」总结句（无判据）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng6Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng6Report { hits: Jinsheng6Hit[]; summary: string | null; }

const Q1 = '壬水坐下阳土透煞切勿透官';
const Q2 = '偏财见官兼食神荣华有凖';
const Q3 = '身主用神或入墓进取无縁';
const Q4 = '六害多逢辜恩负义';
const Q5 = '地天泰故斯人挺生';
const Q6 = '云雷屯则经纶显设';

const GAN_ORDER = '甲乙丙丁戊己庚辛壬癸';
const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 五行墓库
const MU: Record<string, string> = { 火: '戌', 金: '丑', 木: '未', 水: '辰', 土: '辰' };
// 六害支组
const HAI_SETS: string[][] = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];
// 正官（克日干之异阴阳干）
const ZHENG_GUN: Record<string, string> = { 甲: '辛', 乙: '庚', 丙: '癸', 丁: '壬', 戊: '乙', 己: '甲', 庚: '丁', 辛: '丙', 壬: '己', 癸: '戊' };
// 偏财（我克异阴阳干）
const PIAN_CAI: Record<string, string> = { 甲: '戊', 乙: '己', 丙: '庚', 丁: '辛', 戊: '壬', 己: '癸', 庚: '甲', 辛: '乙', 壬: '丙', 癸: '丁' };
// 食神（我生同阴阳干）
const SHI_SHEN: Record<string, string> = { 甲: '丙', 乙: '丁', 丙: '戊', 丁: '己', 戊: '庚', 己: '辛', 庚: '壬', 辛: '癸', 壬: '甲', 癸: '乙' };

export function assessJinsheng6(pillars: PillarLite[], dayGan: string): Jinsheng6Report {
  const empty: Jinsheng6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng6Hit[] = [];

  // ①壬坐煞清（两态）
  if (dayGan === '壬') {
    const dayZhi = zhis[2];
    if (dayZhi === '辰' || dayZhi === '戌') {
      const hasSha = gans.includes('戊');
      const hasGuan = gans.includes('己');
      if (hasSha && !hasGuan) {
        hits.push({ rank: '壬坐煞清', verdict: '壬日坐' + dayZhi + '（阳土）+戊煞透+己官不透——水赖土止定性（透煞勿透官）', quote: Q1 });
      } else if (hasSha && hasGuan) {
        hits.push({ rank: '壬坐混杂', verdict: '壬日坐' + dayZhi + '+戊煞己官同透——官煞混杂警示（恶混杂也）', quote: Q1 });
      }
    }
  }
  // ②偏财食官（三透齐）
  const pianCai = PIAN_CAI[dayGan];
  const guanGan = ZHENG_GUN[dayGan];
  const shiShen = SHI_SHEN[dayGan];
  const hasPianCai = gans.some((g, i) => i !== 2 && g === pianCai);
  const hasGuanGan = gans.some((g, i) => i !== 2 && g === guanGan);
  const hasShiShen = gans.some((g, i) => i !== 2 && g === shiShen);
  if (hasPianCai && hasGuanGan && hasShiShen) {
    hits.push({ rank: '偏财食官', verdict: '偏财（' + pianCai + '）+正官（' + guanGan + '）+食神（' + shiShen + '）齐透——荣华有准定性', quote: Q2 });
    // ③用神入墓（三透任一五行墓支在柱）
    const forList = [pianCai, guanGan, shiShen].filter((g, idx, arr) => arr.indexOf(g) === idx);
    const muZhis = forList.map((g) => MU[WU[g]]).filter((z) => zhis.includes(z));
    if (muZhis.length > 0) {
      hits.push({ rank: '用神入墓', verdict: '用神（' + forList.join('/') + '）坐墓支（' + muZhis.join('/') + '）——进取无缘警示', quote: Q3 });
    }
  } else if (hasPianCai || hasGuanGan || hasShiShen) {
    // ③独立：任一用神透干+其墓支在柱
    const forList = [hasPianCai ? pianCai : null, hasGuanGan ? guanGan : null, hasShiShen ? shiShen : null].filter(Boolean) as string[];
    const muZhis = forList.map((g) => MU[WU[g]]).filter((z) => zhis.includes(z));
    if (muZhis.length > 0) {
      hits.push({ rank: '用神入墓', verdict: '用神（' + forList.join('/') + '）透干坐墓支（' + muZhis.join('/') + '）——进取无缘警示', quote: Q3 });
    }
  }
  // ④六害辜恩（≥2 组）
  let haiCnt = 0;
  const haiNames: string[] = [];
  for (const [a, b] of HAI_SETS) {
    if (zhis.includes(a) && zhis.includes(b)) { haiCnt++; haiNames.push(a + b); }
  }
  if (haiCnt >= 2) {
    hits.push({ rank: '六害辜恩', verdict: '六害支组' + haiNames.join('、') + '（' + haiCnt + ' 组）——辜恩负义定性（为人以薄为道）', quote: Q4 });
  }
  // ⑤地天泰（日柱戊申+柱见辛亥）
  if (dayGan === '戊' && zhis[2] === '申' && pillars.some((p, i) => i !== 2 && p.gan === '辛' && p.zhi === '亥')) {
    hits.push({ rank: '地天泰', verdict: '日柱戊申+柱见辛亥——挺生定性（通会注：妙选地天交泰格）', quote: Q5 });
  }
  // ⑥云雷屯（日柱壬子+柱见乙卯）
  if (dayGan === '壬' && zhis[2] === '子' && pillars.some((p, i) => i !== 2 && p.gan === '乙' && p.zhi === '卯')) {
    hits.push({ rank: '云雷屯', verdict: '日柱壬子+柱见乙卯——经纶显设定性（通会注：妙选雷雨迎春格）', quote: Q6 });
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批六（定性注记不评总分）：壬坐煞清/偏财食官/用神入墓/六害辜恩/地天泰/云雷屯——金声玉振赋收官（B2065-B2069 挂账清偿）';
  return { hits, summary };
}

void GAN_ORDER;
