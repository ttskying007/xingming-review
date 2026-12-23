/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数「断流年·流年卦法」（B1211）
 *
 * 依据《陳摶神數祕旨》（象山圖書）卷二「斷流年（一）流年卦法」：兩年一斷，13-84 歲
 * 共 36 個歲段，口訣：
 *   混天五行配八字，天地命數兩相融。
 *   六四除之八卦立，再加人命動爻沖。
 *   覓得變卦流年起，至下而上生成蹤。
 *   干支納音配數加，天地總數入其中。
 *   三十六宮大有睽，流年歲數尋其聲。
 *   卦氣相合成數理，無不有驗顯神通。
 *
 * 算法鏈（書例：辛卯 戊戌 丁亥 己酉 男命，天11522/地8552/人3744）：
 *  1. 附表29 混天五行配數（水7火9木11金13土15）對八字天干/地支/納音五行配數求和；
 *  2. 流年卦 = (配數和 + 天命数 + 地命数) ÷64 餘數 → 附表30 六十四卦序數表查卦；
 *     動爻 = (配數和 + 人命数) ÷6 餘數（除盡=六爻動）；
 *  3. 變卦鏈：變卦一由流年卦動爻得出；其後各變卦的動爻依次遞增一位（六→初循環）；
 *     每個卦配 6 個歲段（自本卦動爻起上行到頂，再從初爻補齊），6 卦 × 12 歲 = 13-84 歲；
 *  4. 各歲段取所在卦所在爻的納甲干支（京房納甲），按附表31 太玄配數配數，
 *     加上所值大運的干/支條文序數（B1207 干支五年分斷大運法產出），
 *     陽爻加 25、陰爻加 30，總和 ÷36 取餘數 → 附表32 三十六秘數卦位表（大有/睽）；
 *  5. 查 64 卦數表得卦數（大有=103/睽=203，先天數公式 下卦×100+上卦）；
 *     按附表33 流年歲數聲音表查歲段聲音 → 96 氣數表得氣數（htQiShu 公式：
 *     (組內序+1)×1000 + [60,70,80]）；
 *  6. 條文序數 = 卦數 + 氣數。
 *
 * 刊誤/存疑登記（誠實化原則，均見 docs/問題發現台賬 B1211 條目）：
 *  - 【加總刊誤（兩層）】書例第 2 步印「13+15+7+15+11+15+7+13+11+11+15+15+11522+8552=20212」：
 *    ① 第三個天干加數印「7」（丁），但按附表29 火=9 應為 9（同書艮塊太玄 丙=7 不影響此處，
 *    附表29 是五行配數表而非太玄表）；按規則 12 加數之和為 150，正確總和 20224（÷64 除盡 → 64 未濟）。
 *    ② 即便按書印加數（丁=7，和 148）總和也應為 20222，書印 20212 仍差 10（疑排印漏字，
 *    如酉 13→3）；動爻總和同理書印 3882、規則值 3894（150+3744，%6=0 六爻動）。書例下游全鏈
 *    （艮為山六爻動）基於錯誤總和 20212。實裝按規則正確算術（150→未濟六動），書例總和
 *    登記為排印加總錯誤。（先例：B1208 庚運 7171/7175 刊誤；黃金鎖以 forcedGua 注入復現書例鏈。）
 *  - 【13-22 歲大運刊誤】書頭明載「丙申（13—22 歲）乙未（23—32 歲）甲午（33—42 歲）」，
 *    且 23-24 行用乙未序數（2175+8181）、33-34 行起切換甲午（1171+7181），逐行與書頭吻合，
 *    唯艮為山塊 13-22 六行誤用上一運丁酉序數（4175+10181）。若按起運 13 歲解釋，
 *    則 23-32 歲應為丙申（與書例矛盾），故裁決：起運 3 歲、13-22 歲塊為書例刊誤。
 *    實裝按書頭歲窗規則（qiyunAge 映射所值大運）；黃金鎖測試以低層接口注入丁酉序數
 *    復現書例 12 條文序數作對拍。
 *  - 【氣數=1263 印刷誤】書例 13-14 歲印「氣數=1263」但算式行為「1060+103=1163」，
 *    htQiShu 公式（奉=1060）與其餘 11 個歲段氣數全部吻合，取 1060。
 *  - 【謙塊 25-30 爻干支刊誤】書例謙塊 25-30 三行算式用 9+6/9+8/9+4（=明夷離下爻
 *    己卯/己醜/己亥的太玄數），與同書艮塊同干支「丙辰=7+5」（京房納甲+太玄）自相矛盾；
 *    而圖列爻符/陰陽標註（25-26 陰爻動+30）與謙卦一致。裁決：按京房納甲實裝謙卦爻
 *    （丙辰 7+5/丙午 7+9/丙申 7+7）；影響：25-26 終值引擎 7263 vs 書印 7163（登記差異），
 *    27-28、29-30 兩行中間和數不同但 36 秘數卦位相同（睽/大有），終值 8263/9163 仍與書吻合。
 *  - 【附表33 後 24 段氣數】書例僅給出 13-36 歲（前 12 段）氣數，37-84 歲（後 24 段）
 *    氣數按 htQiShu 公式外推（公式已由 12 段書例全量驗證），標註 extrapolated。
 *  - 【條文文本】書例流年條文詩（如 1163「十三十四事事吉…」）暫未入條文庫，
 *    條文文本按傳統本語料 raw id（=條文序數空間 1-6144）盡力查詢，查無則返回 null。
 */

import {
  TRIGRAMS, CODE_TO_TRIGRAM, NAYIN_GAN, NAYIN_ZHI, NAYIN_ZHI_UPPER, TRIGRAM_TO_HEXAGRAM,
} from '../liuyao/hexagram_data';
import { TX_GAN, TX_ZHI, HT_LETTERS36 } from '../dading/huntian_tables';
import { htQiShu, htGuaShu } from '../dading/huntianfu';
import { GUA64 } from '../dading/dayun_calc';
import { getNayin, getNayinElement } from '../bazi/bazi_nayin';
import { loadFullShaoziClauses } from './shaozi_clauses_full';

// ── 附表29：混天五行配数表 ──
export const HUNTIAN_WX_NUM: Record<string, number> = { 水: 7, 火: 9, 木: 11, 金: 13, 土: 15 };

// ── 附表32：三十六秘数卦位表（36→睽 标注「死」；B1211 导出供黄金锁测试直查）──
export const BT36_REM_TO_GUA: readonly ('大有' | '睽')[] = [
  '大有', '大有', '睽', '睽', '大有', '大有',   // 1-6
  '睽', '睽', '大有', '大有', '睽', '睽',       // 7-12
  '大有', '大有', '睽', '睽', '大有', '大有',   // 13-18
  '睽', '睽', '大有', '睽', '大有', '睽',       // 19-24
  '大有', '大有', '大有', '睽', '大有', '睽',   // 25-30
  '大有', '睽', '大有', '睽', '睽', '睽',       // 31-36（36=死）
];

/** 流年卦法覆盖岁段：13-84 岁，36 段 × 2 岁 */
export const LIUNIAN_START_AGE = 13;
export const LIUNIAN_SEGMENT_COUNT = 36;
export const LIUNIAN_MAX_AGE = LIUNIAN_START_AGE + LIUNIAN_SEGMENT_COUNT * 2 - 1; // 84

// ── 卦位二进制工具（复用六爻引擎约定：下到上 1=阳 0=阴）──
export function hexBitsFromName(name: string): number | null {
  const ud = GUA64.find((g) => g !== null && g[0] === name);
  if (!ud) return null;
  const lower = TRIGRAMS[ud[2]]?.code;
  const upper = TRIGRAMS[ud[1]]?.code;
  if (lower == null || upper == null) return null;
  return lower | (upper << 3);
}

function bitsToHexName(bits: number): string {
  const lower = CODE_TO_TRIGRAM[bits & 0b111] ?? '未知';
  const upper = CODE_TO_TRIGRAM[(bits >> 3) & 0b111] ?? '未知';
  return TRIGRAM_TO_HEXAGRAM[`${upper}-${lower}`] ?? `${upper}${lower}卦`;
}

/** 卦爻（爻位1-6）纳甲干支（京房纳甲，与 B1207 大运法同一实现口径） */
export function najiaGanZhi(upper: string, lower: string, yaoPos: number): string {
  const isUpper = yaoPos > 3;
  const tri = isUpper ? upper : lower;
  const local = isUpper ? yaoPos - 4 : yaoPos - 1;
  const gan = NAYIN_GAN[tri][isUpper ? 1 : 0];
  const zhi = (isUpper ? NAYIN_ZHI_UPPER : NAYIN_ZHI)[tri][local];
  return gan + zhi;
}

// ── 输入/输出类型 ──

export interface LiunianGuaInput {
  /** 四柱干支（年月日时，如 ['辛卯','戊戌','丁亥','己酉']） */
  pillars: string[];
  /** 天命数（邵子命数体系产出） */
  tianMingShu: number;
  /** 地命数 */
  diMingShu: number;
  /** 人命数 */
  renMingShu: number;
  /** 八步大运干支（B1207 顺/逆排产出，如 ['丁酉','丙申',…]） */
  dayunGanzhi: string[];
  /** 各步大运的 [干条文序数, 支条文序数]（B1207 calcDayunGanzhiClauses 产出，与 dayunGanzhi 对齐） */
  dayunClauses: ReadonlyArray<readonly [number, number]>;
  /** 起运虚岁（默认 3；13-84 岁段映射所值大运 floor((段首-起运)/10)） */
  qiyunAge?: number;
  /** 测试注入口：按岁段首覆盖所值大运及条文序数（书例刊误复现用；缺省按规则映射） */
  dayunOverride?: (ageStart: number) => { dayun: string; ganClause: number; zhiClause: number } | null;
  /** 测试注入口：强制流年卦序数/动爻（书例刊误和数复现用；缺省按规则正确算术） */
  forcedGua?: { guaIdx: number; dongYao: number };
}

export interface LiunianSegmentResult {
  /** 岁段起始虚岁（13,15,…,83） */
  ageStart: number;
  ageEnd: number;
  /** 所在变卦序 0-5（0=流年本卦） */
  chainIndex: number;
  /** 所在卦名（如 艮为山/地山谦） */
  hexName: string;
  /** 爻位 1-6 */
  yaoPos: number;
  isYangYao: boolean;
  /** 爻位序（本卦动爻起上行到顶再从初爻补齐，0-5 段内序） */
  slotIndex: number;
  /** 纳甲干支（如 丙寅） */
  najia: string;
  /** 太玄配数：干 + 支 */
  taixuanGan: number;
  taixuanZhi: number;
  /** 阳爻 25 / 阴爻 30 */
  yinyangAdd: number;
  /** 所值大运干支（起运映射；测试注入口可覆盖） */
  dayun: string;
  /** 所值大运 干+支 条文序数之和 */
  dayunClauseSum: number;
  /** 第 4 步总和（太玄干+支 + 大运干支条文 + 阳阴加） */
  rowSum: number;
  /** ÷36 余数（0 归 36） */
  rem36: number;
  /** 附表32 查得卦（大有/睽） */
  gua36: '大有' | '睽';
  /** 64 卦数（大有=103/睽=203） */
  guaShu: number;
  /** 附表33 流年岁数声音 */
  ageSound: string;
  /** 96 气数 */
  qiShu: number;
  /** 条文序数 = 卦数 + 气数 */
  tiaowenNo: number;
  /** 传统本语料条文（raw id 尽力查询；书例流年诗未入语料时为 null） */
  clauseId: number;
  clause: string | null;
}

export interface LiunianGuaResult {
  /** 八字混天配数和（干+支+纳音 12 项） */
  huntianSum: number;
  /** 各柱配数明细（诊断） */
  pillarNums: ReadonlyArray<{ pillar: string; gan: number; zhi: number; nayin: number }>;
  /** 流年卦序数（1-64）与卦名（规则正确算术） */
  guaIdx: number;
  guaName: string;
  dongYao: number;
  /** 卦和/动爻和（诊断；书例刊误和数 20212/3882 与此差 10，见文件头刊误登记） */
  guaSum: number;
  dongSum: number;
  /** 变卦链 6 卦（含流年本卦） */
  chain: ReadonlyArray<{ name: string; dongYao: number; upper: string; lower: string }>;
  /** 36 岁段（13-84） */
  segments: LiunianSegmentResult[];
  /** 刊误/诚实化说明 */
  notes: string[];
}

// ── 核心实现 ──

/** 第 1 步：八字混天五行配数（附表29：天干 + 地支 + 纳音五行） */
export function calcHuntianPillarNums(pillars: readonly string[]): {
  total: number;
  detail: { pillar: string; gan: number; zhi: number; nayin: number }[];
} {
  let total = 0;
  const detail: { pillar: string; gan: number; zhi: number; nayin: number }[] = [];
  for (const p of pillars) {
    // B3987：混天五行数缺项 ⇒ 报错（旧写法兜 0：该柱在总数里“消失”，流年卦随之改变）
    const ganWx = wxOfGan(p[0]);
    const zhiWx = wxOfZhi(p[1]);
    const nyEl = getNayinElement(getNayin(p));
    const gan = HUNTIAN_WX_NUM[ganWx];
    const zhi = HUNTIAN_WX_NUM[zhiWx];
    const nayin = HUNTIAN_WX_NUM[nyEl];
    if (gan === undefined || zhi === undefined || nayin === undefined) {
      throw new Error(`混天五行数计算失败：柱「${p}」五行(${ganWx}/${zhiWx}/${nyEl})不在五行数表内`);
    }
    total += gan + zhi + nayin;
    detail.push({ pillar: p, gan, zhi, nayin });
  }
  return { total, detail };
}

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
function wxOfGan(g: string): string { return GAN_WX[g] ?? ''; }
function wxOfZhi(z: string): string { return ZHI_WX[z] ?? ''; }

/** 爻位配段序：本卦动爻起上行到顶，再从初爻补到动爻前一位（与 B1207 yaoSlotOrder 同口径） */
function yaoSlotOrder(dongYao: number): number[] {
  const order: number[] = [];
  for (let y = dongYao; y <= 6; y++) order.push(y);
  for (let y = 1; y < dongYao; y++) order.push(y);
  return order;
}

/**
 * 流年卦法主函数：36 岁段（13-84 岁）逐年两断。
 * 黄金对拍：书例（艮为山六爻动强制注入 + 13-22 岁丁酉刊误序数注入）12 个条文序数
 * 1163/2263/3163/4163/5263/6263/7163/8263/9163/10163/11263/12163，
 * 见 tests/engine/b1211_liunian_gua_book_example_lock.test.ts。
 */
export function calcLiunianGuaMethod(input: LiunianGuaInput): LiunianGuaResult {
  const { pillars, tianMingShu, diMingShu, renMingShu, dayunGanzhi, dayunClauses } = input;
  const qiyunAge = input.qiyunAge ?? 3;
  const notes: string[] = [];

  // 1. 附表29 混天配数
  const huntian = calcHuntianPillarNums(pillars);
  const huntianSum = huntian.total;

  // 2. 流年卦 + 动爻（规则正确算术；书例加总刊误见文件头）
  const guaSum = huntianSum + tianMingShu + diMingShu;
  const dongSum = huntianSum + renMingShu;
  let guaIdx: number;
  let dongYao: number;
  if (input.forcedGua) {
    guaIdx = input.forcedGua.guaIdx;
    dongYao = input.forcedGua.dongYao;
    notes.push(`forcedGua 注入：卦序=${guaIdx} 动爻=${dongYao}（书例刊误和数复现）`);
  } else {
    const guaRem = guaSum % 64;
    guaIdx = guaRem === 0 ? 64 : guaRem;
    const dongRem = dongSum % 6;
    dongYao = dongRem === 0 ? 6 : dongRem;
  }
  const guaEntry = GUA64[guaIdx] ?? null;
  const guaName = guaEntry?.[0] ?? '未知';

  // 3. 变卦链：6 卦（本卦 + 5 变卦），动爻依次递增（六→初循环）
  const chain: { name: string; dongYao: number; upper: string; lower: string; bits: number }[] = [];
  let bits = hexBitsFromName(guaName);
  if (bits == null) {
    throw new Error(`B1211: 流年卦「${guaName}」无法解析卦位`);
  }
  let curDong = dongYao;
  for (let i = 0; i < 6; i++) {
    const lower = CODE_TO_TRIGRAM[bits & 0b111] ?? '未知';
    const upper = CODE_TO_TRIGRAM[(bits >> 3) & 0b111] ?? '未知';
    const name = bitsToHexName(bits);
    chain.push({ name, dongYao: curDong, upper, lower, bits });
    // 下一卦：本卦按当前动爻变，动爻递增一位（六→初）
    bits = bits ^ (1 << (curDong - 1));
    curDong = (curDong % 6) + 1;
  }

  // 条文语料 raw id 映射（惰性）
  const clauseMap = new Map<number, string>();
  for (const c of loadFullShaoziClauses()) clauseMap.set(c.id, c.clause);

  // 4-6. 36 岁段
  const segments: LiunianSegmentResult[] = [];
  for (let k = 0; k < LIUNIAN_SEGMENT_COUNT; k++) {
    const ageStart = LIUNIAN_START_AGE + k * 2;
    const ageEnd = ageStart + 1;
    const chainIndex = Math.floor(k / 6);
    const slotIndex = k % 6;
    const hex = chain[chainIndex];
    const yaoPos = yaoSlotOrder(hex.dongYao)[slotIndex];
    const isYangYao = ((hex.bits >> (yaoPos - 1)) & 1) === 1;
    const najia = najiaGanZhi(hex.upper, hex.lower, yaoPos);

    // 太玄配数（附表31）
    const taixuanGan = (TX_GAN as Record<string, number>)[najia[0]] ?? 0;
    const taixuanZhi = (TX_ZHI as Record<string, number>)[najia[1]] ?? 0;
    const yinyangAdd = isYangYao ? 25 : 30;

    // 所值大运（书头岁窗规则：起运映射；测试注入口可覆盖）
    let dayun: string;
    let ganClause: number;
    let zhiClause: number;
    const override = input.dayunOverride?.(ageStart) ?? null;
    if (override) {
      dayun = override.dayun;
      ganClause = override.ganClause;
      zhiClause = override.zhiClause;
    } else {
      const di = Math.floor((ageStart - qiyunAge) / 10);
      const idx = Math.max(0, Math.min(dayunGanzhi.length - 1, di));
      dayun = dayunGanzhi[idx] ?? '未知';
      const dc = dayunClauses[idx];
      ganClause = dc?.[0] ?? 0;
      zhiClause = dc?.[1] ?? 0;
    }
    const dayunClauseSum = ganClause + zhiClause;

    const rowSum = taixuanGan + taixuanZhi + yinyangAdd + dayunClauseSum;
    const remRaw = rowSum % 36;
    const rem36 = remRaw === 0 ? 36 : remRaw;
    const gua36 = BT36_REM_TO_GUA[rem36 - 1];
    const guaShu = htGuaShu(gua36) ?? 0;

    // 附表33 声音 + 96 气数（htQiShu 公式；13-36 岁书例全量验证，37-84 岁外推）
    // 单一数据源：HT_LETTERS36（附表33 顺序，与 huntian_tables 一致）
    const ageSound = HT_LETTERS36[k];
    const qiShu = htQiShu(ageSound) ?? 0;
    const tiaowenNo = guaShu + qiShu;

    const clauseId = tiaowenNo;
    const clause = clauseMap.get(clauseId) ?? null;

    segments.push({
      ageStart, ageEnd, chainIndex, hexName: hex.name, yaoPos, isYangYao, slotIndex,
      najia, taixuanGan, taixuanZhi, yinyangAdd,
      dayun, dayunClauseSum, rowSum, rem36, gua36, guaShu,
      ageSound, qiShu, tiaowenNo, clauseId, clause,
    });
  }

  notes.push('附表33 后 24 段（37-84 岁）气数按 htQiShu 公式外推（前 12 段书例全量验证）');
  notes.push('条文文本为传统本语料 raw id 尽力查询；《秘旨》流年条诗未入语料');

  return {
    huntianSum,
    pillarNums: huntian.detail,
    guaIdx, guaName, dongYao,
    guaSum, dongSum,
    chain: chain.map(({ name, dongYao: dy, upper, lower }) => ({ name, dongYao: dy, upper, lower })),
    segments,
    notes,
  };
}
