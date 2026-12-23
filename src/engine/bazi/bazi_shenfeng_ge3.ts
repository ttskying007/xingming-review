/**
 * B2175 神峰通考·格局段批三（5 判据·结构域）：日禄归时六忌补遗+冲天杀+紫暗星
 * 语证：docs/gj/txt/shenfeng_tongkao.txt @66100~@68600（日禄归时段）+@83400~@83900（神煞段）。
 * ①聚福归禄 ②归禄忌刑冲 ③归禄忌倒食 ④冲天杀 ⑤紫暗星（禄前一位+刑冲破害≥1）。
 * 排重：归禄主判据（bazi_guilu_ge B1673）跨批并存；日刃（bazi_liuri_shiju）/专禄（B2153）/红艳流霞元辰破军（神煞库）。
 * 诚实不装：作合忌（歧义）/日月天元同·岁月天元同（原文未详解）/五鬼杀（纳音域）/悬针平头（字形杀口径不一）/反吟伏吟（流年域）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ShenfengGe3Hit { rank: string; verdict: string; quote: string; }
export interface ShenfengGe3Report { hits: ShenfengGe3Hit[]; summary: string | null; }

const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const SAN_XING: Array<[string, string]> = [
  ['寅', '巳'], ['巳', '申'], ['申', '寅'], ['丑', '戌'], ['戌', '未'], ['未', '丑'], ['子', '卯'], ['卯', '子'],
];
const PO: Record<string, string> = { 子: '酉', 酉: '子', 丑: '辰', 辰: '丑', 寅: '亥', 亥: '寅', 卯: '午', 午: '卯', 巳: '申', 申: '巳', 未: '戌', 戌: '未' };
const PIAN_YIN: Record<string, string> = { 甲: '壬', 乙: '癸', 丙: '庚', 丁: '辛', 戊: '丙', 己: '丁', 庚: '壬', 辛: '癸', 壬: '甲', 癸: '乙' };

export function assessShenfengGe3(pillars: PillarLite[], dayGan: string): ShenfengGe3Report {
  const empty: ShenfengGe3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: ShenfengGe3Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const luZhi = LU[dayGan];
  const zhis = pillars.map((p) => p.zhi);
  const [yZhi, mZhi, dZhi, hZhi] = zhis;
  const gui = hZhi === luZhi;
  if (gui && (yZhi === luZhi || mZhi === luZhi)) {
    push('聚福归禄', `时支${hZhi}为禄，年月重见禄，聚福归禄主大贵`, '若时支有禄，年月亦有谓之聚福归禄，主大贵');
  }
  if (gui && (CHONG[yZhi] === hZhi || CHONG[mZhi] === hZhi)) {
    push('归禄忌刑冲', `归禄格时支${hZhi}被年月支冲，犯六忌之一`, '归禄格有六忌：一则刑冲');
  }
  if (gui && pillars[3].gan === PIAN_YIN[dayGan]) {
    push('归禄忌倒食', '归禄格时干倒食（枭神），犯六忌之三', '归禄格有六忌：三则倒食');
  }
  if (CHONG[dZhi] === hZhi && CHONG[yZhi] === mZhi) {
    push('冲天杀', '生日对时人寿短，年生月对寿不长（双冲俱备）', '生日对时人寿短，年生月对寿不长。此时五行冲天杀，有人值此少年亡');
  }
  const ziAn = ZHI12[(ZHI12.indexOf(luZhi) + 1) % 12];
  const hasXingChongPo = SAN_XING.some(([a, b]) => zhis.includes(a) && zhis.includes(b))
    || zhis.some((z) => zhis.includes(CHONG[z]))
    || zhis.some((z) => zhis.includes(PO[z]));
  if (zhis.includes(ziAn) && hasXingChongPo) {
    push('紫暗星', `禄前一位${ziAn}为紫暗星，更加刑冲破害，专行诛戮主凶恶`, '在天为紫暗星，专行诛戮。人命遇此，更加刑冲破害，其人必主凶恶');
  }
  const summary = hits.length > 0 ? '神峰通考格局段批三命中 ' + hits.length + ' 条（B2175 简化口径）' : null;
  return { hits, summary };
}
