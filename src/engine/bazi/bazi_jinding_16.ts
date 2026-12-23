/**
 * B2101 金鼎神秘赋批十六（僧道段后续 4 判据）
 * 语证①@451196「华葢夹贵与三竒虽云吉煞自死自絶自生旺则无吉助」②@451219「生旺太过而兼带干鬼」③@451252「咸池为酒色之星犯之则躭迷不检」④@451266「羊刃乃防恶之物遇之则财利是图」⑤@451351「三合生人辰戌时定为僧道不须疑」（古歌）
 * 复用口径：华盖表/天乙贵表/羊刃表（bazi_jinding_12 同源）/咸池三合组（bazi_engine inSanhe 同表）/十二宫（getTwelveChangsheng）。
 */
import { getTwelveChangsheng } from './bazi_engine.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding16Hit { rank: string; verdict: string; quote: string; }
export interface Jinding16Report { hits: Jinding16Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 天乙贵人支（按日干，与 jinding_12 同表）
const GUIZHI: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 辛: ['寅', '午'], 壬: ['巳', '卯'], 癸: ['巳', '卯'] };
// 五阳干阳刃支
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 咸池（桃花）：年支/日支三合组→沐浴位（bazi_engine 同表：申子辰→酉/巳酉丑→午/寅午戌→卯/亥卯未→子）
const XIANCHI: Record<string, string> = { 申: '酉', 子: '酉', 辰: '酉', 巳: '午', 酉: '午', 丑: '午', 寅: '卯', 午: '卯', 戌: '卯', 亥: '子', 卯: '子', 未: '子' };
// 华盖：三合库位
const HUAGAI: Record<string, string> = { 申: '辰', 子: '辰', 辰: '辰', 巳: '丑', 酉: '丑', 丑: '丑', 寅: '戌', 午: '戌', 戌: '戌', 亥: '未', 卯: '未', 未: '未' };

export function assessJinding16(pillars: PillarLite[], dayGan: string): Jinding16Report {
  const empty: Jinding16Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const dayZhi = pillars[2].zhi;
  const yearZhi = pillars[0].zhi;
  const hourZhi = pillars[3].zhi;
  const hits: Jinding16Hit[] = [];
  // ①华盖夹贵自死绝：华盖支在柱（年/日起组）+天乙贵支在柱+贵支对日干处死/墓/绝
  const hg = HUAGAI[yearZhi] === dayZhi || HUAGAI[dayZhi] === yearZhi ? zhis.find((z) => z === HUAGAI[yearZhi] || z === HUAGAI[dayZhi]) : zhis.find((z) => z === HUAGAI[yearZhi] || z === HUAGAI[dayZhi]);
  const gui = (GUIZHI[dayGan] || []).find((z) => zhis.includes(z));
  if (hg && gui) {
    const stage = getTwelveChangsheng(dayGan, gui);
    if (['死', '墓', '绝'].includes(stage)) {
      hits.push({ rank: '华盖夹贵', verdict: '华盖' + hg + '夹天乙贵' + gui + '（' + stage + '）——吉煞自死绝无吉助', quote: '華葢夾貴與三竒雖云吉煞自死自絶自生旺則無吉助' });
    }
  }
  // ②咸池躭迷：咸池支在柱（年/日起组）
  const xc = XIANCHI[yearZhi] || '';
  const xc2 = XIANCHI[dayZhi] || '';
  const xcHit = zhis.find((z) => z === xc || z === xc2);
  if (xcHit) {
    hits.push({ rank: '咸池躭迷', verdict: '咸池' + xcHit + '在柱——酒色之星躭迷不检', quote: '咸池為酒色之星犯之則躭迷不檢' });
  }
  // ③羊刃财利：阳刃支在柱（五阳干日主）
  const yr = YANGREN[dayGan] || '';
  if (yr && zhis.includes(yr)) {
    hits.push({ rank: '羊刃财利', verdict: '阳刃' + yr + '在柱——凶恶之物遇之财利是图', quote: '羊刃乃凶惡之物遇之則財利是圖' });
  }
  // ④三合辰戌时：日支三合局（辰戌丑未月组外——日支属四生/四正组）+时支为辰或戌
  if ((hourZhi === '辰' || hourZhi === '戌') && !['辰', '戌', '丑', '未'].includes(dayZhi)) {
    hits.push({ rank: '三合辰戌时', verdict: '日支' + dayZhi + '三合生人+时支' + hourZhi + '——定为僧道不须疑', quote: '三合生人辰戌時定為僧道不須疑' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十六（定性注记不评总分）：华盖夹贵自死绝/咸池躭迷/羊刃财利/三合辰戌时';
  return { hits, summary };
}
