/**
 * B2087 金鼎神秘赋批九（三命通会卷十二·金鼎神秘赋第九批官印贵位段 3 判据）
 * 语证①@450249「甲戊庚引至丑未贵神有气…此谓暗中得贵」②@450303~450359「甲逢酉位乙到坤方丙得子宫必显…壬投午上既济癸向巳内财官此为正官正印」③@450367「禄马朝元…若无刑冲尅破必作鼎鼐神仙」
 * 判据（定性注记不评总分）：
 * ①暗中得贵——日干属甲戊庚组（天乙贵人丑未方）而四柱见丑或未；或日干属乙丙丁组（贵酉亥）而见酉或亥；或己日见子申（己贵子申）；或壬癸日见巳卯（贵巳卯）；或辛日见寅午（六辛贵寅午）→贵人到位定性。
 * ②正官正印贵位——十干贵位表逐干核对：甲（官辛/贵酉）→酉位得官气；丙（官癸/贵亥）→亥位；戊（官乙/贵卯）→卯位；庚（官丁/贵午）→午位（离宫得气）；壬（官己/贵午）→午位（既济）；日干对应贵位支在柱→正官正印定性（十干表首批；官星七杀域按十神语境不同）。
 * ③禄马朝元——日干禄位支+驿马支同见四柱且无刑冲克破（六合解冲不计）→鼎鼐神仙定性（禄马域 jinding_4 禄马朝元单语证未实装——本条首批）。
 * 查重（2026-10-05）：天乙贵人——shensha 库单点——「暗中得贵」断语+贵人方逐组表首批；十干贵位——qizheng/guiguan 域——「正官正印贵位」断语首批；禄马——jiechi_qianlima/jinding_4——「朝元+无刑冲」双条件首批。
 * 诚实不实装：①财富段（@450430 木临四季向禄/水到午上财旺等，批十候选）②「更防官印弱强」强弱量化（无古籍细则）③刑冲克破全枚举（仅六合解冲+地支六冲+天干克简表）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding9Hit { rank: string; verdict: string; quote: string; }
export interface Jinding9Report { hits: Jinding9Hit[]; summary: string | null; }

const Q1 = '此谓暗中得贵';
const Q2 = '此为正官正印';
const Q3 = '禄马朝元';

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_C = '子丑寅卯辰巳午未申酉戌亥';
// 天乙贵人方逐组表（口诀：甲戊庚牛羊 乙己鼠猴乡 丙丁猪鸡位 壬癸兔蛇藏 六辛逢马虎）
const GUI_REN: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'] };
// 十干贵位（正官正印段）：甲→酉 丙→亥 戊→卯 庚→午 壬→午
const GUI_WEI: Record<string, string> = { 甲: '酉', 丙: '亥', 戊: '卯', 庚: '午', 壬: '午' };
const LU_WEI: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YI_MA: Record<string, string> = { 申: '寅', 子: '午', 辰: '午', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
const LIU_HE = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];

export function assessJinding9(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding9Report {
  const empty: Jinding9Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding9Hit[] = [];
  // ①暗中得贵（贵人方支在柱）
  const guiZhi = GUI_REN[dayGan] || [];
  const guiHit = zhis.filter((z) => guiZhi.includes(z));
  if (guiZhi.length > 0 && guiHit.length >= 1) {
    hits.push({ rank: '暗中得贵', verdict: '日干' + dayGan + '贵人方' + guiZhi.join('/') + '——柱见' + guiHit.join('、') + '贵神有气', quote: Q1 });
  }
  // ②正官正印贵位（十干贵位支在柱）
  const gw = GUI_WEI[dayGan];
  if (gw && zhis.includes(gw)) {
    hits.push({ rank: '正官正印', verdict: '日干' + dayGan + '贵位' + gw + '在柱——正官正印得气', quote: Q2 });
  }
  // ③禄马朝元（禄位支+驿马支同见且无刑冲克破）
  const lu = LU_WEI[dayGan];
  const ma = YI_MA[zhis[2]] || YI_MA[zhis[0]];
  const hasLu = zhis.includes(lu);
  const hasMa = ma ? zhis.includes(ma) : false;
  const chong = (a: string, b: string) => (ZHI_C.indexOf(a) + 6) % 12 === ZHI_C.indexOf(b);
  const he = (a: string, b: string) => LIU_HE.includes(a + b) || LIU_HE.includes(b + a);
  let broken = false;
  if (hasLu && hasMa) {
    outer: for (let i = 0; i < 4; i++) {
      for (let jj = i + 1; jj < 4; jj++) {
        if (chong(zhis[i], zhis[jj]) && !he(zhis[i], zhis[jj])) { broken = true; break outer; }
      }
    }
    const kx = (a: string, b: string) => (GAN_WX[a] === '木' && GAN_WX[b] === '土') || (GAN_WX[a] === '土' && GAN_WX[b] === '水') || (GAN_WX[a] === '水' && GAN_WX[b] === '火') || (GAN_WX[a] === '火' && GAN_WX[b] === '金') || (GAN_WX[a] === '金' && GAN_WX[b] === '木');
    if (!broken) {
      for (let i = 0; i < 4 && !broken; i++) for (let jj = i + 1; jj < 4; jj++) { if (kx(gans[i], gans[jj])) { broken = true; break; } }
    }
    if (!broken) {
      hits.push({ rank: '禄马朝元', verdict: '禄位' + lu + '+驿马' + ma + '同见四柱无刑冲克破——鼎鼐神仙定性', quote: Q3 });
    }
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批九（定性注记不评总分）：暗中得贵/正官正印贵位/禄马朝元';
  return { hits, summary };
}
