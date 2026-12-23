/**
 * B2387：渊海子平《论官星太过》@12125 +《论印綬》@12406 段 5 判（非运域）
 *  - guanShaAnCang 官杀暗藏多：壬癸日+四支全辰戌丑未巳午+天干不露官杀→「官杀暗藏于中为多」
 *  - guanDuoZa 官多则杂：官透≥2+杀不透不现（不与混杂线/B2375 纯一线冲突）→「官星多则杂，务要除而清之」
 *  - yinFuMuLi 印得父母力：月支藏干含印→「月气之后有生气，必得父母之力」
 *  - yinZuZongLi 印得祖宗力：年支藏干含印→「年下有生气，必得祖宗之力」
 *  - yinZiSunLi 印得子孙力：时支藏干含印→「时上见之有生气，必得子孙之力，寿元耐久」
 * 查重：官星纯一/官杀混杂（B2375 hunza）；官印相函（geju8 ①）；财坏印（geju8 ① 反面）；印格月令（bazi_engine 取格）；印见财克母（B2381）。
 * 诚实不装：行木运/行火乡制伏/行官运不济（运域）；印綬死绝运入黄泉（运域）；两三命相併（泛象）；命例（戊戌庚申癸酉庚申等）一律不装。
 */
import { ZHI_CANG_GAN } from './bazi_engine.ts';

export interface GuanYinNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

function shiShen(dayGan: string, otherGan: string): string {
  const dw = WX[dayGan], ow = WX[otherGan];
  const dyin = GANS.indexOf(dayGan) % 2, oyin = GANS.indexOf(otherGan) % 2;
  if (ow === dw) return '比劫';
  const shengWo = ({ 木: '水', 水: '金', 金: '土', 土: '火', 火: '木' } as Record<string, string>)[dw];
  const woSheng = ({ 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' } as Record<string, string>)[dw];
  const woKe = ({ 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' } as Record<string, string>)[dw];
  const keWo = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[dw];
  if (ow === shengWo) return dyin === oyin ? '偏印' : '正印';
  if (ow === woSheng) return dyin === oyin ? '食神' : '伤官';
  if (ow === woKe) return dyin === oyin ? '偏财' : '正财';
  if (ow === keWo) return dyin === oyin ? '七杀' : '正官';
  return '比劫';
}

export function assessYuanhaiGuanYin(pillars: Array<{ gan: string; zhi: string }>): GuanYinNote[] {
  const out: GuanYinNote[] = [];
  const dayGan = pillars[2].gan;
  const tou = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const ss = tou.map((g) => shiShen(dayGan, g));
  const zhis = pillars.map((p) => p.zhi);
  // 1 官杀暗藏多：壬癸日+四支全辰戌丑未巳午+天干不露官杀
  if (dayGan === '壬' || dayGan === '癸') {
    const tuZhi = ['辰', '戌', '丑', '未', '巳', '午'];
    const noGsTou = !ss.includes('正官') && !ss.includes('七杀');
    if (noGsTou && zhis.every((z) => tuZhi.includes(z))) {
      out.push({ verse: '官杀暗藏多', verdict: '壬癸生人四柱辰戌丑未巳午，天干不露官杀，官杀暗藏于中为多。', quote: '官杀暗藏于中为多' });
    }
  }
  // 2 官多则杂：官透≥2+杀不透+杀禄支不现（排除混杂线）
  const guanCnt = ss.filter((x) => x === '正官').length;
  const shaTou = ss.includes('七杀');
  const gsWx = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[WX[dayGan]];
  const shaGan = GANS.find((g) => WX[g] === gsWx && GANS.indexOf(g) % 2 === GANS.indexOf(dayGan) % 2);
  const shaLuPresent = shaGan ? zhis.includes(LU[shaGan]) : false;
  if (guanCnt >= 2 && !shaTou && !shaLuPresent) {
    out.push({ verse: '官多则杂', verdict: '大凡官星多则杂，务要除而清之，乃可发福。', quote: '务要除而清之' });
  }
  // 3/4/5 印得父母/祖宗/子孙力：对应支藏干含印
  const yinIn = (zhi: string) => (ZHI_CANG_GAN[zhi] ?? []).some((c) => shiShen(dayGan, c) === '正印' || shiShen(dayGan, c) === '偏印');
  if (yinIn(pillars[1].zhi)) {
    out.push({ verse: '印得父母力', verdict: '月气之后有生气，必得父母之力。', quote: '必得父母之力' });
  }
  if (yinIn(pillars[0].zhi)) {
    out.push({ verse: '印得祖宗力', verdict: '年下有生气，必得祖宗之力。', quote: '必得祖宗之力' });
  }
  if (yinIn(pillars[3].zhi)) {
    out.push({ verse: '印得子孙力', verdict: '时上见之有生气，必得子孙之力，寿元耐久，晚景优游。', quote: '必得子孙之力' });
  }
  return out;
}
