/**
 * B2580 锁：铁板天四声·字母流年序列 UI 出口（差集扫描第 15 轮·神数族收尾）
 *
 * 差集发现：TiebanResult.flowTiansisheng（B214 交付包天四声·字母·条文流年序列，
 * computeTiebanFlowYears 引擎真实填充，FlowYearsResult.houTianMing/tianSiSheng/years
 * [age/gz/sheng/biaoji/zimu/num/tiaowen/twSrc]）全仓 UI 零消费——真缺口。
 * yearlyClauses（B214 年条文主序列）已走 unifiedYearly+事件窗（非本缺口）。
 *
 * 修复：NumerologyPanel 铁板卡条文分组后补「天四声·字母流年序列」details 折叠块：
 * 岁/干支/声/字母/数/条文 单行列表 + 后天命数/天四声汇总行。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2580 铁板天四声出口锁', () => {
  it('NumerologyPanel 天四声折叠块出口', () => {
    const src = read('src/components/panels/NumerologyPanel.tsx');
    expect(src).toContain('B2580');
    expect(src).toContain('flowTiansisheng?.years');
    expect(src).toContain('天四声·字母流年序列');
    expect(src).toContain('fy.tiaowen');
    expect(src).toContain('houTianMing');
  });

  it('引擎字段存续不回退（FlowYearsResult/FlowYearResult）', () => {
    const src = read('src/engine/dading/dading_tieban.ts');
    expect(src).toContain('houTianMing: number');
    expect(src).toContain('tianSiSheng: string[] | null');
    expect(src).toContain('tiaowen: string | null');
    const t = read('src/engine/tieban/tieban_engine.ts');
    expect(t).toContain('flowTiansisheng?:');
  });
});
