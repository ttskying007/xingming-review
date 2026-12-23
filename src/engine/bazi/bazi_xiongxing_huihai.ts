// B2281 星平会海卷五·诸凶星类（埋儿/指背/冲夫/妨害/天雄地雌）实装；B3235 增地丧星/水消瓦解。
// 语料：docs/gj/txt/xingping_huihai_j5_xiongxing.txt（B1257 采集，网络 OCR 存错讹，判据取正字、引语逐字保留）。
// 甄别：白衣煞（十二支序不可辨）、一七杀（泛对冲）诚实不装；悬针/平头/曲脚/隔角/暴败/吞陷/呻吟已装（grep 命中）。
// 诚实不装：天耗/地耗（月支系原文残缺）、官符（月支系 OCR 破损）。
// B3235 登记不装（凶星篇余域）：八煞星/追魂星（七政身命星域，非四柱支表）、方位煞/的煞（同句跨域已装 x053）、破家子（「蛇鼠牛猴兔犬猪马羊虎鸡龙」十二支序不可辨=白衣煞同段）、十干空亡/天上空亡/大败空亡（OCR 破损「Ⅱ」「工」判据不可校）、三刑六害/羊刃/六甲空亡/截路空亡/四大空亡/返伏吟/天罗地网（皆已装域重复）。

export interface XiongXingNote {
  sha: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

const Q_MAIER = '人命生时犯之主克嗣';
const Q_ZHIBEI = '犯此主招点嫉妒为人无功也';
const Q_CHONGFU = '生年对月人短命生日对时寿不长';
const Q_FANGHAI = '命中如值此终是守空房';
const Q_TIANXIONG = '此杀若教逢旺地福神同贵必封侯';

export function assessXiongXingHuihai(pillars: Array<{ gan: string; zhi: string }>, yearNayinW?: string): XiongXingNote[] {
  const notes: XiongXingNote[] = [];
  if (pillars.length < 2) return notes;
  const yz = pillars[0].zhi;
  const mz = pillars[1].zhi;
  const dz = pillars[2]?.zhi;
  const hz = pillars[3]?.zhi;
  const allZhi = pillars.map((p) => p.zhi);
  // 埋儿煞：年支组+时支
  const maierMap: Record<string, string> = { 寅: '申', 申: '申', 巳: '申', 亥: '申', 子: '丑', 午: '丑', 卯: '丑', 酉: '丑', 辰: '卯', 戌: '卯', 丑: '卯', 未: '卯' };
  if (hz && maierMap[yz] === hz) {
    notes.push({ sha: '埋儿煞', verdict: `${yz}年生人见${hz}时，主克嗣纵有不肖`, quote: Q_MAIER, negative: true });
  }
  // 指背煞：年支组+柱见组首支
  const zhabeiMap: Record<string, string> = { 申: '申', 子: '申', 辰: '申', 亥: '亥', 卯: '亥', 未: '亥', 寅: '寅', 午: '寅', 戌: '寅', 巳: '巳', 酉: '巳', 丑: '巳' };
  if (allZhi.includes(zhabeiMap[yz])) {
    notes.push({ sha: '指背煞', verdict: `${yz}生逢${zhabeiMap[yz]}，主招点嫉妒为人无功`, quote: Q_ZHIBEI });
  }
  // 冲夫煞（五行冲天煞）：年支冲月支或日支冲时支
  if (CHONG[yz] === mz || (dz && hz && CHONG[dz] === hz)) {
    notes.push({ sha: '冲夫煞（五行冲天煞）', verdict: '生年对月人短命，生日对时寿不长，人若值此少年亡', quote: Q_CHONGFU, negative: true });
  }
  // 妨害煞（一名五鬼狼藉）：年命纳音五行+柱见忌支
  if (yearNayinW) {
    const fangMap: Record<string, string[]> = { 水: ['丑', '子'], 金: ['午', '未'], 火: ['辰', '卯'], 土: ['戌', '酉'] };
    const ji = fangMap[yearNayinW];
    if (ji && ji.some((z) => allZhi.includes(z))) {
      notes.push({ sha: '妨害煞（五鬼狼藉）', verdict: `${yearNayinW}命逢${ji.join('')}乡，男妨妇女克夫终是守空房`, quote: Q_FANGHAI, negative: true });
    }
  }
  // 天雄地雌：年支起顺数第三=地雌、第九=天雄
  const yi = ZHI12.indexOf(yz);
  const dichi = ZHI12[(yi + 2) % 12];
  const tianxiong = ZHI12[(yi + 8) % 12];
  if (allZhi.includes(dichi) || allZhi.includes(tianxiong)) {
    const hit = allZhi.includes(tianxiong) ? `天雄（${tianxiong}）` : `地雌（${dichi}）`;
    notes.push({ sha: '天雄地雌', verdict: `${yz}起顺数第九为天雄第三为地雌，柱见${hit}，逢旺地福神同贵必封侯，但官禄宫忌犯（天雄即白虎地雌即丧门）`, quote: Q_TIANXIONG });
  }
  // B3235 地丧星：本命生年前第三位（子生人在寅、丑生人在卯、寅生人在辰……）——即年支+2，柱见主难为妻
  // 语证：「其法俱皆在本命生年前第三位是也。此星若值妻宮，主難為妻」（「生年前第三位」=年支顺数第三支，含本支计数 → +2，与子→寅合验）
  const disang = ZHI12[(yi + 2) % 12];
  if (allZhi.includes(disang)) {
    notes.push({ sha: '地丧星', verdict: `${yz}生人前第三位在${disang}，柱见主难为妻`, quote: '其法俱皆在本命生年前第三位是也此星若值妻宫主难为妻', negative: true });
  }
  // B3235 水消瓦解（一名破祖）：月序→支表「正已二鼠三牛是，四猴五兔六月狗。七猪八马九羊当，十月虎从山口守。十一金鸡梁上叫，十二老龙出洞口」
  // 判据：月支∈表支（巳子丑/申卯戌/亥午未/寅酉辰）且柱复见 → 「主破祖」；原书未限定柱别，按支表全柱查（诚实注记月支定位口径）
  const XB = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const xiaojieMap: Record<string, string> = { 子: '巳', 丑: '子', 寅: '丑', 卯: '申', 辰: '卯', 巳: '戌', 午: '亥', 未: '午', 申: '未', 酉: '寅', 戌: '酉', 亥: '辰' };
  const xj = xiaojieMap[mz];
  if (xj && allZhi.includes(xj)) {
    notes.push({ sha: '水消瓦解', verdict: `月支${mz}查破祖支在${xj}，柱见主破祖`, quote: '正已二鼠三牛是四猴五兔六月狗七猪八马九羊当十月虎从山口守十一金鸡梁上叫十二老龙出洞口主玻祖', negative: true });
  }
  return notes;
}
