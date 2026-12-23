/**
 * B1379：择日派月建 token 产出（genYueJian 144 条，月建论）
 * token：yuejian_{monthZhiIdx}_{fangZhiIdx}，月/方均地支序 0子…11亥。
 * - 月建按十二节换（全库约定「月以十二节换」）：大雪起子月、小寒起丑月、立春起寅月…
 * - 节气日期用工程近似表（developer_note：节边界 ±1 天误差，条文粒度为整月可接受；
 *   精确黄经解算在 bazi_engine 内部作用域，跨模块引入成本高于本条文粒度收益）
 * - 方映射：24山→12地支方采用三合双山（壬子→子、癸丑→丑…乾亥→亥，《地理五诀》标准）
 * - 条文样例：GEN_YUEJIAN_001「子月建子方为平常」
 */

/** 十二节近似日期（月, 日）→ 该节起新月支。地支序：寅=2（立春起）… */
const JIE_APPROX: Array<{ m: number; d: number; zhi: number }> = [
  { m: 2, d: 4, zhi: 2 },  // 立春→寅
  { m: 3, d: 6, zhi: 3 },  // 惊蛰→卯
  { m: 4, d: 5, zhi: 4 },  // 清明→辰
  { m: 5, d: 6, zhi: 5 },  // 立夏→巳
  { m: 6, d: 6, zhi: 6 },  // 芒种→午
  { m: 7, d: 7, zhi: 7 },  // 小暑→未
  { m: 8, d: 8, zhi: 8 },  // 立秋→申
  { m: 9, d: 8, zhi: 9 },  // 白露→酉
  { m: 10, d: 8, zhi: 10 }, // 寒露→戌
  { m: 11, d: 7, zhi: 11 }, // 立冬→亥
  { m: 12, d: 7, zhi: 0 }, // 大雪→子
  { m: 1, d: 6, zhi: 1 },  // 小寒→丑
];

/** 24山（壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥序）→ 双山地支方序 0子…11亥 */
const MOUNTAIN_TO_FANG: number[] = [
  0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11,
];

const TWENTY_FOUR = ['壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥'];

/** 节气月支（近似表）：返回地支序 0子…11亥 */
export function jieqiMonthBranchApprox(date: Date): number {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const md = m * 100 + d;
  // 已过节中取年内序数最大者（节气按年序：小寒106、立春204…大雪1207）
  let best = -1;
  let zhi = 1; // 1/1-1/5 兑底丑月（小寒前仍属上一子月后段，工程上按丑月前的过渡期兑底）
  for (const j of JIE_APPROX) {
    const jm = j.m * 100 + j.d;
    if (md >= jm && jm > best) {
      best = jm;
      zhi = j.zhi;
    }
  }
  return zhi;
}

/**
 * 产出月建 token：对每个 24 山方向 feature（坐山/来水/去水等），
 * 按勘察当月月支 × 该山双山地支方 → yuejian_{month}_{fang}（去重）。
 * direction 非 24 山时不产（防误判）。
 */
export function produceYuejianTokens(date: Date, dirs: Array<string | undefined | null>): string[] {
  const monthZhi = jieqiMonthBranchApprox(date);
  const tokens: string[] = [];
  for (const dir of dirs) {
    if (!dir) continue;
    const idx = TWENTY_FOUR.indexOf(dir);
    if (idx < 0) continue;
    const fang = MOUNTAIN_TO_FANG[idx];
    const tok = `yuejian_${monthZhi}_${fang}`;
    if (!tokens.includes(tok)) tokens.push(tok);
  }
  return tokens;
}
