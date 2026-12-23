/**
 * B2131 三命通会·金玉赋批四（4 判据）
 * 语证：@454626 段——①「日求升合食神旺处刼财多生来贫夭」②「伤官伤尽或见官星则防有十八格」
 * ③「官星七煞或落空亡在九流任虚闲之职」④「刑害嗣宫男女罕得」。
 * 判据（结构域，定性注记不评总分）：①食神透+食神支≥1+劫财透（异阴阳同五行）
 * ②伤官透（异阴阳我生）+官杀全柱不透 ③官杀透+其柱支逢旬空（dayKong 复用）
 * ④时支逢六害或子卯刑（嗣宫刑害）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { dayKong } from './bazi_luoyi_2.ts';

export interface Jinyu4Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu4Report { hits: Jinyu4Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GAN_SEQ = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const HAI: Record<string, string> = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };

export function assessJinyu4(pillars: PillarLite[], dayGan: string): Jinyu4Report {
  const empty: Jinyu4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const dayIdx = GAN_SEQ.indexOf(dayGan);
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const hits: Jinyu4Hit[] = [];
  const shishenWx = SHENG[dayWx];
  const guanWx = Object.keys(SHENG).find((k) => SHENG[k] === dayGan ? false : false) || '';
  // 官杀=克我
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const guanShaWx = Object.keys(KE).find((k) => KE[k] === dayWx);
  // ①食神旺处劫财多（食神透+食神支≥1+劫财透）
  const shiTou = otherGans.some((g) => GAN_WX[g] === shishenWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2);
  const shiZhi = zhis.filter((z) => ZHI_WX[z] === shishenWx).length >= 1;
  const jieCai = otherGans.some((g) => GAN_WX[g] === dayWx && GAN_SEQ.indexOf(g) % 2 !== dayIdx % 2);
  if (shiTou && shiZhi && jieCai) {
    hits.push({ rank: '食神劫财', verdict: '食神旺处劫财透——生来贫夭之象', quote: '食神旺處刼財多生來貧夭' });
  }
  // ②伤官伤尽（伤官透+官杀全柱不透）
  const shangTou = otherGans.some((g) => GAN_WX[g] === shishenWx && GAN_SEQ.indexOf(g) % 2 !== dayIdx % 2);
  const guanShaTou = otherGans.some((g) => GAN_WX[g] === guanShaWx);
  if (shangTou && !guanShaTou) {
    hits.push({ rank: '伤官伤尽', verdict: '伤官透而官杀不透——伤官伤尽入格', quote: '傷官傷盡或見官星則防有十八格' });
  }
  // ③官杀落空亡（官杀透+其柱支逢旬空）
  const kong = dayKong(pillars, dayGan);
  const guanShaZhi = pillars.some((p, i) => i !== 2 && GAN_WX[p.gan] === guanShaWx && kong.includes(p.zhi));
  if (guanShaTou && guanShaZhi) {
    hits.push({ rank: '官杀落空', verdict: '官杀透而坐旬空' + kong.join('') + '——九流虚闲之职', quote: '官星七煞或落空亡在九流任虛閑之職' });
  }
  // ④刑害嗣宫（时支逢六害或子卯刑）
  const hourZhi = zhis[3];
  const haiHit = zhis.some((z, i) => i !== 3 && (z === HAI[hourZhi] || (hourZhi === '子' && z === '卯') || (hourZhi === '卯' && z === '子')));
  if (haiHit) {
    hits.push({ rank: '刑害嗣宫', verdict: '时支' + hourZhi + '逢刑害——嗣宫男女罕得', quote: '刑害嗣宮男女罕得' });
  }
  if (hits.length === 0) return empty;
  const summary = '金玉赋批四（结构域，定性注记不评总分）：食神劫财/伤官伤尽/官杀落空/刑害嗣宫';
  return { hits, summary };
}
