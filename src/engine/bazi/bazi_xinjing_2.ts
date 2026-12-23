/**
 * B2137 三命通会·心镜五七赋批二·收官（4 判据）
 * 语证：@455820 段——①「日月纯官无财位反主无官贵」②「卯刑子位子刑卯癸乙相生挠」
 * ③「未来刑丑丑刑戌戌刑未同律」④收官句「日时身命许多般一诀千变防」（赋尾，后接「造化论」）。
 * 判据（结构域，定性注记不评总分）：①官透≥2 柱且财星（我克）全不透 ②子卯互刑在柱且日干∈{癸,乙}
 * ③支集合含{未,丑,戌}三字（恃势之刑）。
 * 心镜五七赋至此收官，下一段古籍：造化论（@456230 起）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Xinjing2Hit { rank: string; verdict: string; quote: string; }
export interface Xinjing2Report { hits: Xinjing2Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };

export function assessXinjing2(pillars: PillarLite[], dayGan: string): Xinjing2Report {
  const empty: Xinjing2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const guanWx = Object.keys(KE).find((k) => KE[k] === dayWx);
  const caiWx = KE[dayWx];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const hits: Xinjing2Hit[] = [];
  // ①日月纯官无财
  const guanCount = otherGans.filter((g) => GAN_WX[g] === guanWx).length;
  const caiTou = otherGans.some((g) => GAN_WX[g] === caiWx);
  if (guanCount >= 2 && !caiTou) {
    hits.push({ rank: '纯官无财', verdict: '官星纯透' + guanCount + '柱而财星不透——反主无官贵之象', quote: '日月純官無財位反主無官貴' });
  }
  // ②子卯刑癸乙
  const hasZimao = zhis.includes('子') && zhis.includes('卯');
  if (hasZimao && (dayGan === '癸' || dayGan === '乙')) {
    hits.push({ rank: '子卯刑挠', verdict: '子卯相刑而日干' + dayGan + '——癸乙相生挠之象', quote: '卯刑子位子刑卯癸乙相生撓' });
  }
  // ③三刑未丑戌
  const sanXing = ['未', '丑', '戌'].every((z) => zhis.includes(z));
  if (sanXing) {
    hits.push({ rank: '未丑戌刑', verdict: '未丑戌三字全——恃势之刑同律之象', quote: '未來刑丑丑刑戌戌刑未同律' });
  }
  if (hits.length === 0) return empty;
  const summary = '心镜五七赋批二·收官（结构域，定性注记不评总分）：纯官无财/子卯刑挠/未丑戌刑';
  return { hits, summary };
}
