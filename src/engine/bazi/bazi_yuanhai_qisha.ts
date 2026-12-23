/**
 * B2415：渊海子平《弃命从杀论》@51935 通则 3 判（B1667 已装首段甲乙无根目疾/癸酉/癸巳，勿重装）
 *  - congCaiJiSha 从财忌杀：从财（日干无根+财星干支合计≥4）+七杀透干 →「从财忌杀」
 *  - congShaXiCai 从杀喜财：从杀（日干无根+官杀星干支合计≥4）+财星透干 →「从杀喜财」
 *  - congGeYouGen 命逢根气殞：从财/从杀条件（财/杀≥4）但日干同五行支现（根气）→「命逢根气，命殞无猜」（从格不成立反判）
 * 诚实不装：甲木丑月水多转贵/金土则折（水多口径未定）、乙木酉月见水为奇等逐干逐月细判（口诀无统一结构）；运限加金/运喜东方（运依赖）。
 * 查重：B1667 congsha_shenruo 神峰通考从杀域（癸酉见财成格等）不同语域并存；geju_dayun_interaction 从格评分引擎独立。
 */
export interface QiShaYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };

export function assessYuanhaiQiShaTongze(pillars: Array<{ gan: string; zhi: string }>): QiShaYHNote[] {
  const out: QiShaYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const otherGans = pillars.filter((_, i) => i !== 2).map((p) => p.gan);
  const allZhis = pillars.map((p) => p.zhi);
  const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  const woKe: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const caiWx = woKe[dayWx];
  const shaWx = keWo[dayWx];
  const isCai = (g: string) => WX[g] === caiWx;
  const isSha = (g: string) => WX[g] === shaWx;
  const caiCount = otherGans.filter(isCai).length + allZhis.filter((z) => ZHI_WX[z] === caiWx).length;
  const shaCount = otherGans.filter(isSha).length + allZhis.filter((z) => ZHI_WX[z] === shaWx).length;
  const hasRoot = allZhis.some((z) => ZHI_WX[z] === dayWx);
  const shaTou = otherGans.find(isSha);
  const caiTou = otherGans.find(isCai);
  if (caiCount >= 4) {
    if (!hasRoot && shaTou) out.push({ verse: '从财忌杀', verdict: '弃命从财，须要会财；从财忌杀。', quote: '从财忌杀' });
    else if (hasRoot) out.push({ verse: '从财逢根气', verdict: '弃命从财，须要会财；命逢根气，命殞无猜。', quote: '命逢根气' });
  }
  if (shaCount >= 4 && !hasRoot && caiTou) out.push({ verse: '从杀喜财', verdict: '弃命从杀，须要会杀；从杀喜财。', quote: '从杀喜财' });
  return out;
}
