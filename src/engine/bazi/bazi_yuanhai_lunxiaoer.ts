/**
 * B2407：渊海子平《论小儿》@19359 4 判（命例推演两例不装、运域句不装）
 *  - caiDuoMingLing 财多螟蛉：财五行干支合计≥4 →「庶出螟蛉，剋父母也」（B2403 财多身弱为财≥3+比劫0 独立域）
 *  - yinShengYiYang 身旺印生易养：印透干+无财干透 →「印綬生之，无财剋之，易生灾少」
 *  - guanShaRenTaiWang 官杀刃伤太旺：官/杀/伤官干透合计≥3 →「身旺亦多灾；身弱则难养」
 *  - guanShaSanTai 关煞三态（互斥）：日干强（月支五行同日干或生日干）+财官透≥2 →「有关无煞」；
 *    日干弱+财官透≤1 →「常病可养」；日干弱+财官透≥2 →「有关有煞；三合聚煞难养」（三合局口径未定，verdict 截「有关有煞」）
 * 诚实不装：甲侧生/丁偏生/辰复生等产育形证（体貌玄断类）；行运财旺乡/行运岁君助（运依赖）；生杀坏印命例（庚子例）；四柱财重命例（癸酉例）。
 * B2413 追加《论小儿关煞》@19735 2 判：
 *  - wuXingChong 不带刑冲声响亮：四柱支间无六冲对且无三刑对（寅巳申/丑戌未两支即算）→「声音响亮，夜啼急性」（神煞域夜啼关 c012 月支·时支口径独立）
 *  - shengChenShu 生辰数断关煞岁数：偏官（七杀，克日干同阴阳）透干或支藏 →「偏官为关，偏财为煞，取生辰之数断之：水一火二木三金四土五」→「n、n+5 岁见之」（甲日庚杀→四九岁）
 * B2413 诚实不装：八字有财官生富贵之家/偏官平常/伤官劫财贫贱（家境玄断类，不可验证）；偏官偏印偏财主偏生庶出（B2407 产育形证域）。
 */
export interface LunXiaoerYHNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 亥: '水', 子: '水', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export function assessYuanhaiLunXiaoer(pillars: Array<{ gan: string; zhi: string }>): LunXiaoerYHNote[] {
  const out: LunXiaoerYHNote[] = [];
  const dayGan = pillars[2].gan;
  const dayWx = WX[dayGan];
  const otherGans = pillars.filter((_, i) => i !== 2).map((p) => p.gan);
  const allZhis = pillars.map((p) => p.zhi);
  const woKe: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  const shengWo: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  const caiWx = woKe[dayWx];
  const guanWx = keWo[dayWx];
  const yinWx = shengWo[dayWx];
  const woSheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const shangWx = woSheng[dayWx];
  const isCai = (g: string) => WX[g] === caiWx;
  const caiCount = otherGans.filter(isCai).length + allZhis.filter((z) => ZHI_WX[z] === caiWx).length;
  if (caiCount >= 4) out.push({ verse: '财多螟蛉', verdict: '见财多，必庶出螟蛉，剋父母也。', quote: '庶出螟蛉' });
  const yinGan = otherGans.find((g) => WX[g] === yinWx);
  const caiGan = otherGans.find(isCai);
  if (yinGan && !caiGan) out.push({ verse: '身旺印生', verdict: '身旺，印綬生之，无财剋之，易生灾少。', quote: '易生灾少' });
  const shaYang = GANS.indexOf(dayGan) % 2 === 0;
  const guanShaShang = otherGans.filter((g) => {
    const w = WX[g];
    if (w === shangWx) return true;
    if (w === guanWx) return true;
    return false;
  }).length;
  if (guanShaShang >= 3) out.push({ verse: '官杀刃伤太旺', verdict: '官星七杀、阳刃伤官太旺，身旺亦多灾；身弱则难养。', quote: '身弱则难养' });
  const monthWx = ZHI_WX[pillars[1].zhi];
  const strong = monthWx === dayWx || monthWx === shengWo[dayWx];
  const caiGuanTou = otherGans.filter((g) => isCai(g) || WX[g] === guanWx).length;
  if (strong && caiGuanTou >= 2) out.push({ verse: '有关无煞', verdict: '日主强，财官旺，有关无煞。', quote: '有关无煞' });
  else if (!strong && caiGuanTou <= 1) out.push({ verse: '常病可养', verdict: '日干弱，财官少，常病可养。', quote: '常病可养' });
  else if (!strong) out.push({ verse: '有关有煞', verdict: '日干弱，财官多，有关有煞。', quote: '有关有煞' });
  // B2413①不带刑冲声响亮
  const CHONG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
  const XING2 = ['寅巳', '巳申', '寅申', '丑戌', '戌未', '丑未'];
  let hasXingChong = false;
  for (let a = 0; a < allZhis.length && !hasXingChong; a++) {
    for (let b = a + 1; b < allZhis.length; b++) {
      const pair = allZhis[a] + allZhis[b];
      const rev = allZhis[b] + allZhis[a];
      if (CHONG.includes(pair) || CHONG.includes(rev) || XING2.includes(pair) || XING2.includes(rev)) { hasXingChong = true; break; }
    }
  }
  if (!hasXingChong) out.push({ verse: '不带刑冲声响亮', verdict: '不带刑冲者，声音响亮，夜啼急性。', quote: '声音响亮' });
  // B2413②生辰数断关煞岁数（七杀：克日干同阴阳）
  const WXNUM: Record<string, number> = { 水: 1, 火: 2, 木: 3, 金: 4, 土: 5 };
  const qiSha = (g: string) => WX[g] === guanWx && GANS.indexOf(g) % 2 === GANS.indexOf(dayGan) % 2;
  const shaGan = otherGans.find(qiSha);
  const shaZhi = allZhis.map((z) => ZHI_WX[z]).find((w) => w === guanWx);
  if (shaGan || shaZhi) {
    const n = WXNUM[guanWx];
    out.push({ verse: '生辰数断岁数', verdict: '偏官为关，偏财为煞，取生辰之数断之（水一火二木三金四土五）；杀' + guanWx + '数' + n + '，' + n + '、' + (n + 5) + '岁见之。', quote: '取生辰之数断之' });
  }
  return out;
}
