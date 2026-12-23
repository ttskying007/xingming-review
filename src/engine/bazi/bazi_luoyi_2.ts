/**
 * B2123 三命通会·络绎赋批二（7 判据）
 * 语证：@453627 段「财生官官生印印生身富贵双全」「伤党财财党煞煞尅身防穷两逼」
 * 「煞官混逢乃技艺之流」「财禄坐马为经商之客」「马落空亡迁居漂泊」「一气为根秀出羣英之表」「两干不杂名出众彦之先」。
 * 判据（结构域，定性注记不评总分）：①财官印全链透干（富贵双全）②伤财煞链透干（穷两逼）
 * ③官杀混杂透干（技艺之流）④财禄坐马（禄支==驿马支 或 财透落驿马柱，经商之客）
 * ⑤驿马落日旬空（迁居漂泊）⑥一气为根（四干全同或四支全同）⑦两干不杂（天干仅两字）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Luoyi2Hit { rank: string; verdict: string; quote: string; }
export interface Luoyi2Report { hits: Luoyi2Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';
const ZHI_SEQ = '子丑寅卯辰巳午未申酉戌亥';
const SANTOU: Record<string, string> = { 申: '子', 子: '子', 辰: '子', 巳: '酉', 酉: '酉', 丑: '酉', 寅: '午', 午: '午', 戌: '午', 亥: '卯', 卯: '卯', 未: '卯' };
const MA: Record<string, string> = { 子: '寅', 酉: '亥', 午: '申', 卯: '巳' };

export function assessLuoyi2(pillars: PillarLite[], dayGan: string): Luoyi2Report {
  const empty: Luoyi2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWx = GAN_WX[dayGan];
  const hits: Luoyi2Hit[] = [];
  const cai = KE[dayWx];           // 财=我克
  const guan = KE[dayWx] === '土' ? '' : ''; // placeholder unused
  void guan;
  const kewo = Object.keys(KE).find((k) => KE[k] === dayWx) || ''; // 克我=官
  const yinWx = SHENG[kewo];       // 官生印
  const shang = SHENG[dayWx];      // 伤=我生
  const has = (wx: string) => gans.some((g) => GAN_WX[g] === wx);
  // ①财生官官生印印生身（全透链）
  if (has(cai) && has(kewo) && has(yinWx) && SHENG[cai] === kewo && SHENG[kewo] === yinWx && SHENG[yinWx] === dayWx) {
    hits.push({ rank: '财官印全链', verdict: '财生官、官生印、印生身全透——富贵双全', quote: '財生官官生印印生身富貴雙全' });
  }
  // ②伤党财财党煞煞克身（全透链）
  if (has(shang) && has(cai) && has(kewo) && SHENG[shang] === cai && SHENG[cai] === kewo) {
    hits.push({ rank: '伤财煞链', verdict: '伤党财、财党煞、煞克身全透——防穷两逼', quote: '傷黨財財黨煞煞尅身防窮兩逼' });
  }
  // ③官杀混杂（官与七杀同透：克我者阴阳两体）
  const kewoGans = gans.filter((g) => GAN_WX[g] === kewo);
  if (kewoGans.length >= 2 && new Set(kewoGans).size >= 2) {
    hits.push({ rank: '煞官混逢', verdict: '官杀混杂透干（' + kewoGans.join('') + '）——技艺之流', quote: '煞官混逢乃技藝之流' });
  }
  // ④财禄坐马
  const ma = MA[SANTOU[zhis[0]]];
  const luZhi = LUZH[dayGan];
  const caiZhu = pillars.some((p, i) => i > 0 && p.zhi === ma && GAN_WX[p.gan] === cai);
  if (luZhi === ma || caiZhu) {
    hits.push({ rank: '财禄坐马', verdict: luZhi === ma ? '禄' + luZhi + '即驿马' + ma + '——经商之客' : '财星坐驿马' + ma + '——经商之客', quote: '財祿坐馬為經商之客' });
  }
  // ⑤马落空亡
  const kong = dayKong(pillars, dayGan);
  if (kong.includes(ma)) {
    hits.push({ rank: '马落空亡', verdict: '驿马' + ma + '落日旬空——迁居漂泊', quote: '馬落空亡遷居漂泊' });
  }
  // ⑥一气为根
  if (new Set(gans).size === 1 || new Set(zhis).size === 1) {
    hits.push({ rank: '一气为根', verdict: gans.every((g) => g === gans[0]) ? '四干一气' + gans[0] : '四支一气' + zhis[0] + '——秀出群英之表', quote: '一氣為根秀出羣英之表' });
  }
  // ⑦两干不杂
  if (new Set(gans).size === 2) {
    hits.push({ rank: '两干不杂', verdict: '天干两字不杂（' + Array.from(new Set(gans)).join('') + '）——名出众彦之先', quote: '兩干不雜名出衆彥之先' });
  }
  if (hits.length === 0) return empty;
  const summary = '络绎赋批二（结构链+神煞+气象，定性注记不评总分）：财官印链/伤财煞链/煞官混逢/财禄坐马/马落空亡/一气为根/两干不杂';
  return { hits, summary };
}

const LUZH: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

/** B2111 方法：日旬空亡（旬首支=(支序-干序) mod 12，空亡=旬首支序+10/+11） */
export function dayKong(pillars: PillarLite[], _dayGan: string): string[] {
  const dG = pillars[2].gan, dZ = pillars[2].zhi;
  const gI = GAN_SEQ.indexOf(dG), zI = ZHI_SEQ.indexOf(dZ);
  if (gI < 0 || zI < 0) return [];
  const xunZ = (zI - gI + 12) % 12; // 旬首支（旬首干必为甲）
  const k1 = (xunZ + 10) % 12, k2 = (xunZ + 11) % 12;
  return [ZHI_SEQ[k1], ZHI_SEQ[k2]];
}
