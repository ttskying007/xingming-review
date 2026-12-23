/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数独立算法模块（陈抟神数秘旨第一章）
 *
 * 与现有 tieban_engine.ts 的差异：
 * - tieban_engine.ts 使用太玄数体系 + 八卦加则法 + BAKE_TABLE
 * - 本模块使用月命数/时命数/五音/考刻/十二辟卦体系
 *
 * 核心算法：
 * 1. 先天命数 — 月命数 + 3 - 时命数
 * 2. 五音命数 — 先天命数×年干查起五音表
 * 3. 日命数/时运数 — 纳音五行查表
 * 4. 考刻 — 阳男阴女 和>6 初刻, ≤6 正刻
 * 5. 本命数 — (五音×5+日+时运-sub)×30+农历日
 * 6. 本命条文 — 辟卦+秘数表
 * 7. 后天命数 — (先天命数+本命数) % 8
 * 8. 天四声 — 运限表
 * 9. 流年批算 — 逐年条文匹配
 *
 * 查表数据依赖 TB 对象（结构定义见 TiebanTableData 接口）。
 * 公式层（kaoKe/tiebanBenMingShu/houTianMing）不依赖表，可独立测试。
 *
 * 条文查询：书内原文（TB.tiaowen）优先，未命中时兜底查询统一条文库
 * （tieban_clause_index.getClauseById，src 标记为 '库'），使本命/流年
 * 条文号可解析出文本（G1 补全项）。
 */

import { getClauseById } from '../tieban/tieban_clause_index.ts';

// ======================== 常量 ========================

const TB_MONTH_ORDER = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
const TB_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const TB_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

function tbIsYangGan(g: string): boolean {
  return '甲丙戊庚壬'.includes(g);
}

/** 闰月按下月计算 */
function tbMonthName(lunarMonth: string): string {
  if (lunarMonth.startsWith('闰')) {
    const base = lunarMonth.slice(1);
    const i = TB_MONTH_ORDER.indexOf(base);
    return TB_MONTH_ORDER[(i + 1) % 12];
  }
  return lunarMonth;
}

// ======================== 类型定义 ========================

/** 铁板神数数据表接口 */
export interface TiebanTableData {
  /** 月份配数（附14-1）闰月按下月 */
  yueMing: Record<string, number>;
  /** 时支配数（附14-2） */
  shiMing: Record<string, number>;
  /** 起五音表（附14-3） */
  wuYin: Record<number, Record<string, string>>;
  /** 五音配数（附14-4） */
  wuYinNum: Record<string, number>;
  /** 起日命数（附14-5）列=求测时辰天干 */
  riMing: Record<string, Record<string, number>>;
  /** 起时运数（附14-6） */
  shiYun: Record<string, number>;
  /** 初刻十二辟卦（附14-8） */
  chuKe: Record<number, string>;
  /** 正刻十二辟卦（附14-9） */
  zhengKe: Record<number, string>;
  /** 本命条文秘数表（附14-10） */
  benMing?: Record<string, BenMingSheet>;
  /** 运限表（附14-11） */
  yunXian?: Record<number, YunXianRow[]>;
  /** 流年标记表（附14-12） */
  lnBiaoJi?: Record<number, Record<string, string>>;
  /** 流年字母表（附14-13）初奇/初偶/正奇/正偶（数组下标 0-3） */
  lnZiMu?: Record<string, Record<string, string>>[];
  /** 条文校正数 */
  lnZiMuJiao?: Record<string, number>;
  /** 流年条文秘数（附14-14） */
  lnTiaoWen?: Record<number, Record<string, [number, number]>>;
  /** 流年小段分组 */
  lnSmallGroup?: Record<string, number>;
  /** 流年小段序列 */
  lnSmallSeq?: string[][];
  /** 流年奇数序列 */
  lnOddSeq?: string[];
  /** 流年偶数序列 */
  lnEvenSeq?: string[];
  /** 书内原文条文 */
  tiaowen?: Record<number, string>;
}

/** 本命条文秘数表行 */
export interface BenMingSheet {
  base: number;
  rows: BenMingRow[];
}

export interface BenMingRow {
  chu: number;
  zheng: number;
  xu: number;
  xingge?: (number | null)[];
  caiyun?: (number | null)[];
  qiancheng?: (number | null)[];
  xiongdi?: (number | null)[];
}

/** 运限表行 */
export interface YunXianRow {
  zhi: number[];
  gan: string[];
}

// ======================== 结果类型 ========================

export interface XiantianMingResult {
  yueMing: number;
  shiMing: number;
  num: number;
}

export interface WuyinMingResult {
  yin: string;
  num: number;
}

export interface KaoKeResult {
  he: number;
  ke: '初刻' | '正刻';
}

export interface BenMingTiaoWenResult {
  gua: string | null;
  base?: number;
  xu?: number;
  xingge?: ClauseItem[];
  caiyun?: ClauseItem[];
  qiancheng?: ClauseItem[];
  xiongdi?: ClauseItem[];
  error?: string;
}

export interface ClauseItem {
  num: number;
  text: string | null;
  src: string | null;
}

export interface FlowYearResult {
  age: number;
  gz: string;
  sheng: string;
  biaoji: string | null;
  zimu: string | null;
  num: number | null;
  tiaowen: string | null;
  twSrc: string | null;
}

export interface FlowYearsResult {
  houTianMing: number;
  tianSiSheng: string[] | null;
  years: FlowYearResult[];
  error?: string;
}

export interface JiaoZhengResult {
  zimu: string;
  num: number;
  text: string | null;
  src: string | null;
}

// ======================== 条文查询 ========================

/** 条文查询：书内原文 > 统一条文库（tieban_clauses_full 全量古文） */
function tbLookup(TB: TiebanTableData | null, n: number): { text: string; src: string } | null {
  if (TB?.tiaowen?.[n]) return { text: TB.tiaowen[n], src: '书' };
  const lib = getClauseById(n);
  if (lib) return { text: lib.clause, src: '库' };
  return null;
}

// ======================== 核心计算函数 ========================

/**
 * 先天命数
 *
 * 公式：月命数 + 3 - 时命数（负则+12，结果0按12）
 */
export function xianTianMing(lunarMonth: string, hourZhi: string, TB: TiebanTableData): XiantianMingResult {
  const ym = TB.yueMing[tbMonthName(lunarMonth)];
  const sm = TB.shiMing[hourZhi];
  let n = ym + 3 - sm;
  while (n <= 0) n += 12;
  /**
   * B5637 —— **上界也必须归一**（此前只处理 n<=0）。
   *
   * 现场：`wuYinMing` 里 `TB.wuYin[xtm][yearGan]` 抛
   * `TypeError: Cannot read properties of undefined (reading '乙')` —— 说明 `xtm` 不在 1..12。
   * 实测 `yueMing` 最大 12、`shiMing` 最小 1 ⇒ `12 + 3 - 1 = 14` ⇒ `TB.wuYin[14]` 为 undefined。
   * 后果：`[B214] 天四声流年计算失败，通道缺省` —— **铁板流年整段静默缺失**（只在日志里留一行）。
   */
  while (n > 12) n -= 12;
  return { yueMing: ym, shiMing: sm, num: n };
}

/**
 * 五音命数
 *
 * 先天命数×年干查起五音表 → 五音 → 五音配数
 */
export function wuYinMing(xtm: number, yearGan: string, TB: TiebanTableData): WuyinMingResult {
  const yin = TB.wuYin[xtm][yearGan];
  return { yin, num: TB.wuYinNum[yin] };
}

/**
 * 日命数（日柱纳音五行×求测时干）
 */
export function riMing(dayNayinWx: string, ceHourGan: string, TB: TiebanTableData): number {
  return TB.riMing[dayNayinWx][ceHourGan];
}

/**
 * 时运数（求测时辰纳音五行）
 */
export function shiYun(ceHourNayinWx: string, TB: TiebanTableData): number {
  return TB.shiYun[ceHourNayinWx];
}

/**
 * 考刻
 *
 * 阳男阴女 和>6 初刻，≤6 正刻；阴男阳女 和>6 正刻，≤6 初刻
 */
export function kaoKe(sex: '男' | '女', yearGan: string, rm: number, sy: number): KaoKeResult {
  const he = rm + sy;
  const yangMingYinNv = (sex === '男' && tbIsYangGan(yearGan)) || (sex === '女' && !tbIsYangGan(yearGan));
  const chu = yangMingYinNv ? (he > 6) : (he <= 6);
  return { he, ke: chu ? '初刻' : '正刻' };
}

/**
 * 本命数
 *
 * 和≤6 → (五音×5+日+时运-1)×30+农历日；和>6 → (五音×5+日+时运-6)×30+农历日
 */
/**
 * **铁板本命数**（`(五音数×5 + 日命数 + 时运数 − 子) × 30 + 农历日`，书例 494）。
 *
 * B3934：原名 `benMingShu`，与大定流年口径 `liunian_formula.dadingLiunianBenMingShu` 同名不同义
 * （那套是 `sum(四柱错数) + 阴阳策[年支]`）⇒ 改名区分，避免被当成同义函数互改。
 */
export function tiebanBenMingShu(wy: number, rm: number, sy: number, lunarDay: number): number {
  const he = rm + sy;
  const sub = he > 6 ? 6 : 1;
  return (wy * 5 + rm + sy - sub) * 30 + lunarDay;
}

/**
 * 本命条文
 *
 * 辟卦（初/正刻表）→ 秘数表 → base+序数+项目数
 */
export function benMingTiaoWen(
  benShu: number,
  ke: '初刻' | '正刻',
  xtm: number,
  TB: TiebanTableData,
): BenMingTiaoWenResult {
  const guaTab = ke === '初刻' ? TB.chuKe : TB.zhengKe;
  const gua = guaTab[benShu];
  if (!gua) return { gua: null, error: '本命数' + benShu + '超出辟卦表范围(181~930)' };
  if (!TB.benMing) return { gua, error: '本命条文秘数表(表14-10)因PDF竖排乱序尚未转录，仅示辟卦；条文待补' };

  const sheet = TB.benMing[gua];
  const row = sheet.rows.find(r => (ke === '初刻' ? r.chu : r.zheng) === xtm);
  if (!row) return { gua, error: '秘数表(' + gua + ')中未找到先天命数' + xtm + '行' };

  const base = sheet.base + row.xu;
  const mk = (arr: (number | null)[] | undefined): ClauseItem[] =>
    (arr ?? []).filter(v => v != null).map(v => {
      const n = base + (v as number);
      const r = tbLookup(TB, n);
      return { num: n, text: r?.text ?? null, src: r?.src ?? null };
    });

  return {
    gua,
    base: sheet.base,
    xu: row.xu,
    xingge: mk(row.xingge),
    caiyun: mk(row.caiyun),
    qiancheng: mk(row.qiancheng),
    xiongdi: mk(row.xiongdi),
  };
}

/**
 * 后天命数
 *
 * 公式：(先天命数+本命数) % 8（余0作8）
 */
export function houTianMing(xtm: number, benShu: number): number {
  const r = (xtm + benShu) % 8;
  return r === 0 ? 8 : r;
}

/** 三合组映射 */
const SANHE: Record<string, number> = {
  寅: 0, 午: 0, 戌: 0,
  申: 1, 子: 1, 辰: 1,
  巳: 2, 酉: 2, 丑: 2,
  亥: 3, 卯: 3, 未: 3,
};

/**
 * 天四声
 *
 * 运限表[先天命数]（12行×{zhi:[8列],gan:[10声]}）
 * 列 = 年支三合组×2 + (男0/女1)；值k的行 → 年干列之声
 */
export function tianSiSheng(
  xtm: number,
  yearGan: string,
  yearZhi: string,
  sex: '男' | '女',
  TB: TiebanTableData,
): string[] | null {
  if (!TB.yunXian) return null;
  const rows = TB.yunXian[xtm];
  if (!rows || !Array.isArray(rows)) return null;

  const col = (SANHE[yearZhi] ?? 0) * 2 + (sex === '男' ? 0 : 1);
  const gi = TB_GAN.indexOf(yearGan);
  const seq: string[] = [];

  for (let k = 1; k <= 12; k++) {
    const row = rows.find(r => r.zhi[col] === k);
    if (!row) return null;
    seq.push(row.gan[gi]);
  }
  return seq;
}

/**
 * 流年批算
 *
 * 从1虚岁起n年
 */
export function flowYearsTB(
  yearGZ: string,
  sex: '男' | '女',
  xtm: number,
  benShu: number,
  ke: '初刻' | '正刻',
  n: number,
  TB: TiebanTableData,
): FlowYearsResult {
  const gIdx = TB_GAN.indexOf(yearGZ[0]);
  const zIdx = TB_ZHI.indexOf(yearGZ[1]);
  const htm = houTianMing(xtm, benShu);
  const tss = tianSiSheng(xtm, yearGZ[0], yearGZ[1], sex, TB);
  if (!tss) return { houTianMing: htm, tianSiSheng: null, years: [], error: '运限表缺先天命数' + xtm + '对应数据' };

  const out: FlowYearResult[] = [];
  for (let age = 1; age <= n; age++) {
    const gz = TB_GAN[(gIdx + age - 1) % 10] + TB_ZHI[(zIdx + age - 1) % 12];
    const sheng = tss[(age - 1) % 12];
    const biaoji = TB.lnBiaoJi?.[htm]?.[gz[1]] ?? null;
    const tabIdx = (ke === '初刻' ? 0 : 2) + (age % 2 === 1 ? 0 : 1);

    const zimu = TB.lnZiMu?.[tabIdx]?.[biaoji ?? '']?.[sheng] ?? null;
    let tiaowen: string | null = null, num: number | null = null, twSrc: string | null = null;

    if (zimu && TB.lnTiaoWen?.[age]?.[zimu]) {
      const [a, b] = TB.lnTiaoWen[age][zimu];
      num = a + b;
      const lk = tbLookup(TB, num);
      if (lk) { tiaowen = lk.text; twSrc = lk.src; }
    }
    out.push({ age, gz, sheng, biaoji, zimu, num, tiaowen, twSrc });
  }
  return { houTianMing: htm, tianSiSheng: tss, years: out };
}

/**
 * 流年条文校正
 *
 * 1~10/81~108岁：组号+2（>6减6）；其余：校正数+3（>20减20）
 */
export function jiaoZheng(
  age: number,
  zimu: string,
  TB: TiebanTableData,
): JiaoZhengResult | null {
  const small = (age >= 1 && age <= 10) || (age >= 81 && age <= 108);
  let target: string | null = null;

  if (small) {
    const g = TB.lnSmallGroup?.[zimu];
    if (g == null) return null;
    let ng = g + 2;
    if (ng > 6) ng -= 6;
    const seq = TB.lnSmallSeq?.[ng - 1];
    if (!seq) return null;
    target = seq[0];
  } else {
    const seq = (age % 2 === 1) ? TB.lnOddSeq : TB.lnEvenSeq;
    if (!seq) return null;
    const j = seq.indexOf(zimu) + 1;
    if (j <= 0) return null;
    let nj = j + 3;
    if (nj > 20) nj -= 20;
    target = seq[nj - 1];
  }

  const cell = TB.lnTiaoWen?.[age]?.[target];
  if (!cell) return null;
  const lk2 = tbLookup(TB, cell[0] + cell[1]);
  return { zimu: target, num: cell[0] + cell[1], text: lk2?.text ?? null, src: lk2?.src ?? null };
}

// ======================== 主入口 ========================

export interface TiebanOptions {
  lunarMonth?: string;
  lunarDay?: number;
  ceHour?: string;
  dayNayinWx?: string;
  ceNayinWx?: string;
  flowN?: number;
}

export interface Pillars {
  year: string;
  month: string;
  day: string;
  hour: string;
}

export interface TiebanResult {
  xianTianMing: XiantianMingResult;
  wuYin: WuyinMingResult;
  riMing: number;
  shiYun: number;
  kaoKe: KaoKeResult;
  benMingShu: number;
  benMing: BenMingTiaoWenResult;
  flow: FlowYearsResult;
}

/**
 * 铁板神数完整计算入口
 */
export function tieban(
  p: Pillars,
  sex: '男' | '女',
  opts: TiebanOptions,
  TB: TiebanTableData,
): TiebanResult {
  const ceGZ = opts.ceHour ?? p.hour;
  const xt = xianTianMing(opts.lunarMonth ?? '正月', p.hour[1], TB);
  const wy = wuYinMing(xt.num, p.year[0], TB);
  const rm = riMing(opts.dayNayinWx ?? '金', ceGZ[0], TB);
  const sy = shiYun(opts.ceNayinWx ?? '金', TB);
  const kk = kaoKe(sex, p.year[0], rm, sy);
  const bs = tiebanBenMingShu(wy.num, rm, sy, opts.lunarDay ?? 1);
  const bm = benMingTiaoWen(bs, kk.ke, xt.num, TB);
  const fy = flowYearsTB(p.year, sex, xt.num, bs, kk.ke, opts.flowN ?? 84, TB);

  return { xianTianMing: xt, wuYin: wy, riMing: rm, shiYun: sy, kaoKe: kk, benMingShu: bs, benMing: bm, flow: fy };
}
