/**
 * B2021 继善篇批四（三命通会卷十·继善篇相生相尅定性段五判据）
 * 语证①（@435770）：「一木叠逢火位名为气防之文」
 * 语证②（@435796）：「水归冬旺生平乐自无忧」
 * 语证③（@435807）：「木在春生处世安然必夀」
 * 语证④（@435886）：「土临卯位未中年便欲灰心」
 * 语证⑤（@435910）：「金木交争刑战仁义俱无」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①木火通明——木日+支火≥2（叠逢火位）→ 秀气吐秀定性（气防之文）
 * ②水归冬旺——水日+月令亥子丑（冬旺）→ 乐自无忧定性
 * ③木在春生——木日+月令寅卯辰（春生）→ 安然必夀定性
 * ④土临卯位——土日+支卯现（木克土）→ 灰心定性（未中年）
 * ⑤金木交争——金日+木透或木日+金透+柱有刑冲（卯酉/寅申/辰戌/丑未）→ 仁义俱无定性
 * 诚实不实装：①「水火递互相伤是非日有」（性格定性泛化，与⑤同类预留批五）②「木从水养水盛而木则漂流」「金頼土生土厚而金遭埋」（相生太过反殒细法）③「金弱遇火炎血疾」「土虚逢木旺脾伤」「筋疼骨痛」「眼暗目昏」（健康映射评分项，B2019 已登记）④「名题金榜须还身旺逢官」（jishan_pian1 诚实不实装清单已有，岁运细法）⑤「金遇火乡虽少壮必然挫志」（评分项）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JishanPian4Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian4Report {
  hits: JishanPian4Hit[];
  summary: string | null;
}

const Q1 = '一木叠逢火位名为气防之文';
const Q2 = '水归冬旺生平乐自无忧';
const Q3 = '木在春生处世安然必夀';
const Q4 = '土临卯位未中年便欲灰心';
const Q5 = '金木交争刑战仁义俱无';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WU: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const XINGCHONG_PAIRS: string[][] = [
  ['卯', '酉'], ['寅', '申'], ['辰', '戌'], ['丑', '未'], ['巳', '亥'], ['子', '午'],
];
const DONG = ['亥', '子', '丑'];
const CHUN = ['寅', '卯', '辰'];

export function assessJishanPian4(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): JishanPian4Report {
  const empty: JishanPian4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const dw = WU[dayGan];
  const hits: JishanPian4Hit[] = [];

  // ①木火通明：木日+支火≥2
  if (dw === '木') {
    const fireZhi = zhis.filter((z) => ZHI_WU[z] === '火').length;
    if (fireZhi >= 2) {
      hits.push({ rank: '木火通明', verdict: `一木叠逢火位（支火${fireZhi}见）——名为气防之文（秀气吐秀）`, quote: Q1 });
    }
  }
  // ②水归冬旺
  if (dw === '水' && DONG.includes(monthZhi)) {
    hits.push({ rank: '水归冬旺', verdict: '水归冬旺——生平乐自无忧（得时定性）', quote: Q2 });
  }
  // ③木在春生
  if (dw === '木' && CHUN.includes(monthZhi)) {
    hits.push({ rank: '木在春生', verdict: '木在春生——处世安然必夀（得时定性）', quote: Q3 });
  }
  // ④土临卯位
  if (dw === '土' && zhiSet.has('卯')) {
    hits.push({ rank: '土临卯位', verdict: '土临卯位（木克土）——未中年便欲灰心', quote: Q4 });
  }
  // ⑤金木交争：金日木透或木日金透+刑冲
  const muTou = dw === '金' && ganSet.has('甲') || ganSet.has('乙') && dw === '金';
  const jinTou = dw === '木' && (ganSet.has('庚') || ganSet.has('辛'));
  const hasXingchong = XINGCHONG_PAIRS.some(([a, b]) => zhiSet.has(a) && zhiSet.has(b));
  if ((muTou || jinTou) && hasXingchong) {
    hits.push({ rank: '金木交争', verdict: '金木交争+柱有刑冲——刑战仁义俱无', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '继善篇批四（定性注记不评总分）：木火通明/水归冬旺/木在春生/土临卯位/金木交争';
  return { hits, summary };
}
