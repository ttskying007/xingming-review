/**
 * B2105 金鼎神秘赋批十八（财露虚浮+抛乡段 4 判据）
 * 语证①@451511「若夫干头财露支内不藏」②@451521「伤劫实地禄马虚浮」③@451529「身旺印助一生破败不聚财」④@451540「身弱财多外似有余内不足」⑤@451582「年尅月兮相制伏日冲时兮在子午」⑥@451595「三限再临死絶」
 * 段锚：@451511「若夫干头财露支内不藏」~@451607「逰走他乡」。
 * 复用口径：十二宫（getTwelveChangsheng）/五行生克（jinding 系列同源）/藏干简表（jinding_17 同表）。
 */
import { getTwelveChangsheng } from './bazi_engine.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding18Hit { rank: string; verdict: string; quote: string; }
export interface Jinding18Report { hits: Jinding18Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const ZANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'],
  巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
  戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};
const CHONG_PAIRS = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];

function zhiChong(a: string, b: string): boolean {
  return CHONG_PAIRS.some((p) => (p[0] === a && p[1] === b) || (p[1] === a && p[0] === b));
}

export function assessJinding18(pillars: PillarLite[], dayGan: string): Jinding18Report {
  const empty: Jinding18Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const caiWx = KE[dayWx];               // 财=我克
  const yinWx = SHENG[Object.keys(SHENG).find((k) => SHENG[k] === dayWx) || ''] || ''; // 印=生我
  const hits: Jinding18Hit[] = [];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = [gans[0], gans[1], gans[3]]; // 年月时干（比劫/印透不含日干自身）
  const caiGans = gans.filter((g) => GAN_WX[g] === caiWx).length;
  const jieGans = otherGans.filter((g) => GAN_WX[g] === dayWx).length; // 比劫（年月时干）
  const yinGans = otherGans.filter((g) => GAN_WX[g] === yinWx).length;
  const caiZang = zhis.filter((z) => (ZANG[z] || []).some((g) => GAN_WX[g] === caiWx)).length;
  // ①干头财露支内不藏（财虚浮）：财透干≥1 + 支内全无财藏 → 禄马虚浮有名无实
  if (caiGans >= 1 && caiZang === 0) {
    hits.push({ rank: '财露虚浮', verdict: '干头财露而支内不藏（禄马虚浮）——有名无实', quote: '若夫干頭財露支內不藏傷劫實地祿馬虛浮' });
  }
  // ②身旺印助不聚财（结构近似：印透+比劫透+财仅藏微或虚浮 → 破败不聚财）
  if (yinGans >= 1 && jieGans >= 1 && caiZang === 0) {
    hits.push({ rank: '身旺印助', verdict: '印透+比劫透而支内无财根——身旺印助一生破败不聚财（诚实注记：身强身弱全量判未实装，以印比双透为结构近似）', quote: '身旺印助一生破敗不聚財' });
  }
  // ③身弱财多（结构近似：财透≥2+支藏财≥2+印比全不透 → 外似有余内不足）
  if (caiGans >= 2 && caiZang >= 2 && yinGans === 0 && jieGans === 0) {
    hits.push({ rank: '身弱财多', verdict: '财透' + caiGans + '干+支藏财' + caiZang + '处而印比全不透——身弱财多外似有余内不足（诚实注记：身强身弱全量判未实装，以印比不透为结构近似）', quote: '身弱財多外似有餘內不足' });
  }
  // ④抛乡去井（年尅月+日冲时）：年干克月干（相制伏）+ 日支冲时支
  const nianKeYue = KE[GAN_WX[gans[0]]] === GAN_WX[gans[1]];
  const riChongShi = zhiChong(zhis[2], zhis[3]);
  if (nianKeYue && riChongShi) {
    hits.push({ rank: '抛乡去井', verdict: '年尅月相制伏+日冲时（' + zhis[2] + zhis[3] + '冲）——失土离家逰走他乡', quote: '年尅月兮相制伏日沖時兮在子午' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十八（定性注记不评总分）：财露虚浮/身旺印助/身弱财多/抛乡去井';
  return { hits, summary };
}
