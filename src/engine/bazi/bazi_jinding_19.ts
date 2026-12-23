/**
 * B2107 金鼎神秘赋批十九（兄弟段 4 判据）
 * 语证①@451665「木人春降到寅亥卯昆仲必多」②@451683「金命秋生临巳申酉兄弟盈门」③@451701「水居润下遇干坎同气多荣」④@451718「火向炎上居离巽连枝共美」⑤@451735「土临四季伯叔成行」
 * 段锚：@451657「再论兄弟以及妻子」~@451750「三元不落空亡」。
 * 判据口径：日干五行旺方支（语证映射表）在柱 ≥2 → 昆仲必多；旺方支全无+冲方支在柱 → 昆仲雕零。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding19Hit { rank: string; verdict: string; quote: string; }
export interface Jinding19Report { hits: Jinding19Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const WANG_ZHI: Record<string, string[]> = { 木: ['寅', '亥', '卯'], 金: ['巳', '申', '酉'], 水: ['亥', '子'], 火: ['巳', '午'], 土: ['辰', '戌', '丑', '未'] };
const CHONG_MAP: Record<string, string[]> = { 木: ['申'], 金: ['寅'], 水: ['巳'], 火: ['子'], 土: ['丑', '戌'] };
const LABEL: Record<string, string> = { 木: '木人春降', 金: '金命秋生', 水: '水居润下', 火: '火向炎上', 土: '土临四季' };

export function assessJinding19(pillars: PillarLite[], dayGan: string): Jinding19Report {
  const empty: Jinding19Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding19Hit[] = [];
  const wang = WANG_ZHI[dayWx] || [];
  const wangCount = zhis.filter((z) => wang.includes(z)).length;
  if (wangCount >= 2) {
    hits.push({ rank: '昆仲必多', verdict: LABEL[dayWx] + '（' + wang.join('') + '）支见' + wangCount + '——昆仲必多/兄弟盈门', quote: '木人春降到寅亥卯昆仲必多' });
  } else {
    const chong = CHONG_MAP[dayWx] || [];
    if (zhis.some((z) => chong.includes(z))) {
      hits.push({ rank: '昆仲雕零', verdict: dayWx + '日旺方支全无而冲方支（' + chong.join('') + '）在柱——到于雕零昆仲必少', quote: '到于酉亥雕零' });
    }
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十九（定性注记不评总分）：昆仲必多/昆仲雕零（五行旺方支）';
  return { hits, summary };
}
