/**
 * B3070 三命通会·心镜五七赋批三（补遗 5 判，B2135 批一 6 判/B2137 批二 3 判后真缺口）
 * 语证（现行坐标）：心镜五七赋段 @468167-468980——
 * ①「生逢贵人值孤寡决定为僧也」+「空亡官禄遇贵人缁衣作髙僧」+「五行无气守孤寡必定作行者」（僧道句群，首二句可机判）
 * ②「六害当权逢刃煞少年多夭折」③「相刑羊刃并煞伤必主上法塲」
 * ④「天月二徳为救神百灾不为防」⑤「若逢三竒连禄马名誉天下」。
 * 判据（结构域，定性注记不评总分）：
 * ①孤辰/寡宿支在柱+天乙贵人在柱→僧道定性（孤寡×贵人交织；空亡官禄×贵人并入同域第二触发路）
 * ②六害支对在柱+（羊刃支或七杀透）→少年夭折定性
 * ③羊刃支在柱+三刑对组（寅巳/巳申/丑戌/戌未）在柱→法场凶定性
 * ④天德/月德在柱→救神定性百灾有解（独立总注，与 jinyu_6 华盖×二德/煞×二德组合域不同 anchor）
 * ⑤三奇成（assessSanqi 复用单源）+禄支或驿马支在柱→名誉天下定性。
 * 查重定谳（诚实不装）：隔角徒流句=x152 神煞库 meaning 已含《心镜赋》原文引证（B3066 华盖逢空同型不重装）；
 * 飞天禄马格=六日时柱域已装（bazi_liushi_rishiduan）；得一分三格=B1668 登记集（运级+红线）维持；
 * 五行权贵五句（木逢金主不伤等）+甲子己巳/丙子癸巳特例格=xinjing_ge B2297 诚实登记维持；
 * 五行无气守孤寡/的煞盘足坐/刃神劫煞两头居/禄马尅生人元=判据未核/表未备登记；运依赖句群（柱中有禄运逢财/
 * 岁合时日/大凡行运逢禄马/前言贵贱防运限）=岁运域维持。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { assessSanqi } from './bazi_sanqi_ren.ts';
import { SANHE_TABLE, MONTH_GAN_TABLE } from './shensha_calc.ts';

export interface Xinjing3Hit { rank: string; verdict: string; quote: string; }
export interface Xinjing3Report { hits: Xinjing3Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 天乙贵人（shensha_calc tianyi 同口径本地复表，B249 先例）：甲戊庚丑未、乙己子申、丙丁亥酉、壬癸卯巳、辛卯…六辛逢马虎
export const TIANYI_LOCAL: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
  辛: ['午', '寅']
};
// 孤辰寡宿（三会方组首支→孤/寡，shensha_calc GUSU_MAP 同口径）
const GUSU_LOCAL: Record<string, { gu: string; gua: string }> = {
  亥: { gu: '寅', gua: '戌' }, 子: { gu: '寅', gua: '戌' }, 丑: { gu: '寅', gua: '戌' },
  寅: { gu: '巳', gua: '丑' }, 卯: { gu: '巳', gua: '丑' }, 辰: { gu: '巳', gua: '丑' },
  巳: { gu: '申', gua: '辰' }, 午: { gu: '申', gua: '辰' }, 未: { gu: '申', gua: '辰' },
  申: { gu: '亥', gua: '未' }, 酉: { gu: '亥', gua: '未' }, 戌: { gu: '亥', gua: '未' }
};
// 六害（shensha_calc HAI_MAP 同口径）：子未/丑午/寅巳/卯辰/申亥/酉戌
const HAI_LOCAL: Record<string, string> = {
  子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅',
  卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉'
};
// 羊刃（shensha_calc yangren 同口径）：甲卯乙辰丙午丁未戊午己未庚酉辛戌壬子癸丑
export const YANGREN_LOCAL: Record<string, string> = {
  甲: '卯', 乙: '辰', 丙: '午', 丁: '未', 戊: '午', 己: '未', 庚: '酉', 辛: '戌', 壬: '子', 癸: '丑'
};
// 禄支：甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子（通例）
export const LU_LOCAL: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子'
};
const SAN_XING_PAIRS: Array<[string, string]> = [['寅', '巳'], ['巳', '申'], ['丑', '戌'], ['戌', '未']];

const Q_XJ3_1 = '生逢贵人值孤寡决定为僧也';
const Q_XJ3_2 = '六害当权逢刃煞少年多夭折';
const Q_XJ3_3 = '相刑羊刃并煞伤必主上法场';
const Q_XJ3_4 = '天月二徳为救神百灾不为防'; // 语料 OCR「防」=「禍」形讹（B3029 己=巳同型），忠实原文并注明
const Q_XJ3_5 = '若逢三奇连禄马名誉天下';

export function getTenGodLocal(dayGan: string, otherGan: string): string {
  const dayWx = GAN_WX[dayGan], oWx = GAN_WX[otherGan];
  const yangDay = '甲丙戊庚壬'.includes(dayGan), yangO = '甲丙戊庚壬'.includes(otherGan);
  const keMap: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const shengMap: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  if (oWx === dayWx) return yangDay === yangO ? '比肩' : '劫财';
  if (keMap[dayWx] === oWx) return yangDay === yangO ? '偏财' : '正财'; // B3074 修复：原财官两支反置（我克者=财非官；丁日庚曾误判正官）
  if (keMap[oWx] === dayWx) return yangDay === yangO ? '七杀' : '正官';
  if (shengMap[dayWx] === oWx) return yangDay === yangO ? '食神' : '伤官';
  return yangDay === yangO ? '偏印' : '正印';
}

export function assessXinjing3(pillars: PillarLite[], dayGan: string): Xinjing3Report {
  const empty: Xinjing3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const yZhi = pillars[0].zhi, mZhi = pillars[1].zhi, dZhi = pillars[2].zhi;
  const hits: Xinjing3Hit[] = [];

  // ①僧道孤寡：孤辰/寡宿在柱（年支/日支组）+天乙贵人在柱
  const guGuaSet = new Set<string>();
  for (const base of [yZhi, dZhi]) {
    const grp = (GUSU_LOCAL[base] ?? null);
    if (grp) { guGuaSet.add(grp.gu); guGuaSet.add(grp.gua); }
  }
  const hasGuGua = zhis.some((z) => guGuaSet.has(z));
  const tianyiSet = new Set(TIANYI_LOCAL[dayGan] ?? []);
  const hasTianyi = zhis.some((z) => tianyiSet.has(z));
  if (hasGuGua && hasTianyi) {
    hits.push({ rank: '僧道孤寡', verdict: '孤辰/寡宿与天乙贵人在柱交织——古歌僧道定性域（生逢贵人值孤寡/缁衣高僧/守孤寡行者句群）', quote: Q_XJ3_1 });
  }
  // ②六害刃煞：六害支对在柱+羊刃支或七杀透
  let hasHai = false;
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      if (HAI_LOCAL[zhis[i]] === zhis[j]) { hasHai = true; break; }
    }
    if (hasHai) break;
  }
  const yangrenZhi = YANGREN_LOCAL[dayGan];
  const hasRenSha = (yangrenZhi && zhis.includes(yangrenZhi)) || gans.some((g) => g !== dayGan && getTenGodLocal(dayGan, g) === '七杀');
  if (hasHai && hasRenSha) {
    hits.push({ rank: '六害刃煞', verdict: '六害支对当权又逢羊刃/七杀——少年多夭折定性', quote: Q_XJ3_2 });
  }
  // ③刑羊刃法场：羊刃支在柱+三刑对组在柱
  let hasSanXing = false;
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      if (SAN_XING_PAIRS.some(([a, b]) => (zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))) { hasSanXing = true; break; }
    }
    if (hasSanXing) break;
  }
  if (yangrenZhi && zhis.includes(yangrenZhi) && hasSanXing) {
    hits.push({ rank: '刑羊刃法场', verdict: '羊刃在柱与三刑对组并见——相刑羊刃煞伤，古歌上法场凶定性', quote: Q_XJ3_3 });
  }
  // ④二德救神：天德/月德在柱（月支查表，值干查干/值支查支）
  const td = MONTH_GAN_TABLE.tiande[mZhi];
  const yd = MONTH_GAN_TABLE.yuede[mZhi];
  const zhiHit = (v: string | string[]): boolean => {
    const arr = Array.isArray(v) ? v : [v];
    return arr.some((x) => (GAN_WX[x] !== undefined && gans.includes(x)) || (!GAN_WX[x] && zhis.includes(x)));
  };
  const hasErde = (td !== undefined && zhiHit(td)) || (yd !== undefined && zhiHit(yd));
  if (hasErde) {
    hits.push({ rank: '二德救神', verdict: '天德/月德在柱——二德为救神，百灾不为祸定性（独立总注，与金玉赋华盖×二德组合域异 anchor）', quote: Q_XJ3_4 });
  }
  // ⑤三奇连禄马：三奇成+禄支/驿马支在柱
  const sq = assessSanqi(pillars);
  if (sq.hit) {
    const luZhi = LU_LOCAL[dayGan];
    const maSet = new Set<string>();
    for (const grp of ['申子辰', '寅午戌', '巳酉丑', '亥卯未']) {
      if (grp.includes(yZhi) || grp.includes(dZhi)) maSet.add(SANHE_TABLE.yima[grp[0]]);
    }
    if ((luZhi && zhis.includes(luZhi)) || zhis.some((z) => maSet.has(z))) {
      hits.push({ rank: '三奇连禄马', verdict: `三奇成格（${sq.group}）又见禄/驿马在柱——名誉天下定性`, quote: Q_XJ3_5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '心镜五七赋批三（定性注记不评总分）：僧道孤寡/六害刃煞/刑羊刃法场/二德救神/三奇连禄马——补遗';
  return { hits, summary };
}
