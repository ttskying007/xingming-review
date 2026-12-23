/**
 * B2057 真宝赋批八（三命通会卷十二·真宝赋煞刃长生/刼带印资官/财生煞助印/煞刃两露/正官归禄段五判据）
 * 语证①@445415「三公之任在乎煞刃司权各遇长生更得财资极贵」
 * 语证②@445483「司要枢总戎政因刼带印以资官」
 * 语证③@445524「伸枉抑理寃愆为财生煞而助印」
 * 语证④@445562「进直言趋金阙因煞刃两露于天干」
 * 语证⑤@445596「居翰苑而掌丝纶为正官归禄于四柱」
 * 判据（定性注记不评总分）：
 * ①煞刃长生——七煞透干+支见煞干五行长生（甲庚煞→巳/乙辛煞→子/丙壬煞→申/丁癸煞→卯/戊壬? 原文例：甲用庚煞柱有巳=庚长生，乙用辛煞柱有子=辛长生）+刃支（阳刃）现+财透资煞 → 三公极贵定性。
 * ②刼带印资官——正官透干（月令或时上）+劫财干或刃支现（乙资甲官例：甲用辛官有乙=劫资官）→ 总戎政定性。
 * ③财生煞助印——七煞干支合计≥2（重叠）+财透+印透 → 枉抑得伸定性。
 * ④煞刃两露——七煞透干+刃支现于岁月时 → 进直言趋金阙（言路）定性。
 * ⑤正官归禄——正官透干+官干禄支现于支（癸官→子/辛官→酉/乙官? 十干禄：甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子）→ 掌丝纶玉堂定性。
 * 查重（2026-10-03）：归禄已有 bazi_guilu_ge 域（日禄归时格）——本批「正官透+官干禄支在四柱」真宝赋语境不同首批；煞刃在 comprehensive_report/jinbuhu 等域（总论提及）——本批「煞长生+刃+财资」结构化判据首批；印刃相扶龚胜死节（B2055 已列诚实不实装——本批仍不实装，属忠节人格论断非格局）。
 * 诚实不实装：①元龄歩唐代之瀛洲官星带刃印绶带煞句（官刃印煞四叠细法另批）②「月令时上正官」限定（放宽为正官透，诚实登记）③煞刃两露「主言路」职属推断④「冬三月生妙」季节限定⑤掌丝纶赋又云贵禄清竒句⑥格清奇时得令唱鸿胪（格纯和无杂+用神得令——与 mingtong_geju 格局域近另批）⑦官星变天徳（解见前另批）⑧禄马带长生登宰辅（财官长生+刃食相生链——周流不息细法另批）⑨格局纯和日干自弱好幽栖/格局薄弱小职（强弱人格论另批）⑩土重支神厚载畏玄武喜青龙（@446000 起下批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao8Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao8Report { hits: Zhenbao8Hit[]; summary: string | null; }

const Q1 = '三公之任在乎煞刃司权各遇长生更得财资极贵';
const Q2 = '司要枢总戎政因刼带印以资官';
const Q3 = '伸枉抑理寃愆为财生煞而助印';
const Q4 = '进直言趋金阙因煞刃两露于天干';
const Q5 = '居翰苑而掌丝纶为正官归禄于四柱';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
// 阳干五行长生支（用于煞干五行长生，阴阳通例取阳支位：金长生巳/水长生申/木长生亥/火长生寅/土长生寅——原文例甲用庚煞柱有巳=金长生、乙用辛煞柱有子? 辛金长生在子（阴干长生）——按原文：乙用辛煞柱有子，故阴干长生：辛生子）
const SHA_CHANGSHENG: Record<string, string> = { 庚: '巳', 辛: '子', 壬: '申', 癸: '卯', 丙: '寅', 丁: '酉', 甲: '亥', 乙: '午', 戊: '寅', 己: '酉' };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸'], 寅: ['甲', '丙'], 卯: ['乙'], 辰: ['戊', '乙'],
  巳: ['丙', '庚'], 午: ['丁', '己'], 未: ['己', '丁'], 申: ['庚', '壬'], 酉: ['辛'],
  戌: ['戊', '辛'], 亥: ['壬', '甲'],
};

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao8(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao8Report {
  const empty: Zhenbao8Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao8Hit[] = [];
  const has = (s: string) => shiShens.includes(s);
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  void monthZhi;

  // 支藏干七煞计数（排除日支）
  let hiddenSha = 0;
  [0, 1, 3].forEach((i) => {
    for (const c of ZHI_CANG[zhis[i]] || []) if (shiShen(dayGan, c) === '七煞') hiddenSha++;
  });
  const shaCnt = count('七煞') + hiddenSha;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const hasJie = has('劫财');
  const renZhi = zhis.includes(YANGREN[dayGan]);
  const renZhiV2 = YANGREN[dayGan] ? zhis.some((z, i) => i !== 2 && z === YANGREN[dayGan]) : false;

  // ①煞刃长生（七煞透+煞干五行长生支现+刃支现+财透）
  const shaGan = otherGans[shiShens.indexOf('七煞')];
  if (shaGan) {
    const cs = SHA_CHANGSHENG[shaGan];
    const csHit = zhis.some((z, i) => i !== 2 && z === cs);
    if (csHit && renZhiV2 && hasCai) {
      hits.push({ rank: '煞刃长生', verdict: '七煞透（' + shaGan + '）+煞长生支（' + cs + '）+刃支+财透资煞——三公极贵定性', quote: Q1 });
    }
  }
  // ②刼带印资官（正官透+劫财干或刃支现）
  const hasGuan = has('正官');
  if (hasGuan && (hasJie || renZhiV2)) {
    hits.push({ rank: '刼带印资官', verdict: '正官透+劫刃资官——司要枢总戎政定性', quote: Q2 });
  }
  // ③财生煞助印（煞重叠≥2+财透+印透）
  if (shaCnt >= 2 && hasCai && hasYin) {
    hits.push({ rank: '财生煞助印', verdict: '七煞重叠（' + shaCnt + '见）+财透资助+印透——煞得势复生印枉抑得伸定性', quote: Q3 });
  }
  // ④煞刃两露（七煞透+刃支现岁月时）
  if (count('七煞') > 0 && renZhiV2) {
    hits.push({ rank: '煞刃两露', verdict: '七煞与刃支并现岁月时——进直言趋金阙（言路）定性', quote: Q4 });
  }
  // ⑤正官归禄（正官透+官干禄支现于支）
  if (hasGuan) {
    const guanGan = otherGans[shiShens.indexOf('正官')];
    const luZhi = LU[guanGan];
    if (zhis.some((z) => z === luZhi)) {
      hits.push({ rank: '正官归禄', verdict: '正官透（' + guanGan + '）+官干禄支（' + luZhi + '）现四柱——掌丝纶玉堂定性（原文冬三月生妙不注）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批八（定性注记不评总分）：煞刃长生/刼带印资官/财生煞助印/煞刃两露/正官归禄';
  return { hits, summary };
}
