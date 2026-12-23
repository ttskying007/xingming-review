/**
 * B2405：渊海子平《论子息》@18734 3 判（非运域、非女命域）
 *  - shiGanYinYang 时干阴阳辨男女：阳日阳时男重见 / 阳日阴时先男后女 / 阴日阴时女重见 / 阴日阳时先女后男
 *  - shangGuanJianGuan 伤官见官：伤官透干+官透干 →「伤官见官，子孙凶顽」（B2383 时上伤官空亡独立）
 *  - shaLinChangSheng 杀临长生贵子：七杀透干+杀五行支见长生 →「有强父贵子」（B2383 官杀得地独立）
 * 诚实不装：见丙火午寅克子（食神制杀例证干泛化复杂）；财得令子得力（得令口径依赖月令权重）；丙巳女不正/沐浴桃花暗合私通（桃花口径未定）；杀临月德天德贵人禄马（神煞依赖广）；生成之数断子息（长生沐浴冠带十二宫子息数，泛化后与 B2383 官杀得地重叠）；女命伤官子食神女/枭神难得子（性别类域）。
 */
export interface LunZixiYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
const SHENG: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };

export function assessYuanhaiLunZixi(pillars: Array<{ gan: string; zhi: string }>): LunZixiYHNote[] {
  const out: LunZixiYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const gans = pillars.filter((_, i) => i !== 2).map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayYang = GANS.indexOf(dayGan) % 2 === 0;
  const hourYang = GANS.indexOf(pillars[3].gan) % 2 === 0;
  if (dayYang && hourYang) out.push({ verse: '阳日阳时', verdict: '阳日阳时，男重见。', quote: '男重见' });
  else if (dayYang) out.push({ verse: '阳日阴时', verdict: '阳日阴时，先男后女。', quote: '先男后女' });
  else if (!hourYang) out.push({ verse: '阴日阴时', verdict: '阴日阴时，女重见。', quote: '女重见' });
  else out.push({ verse: '阴日阳时', verdict: '阴日阳时，先女后男。', quote: '先女后男' });
  const woSheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const shangWx = woSheng[dayWx];
  const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  const guanWx = keWo[dayWx];
  const shaYang = GANS.indexOf(dayGan) % 2 === 0;
  const shangGan = gans.find((g) => WX[g] === shangWx && GANS.indexOf(g) % 2 !== 0);
  const guanGan = gans.find((g) => WX[g] === guanWx && GANS.indexOf(g) % 2 === 0);
  const shaGan = gans.find((g) => WX[g] === guanWx && GANS.indexOf(g) % 2 === (shaYang ? 0 : 1));
  if (shangGan && guanGan) out.push({ verse: '伤官见官', verdict: '伤官见官，子孙凶顽。', quote: '子孙凶顽' });
  if (shaGan && zhis.includes(SHENG[guanWx])) out.push({ verse: '杀临长生', verdict: '杀临长生，有强父贵子。', quote: '强父贵子' });
  return out;
}
