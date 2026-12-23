/**
 * B1967 憎爱赋·通滞篇第 6 批（三命通会·憎爱赋 flat @401018 段，憎爱赋收尾）
 * 语证：「时运至者与时相遇值生旺者未必无凶有情者通无情者滞有令者吉有冲者凶…
 *   葢因四柱之旺衰所由大运之亨否」
 * 判据（日主 vs 月令/四柱结构可计算项；岁运交互沿例不实装）：
 * ①有情者通——日主与月令主气相生（月令生我=印地或我生月令=秀气流通）
 * ②无情者滞——月令主气克我（煞地）而局中无印化无食制（滞象）
 * ③有令者吉——月令主气与日主同五行（得令比劫旺地）
 * ④有冲者凶——月支与年支/日支/时支成六冲（令星被冲）
 * 诚实不实装：「官印岁临仕途进擢/食财运遇庶民荣昌」岁运交互句；「烹炼之余/岁寒不凋」文喻；
 *   「少依祖父之荣/垂髫难苦」六亲社会叙述。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ZengAiTzHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface ZengAiTzReport {
  hits: ZengAiTzHit[];
  summary: string | null;
}

const TZ_Q =
  '时运至者与时相遇值生旺者未必无凶有情者通无情者滞有令者吉有冲者凶葢因四柱之旺衰所由大运之亨否';

const TZ_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const TZ_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const TZ_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const TZ_KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

export function assessZengAiTongzhi(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): ZengAiTzReport {
  const empty: ZengAiTzReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = TZ_ZHU[dayGan];
  const isYang = (g: string) => '甲丙戊庚壬'.includes(g);

  const mw = TZ_ZHU[TZ_CANG[zhis[1]]];
  const hasYin = gans.some(
    (g, i) => i !== 2 && TZ_SHENG[TZ_ZHU[g]] === dayWu,
  ) || zhis.some((z, i) => i !== 1 && TZ_SHENG[TZ_ZHU[TZ_CANG[z]]] === dayWu);
  const shiShenOf = (gan: string): string => {
    const w = TZ_ZHU[gan];
    const same = isYang(gan) === isYang(dayGan);
    if (w === dayWu) return same ? '比肩' : '劫财';
    if (TZ_SHENG[dayWu] === w) return same ? '食神' : '伤官';
    if (TZ_SHENG[w] === dayWu) return same ? '偏印' : '正印';
    if (KE_WO[dayWu] === w) return same ? '七煞' : '正官';
    return same ? '偏财' : '正财';
  };
  const shiZhi = TZ_ZHU[TZ_CANG[zhis[3]]];
  const hasShiZhi = shiZhi === TZ_SHENG[dayWu];

  const hits: ZengAiTzHit[] = [];

  // ①有情者通：月令生我（印地）或我生月令（食伤秀气流通）——相生即有情
  if (mw === TZ_SHENG[dayWu] || TZ_SHENG[mw] === dayWu) {
    const rel = mw === TZ_SHENG[dayWu] ? '我生月令秀气流通' : '月令生我印绶有情';
    hits.push({
      rank: '有情者通',
      verdict: `有情者通——日主与月令相生（${rel}），气脉贯通之象`,
      quote: TZ_Q,
    });
  }

  // ②无情者滞：月令克我（煞地）而无印化、无食制（时支食神不算——须透干或月支外食）
  if (mw === KE_WO[dayWu] && !hasYin && !gans.some((g, i) => i !== 2 && shiShenOf(g) === '食神')) {
    hits.push({
      rank: '无情者滞',
      verdict: '无情者滞——月令克我成煞地而局中无印化无食制，气脉阻滞之象',
      quote: TZ_Q,
    });
  }

  // ③有令者吉：月令主气与日主同五行（得令）
  if (mw === dayWu) {
    hits.push({
      rank: '有令者吉',
      verdict: '有令者吉——月令主气与日主同五行（得令比劫旺地），司令之象',
      quote: TZ_Q,
    });
  }

  // ④有冲者凶：月支与年/日/时支成六冲（令星被冲）
  const chongWith = CHONG[zhis[1]];
  const chongIdx = zhis.findIndex((z, i) => i !== 1 && z === chongWith);
  if (chongWith && chongIdx >= 0) {
    const posName = ['年', '月', '日', '时'][chongIdx];
    hits.push({
      rank: '有冲者凶',
      verdict: `有冲者凶——月支${zhis[1]}与${posName}支${zhis[chongIdx]}六冲，令星被冲之象`,
      quote: TZ_Q,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '憎爱赋通滞篇（定性注记不评总分）：有情者通/无情者滞/有令者吉/有冲者凶';
  return { hits, summary };
}
