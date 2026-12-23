/**
 * B2385：神峰通考《喜忌篇》补曰「四柱纯杂有制」段（shenfeng_tongkao.txt @13100 段）3 判（制伏型去留）
 *  - chunShaYouZhi 纯杀有制：杀透+官不透+食神透→「四柱纯杀无官，有食神制伏得宜，定居一品之尊」（吉）
 *  - zaGuanYouShang 杀杂官伤官去官：官杀同透+伤官透→「杀为用神杂以正官，有伤官克制」去官留杀
 *  - zaShaYouShi 官杂杀食神去杀：官杀同透+食神透（无伤官）→「官为用神杂以七杀，有食神制伏」去杀留官
 * 查重：去留舒配合去型（geju8 ⑤ 干五合合去其一，语义有别）；制之太过（lun_qisha zhiFuGuoShen）；七杀全彰身旺极贫（lun_qisha）；官杀混杂反贱（无制伏型，混杂线已有）。
 * 诚实不装：四杀旺运纯身旺为官清贵（运域）；各命例推演（一律不装）；通明赋女命克夫夭折例（性别玄断+命例）。
 */
import { ZHI_CANG_GAN } from './bazi_engine.ts';

export interface ChunZaNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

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

export function assessShenfengChunZa(pillars: Array<{ gan: string; zhi: string }>): ChunZaNote[] {
  const out: ChunZaNote[] = [];
  const dayGan = pillars[2].gan;
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const ss = touGans.map((g) => shiShen(dayGan, g));
  const guanTou = ss.includes('正官');
  const shaTou = ss.includes('七杀');
  const shiTou = ss.includes('食神');
  const shangTou = ss.includes('伤官');
  // 1 纯杀有制：杀透+官不透+食神透
  if (shaTou && !guanTou && shiTou) {
    out.push({ verse: '纯杀有制', verdict: '四柱纯杀无官，食神制伏得宜，定居一品之尊。', quote: '定居一品之尊' });
  }
  // 2/3 官杀同透去留（制伏型）：伤官优先（去官留杀），否则食神（去杀留官）
  if (guanTou && shaTou) {
    if (shangTou) {
      out.push({ verse: '杀杂官伤官去官', verdict: '杀为用神杂以正官，有伤官克制，去官留杀。', quote: '去官留杀' });
    } else if (shiTou) {
      out.push({ verse: '官杂杀食神去杀', verdict: '官为用神杂以七杀，有食神制伏，去杀留官。', quote: '亦有去官留杀' });
    }
  }
  return out;
}
