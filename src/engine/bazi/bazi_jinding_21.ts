/**
 * B2111 金鼎神秘赋批二十一（子嗣段 4 判据）
 * 语证①@451880「金居离位逢炎火儿孙满前」②@451891「火临坎戸遇顺下后代克昌」③@451924「时日生逢无尅制子孙多荣」④@451935「官煞重逢见财生嗣继必贵」⑤@451948「日临衰墓死败男女须伤」⑥@451958「时犯空亡有尅儿孙必少」
 * 段锚：@451860「又有子多荣贵」~@452024「四柱归于败絶」。
 * 判据口径：①金日+火支≥2（金居离位）；②火日+水支≥2（火临坎戸）；③时/日支生日干且无克（生逢无尅制）；④官杀透≥2+财透（官煞重逢见财生）；反面：⑤日干支十二宫衰墓死败≥2（日临衰墓）；⑥时支落日旬空亡（时犯空亡）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { getTwelveChangsheng } from './bazi_engine.ts';

export interface Jinding21Hit { rank: string; verdict: string; quote: string; }
export interface Jinding21Report { hits: Jinding21Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';
const ZHI_SEQ = '子丑寅卯辰巳午未申酉戌亥';
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const XUNKONG: Record<string, string[]> = {
  甲子: ['戌', '亥'], 甲戌: ['申', '酉'], 甲申: ['午', '未'], 甲午: ['辰', '巳'], 甲辰: ['寅', '卯'], 甲寅: ['子', '丑'],
};

function dayXunOf(dayGan: string, dayZhi: string): string {
  const gi = GAN_SEQ.indexOf(dayGan), zi = ZHI_SEQ.indexOf(dayZhi);
  if (gi < 0 || zi < 0) return '甲子';
  // 旬首恒为甲：旬支 = (支序-干序) mod 12（甲寅旬例：寅-甲=2→甲寅）
  const xunZhi = ZHI_SEQ[(zi - gi + 12) % 12];
  const cand = '甲' + xunZhi;
  return XUNKONG[cand] ? cand : '甲子';
}

export function assessJinding21(pillars: PillarLite[], dayGan: string): Jinding21Report {
  const empty: Jinding21Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hits: Jinding21Hit[] = [];
  const fireZhi = zhis.filter((z) => z === '巳' || z === '午').length;
  const waterZhi = zhis.filter((z) => z === '亥' || z === '子').length;
  // ①金居离位：金日+巳午火支≥2
  if (dayWx === '金' && fireZhi >= 2) {
    hits.push({ rank: '金居离位', verdict: '金日巳午火支' + fireZhi + '处——金居离位逢炎火儿孙满前', quote: '金居離位逢炎火兒孫滿前' });
  }
  // ②火临坎戸：火日+亥子水支≥2
  if (dayWx === '火' && waterZhi >= 2) {
    hits.push({ rank: '火临坎戸', verdict: '火日亥子水支' + waterZhi + '处——火临坎戸后代克昌', quote: '火臨坎戸遇順下後代克昌' });
  }
  // ③时/日支生日干五行且时干不克日干 → 子孙多荣
  const zhiWx: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
  const hourZhiWx = zhiWx[pillars[3].zhi];
  const hourGanWx = GAN_WX[pillars[3].gan];
  if (hourZhiWx && SHENG[hourZhiWx] === dayWx && hourGanWx !== KE[dayWx]) {
    hits.push({ rank: '时生日干', verdict: '时支' + pillars[3].zhi + '（' + hourZhiWx + '）生日干' + dayGan + '（' + dayWx + '）且时干不克——时日生逢无尅制子孙多荣', quote: '時日生逢無尅制子孫多榮' });
  }
  // ④官煞重逢见财生：官杀透（克我）≥2 + 财透（我克）≥1
  const guanSha = otherGans.filter((g) => KE[GAN_WX[g]] === dayWx).length;
  const cai = otherGans.filter((g) => GAN_WX[g] === KE[dayWx]).length;
  if (guanSha >= 2 && cai >= 1) {
    hits.push({ rank: '官煞逢财', verdict: '官杀透' + guanSha + '处+财星透——官煞重逢见财生嗣继必贵', quote: '官煞重逢見財生嗣繼必貴' });
  }
  // ⑤日临衰墓死败：日支对日干十二宫衰/墓/死/病/绝≥1 + 时支再见同类（原文「四柱归于败絶」泛化取日时双弱）
  const weakStages = ['衰', '病', '死', '墓', '绝'];
  const dayStage = getTwelveChangsheng(dayGan, pillars[2].zhi);
  const hourStage = getTwelveChangsheng(dayGan, pillars[3].zhi);
  if (weakStages.includes(dayStage) && weakStages.includes(hourStage)) {
    hits.push({ rank: '日时衰絶', verdict: '日支' + dayStage + '时支' + hourStage + '——日临衰墓死败男女须伤', quote: '日臨衰墓死敗男女須傷' });
  }
  // ⑥时犯空亡：时支落日柱旬空
  const xk = XUNKONG[dayXunOf(dayGan, pillars[2].zhi)];
  if (xk && xk.includes(pillars[3].zhi)) {
    hits.push({ rank: '时犯空亡', verdict: '时支' + pillars[3].zhi + '落日旬空亡（' + xk.join('') + '）——时犯空亡有尅儿孙必少', quote: '時犯空亡有尅兒孫必少' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批二十一（定性注记不评总分）：子嗣段五行克应（金离/火坎/时生/官财/衰絶/空亡）';
  return { hits, summary };
}
