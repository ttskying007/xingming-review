/**
 * B2383：渊海子平《论兄弟姊妹/论妻妾/论子息》@18200 6 判（非运域、非性别类）
 *  - keXiongShangDi 克兄伤弟：比劫现（同类支）+官杀透→「见庚则剋兄」（伤弟同理）
 *  - xiongDiDuoCai 兄弟夺财：比劫干支计≥3→「兄弟姊妹夺财不和」
 *  - bijuSanHeShangQi 比劫局伤妻：比劫三合局全（木亥卯未/火寅午戌/金巳酉丑/水申子辰）+财透→「亥卯未伤妻」
 *  - riXiaCaiGuan 日坐财官：日支藏干含财/官→「主妻多内助」（吉）
 *  - shiShangKong 时上伤官空亡：时柱透伤官或时支空亡→「时上伤官及空亡，难为子息」
 *  - guanShaDeDi 官杀得地：官杀透+官杀支藏根→「言其有子」（吉）
 * 诚实不装：阳刃杀地母残疾、妻妾私通/不正类（私密泛象）、孤鸾阴错阳差（另神煞域）、阳日阳时男女序（性别玄断）、小儿节财多庶出、运依赖句（运行官杀旺乡）。
 */
import { ZHI_CANG_GAN } from './bazi_engine.ts';

export interface LiuQin2Note { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const SANHE: Record<string, string[]> = { 木: ['亥', '卯', '未'], 火: ['寅', '午', '戌'], 金: ['巳', '酉', '丑'], 水: ['申', '子', '辰'] };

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

export function assessYuanhaiLiuQin2(pillars: Array<{ gan: string; zhi: string }>): LiuQin2Note[] {
  const out: LiuQin2Note[] = [];
  const dayGan = pillars[2].gan;
  const dw = WX[dayGan];
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  const ss = touGans.map((g) => shiShen(dayGan, g));
  const cntWx = (wx: string) => touGans.filter((g) => WX[g] === wx).length + zhis.filter((z) => ZHI_CANG_GAN[z]?.some((c) => WX[c] === wx) === true).length || 0;
  const biJieGan = touGans.filter((g) => WX[g] === dw).length;
  const biJieZhi = zhis.filter((z) => ZHI_CANG_GAN[z]?.some((c) => WX[c] === dw)).length;
  // 1 克兄伤弟：比劫支现+官杀透
  if (biJieZhi >= 1 && (ss.includes('正官') || ss.includes('七杀'))) {
    out.push({ verse: '克兄伤弟', verdict: '比劫为兄弟，见官杀则剋兄伤弟。', quote: '见庚则剋兄' });
  }
  // 2 兄弟夺财：比劫干支计≥3
  if (biJieGan + biJieZhi >= 3) {
    out.push({ verse: '兄弟夺财', verdict: '比劫既多，兄弟姊妹夺财不和，争斗是非。', quote: '夺财不和' });
  }
  // 3 比劫局伤妻：比劫三合局全+财透
  const sanhe = SANHE[dw];
  const caiTou = ss.includes('正财') || ss.includes('偏财');
  if (sanhe && sanhe.every((z) => zhis.includes(z)) && caiTou) {
    out.push({ verse: '比劫局伤妻', verdict: `${dw}命比劫局全（${sanhe.join('')}），又见财透，伤妻之象。`, quote: '亥卯未伤妻' });
  }
  // 4 日坐财官：日支藏干含财/官
  const dayCangs = ZHI_CANG_GAN[pillars[2].zhi] ?? [];
  const daySs = dayCangs.map((c) => shiShen(dayGan, c));
  if (daySs.some((s) => s === '正财' || s === '偏财' || s === '正官' || s === '七杀')) {
    out.push({ verse: '日坐财官', verdict: '日下坐财官，主妻多内助，更得妻财。', quote: '主妻多内助' });
  }
  // 5 时上伤官空亡
  const xunShou = (((ZHIS.indexOf(pillars[2].zhi) - GANS.indexOf(dayGan)) % 12) + 12) % 12;
  const kong = [ZHIS[(xunShou + 10) % 12], ZHIS[(xunShou + 11) % 12]];
  const shiSS = shiShen(dayGan, pillars[3].gan);
  if (shiSS === '伤官' || kong.includes(pillars[3].zhi)) {
    out.push({ verse: '时上伤官空亡', verdict: '时上伤官及空亡，难为子息。', quote: '时上伤官及空亡' });
  }
  // 6 官杀得地：官杀透+官杀支藏根
  const keWoWx = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[dw];
  const gsZhi = zhis.filter((z) => ZHI_CANG_GAN[z]?.some((c) => WX[c] === keWoWx)).length;
  if ((ss.includes('正官') || ss.includes('七杀')) && gsZhi >= 1) {
    out.push({ verse: '官杀得地', verdict: '官杀得地而禀中和，言其有子。', quote: '言其有子' });
  }
  return out;
}
