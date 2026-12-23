/**
 * B2069 金声玉振赋批五（三命通会卷十二·金声玉振赋收官批五判据）
 * 语证①@449178「一旬和气乐以忘忧」②@449214「归禄爱财星见官则损夀」③@449251「正官得时令有印不如财」
 * 语证④@449285「从革复出乎三竒血食迄千年而未艾」⑤@449402「曲直兼资乎印绶仁声播九有以无穷」
 * 判据（定性注记不评总分）：
 * ①一旬和气——四柱干支共出一旬（同旬首，甲子旬起六十甲子推算）→ 乐以忘忧定性（原例甲子壬申己巳癸酉俱出甲子旬）。
 * ②归禄爱财——日干禄支在时支（归禄格）+财透+官不透 → 养命有源定性；官透 → 损寿警示（官窃财气）。
 * ③官令财优——正官透（官干=克日干之干）+月支当令（官干旺支）+财透 → 官得财生定性（官印两全无财亦何用注记简化为财透才装）。
 * ④从革三奇——庚/辛日+巳酉丑或申酉戌三支全+庚日干头再透甲戊/辛日干头再透壬癸 → 血食千年定性（庙食百世象；ganshen_bianti 从革局克财生官为干神变体域——本批赋文语境不同首批）。
 * ⑤曲直印绶——甲/乙日+寅卯辰或亥卯未三支全+印透（壬癸）→ 仁声九有定性（仁者好生之德+印绶生生不息象）。
 * 查重（2026-10-04）：从革——bazi_ganshen_bianti.ts（干神变体域「从革局克财生官」）语境不同首批；曲直——comprehensive_report 总论域+ganshen_bianti 变体——本批「兼资印绶」细法首批；一旬和气/归禄爱财（guilu_ge 归禄格局域为日禄归时总格——本批加财官细法）/官令财优均首批。
 * 诚实不实装：①地天泰戊申见辛亥/云雷屯壬子见乙卯妙选二格（@449460 另批——交泰/迎春格域）②术数无穷实则不遗一理总结句（无判据）③金鼎神秘赋全篇（@449520 起下批新赋——先贫后富禄马同乡/刚金遇火/旺火得水/木须金/水赖土/勾陈元武/贵神竒仪/华葢孤寡/火秀离宫/水徳坎位/纯阳空门/长生聪明/死败愚顽/年月空亡父母/日时空亡妻子/孤寡卯酉/子午死墓/巳亥寅申/宅墓受煞/天中子少/干头妻多/月中无气/日临絶位/时在墓中/合地秀天时/五行无气/四柱有伤/阴阳纯一/支干刑害/用神休囚/秀气浅薄/刑尅军徒/辰戌狱吏/金水清贫/驿马红尘/魁罡屠宰/酉戌奴仆/子午双包——留金鼎神秘赋系列批）④归禄格岁运细法⑤官令「印不如财」对比语义量化⑥从革「庚日甲戊/辛日壬癸」外干头组合⑦曲直仁闻义理展开。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng5Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng5Report { hits: Jinsheng5Hit[]; summary: string | null; }

const Q1 = '一旬和气乐以忘忧';
const Q2 = '归禄爱财星见官则损夀';
const Q3 = '正官得时令有印不如财';
const Q4 = '从革复出乎三竒血食迄千年而未艾';
const Q5 = '曲直兼资乎印绶仁声播九有以无穷';

const GAN_ORDER = '甲乙丙丁戊己庚辛壬癸';
const ZHI_ORDER = '子丑寅卯辰巳午未申酉戌亥';
const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 日干禄位
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
// 正官（克日干之阳阴异干）
const ZHENG_GUN: Record<string, string> = { 甲: '辛', 乙: '庚', 丙: '癸', 丁: '壬', 戊: '乙', 己: '甲', 庚: '丁', 辛: '丙', 壬: '己', 癸: '戊' };
// 官干旺支（月令当令简化：官干五行旺支）
const WANG_ZHI: Record<string, string[]> = { 金: ['申', '酉'], 木: ['寅', '卯'], 水: ['亥', '子'], 火: ['巳', '午'], 土: ['辰', '戌', '丑', '未'] };

export function assessJinsheng5(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinsheng5Report {
  const empty: Jinsheng5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng5Hit[] = [];

  // ①一旬和气（四柱同旬）
  const xuns = pillars.map((p) => {
    const gi = GAN_ORDER.indexOf(p.gan);
    const zi = ZHI_ORDER.indexOf(p.zhi);
    if (gi < 0 || zi < 0 || (zi - gi + 12) % 2 !== 0) return -1;
    return Math.floor((((zi - gi + 12) % 12) / 2 + (gi % 2 === 1 ? 0 : 0)) as number) >= 0 ? Math.floor(((zi - gi + 12) % 12) / 2) % 6 : -1;
  });
  if (xuns.every((x) => x >= 0) && new Set(xuns).size === 1) {
    hits.push({ rank: '一旬和气', verdict: '四柱干支共出一旬——乐以忘忧定性', quote: Q1 });
  }
  // ②归禄爱财（禄支在时+财透+官不透→吉；官透→损寿警示）
  const luZhi = LU[dayGan];
  if (luZhi && zhis[3] === luZhi) {
    const hasCai = gans.some((g, i) => i !== 2 && WU[g] !== WU[dayGan] && (
      (WU[dayGan] === '木' && WU[g] === '土') || (WU[dayGan] === '土' && WU[g] === '水') ||
      (WU[dayGan] === '水' && WU[g] === '火') || (WU[dayGan] === '火' && WU[g] === '金') || (WU[dayGan] === '金' && WU[g] === '木')));
    const hasGuan = gans.some((g) => g === ZHENG_GUN[dayGan]);
    if (hasCai && !hasGuan) {
      hits.push({ rank: '归禄爱财', verdict: '归禄格（' + dayGan + '禄在时' + luZhi + '）+财透官不透——养命有源定性', quote: Q2 });
    } else if (hasCai && hasGuan) {
      hits.push({ rank: '归禄见官', verdict: '归禄格+财透但官星窃财气——损寿警示', quote: Q2 });
    }
  }
  // ③官令财优（正官透+月令当令+财透）
  const guanGan = ZHENG_GUN[dayGan];
  if (guanGan && gans.includes(guanGan)) {
    const inSeason = WANG_ZHI[WU[guanGan]].includes(monthZhi);
    const hasCai = gans.some((g, i) => i !== 2 && WU[g] !== WU[dayGan] && WU[g] === (
      WU[guanGan] === '木' ? '水' : WU[guanGan] === '火' ? '木' : WU[guanGan] === '土' ? '火' : WU[guanGan] === '金' ? '土' : '金'));
    if (inSeason && hasCai) {
      hits.push({ rank: '官令财优', verdict: '正官透+月令当令+财透生官——官得财生定性（印不如财注记）', quote: Q3 });
    }
  }
  // ④从革三奇（金日+巳酉丑/申酉戌全+特定干透）
  if (dayGan === '庚' || dayGan === '辛') {
    const cong1 = ['巳', '酉', '丑'].every((z) => zhis.includes(z));
    const cong2 = ['申', '酉', '戌'].every((z) => zhis.includes(z));
    if (cong1 || cong2) {
      const heads = gans.filter((g, i) => i !== 2);
      const ok = dayGan === '庚' ? (heads.includes('甲') || heads.includes('戊')) : (heads.includes('壬') || heads.includes('癸'));
      if (ok) {
        hits.push({ rank: '从革三奇', verdict: dayGan + '日' + (cong1 ? '巳酉丑' : '申酉戌') + '全+干头三奇再出——血食千年定性（庙食百世象）', quote: Q4 });
      }
    }
  }
  // ⑤曲直印绶（木日+寅卯辰/亥卯未全+印透）
  if (dayGan === '甲' || dayGan === '乙') {
    const qu1 = ['寅', '卯', '辰'].every((z) => zhis.includes(z));
    const qu2 = ['亥', '卯', '未'].every((z) => zhis.includes(z));
    if ((qu1 || qu2) && gans.some((g) => g === '壬' || g === '癸')) {
      hits.push({ rank: '曲直印绶', verdict: dayGan + '日' + (qu1 ? '寅卯辰' : '亥卯未') + '全+印绶透——仁声九有定性（生生不息象）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批五（定性注记不评总分）：一旬和气/归禄爱财/官令财优/从革三奇/曲直印绶——金声玉振赋收官';
  return { hits, summary };
}
