/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数算法过程 calcSteps 展示层
 *
 * 非侵入式设计：从现有引擎返回值反推推导步骤，不修改引擎代码。
 * 每个 buildXxxSteps 函数接收对应引擎的结果对象，输出 CalcStep[]。
 *
 * 覆盖：
 * - 大定数主流程 (calcDading)
 * - 流年全周期 (xianTianYuanShu / zhongTian / houTian / liuNian)
 * - 邵子神数 (xianTian / tianMing / diMing / renMing / houTian)
 * - 铁板神数 (xianTianMing / wuYinMing / kaoKe / benMingShu / houTianMing)
 */

// ── 通用类型 ──────────────────────────────────────────────

/** 单步推导记录 */
export interface CalcStep {
  /** 步骤序号（从 1 起） */
  step: number;
  /** 步骤标题 */
  label: string;
  /** 公式描述（中文可读） */
  formula: string;
  /** 输入值（键值对） */
  input: Record<string, string | number>;
  /** 中间值（可选） */
  intermediate?: Record<string, string | number>;
  /** 输出值 */
  output: string | number;
}

// ── 大定数主流程 ──────────────────────────────────────────

interface CalcDadingLike {
  items: { gz: string; n: number; gua: string; gong: string; zheng: number; nayin: string }[];
  base: number;
  baseName: string;
  total: number;
  digits: [number, number, number, number];
  guas: { seat: string; digit: number; gua: string | null; digitName: string }[];
  lacks: { name: string; desc: string }[];
}

export function buildCalcDadingSteps(r: CalcDadingLike): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  // 步骤1: 四柱取数
  for (const it of r.items) {
    n++;
    const seat = ['年', '月', '日', '时'][r.items.indexOf(it)];
    steps.push({
      step: n,
      label: `${seat}柱 ${it.gz} 大定数`,
      formula: `正数${it.zheng} × (宫策数+1) = ${it.n}`,
      input: { 干支: it.gz, 卦: it.gua, 宫: it.gong, 正数: it.zheng, 纳音: it.nayin },
      output: it.n,
    });
  }

  // 步骤2: 错综基数
  n++;
  const sum = r.items.reduce((s, it) => s + it.n, 0);
  steps.push({
    step: n,
    label: `${r.baseName}基数`,
    formula: `四柱大定数之和${sum} + ${r.baseName}${r.base} = ${r.total}`,
    input: { 四柱之和: sum, 基数类型: r.baseName, 基数值: r.base },
    intermediate: { 各项明细: r.items.map(it => `${it.gz}=${it.n}`).join(' + ') },
    output: r.total,
  });

  // 步骤3: 数位拆解
  n++;
  steps.push({
    step: n,
    label: '元会运世四位拆解',
    formula: `${r.total} → 千${r.digits[0]} 百${r.digits[1]} 十${r.digits[2]} 个${r.digits[3]}`,
    input: { 总数: r.total },
    intermediate: {
      元: `${r.digits[0]} → ${r.guas[0].gua ?? '空'}`,
      会: `${r.digits[1]} → ${r.guas[1].gua ?? '空'}`,
      运: `${r.digits[2]} → ${r.guas[2].gua ?? '空'}`,
      世: `${r.digits[3]} → ${r.guas[3].gua ?? '空'}`,
    },
    output: r.guas.map(g => `${g.seat}=${g.gua ?? '空'}`).join('，'),
  });

  // 步骤4: 空缺格局
  if (r.lacks.length > 0) {
    n++;
    steps.push({
      step: n,
      label: '空缺格局',
      formula: r.lacks.map(l => l.name).join('、'),
      input: { 四位: r.digits.join('') },
      output: r.lacks.map(l => `${l.name}：${l.desc}`).join('；'),
    });
  }

  return steps;
}

// ── 流年全周期 ──────────────────────────────────────────

interface YuanShuLike {
  detail: { gz: string; dading: number; gua: string }[];
  sum: number;
  extra: number;
  extraName: string;
  total: number;
}

interface ZhongTianLike {
  detail: { gz: string; nayin: string; num: number }[];
  add: number;
  value: number;
}

interface HouTianLike {
  detail: { gz: string; nayin: string; num: number }[];
  add: number;
  value: number;
}

export function buildYuanShuSteps(r: YuanShuLike): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  for (const d of r.detail) {
    n++;
    const seat = ['年', '月', '日', '时'][r.detail.indexOf(d)];
    steps.push({
      step: n,
      label: `${seat}柱大定数`,
      formula: `${d.gz} → ${d.dading}（卦${d.gua}）`,
      input: { 干支: d.gz },
      output: d.dading,
    });
  }

  n++;
  steps.push({
    step: n,
    label: '先天元数',
    formula: `四柱之和${r.sum} + ${r.extraName || '无附加'} = ${r.total}`,
    input: { sum: r.sum, extra: r.extra },
    intermediate: { extraName: r.extraName },
    output: r.total,
  });

  return steps;
}

export function buildZhongTianSteps(yuanTotal: number, r: ZhongTianLike): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  for (const d of r.detail) {
    n++;
    steps.push({
      step: n,
      label: `${d.gz} 纳音生数`,
      formula: `${d.nayin} → 生数${d.num}`,
      input: { 干支: d.gz, 纳音: d.nayin },
      output: d.num,
    });
  }

  n++;
  steps.push({
    step: n,
    label: '中天会数',
    formula: `先天元数${yuanTotal} + Σ纳音生数${r.add} = ${r.value}`,
    input: { 先天元数: yuanTotal, 生数之和: r.add },
    intermediate: { 明细: r.detail.map(d => `${d.nayin}=${d.num}`).join(' + ') },
    output: r.value,
  });

  return steps;
}

export function buildHouTianSteps(zhongTotal: number, r: HouTianLike): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  for (const d of r.detail) {
    n++;
    steps.push({
      step: n,
      label: `${d.gz} 纳音成数`,
      formula: `${d.nayin} → 成数${d.num}`,
      input: { 干支: d.gz, 纳音: d.nayin },
      output: d.num,
    });
  }

  n++;
  steps.push({
    step: n,
    label: '后天运数',
    formula: `中天会数${zhongTotal} + Σ纳音成数${r.add} = ${r.value}`,
    input: { 中天会数: zhongTotal, 成数之和: r.add },
    intermediate: { 明细: r.detail.map(d => `${d.nayin}=${d.num}`).join(' + ') },
    output: r.value,
  });

  return steps;
}

// ── 邵子神数 ──────────────────────────────────────────

interface XiantianSZ {
  tian: number; di: number; ty: number; dy: number;
  tianGua: string; diGua: string; up: string; dn: string; gua: string;
}

export function buildShaoziXiantianSteps(r: XiantianSZ): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  n++; steps.push({
    step: n, label: '天数累加',
    formula: '四柱天干(奇数归天)+地支奇数值 → 天数',
    input: {},
    output: r.tian,
  });

  n++; steps.push({
    step: n, label: '地数累加',
    formula: '四柱天干(偶数归地)+地支偶数值 → 地数',
    input: {},
    output: r.di,
  });

  n++; steps.push({
    step: n, label: '天数余数',
    formula: `天数${r.tian} → 余数${r.ty} → ${r.tianGua}`,
    input: { 天数: r.tian },
    output: `${r.ty} → ${r.tianGua}`,
  });

  n++; steps.push({
    step: n, label: '地数余数',
    formula: `地数${r.di} → 余数${r.dy} → ${r.diGua}`,
    input: { 地数: r.di },
    output: `${r.dy} → ${r.diGua}`,
  });

  n++; steps.push({
    step: n, label: '先天命卦',
    formula: `上卦${r.up}·下卦${r.dn} → ${r.gua}`,
    input: { 天卦: r.tianGua, 地卦: r.diGua },
    intermediate: { 上卦: r.up, 下卦: r.dn },
    output: r.gua,
  });

  return steps;
}

interface HoutianSZ {
  tR: number; dR: number; tGua: string; dGua: string;
  up: string; dn: string; gua: string; dong: number; bian: string;
}

export function buildShaoziHoutianSteps(r: HoutianSZ): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  n++; steps.push({
    step: n, label: '后天天数',
    formula: `先天天数+天命数 → 连山余数${r.tR} → ${r.tGua}`,
    input: { 余数: r.tR },
    output: r.tGua,
  });

  n++; steps.push({
    step: n, label: '后天地数',
    formula: `先天地数+地命数 → 连山余数${r.dR} → ${r.dGua}`,
    input: { 余数: r.dR },
    output: r.dGua,
  });

  n++; steps.push({
    step: n, label: '后天命卦',
    formula: `上${r.up}·下${r.dn} → ${r.gua}，${r.dong}爻动 → ${r.bian}`,
    input: { 上卦: r.up, 下卦: r.dn },
    intermediate: { 本卦: r.gua, 动爻: r.dong },
    output: `${r.gua} → ${r.bian}`,
  });

  return steps;
}

// ── 铁板神数 ──────────────────────────────────────────

interface XiantianMingTB { yueMing: number; shiMing: number; num: number; }
interface WuyinMingTB { yin: string; num: number; }
interface KaoKeTB { he: number; ke: string; }

export function buildTiebanSteps(
  xt: XiantianMingTB,
  wy: WuyinMingTB,
  rm: number,
  sy: number,
  kk: KaoKeTB,
  benShu: number,
  htm: number,
): CalcStep[] {
  const steps: CalcStep[] = [];
  let n = 0;

  n++; steps.push({
    step: n, label: '先天命数',
    formula: `月命数${xt.yueMing} + 3 - 时命数${xt.shiMing} = ${xt.num}`,
    input: { 月命数: xt.yueMing, 时命数: xt.shiMing },
    intermediate: { '月+3-时': xt.yueMing + 3 - xt.shiMing },
    output: xt.num,
  });

  n++; steps.push({
    step: n, label: '五音命数',
    formula: `先天命数${xt.num}查五音表 → ${wy.yin}(${wy.num})`,
    input: { 先天命数: xt.num },
    output: `${wy.yin} = ${wy.num}`,
  });

  n++; steps.push({
    step: n, label: '日命数',
    formula: '日柱纳音五行×求测时干查表',
    input: {},
    output: rm,
  });

  n++; steps.push({
    step: n, label: '时运数',
    formula: '求测时辰纳音五行查表',
    input: {},
    output: sy,
  });

  n++; steps.push({
    step: n, label: '考刻',
    formula: `日命${rm} + 时运${sy} = ${kk.he}，判定 → ${kk.ke}`,
    input: { 日命数: rm, 时运数: sy, 和: kk.he },
    output: kk.ke,
  });

  n++; steps.push({
    step: n, label: '本命数',
    formula: `(五音${wy.num}×5 + 日${rm} + 时${sy} - sub) × 30 + 农历日 = ${benShu}`,
    input: { 五音数: wy.num, 日命数: rm, 时运数: sy },
    output: benShu,
  });

  n++; steps.push({
    step: n, label: '后天命数',
    formula: `(先天命数${xt.num} + 本命数${benShu}) % 8 = ${htm}`,
    input: { 先天命数: xt.num, 本命数: benShu },
    intermediate: { 和: xt.num + benShu, 余: (xt.num + benShu) % 8 },
    output: htm,
  });

  return steps;
}
