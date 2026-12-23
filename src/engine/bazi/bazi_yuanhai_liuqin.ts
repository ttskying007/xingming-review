/**
 * B2381：渊海子平《六亲总篇》@17349 6 判（非运域）
 *  - jinHuoShuiKong 金火水空吉：日柱旬空支五行属金/火/水→「金空则鸣，火空则发，水空则流」（上吉）
 *  - muTuKong 木土空凶：旬空支五行属木/土→「木空则朽，土空则崩」（主凶）
 *  - yinJianCaiKeMu 印见财克母：印透（正/偏印）+财透→「印綬见财，剋母及祖母也」
 *  - guanShaDuoXiongDi 官杀多难兄弟：官杀干支计≥3→「官杀多者，难为兄弟」
 *  - shiShangDuoZiXi 食伤多难子息：食伤干支计≥3→「伤官食神多，难为子息」
 *  - biJianKeFu 比劫克父：偏财现+比劫透+无官杀透（无救）→「主剋父也」
 * 诚实不装：宫位方法语句（年祖上/月父母/日己身）、妇人命取六亲（性别类）、作合不正七判（合化域另行）、论母外情/嫁二夫（私密泛象）、运依赖句（岁运见何字）。
 */
export interface LiuQinNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHIS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function shiShen(dayGan: string, otherGan: string): string {
  const dw = WX[dayGan], ow = WX[otherGan];
  const dyin = GANS.indexOf(dayGan) % 2, oyin = GANS.indexOf(otherGan) % 2;
  if (ow === dw) return '比劫';
  const shengWo = ({ 木: '水', 水: '金', 金: '土', 土: '火', 火: '木' } as Record<string, string>)[dw];
  const woSheng = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }[dw]!;
  const woKe = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }[dw]!;
  const keWo = { 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' }[dw]!;
  if (ow === shengWo) return dyin === oyin ? '偏印' : '正印';
  if (ow === woSheng) return dyin === oyin ? '食神' : '伤官';
  if (ow === woKe) return dyin === oyin ? '偏财' : '正财';
  if (ow === keWo) return dyin === oyin ? '七杀' : '正官';
  return '比劫';
}

export function assessYuanhaiLiuQin(pillars: Array<{ gan: string; zhi: string }>): LiuQinNote[] {
  const out: LiuQinNote[] = [];
  const dayGan = pillars[2].gan;
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  // 日柱旬空：旬首支=(日支序−日干序) mod 12，空=旬首+10/+11
  const xunShou = (((ZHIS.indexOf(pillars[2].zhi) - GANS.indexOf(dayGan)) % 12) + 12) % 12;
  const kong = [ZHIS[(xunShou + 10) % 12], ZHIS[(xunShou + 11) % 12]];
  const kongWx = kong.map((z) => ZHI_WX[z]);
  if (kongWx.some((w) => w === '金' || w === '火' || w === '水')) {
    out.push({ verse: '金火水空', verdict: '旬空之支金火水属上吉：金空则鸣，火空则发，水空则流。', quote: '金空则鸣' });
  }
  if (kongWx.some((w) => w === '木' || w === '土')) {
    out.push({ verse: '木土空', verdict: '旬空之支木土主凶：木空则朽，土空则崩。', quote: '木空则朽' });
  }
  const ss = touGans.map((g) => shiShen(dayGan, g));
  const cntWx = (wx: string) => touGans.filter((g) => WX[g] === wx).length + zhis.filter((z) => ZHI_WX[z] === wx).length;
  const hasSs = (s: string) => ss.includes(s);
  if (hasSs('正印') || hasSs('偏印')) {
    if (hasSs('正财') || hasSs('偏财')) {
      out.push({ verse: '印见财克母', verdict: '印綬见财，剋母及祖母也。', quote: '剋母及祖母也' });
    }
  }
  const gs = cntWx(({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[WX[dayGan]]!);
  if (gs >= 3) {
    out.push({ verse: '官杀多难兄弟', verdict: '官杀多者，难为兄弟。', quote: '难为兄弟' });
  }
  const shangshi = ({ 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' } as Record<string, string>)[WX[dayGan]]!;
  if (cntWx(shangshi) >= 3) {
    out.push({ verse: '食伤多难子息', verdict: '伤官食神多，难为子息。', quote: '难为子息' });
  }
  const pianCaiZhi = pillars.some((p) => p.gan === dayGan ? false : shiShen(dayGan, p.gan) === '偏财');
  if (pianCaiZhi && hasSs('比劫') && !hasSs('正官') && !hasSs('七杀')) {
    out.push({ verse: '比劫克父', verdict: '偏财父星被比劫所夺，又无官杀救护，主剋父也。', quote: '主剋父也' });
  }
  return out;
}
