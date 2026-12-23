/**
 * B2067 金声玉振赋批四（三命通会卷十二·金声玉振赋五判据）
 * 语证①@448910「三刑失合破相伤躯」②@448968「空亡却损于妻子隔角难为乎兄弟」
 * 语证③@449012「壬骑龙背带刃者类乌获孟贲」④@449024「庚坐戌支火多者是邢侯雍子」
 * 语证⑤@449119「满路异香富而好礼」
 * 判据（定性注记不评总分）：
 * ①三刑失合——三刑组（寅巳申/丑戌未/子卯）支齐见+柱中无六合/半合解刑 → 破相伤躯警示定性（原文注：有合则不成刑）。
 * ②空亡损妻——日支或时支落旬空（甲子旬无戌亥等六旬口径）→ 损妻子定性；隔角（丑寅支组）→ 难为兄弟注记（日时见者重）。
 * ③壬骑龙背带刃——壬日+支辰≥2（骑龙背）+刃支子 → 膂力绝人定性（乌获孟贲象；bazi_patterns 壬骑龙背格为总域——本批加刃细法语境不同首批）。
 * ④庚坐戌火多——庚日+日支戌+柱中丙丁≥2 → 煆炼太过无情警示（邢侯雍子争讼象；戌藏娄金狗狡猾注记）。
 * ⑤满路异香——四天干各得地支贵人（天乙贵人口径：壬己→子巳/辛→寅午/丙→亥酉/癸→巳卯/甲戊→丑未/乙→子申/丁→亥酉/庚→丑未）干贵配对≥3 → 富而好礼定性（原例壬申辛亥己巳丙寅四干各得贵）。
 * 查重（2026-10-04）：三刑——comprehensive_report 总论域 B1744 三刑主客已有（主客刑入注记）——本批「失合解刑」细法语境不同首批；空亡——bazi_kongwang 域已有（B1871 统一口径）——本批「损妻子/隔角兄弟」断语语境不同首批；壬骑龙背——bazi_patterns 格局域已有总格——本批「带刃细法」首批；满路异香/一旬和气均首批（本轮未装一旬和气——登记另批）；庚坐戌火多首批。
 * 诚实不实装：①六害多逢辜恩负义（六害支组细法另批——三刑批只装刑组+解刑）②隔角方位表完整化（仅装丑寅组）③一旬和气乐以忘忧（@449178 四柱共出一旬——下批候选）④归禄爱财星见官损寿（guilu_ge 域另批）⑤正官得时令有印不如财（另批）⑥从革复出三奇血食千年（@449240 从革格域另批）⑦曲直兼资印绶仁声九有（曲直格域另批）⑧木火相照/金水相涵重复批注（B2051 域）⑨偏财见官兼食神荣华有准/用神入墓（另批）⑩贵人干贵配对表全口径核对（本轮按通行天乙表，原文例壬贵巳与通行壬贵卯巳并存——登记差异不展开）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng4Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng4Report { hits: Jinsheng4Hit[]; summary: string | null; }

const Q1 = '三刑失合破相伤躯';
const Q2 = '空亡却损于妻子隔角难为乎兄弟';
const Q3 = '壬骑龙背带刃者类乌获孟贲';
const Q4 = '庚坐戌支火多者是邢侯雍子';
const Q5 = '满路异香富而好礼';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 三刑组
const XING_SETS: string[][] = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
// 六合对
const LIUHE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳' };
// 三合局半合对（解刑用）
const BANHE_SETS: string[][] = [['寅', '午', '戌'], ['亥', '卯', '未'], ['申', '子', '辰'], ['巳', '酉', '丑']];
// 旬空（甲子旬起六十甲子）
const JIAZI = ['甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未', '壬申', '癸酉', '甲戌', '乙亥', '丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未', '甲申', '乙酉', '丙戌', '丁亥', '戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳', '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥', '庚子', '辛丑', '壬寅', '癸卯', '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥', '壬子', '癸丑', '甲寅', '乙卯', '丙辰', '丁巳', '戊午', '己未', '庚申', '辛酉', '壬戌', '癸亥'];
const GAN_ORDER = '甲乙丙丁戊己庚辛壬癸';
const ZHI_ORDER = '子丑寅卯辰巳午未申酉戌亥';
// 天乙贵人（通行口径：干→贵支对）
const TIANGUI: Record<string, string[]> = { 甲: ['丑', '未'], 乙: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 戊: ['丑', '未'], 己: ['子', '申'], 庚: ['丑', '未'], 辛: ['寅', '午'], 壬: ['卯', '巳'], 癸: ['卯', '巳'] };

function xunKong(gan: string, zhi: string): string[] {
  const gi = GAN_ORDER.indexOf(gan);
  const zi = ZHI_ORDER.indexOf(zhi);
  if (gi < 0 || zi < 0) return [];
  // 甲子起：找该柱所在旬首（甲X），旬首后两位为空
  let back = zi >= gi ? (zi - gi) : (zi - gi + 12);
  if (back % 2 !== 0) return []; // 干支不同甲子序（不可能出现在有效柱）兜底
  const idx = (back / 2) % 6; // 第几旬（0=甲子旬）
  const kongZhi = [ZHI_ORDER[(10 + idx * 2) % 12], ZHI_ORDER[(11 + idx * 2) % 12]];
  return kongZhi;
}

export function assessJinsheng4(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinsheng4Report {
  const empty: Jinsheng4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng4Hit[] = [];
  void monthZhi;

  // ①三刑失合（刑组齐见+无合解）
  const zhiStr = zhis.join('');
  for (const set of XING_SETS) {
    if (set.every((z) => zhis.includes(z))) {
      // 合解：任两支六合 或 任两支同三合局半合
      let resolved = false;
      for (let a = 0; a < zhis.length && !resolved; a++) {
        for (let b = 0; b < zhis.length && !resolved; b++) {
          if (a === b) continue;
          if (LIUHE[zhis[a]] === zhis[b]) { resolved = true; break; }
          if (BANHE_SETS.some((s) => s.includes(zhis[a]) && s.includes(zhis[b]))) { resolved = true; break; }
        }
      }
      if (!resolved) {
        hits.push({ rank: '三刑失合', verdict: '三刑支' + set.join('') + '齐见无合解——破相伤躯警示定性（有合则不成刑）', quote: Q1 });
      }
      break;
    }
  }
  // ②空亡损妻/隔角兄弟（日支时支落旬空；隔角丑寅）
  const kong1 = xunKong(gans[2], zhis[2]);
  const kong2 = xunKong(gans[3], zhis[3]);
  const dayKong = kong1.includes(zhis[2]) || kong1.includes(zhis[3]);
  if (dayKong) {
    hits.push({ rank: '空亡损妻', verdict: '日/时支落本旬空亡（' + kong1.join('') + '）——却损于妻子定性（日时见者重）', quote: Q2 });
  }
  if (zhis.includes('丑') && zhis.includes('寅')) {
    hits.push({ rank: '隔角兄弟', verdict: '柱见丑寅隔角方位——难为乎兄弟注记（日时见者重）', quote: Q2 });
  }
  // ③壬骑龙背带刃（壬日+辰≥2+刃支子）
  if (dayGan === '壬' && zhis.filter((z) => z === '辰').length >= 2 && zhis.includes('子')) {
    hits.push({ rank: '壬龙带刃', verdict: '壬日辰多骑龙背+羊刃子——膂力绝人定性（乌获孟贲象）', quote: Q3 });
  }
  // ④庚坐戌火多（庚日+日支戌+丙丁≥2）
  if (dayGan === '庚' && zhis[2] === '戌' && gans.filter((g) => g === '丙' || g === '丁').length >= 2) {
    hits.push({ rank: '庚戌火煆', verdict: '庚日坐戌（火库娄金狗）+丙丁火多——煆炼太过无情警示（邢侯雍子争讼象）', quote: Q4 });
  }
  // ⑤满路异香（四干各得地支贵人配对≥3）
  let guiCnt = 0;
  for (let i = 0; i < 4; i++) {
    const gui = TIANGUI[gans[i]];
    if (gui && zhis.some((z, j) => j !== i && gui.includes(z))) guiCnt++;
  }
  if (guiCnt >= 3) {
    hits.push({ rank: '满路异香', verdict: guiCnt + ' 干各得地支贵人（≥3）——富而好礼定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批四（定性注记不评总分）：三刑失合/空亡损妻/隔角兄弟/壬龙带刃/庚戌火煆/满路异香';
  return { hits, summary };
}
