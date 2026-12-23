/**
 * B2389：渊海子平《论倒食》@13912 补判 1 条（非运域）
 *  - shaShiBeiYao 杀食制被枭破：七杀透+食神透（食制杀本吉）+偏印透（枭神夺食破制）→「得丙丁火制之，怕见水，反为祸」
 * 查重：倒食有制/无制两判（B2275 bazi_daoshi_lun，三命通会域）；食神制杀吉判（B2323 bazi_lun_qisha，无印破食分支）；帮身计数（lun_qisha 仅计数）。
 * 诚实不装：体貌玄断（容貌攲斜/身品矮小/胆怯心慌）；财源屡成屡败（倒食无制 B2275 ② 已覆盖）；命例（丁未丁未己亥丁卯/甲戌丙寅甲戌壬申）推演；运域句（乙巳运/己巳运/庚子年）。
 */
import { ZHI_CANG_GAN } from './bazi_engine.ts';

export interface DaoShuiNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

function shiShen(dayGan: string, other: string): string {
  const dw = WX[dayGan], ow = WX[other];
  const dyin = GANS.indexOf(dayGan) % 2, oyin = GANS.indexOf(other) % 2;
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

export function assessYuanhaiDaoShui(pillars: Array<{ gan: string; zhi: string }>): DaoShuiNote[] {
  const out: DaoShuiNote[] = [];
  const dayGan = pillars[2].gan;
  const tou = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const ss = tou.map((g) => shiShen(dayGan, g));
  const hasSha = ss.includes('七杀');
  const hasShi = ss.includes('食神');
  const hasPiaoYin = ss.includes('偏印');
  // 杀透+食透（食制杀）+偏印透（枭夺食破制）→反为祸
  if (hasSha && hasShi && hasPiaoYin) {
    out.push({ verse: '杀食制被枭破', verdict: '七杀得食神制之，怕见偏印（水类）夺食破制，反为祸矣；犹尊长之制我身，不得自由。', quote: '怕见水' });
  }
  return out;
}
