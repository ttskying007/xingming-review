/**
 * B1216 邵子神数·断流年法（二）神煞流年（一年一断）
 *
 * 源文：《陈抟神数秘旨》卷二 断流年（二）神煞法（docs/gj/txt/chentuan_shenzhi_mizhi_v2_马川.pdf提取.txt
 * L1955-2079 口诀+书例、L3075+ 附表34 大运流年十二辟卦表、L3254+ 附表35 十二地支神煞声音表）。
 *
 * 口诀：
 *   混天五行人命数，后天命卦动爻现。
 *   流年岁数始为初，阳六阳九卦中连。（原印「陰六陽九」为刊误——书例全部阳爻统 9 年/阴爻统 6 年，见刊误登记 a）
 *   卦爻地支对年龄，流年地支声音辨。
 *   所属卦位均同人，卦气两合条文见。
 *
 * 算法（书例 25-35 岁 11 个条文点 + 排岁全量锚点验证）：
 *  1. 变卦动爻 =（混天五行配数和 + 人命数）% 6，余 0 归 6（书例 134+9544=9678 → 0 → 六爻动）。
 *     本卦动爻 = 后天命卦动爻（混天四推产出）。
 *  2. 排岁：本卦从其动爻起、变卦接排；爻序=动爻→上→绕回初→动爻前一位（yaoSlotOrder 同口径）；
 *     阳爻统 9 年、阴爻统 6 年。书例归妹 1-45 + 临 46-87（初巳52-60/二卯61-69/三丑70-75/四丑76-81/五亥82-87/六酉46-51 全中）。
 *  3. 各岁四元：流年地支=年柱支+（虚岁-1）顺推；所值大运地支=B1207 大运干支按 floor((age-起运)/10)（age<起运诚实跳过）；
 *     卦爻地支=排岁所在爻之纳支（京房，htSixYao）。
 *  4. 附表34 十二辟卦 = cycle[(流年支序+大运支序)%12]，cycle=复临泰大壮夬乾姤遁否观剥坤
 *     （书例 11 点全量验证；与附表35 的合成支 m=(流年+大运)%12 同源）。
 *  5. 附表35 十二地支神煞声音表：行=m=(流年支+大运支)%12、列=卦爻地支 → 声音字。
 *  6. 气数=htQiShu(声音)（96 气数表公式，书例 同12080/賢11080/玉10070/透2070/法7080/娘9070/北6080/溪3080 全中）；
 *     卦数=卦位恒同人 → htGuaShu('同人')=301（口诀「所属卦位均同人」+ 书例 11 点均为 301；
 *     按口诀实装为全表同人，理论他解无权威文本支撑，诚实标注）。
 *  7. 条文数 = 气数 + 卦数；条文文本 = 传统本语料 raw id 尽力查询（与 B1211 同口径）。
 *
 * 刊误/诚实化登记：
 *  a) 口诀原印「陰六陽九」与书例矛盾——书例阳爻 9 年（归妹初九22-30/临初九52-60）阴爻 6 年（归妹六三16-21/临六三70-75），
 *     按书例实装：阳 9 阴 6。
 *  b) 书例 31 岁算式「7080+301=37381」排印错位，下文条文号 7381 才是正确值，按 7381 实装。
 *  c) 附表34 书印表格按行大运×列流年展开与合成支公式逐一吻合（行子：子复丑临…亥坤；行丑：子临丑泰…），
 *     以公式为单一数据源落表。
 *  d) 附表35 34 岁书例「→□」声音字 OCR 缺损，按气数 6080 反推唯一解=北（HT_LETTERS36 idx29），
 *     并经附表35 未行卯列 OCR「北」直接印证。
 *  e) 声音「閑」（附表35 巳行亥列）不在 HT_LETTERS36（附表33 顺序 36 字）→ qiShu 返 null 诚实跳过该行条文，
 *     与 B1211「閑不在表」处理同口径。
 *  f) 1-(起运-1) 岁未入大运：辟卦/声音依赖大运支 → 该区间行大运/辟卦/声音/条文均 null，诚实跳过。
 *  g) 排岁覆盖 1-（本卦+变卦总年数）岁（书例 1-87）；超出不外推（书例未给更多锚点）。
 */

import { calcHuntianPillarNums } from './shaozi_liunian_gua';
import { HT_LETTERS36 } from '../dading/huntian_tables';
import { htQiShu, htGuaShu, htSixYao } from '../dading/huntianfu';
import { loadFullShaoziClauses } from './shaozi_clauses_full';
import { getClauseByRealId, mapRealIdToEngineId } from './shaozi_real_id_map';
import { TRIGRAM_TO_HEXAGRAM, TRIGRAMS } from '../liuyao/hexagram_data';

/** 附表34：十二辟卦 cycle（idx=(流年支+大运支)%12） */
export const BIHUA12 = ['复', '临', '泰', '大壮', '夬', '乾', '姤', '遁', '否', '观', '剥', '坤'] as const;

const ZHI12: readonly string[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/**
 * 附表35 十二地支神煞声音表：SHENSHA_SOUND[m]（m=(流年支+大运支)%12）× 列=卦爻地支（子丑寅…亥）。
 * 字形与 HT_LETTERS36（附表33 顺序 36 字）逐字对齐；閑 不在 36 字表（诚实化 e）。
 */
export const SHENSHA_SOUND: readonly (readonly string[])[] = [
  /* 子 */ ['近', '甲', '徹', '安', '夫', '賢', '溪', '走', '娘', '泥', '法', '並'],
  /* 丑 */ ['巽', '坤', '賢', '並', '甲', '玉', '象', '法', '透', '兌', '走', '溪'],
  /* 寅 */ ['徹', '並', '近', '泥', '夫', '透', '安', '用', '走', '疑', '用', '巽'],
  /* 卯 */ ['透', '敷', '坤', '象', '溪', '玉', '兌', '北', '法', '徹', '甲', '內'],
  /* 辰 */ ['安', '近', '夫', '法', '巽', '娘', '泥', '同', '走', '甲', '賢', '溪'],
  /* 巳 */ ['北', '透', '娘', '玉', '泥', '近', '坤', '徹', '巽', '內', '安', '閑'],
  /* 午 */ ['走', '徹', '玉', '娘', '象', '坤', '近', '甲', '透', '同', '兌', '並'],
  /* 未 */ ['象', '坤', '用', '北', '疑', '玉', '巽', '內', '透', '兌', '甲', '同'],
  /* 申 */ ['透', '玉', '法', '溪', '兌', '甲', '走', '娘', '近', '坤', '安', '象'],
  /* 酉 */ ['徹', '娘', '北', '用', '巽', '安', '疑', '玉', '坤', '近', '兌', '泥'],
  /* 戌 */ ['安', '近', '敷', '巽', '賢', '娘', '泥', '甲', '徹', '同', '內', '疑'],
  /* 亥 */ ['坤', '內', '甲', '兌', '敷', '同', '用', '北', '玉', '象', '疑', '透'],
];

/** 附表34 十二辟卦查询（书例 11 点全量验证的合成支公式） */
export function calcBihua(liunianZhi: string, dayunZhi: string): string {
  const li = ZHI12.indexOf(liunianZhi);
  const dy = ZHI12.indexOf(dayunZhi);
  if (li < 0 || dy < 0) return '';
  return BIHUA12[(li + dy) % 12];
}

/** 附表35 声音查询（行=m=(流年支+大运支)%12，列=卦爻地支） */
export function calcShenshaSound(liunianZhi: string, dayunZhi: string, yaoZhi: string): string | null {
  const li = ZHI12.indexOf(liunianZhi);
  const dy = ZHI12.indexOf(dayunZhi);
  const yz = ZHI12.indexOf(yaoZhi);
  if (li < 0 || dy < 0 || yz < 0) return null;
  return SHENSHA_SOUND[(li + dy) % 12][yz] ?? null;
}

// ── 输入/输出 ──

export interface ShenshaLiunianInput {
  /** 四柱干支（年月日时） */
  pillars: string[];
  /** 人命数（邵子三命数产出） */
  renMingShu: number;
  /** 后天命卦（混天四推输入源）：本卦上/下卦（八卦名）+ 动爻 */
  benUpper: string;
  benLower: string;
  benDongYao: number;
  /** 变卦上/下卦（后天命卦产出）；变卦动爻由本模块按（混天和+人命数）%6 计算 */
  bianUpper: string;
  bianLower: string;
  /** 八步大运干支（B1207 deriveDayunGanzhi 产出，起运后顺序排列） */
  dayunGanzhi: readonly string[];
  /** 起运虚岁（缺省 3，与 B1211 同口径） */
  qiyunAge?: number;
  /** 测试注入口：覆盖变卦动爻（书例复现用） */
  forcedBianDongYao?: number;
}

export interface ShenshaLiunianRow {
  /** 虚岁 */
  age: number;
  /** 所在卦名（雷泽归妹/地泽临…） */
  hexName: string;
  /** 爻位 1-6 */
  yaoPos: number;
  /** 卦爻地支（京房纳支） */
  yaoZhi: string;
  isYangYao: boolean;
  /** 流年地支（年柱支+虚岁-1 顺推） */
  liunianZhi: string;
  /** 所值大运干支（age<起运为 null） */
  dayun: string | null;
  /** 附表34 十二辟卦（依赖大运，age<起运为 null） */
  bihua: string | null;
  /** 附表35 声音字（依赖大运；閑→原字保留但 qiShu=null） */
  sound: string | null;
  /** 96 气数（閑等不在 36 字表 → null） */
  qiShu: number | null;
  /** 卦数（卦位恒同人=301） */
  guaShu: number;
  /** 条文数 = 气数 + 卦数（qiShu null → null） */
  tiaowenNo: number | null;
  /** 交付包条文直查域（裸 1-6144）命中条文时的引擎域 ID（裸+1110）；B208 修复：下游
   * lookupClauseEvents('shaozi') 消费引擎域，此前直接暴露裸域 tiaowenNo 致标签整体错位 1110 */
  engineClauseId: number | null;
  clauseId: number | null;
  clause: string | null;
}

export interface ShenshaLiunianResult {
  /** 八字混天配数和（干+支+纳音 12 项） */
  huntianSum: number;
  /** 变卦动爻（(混天和+人命数)%6，0→6） */
  bianDongYao: number;
  /** 本卦/变卦卦名 */
  benHexName: string;
  bianHexName: string;
  /** 排岁总年数（阳9阴6 全爻和，书例 87） */
  totalYears: number;
  /** 逐年行（1 岁—totalYears 岁） */
  rows: ShenshaLiunianRow[];
  /** 刊误/诚实化说明 */
  notes: string[];
}

/** 爻位配段序：动爻起上行到顶，再从初爻补到动爻前一位 */
function yaoSlotOrder(dongYao: number): number[] {
  const order: number[] = [];
  for (let y = dongYao; y <= 6; y++) order.push(y);
  for (let y = 1; y < dongYao; y++) order.push(y);
  return order;
}

interface GuaPlan {
  hexName: string;
  bits: number;
  yaoZhi: string[];
  slotOrder: number[];
  startAge: number;
  endAge: number;
}

function buildGuaPlan(upper: string, lower: string, dongYao: number, startAge: number): GuaPlan | null {
  const hexName = TRIGRAM_TO_HEXAGRAM[`${upper}-${lower}`];
  if (!hexName) return null;
  // 爻位二进制：下到上 1=阳 0=阴（直接由上下卦三画码合成；GUA64 为短名体系，不经卦名查表）
  const lowerCode = TRIGRAMS[lower]?.code;
  const upperCode = TRIGRAMS[upper]?.code;
  if (lowerCode == null || upperCode == null) return null;
  const bits = lowerCode | (upperCode << 3);
  const yaoZhi = htSixYao(upper, lower).map((y) => y.zhi);
  const slotOrder = yaoSlotOrder(dongYao);
  // 段序=动爻→上→绕回初；各爻阳 9 阴 6
  let age = startAge;
  for (const pos of slotOrder) {
    const yang = (bits >> (pos - 1)) & 1;
    age += yang ? 9 : 6;
  }
  return { hexName, bits, yaoZhi, slotOrder, startAge, endAge: age - 1 };
}

/** 神煞流年主函数（一年一断，排岁 1 岁起） */
export function calcShenshaLiunian(input: ShenshaLiunianInput): ShenshaLiunianResult {
  const notes: string[] = [];
  const qiyunAge = input.qiyunAge ?? 3;
  const huntian = calcHuntianPillarNums(input.pillars);
  const huntianSum = huntian.total;

  // 第 1 步：变卦动爻 =（混天和+人命数）%6（0→6）
  const rawRem = (huntianSum + input.renMingShu) % 6;
  const bianDongYao = input.forcedBianDongYao ?? (rawRem === 0 ? 6 : rawRem);

  // 第 2 步：排岁（本卦起 1 岁，变卦接排）
  const benPlan = buildGuaPlan(input.benUpper, input.benLower, input.benDongYao, 1);
  if (!benPlan) {
    return {
      huntianSum, bianDongYao,
      benHexName: `${input.benUpper}${input.benLower}`,
      bianHexName: `${input.bianUpper}${input.bianLower}`,
      totalYears: 0, rows: [],
      notes: [`本卦 ${input.benUpper}${input.benLower} 无法定位六十四卦/纳支，神煞流年诚实跳过`],
    };
  }
  const bianPlan = buildGuaPlan(input.bianUpper, input.bianLower, bianDongYao, benPlan.endAge + 1);
  const totalYears = bianPlan ? bianPlan.endAge : benPlan.endAge;

  const yearZhi = input.pillars[0]?.[1] ?? '';
  const yearIdx = ZHI12.indexOf(yearZhi);
  const guaShu = htGuaShu('同人') ?? 301; // 卦位恒同人（口诀+书例 11 点）

  const clauseMap = new Map<number, string>();
  for (const c of loadFullShaoziClauses()) clauseMap.set(c.id, c.clause);

  const rows: ShenshaLiunianRow[] = [];
  for (const plan of [benPlan, bianPlan]) {
    if (!plan) continue;
    let age = plan.startAge;
    for (const pos of plan.slotOrder) {
      const yang = (plan.bits >> (pos - 1)) & 1;
      const span = yang ? 9 : 6;
      for (let a = age; a < age + span && a <= totalYears; a++) {
        const liunianZhi = yearIdx >= 0 ? ZHI12[(yearIdx + a - 1) % 12] : '';
        // 大运：B1207 列表按起运后顺序排列（floor((age-起运)/10)）
        const dyIdx = Math.floor((a - qiyunAge) / 10);
        const inDayun = dyIdx >= 0 && dyIdx < input.dayunGanzhi.length;
        const dayun = inDayun ? input.dayunGanzhi[dyIdx] : null;
        const dayunZhi = dayun ? dayun[1] : null;
        const bihua = dayunZhi ? calcBihua(liunianZhi, dayunZhi) : null;
        const sound = dayunZhi ? calcShenshaSound(liunianZhi, dayunZhi, plan.yaoZhi[pos - 1]) : null;
        const qiShu = sound ? htQiShu(sound) : null; // 閑 等不在 36 字表 → null（诚实化 e）
        const tiaowenNo = qiShu != null ? qiShu + guaShu : null;
        rows.push({
          age: a,
          hexName: plan.hexName,
          yaoPos: pos,
          yaoZhi: plan.yaoZhi[pos - 1],
          isYangYao: yang === 1,
          liunianZhi,
          dayun, bihua, sound, qiShu, guaShu,
          tiaowenNo,
          clauseId: tiaowenNo ?? null,
          // B211：条文数=气数+卦数落**正典域 1111-12888**（书例实锤：书例 11 点条文数 12381/11381 等
          // 全部存在于交付包正典集，且《陈抟神数秘旨》书例诗文与正典条文 5/5 语义吻合）。
          // 经 REAL_CLAUSE_IDS 稀疏表换算引擎域 ID（mapRealIdToEngineId 二分），
          // 不在正典集（767 缺口）时诚实 null。B208 的「裸域直查+固定 +1110」为域错位误设，已废。
          engineClauseId: tiaowenNo != null ? mapRealIdToEngineId(tiaowenNo) : null,
          clause: tiaowenNo != null ? (getClauseByRealId(tiaowenNo)?.clause ?? null) : null,
        });
      }
      age += span;
    }
  }

  notes.push('排岁：阳 9 阴 6（口诀原印「陰六陽九」与书例矛盾，按书例实装，刊误 a）');
  notes.push(`卦数恒同人=${guaShu}（口诀「所属卦位均同人」；理论他解无权威文本支撑，诚实化标注）`);
  notes.push('声音「閑」不在附表33 三十六字表 → qiShu/条文 null 诚实跳过（刊误 e）');
  notes.push(`1-${qiyunAge - 1} 岁未入大运，辟卦/声音/条文 null（诚实化 f）`);
  notes.push('条文文本为传统本语料 raw id 尽力查询；《秘旨》神煞流年条诗未入语料');

  return {
    huntianSum, bianDongYao,
    benHexName: benPlan.hexName,
    bianHexName: bianPlan?.hexName ?? `${input.bianUpper}${input.bianLower}`,
    totalYears, rows, notes,
  };
}
