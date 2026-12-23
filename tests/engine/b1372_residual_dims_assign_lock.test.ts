/**
 * B1372 永久锁：全源残留未消费条目 dimension 归维修正 + 3 条 always 总纲诚实登记。
 * 【演化 2026-10-08 B1540】SLJ_014/030/041 三条已由 B1532 判定幽灵撤除（registry 无 token/引擎不可达，
 *   锁 b1532 含 19 幽灵不回潮断言），自 plan 移除，34→31 条；详见台账八十八/九十六。
 *   B1546 演化：ZS_047（宾主→sand）幽灵 token host_guest_confused 引擎零产出，rule 随
 *   b1546 幽灵撤除波一撤除（删 rule 保留条文），自 plan 移除 31→30 条。
 *
 * 审计基线（B1371 后）：全源 ruleUnconsumed=37，三组裁定：
 * A 组（22 条，yin+overall→token 主语义维度，B1367 DLZZ_005 先例）：
 *   葬书 7（ZS_004 气感→xue/ZS_015 势形→dragon/ZS_036 地形→dragon/ZS_042 气场→xue/
 *   ZS_043 龙虎水→sand/ZS_047 宾主→sand/ZS_051 山水→sand）；
 *   撼龙经 HLJ_049（dragon≥70 龙格评级→dragon）；地理五诀 8（031 穴格评级→xue/
 *   032 五行齐→xue/033 砂飞→sand/041 气脉→dragon/042 罗城→sand/043 剑脊→dragon/
 *   063+069 平洋水→water）；都天宝照经 4（001 龙格→dragon/003+025+030 穴场→xue）；
 *   水龙经 SLJ_014（龙水相依→dragon）；平洋龙法 PYL_019（平洋→dragon）。
 * C 组（12 条，yang 非 overall→overall，B1371 先例）：FXF_025/SLJ_030+041/
 *   PYL_012+014+015/SX_027+028+030/HZJ_004/YZZJ_004+005。
 * B 组（3 条 always 总纲，诚实不修）：消砂经 XSJ_003/青乌葬经 QWZJ_016/青囊海角经
 *   QNHJ_003——condition type='always' 无维度语义，改维即变成每次评估无条件加减分
 *   （通胀），按红线登记为总纲性条文不参与评分归维。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const plan: Array<[string, string]> = [
  ['ZS_004', 'xue'], ['ZS_015', 'dragon'], ['ZS_036', 'dragon'], ['ZS_042', 'xue'],
  ['ZS_043', 'sand'], ['ZS_051', 'sand'], ['HLJ_049', 'dragon'],
  ['DLWJ_031', 'xue'], ['DLWJ_032', 'xue'], ['DLWJ_033', 'sand'], ['DLWJ_041', 'dragon'],
  ['DLWJ_042', 'sand'], ['DLWJ_043', 'dragon'], ['DLWJ_063', 'water'], ['DLWJ_069', 'water'],
  ['DTBZ_001', 'dragon'], ['DTBZ_003', 'xue'], ['DTBZ_025', 'xue'], ['DTBZ_030', 'xue'],
  ['PYL_019', 'dragon'],
  ['FXF_025', 'overall'],
  ['PYL_012', 'overall'], ['PYL_014', 'overall'], ['PYL_015', 'overall'],
  ['SX_027', 'overall'], ['SX_028', 'overall'], ['SX_030', 'overall'],
  ['HZJ_004', 'overall'], ['YZZJ_004', 'overall'], ['YZZJ_005', 'overall'],
];
const alwaysTotal = ['XSJ_003', 'QWZJ_016', 'QNHJ_003'];
// B1562/B1559 演化：3 条 always 总纲属「总诀型」伪 rule（always+scoreDelta0+高 confidence，
// 违反红线 2 制造已接通假象），已于 B1559 全部撤除（删 rule 留条文），全库 unconsumed=0 终局。

describe('B1372 全源残留归维 + 3 条 always 诚实登记', () => {
  it('锁1：30 条逐条 dimension 快照且被真实消费', () => {
    const byId = new Map(getAllPassages().map((p) => [p.id, p]));
    for (const [id, dim] of plan) {
      const p = byId.get(id);
      expect(p, `缺条文 ${id}`).toBeDefined();
      expect((p!.rule as any).dimension, `${id} 维度快照`).toBe(dim);
      expect(isRuleConsumed(p!), `${id} 应被场景消费`).toBe(true);
      expect(Math.abs((p!.rule as any).effect.scoreDelta)).toBeLessThanOrEqual(10);
    }
  });

  it('锁2：全源 ruleUnconsumed=0 终局（B1559 总诀型伪 rule 撤除后基线）', () => {
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]);
    const rep = runCoverageAudit();
    const sum = rep.bySources.reduce((a, s) => a + s.ruleUnconsumed, 0);
    expect(sum).toBe(0);
  });

  it('锁3（B1559 演化登记）：原 3 条 always 总纲已撤 rule 留条文，不得复活', () => {
    const byId = new Map(getAllPassages().map((p) => [p.id, p]));
    for (const id of alwaysTotal) {
      const p = byId.get(id);
      expect(p, `条文 ${id} 应保留（删 rule 留条文口径）`).toBeDefined();
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });
});
