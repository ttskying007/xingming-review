/**
 * B2095 金鼎神秘赋批十三（商贾段 4 判据）
 * 语证①@450723「再防商贾其命何慿日时并临子午三元都值寅申」②@450743「马前无辔劫上逢财」③@450752「偏财身旺复行财运六合会财更坐马乡」④@450797「甲乙居坎犯壬癸未免萍梗他乡」⑤@450831「专论财之旺不旺而决之」
 * 注：行运方向（壬南丙北/甲西庚东）为行运域，本批不实装（诚实登记）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding13Hit { rank: string; verdict: string; quote: string; }
export interface Jinding13Report { hits: Jinding13Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
// 驿马：申子辰马在寅 / 寅午戌马在申 / 巳酉丑马在亥 / 亥卯未马在巳（三合局首支定）
const SANYUAN: Record<string, string> = { 子: '寅', 辰: '寅', 申: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
// 劫财：同我异性（日干阴阳取反）
const JIECAI: Record<string, string> = { 甲: '乙', 乙: '甲', 丙: '丁', 丁: '丙', 戊: '己', 己: '戊', 庚: '辛', 辛: '庚', 壬: '癸', 癸: '壬' };
// 偏财：我克同性
const PIANCAI: Record<string, string> = { 甲: '戊', 乙: '己', 丙: '庚', 丁: '辛', 戊: '壬', 己: '癸', 庚: '甲', 辛: '乙', 壬: '丙', 癸: '丁' };
const ZHENGCAI: Record<string, string> = { 甲: '己', 乙: '戊', 丙: '辛', 丁: '庚', 戊: '癸', 己: '壬', 庚: '乙', 辛: '甲', 壬: '丁', 癸: '丙' };

export function assessJinding13(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding13Report {
  const empty: Jinding13Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;
  const hits: Jinding13Hit[] = [];
  // ①日时并临子午/三元都值寅申：日支时支同为子午对或寅申对（对冲双临）
  const ziWuPair = [dayZhi, hourZhi].every((z) => z === '子' || z === '午') && dayZhi !== hourZhi;
  const yinShenPair = [dayZhi, hourZhi].every((z) => z === '寅' || z === '申') && dayZhi !== hourZhi;
  if (ziWuPair || yinShenPair) {
    hits.push({ rank: '日时冲马', verdict: (ziWuPair ? '日时并临子午' : '三元都值寅申') + '——对冲双临马星地', quote: '日时并临子午三元都值寅申' });
  }
  // ②马前无辔+劫上逢财：驿马在支+劫财干透+财星在（劫上逢财=劫财与财星并见）
  const maZhi = SANYUAN[dayZhi] || '';
  const hasMa = zhis.includes(maZhi);
  const hasJie = gans.filter((g) => g !== dayGan).includes(JIECAI[dayGan]);
  const caiWx = ({ 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' } as Record<string, string>)[GAN_WX[dayGan]] || '';
  const hasCaiGan = gans.some((g) => GAN_WX[g] === caiWx);
  if (hasMa && hasJie && hasCaiGan) {
    hits.push({ rank: '马前劫财', verdict: '驿马' + maZhi + '在支而劫财' + JIECAI[dayGan] + '透干逢财——马前无辔劫上逢财', quote: '马前无辔劫上逢财' });
  }
  // ③偏财身旺复行坐马乡：偏财透+日主有根（月支或日支同党）+驿马支在柱
  const pianCai = PIANCAI[dayGan];
  const rootZhiWx: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
  const dayWx = GAN_WX[dayGan];
  const hasRoot = [monthZhi, dayZhi].some((z) => rootZhiWx[z] === dayWx || SHENG[rootZhiWx[z]] === dayWx);
  const hasPianCai = gans.filter((g) => g !== dayGan).includes(pianCai);
  if (hasPianCai && hasRoot && hasMa) {
    hits.push({ rank: '偏财坐马', verdict: '偏财' + pianCai + '透而身有根+驿马在柱——偏财身旺复行财运更坐马乡', quote: '偏财身旺复行财运六合会财更坐马乡' });
  }
  // ④甲乙居坎犯壬癸（水日逢木干居亥子→萍梗他乡；泛化：日干克泄交加无根）：
  // 正例口径：木干（甲乙）日主 + 支见亥子（坎宫水地）+ 壬癸透干——木浮无根萍梗他乡
  const isMu = dayGan === '甲' || dayGan === '乙';
  const kanZhi = zhis.some((z) => z === '亥' || z === '子');
  const shuiGanTou = gans.some((g) => GAN_WX[g] === '水');
  if (isMu && kanZhi && shuiGanTou) {
    hits.push({ rank: '木浮坎宫', verdict: '甲乙日而支居亥子+壬癸透干——木浮坎宫萍梗他乡', quote: '甲乙居坎犯壬癸未免萍梗他乡' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十三（定性注记不评总分）：日时冲马/马前劫财/偏财坐马/木浮坎宫';
  return { hits, summary };
}
