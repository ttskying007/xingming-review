/**
 * B2411：渊海子平《女命总断歌》@21285 +《滚浪桃花》@22006 非性别结构判 3 判
 *  - chenXuXiangJian 辰戌相见：支辰≥1 且支戌≥1 →「辰戌若相见，多是淫贱人」（滚浪桃花补：辰戌全则淫乱破家、伤夫剋子、夭寿残疾）
 *  - manPanYinSunZi 满盘印损子：印五行（生我）干支合计≥6 →「满盘多是印，损子必须定」
 *  - yangRenShangGuan 阳刃带伤官：日干阳刃支现（甲卯/丙午/戊午/庚酉/壬子）+伤官透干 →「阳刃带伤官，驳杂事多端」
 * 查重：B2077 金鼎域「辰戌相加→狱吏」不同语域判词并存登记；「男命伤官损子」「倒食本家损子」为独立语域；「阳刃带伤官」无同判。
 * 诚实不装：女命官杀夫星域（性别类历批不装）；女命贵格/贱格清单（格名列表无判文结构）；禄马桃花咸池（桃花/贵人口径未定）；「专以日为年」（口诀无结构释义）；「二德坐正财」（天月德神煞域）。
 */
export interface NvGeYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const SHENGWO: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };

export function assessYuanhaiNvGe(pillars: Array<{ gan: string; zhi: string }>): NvGeYHNote[] {
  const out: NvGeYHNote[] = [];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  // ①辰戌相见
  if (zhis.includes('辰') && zhis.includes('戌')) {
    out.push({ verse: '辰戌相见', verdict: '辰戌若相见，多是淫贱人；辰戌全则淫乱破家、伤夫剋子、夭寿残疾。', quote: '辰戌若相见' });
  }
  // ②满盘印损子
  const dayWx = WX[pillars[2].gan];
  const yinWx = SHENGWO[dayWx];
  let yinCount = 0;
  for (const g of gans) if (WX[g] === yinWx) yinCount++;
  for (const z of zhis) if (ZHI_WX[z] === yinWx) yinCount++;
  if (yinCount >= 6) {
    out.push({ verse: '满盘印损子', verdict: '满盘多是印，损子必须定。', quote: '损子必须定' });
  }
  // ③阳刃带伤官（我生异阴阳透干）
  const renZhi = REN[pillars[2].gan];
  const woSheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const sgWx = woSheng[dayWx];
  const yangGans = ['甲', '丙', '戊', '庚', '壬'];
  const hasRen = zhis.includes(renZhi);
  const hasSG = gans.some((g, i) => i !== 2 && WX[g] === sgWx && (yangGans.includes(pillars[2].gan) ? !yangGans.includes(g) : yangGans.includes(g)));
  if (hasRen && hasSG) {
    out.push({ verse: '阳刃带伤官', verdict: '阳刃带伤官，驳杂事多端。', quote: '驳杂事多端' });
  }
  return out;
}
