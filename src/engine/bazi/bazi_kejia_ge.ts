/**
 * B2441：渊海子平《子平百章论科甲歌》@49704 装 3 判
 * （金白水清/火明木秀/木火通明/杀重身轻/杀印相生/魁罡均已装，本批只补 3 真漏）
 * ①财印两轻官杀足：官杀（克我）≥2 且 财（我克）≤1 且 印（生我）≤1
 *   →「财印两轻官杀足，甲第连科一举成」
 * ②木生春令逢伤食：日干甲/乙 + 月支寅/卯 + 干透丙/丁（食伤，日干外）
 *   →「木生春令逢伤食，甲宿文场义理深」
 * ③杀重身轻逢印作魁星：官杀≥3 + 日干无根（四柱支无日干同五行，B2415 口径）
 *   + 干透印（生我，日干外）→「杀重身轻休道弱，如逢印綬作魁星」
 * 计数口径：干 1+支主气 1，日干本身不计（同 B2427/B2437）。
 * 引语 OCR 原字：印綬（繁体）。
 */
export interface KejiaHit { verse: string; verdict: string; quote: string }

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessKejiaGe(pillars: Array<{ gan: string; zhi: string }>): KejiaHit[] {
  const out: KejiaHit[] = [];
  if (pillars.length < 4) return out;
  const dayWx = GAN_WX[pillars[2].gan];
  if (!dayWx) return out;
  // 十神方向计数（7 字：日干本身不计）
  const countDir = (dir: 'guansha' | 'cai' | 'yin') => {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const p = pillars[i];
      const ws = [p.gan, p.zhi];
      for (let j = 0; j < 2; j++) {
        if (i === 2 && j === 0) continue;
        const w = j === 0 ? GAN_WX[ws[j]] : ZHI_WX[ws[j]];
        if (!w) continue;
        if (dir === 'guansha' && KE[w] === dayWx) n++;
        if (dir === 'cai' && w === KE[dayWx]) n++;
        if (dir === 'yin' && SHENG[w] === dayWx) n++;
      }
    }
    return n;
  };
  // 印（生我）五行：反查 KE
  const gs = countDir('guansha');
  const cai = countDir('cai');
  const yin = countDir('yin');
  // ① 财印两轻官杀足
  if (gs >= 2 && cai <= 1 && yin <= 1) {
    out.push({ verse: '财印两轻官杀足', verdict: '财印两轻而官杀独足，科甲连登之局', quote: '财印两轻官杀足，甲第连科一举成' });
  }
  // ② 木生春令逢伤食（日干外干透丙/丁）
  const dayYy = '甲乙'.includes(pillars[2].gan) ? 0 : -1;
  const hasShangshi = [0, 1, 3].some((i) => pillars[i].gan === '丙' || pillars[i].gan === '丁');
  if (dayYy === 0 && '寅卯'.includes(pillars[1].zhi) && hasShangshi) {
    out.push({ verse: '木生春令逢伤食', verdict: '木生春令而干透伤食，文场甲宿义理深长', quote: '木生春令逢伤食，甲宿文场义理深' });
  }
  // ③ 杀重身轻逢印作魁星（无根 + 干透印）
  const hasGen = pillars.some((p) => ZHI_WX[p.zhi] === dayWx);
  const yinWx = (Object.keys(SHENG) as string[]).find((k) => SHENG[k] === dayWx) || '';
  const hasYinGan = [0, 1, 3].some((i) => GAN_WX[pillars[i].gan] === yinWx);
  if (gs >= 3 && !hasGen && hasYinGan) {
    out.push({ verse: '杀重身轻逢印', verdict: '杀重身轻休道弱，印綬透干化作魁星', quote: '杀重身轻休道弱，如逢印綬作魁星' });
  }
  return out;
}
