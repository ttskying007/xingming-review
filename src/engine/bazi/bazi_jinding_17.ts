/**
 * B2103 金鼎神秘赋批十七（先贫后富段 4 判据）
 * 语证①@451410「生旺聚福兮晚景荣华」②@451419「月令有气储财兮早年富贵」③@451430「若月吉而引用多轻先富后贫」④@451465「日时犯空破之地」+「年月在财官之乡末主孤寒」
 * 段锚：@451392「先贫后富先富后贫二者隔别全防月日日时」~@451502「背禄逐马一世恓惶」。
 * 复用口径：十二宫（getTwelveChangsheng）/空亡日旬表（bazi_kongwang 同口径 JIAZI_XUN）/五行生克映射（jinding 系列同源）。
 */
import { getTwelveChangsheng } from './bazi_engine.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding17Hit { rank: string; verdict: string; quote: string; }
export interface Jinding17Report { hits: Jinding17Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
// 藏干表（地支藏干主气+中气，简表与 jinding 系列同口径）
const ZANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'],
  巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
  戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};
// 六十甲子日旬空亡（日柱旬→空亡二支）
const XUNKONG: Record<string, string[]> = {
  甲子: ['戌', '亥'], 甲戌: ['申', '酉'], 甲申: ['午', '未'], 甲午: ['辰', '巳'], 甲辰: ['寅', '卯'], 甲寅: ['子', '丑'],
};
const JIAZI_XUN = ['甲子', '甲戌', '甲申', '甲午', '甲辰', '甲寅'];
const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 日柱旬（甲X 开头倒推）
function dayXun(dayGanZhi: string): string {
  const idx = ZHI12.indexOf(dayGanZhi[1]);
  const ganIdx = '甲乙丙丁戊己庚辛壬癸'.indexOf(dayGanZhi[0]);
  const xunStart = (ganIdx - idx + 12) % 12; // 甲X 支位
  const xunGan = '甲子甲戌甲申甲午甲辰甲寅';
  for (let i = 0; i < 6; i++) {
    if (i * 2 === xunStart) return xunGan.slice(i * 2, i * 2 + 2);
  }
  return '甲子';
}

// 时干十神（相对日干）：同序数 parity=同性（甲0乙1…癸9，偶=阳）
const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';
function shiShen(dayGan: string, gan: string): string {
  const dw = GAN_WX[dayGan], gw = GAN_WX[gan];
  const same = (GAN_SEQ.indexOf(dayGan) % 2) === (GAN_SEQ.indexOf(gan) % 2); // 偶=阳
  if (gw === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === gw) return same ? '食神' : '伤官';
  if (KE[dw] === gw) return same ? '偏财' : '正财';
  if (KE[gw] === dw) return same ? '七杀' : '正官';
  if (SHENG[gw] === dw) return same ? '偏印' : '正印';
  return '';
}

export function assessJinding17(pillars: PillarLite[], dayGan: string): Jinding17Report {
  const empty: Jinding17Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayZhi = pillars[2].zhi;
  const monthZhi = pillars[1].zhi;
  const hits: Jinding17Hit[] = [];
  const stageDay = (z: string) => getTwelveChangsheng(dayGan, z);
  // ①日时生旺聚福（晚景荣华）：日支/时支对日干处长生·临官·帝旺 + 时干透四吉（食神/正财/正官/正印）
  const shengwang = ['长生', '临官', '帝旺'].includes(stageDay(dayZhi)) || ['长生', '临官', '帝旺'].includes(stageDay(pillars[3].zhi));
  const shiGan = shiShen(dayGan, pillars[3].gan);
  if (shengwang && ['食神', '正财', '正官', '正印'].includes(shiGan)) {
    hits.push({ rank: '日时生旺', verdict: '日时生旺+时透' + shiGan + '——生旺聚福兮晚景荣华', quote: '生旺聚福兮晚景榮華' });
  }
  // ②月令储财（早年富贵）：月支藏干含财 + 财星透干（年/月干）
  const caiWx = KE[GAN_WX[dayGan]];
  const monthZangCai = (ZANG[monthZhi] || []).some((g) => GAN_WX[g] === caiWx);
  const caiTou = [pillars[0].gan, pillars[1].gan].some((g) => GAN_WX[g] === caiWx);
  if (monthZangCai && caiTou) {
    hits.push({ rank: '月令储财', verdict: '月支藏财+财星透干——月令有气储财兮早年富贵', quote: '月令有氣儲財兮早年富貴' });
  }
  // ③先富后贫（月吉引用多轻）：年/月干透财官 + 月支对日干处死/绝
  const guanWx = KE[GAN_WX[dayGan]] === 'x' ? '' : (() => { const k = Object.keys(KE).find((w) => KE[w] === GAN_WX[dayGan]); return k || ''; })();
  const cgTou = [pillars[0].gan, pillars[1].gan].some((g) => GAN_WX[g] === caiWx || GAN_WX[g] === guanWx);
  if (cgTou && ['死', '绝'].includes(stageDay(monthZhi))) {
    hits.push({ rank: '先富后贫', verdict: '年月透财官而月令' + stageDay(monthZhi) + '（引用多轻）——先富后贫', quote: '若月吉而引用多輕先富後貧' });
  }
  // ④日时空破财官（末主孤寒）：年月支藏财官 + 日支/时支犯日旬空亡或冲月支
  const xun = dayXun(dayGan + dayZhi);
  const kong = XUNKONG[xun] || [];
  const chongYue = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'].some((p) => (p[0] === monthZhi && p[1] === dayZhi) || (p[1] === monthZhi && p[0] === dayZhi) || (p[0] === monthZhi && p[1] === pillars[3].zhi) || (p[1] === monthZhi && p[0] === pillars[3].zhi));
  const nianYueZangCG = [pillars[0].zhi, pillars[1].zhi].some((z) => (ZANG[z] || []).some((g) => GAN_WX[g] === caiWx || GAN_WX[g] === guanWx));
  const rikong = kong.includes(dayZhi) || kong.includes(pillars[3].zhi);
  if (nianYueZangCG && (rikong || chongYue)) {
    hits.push({ rank: '日时空破', verdict: '年月财官之乡+日时' + (rikong ? '犯空亡（' + xun + '旬空' + kong.join('') + '）' : '冲月支') + '——末主孤寒', quote: '年月在財官之鄉末主孤寒日時犯空破之地' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十七（定性注记不评总分）：日时生旺聚福/月令储财/先富后贫/日时空破财官';
  return { hits, summary };
}
