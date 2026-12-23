/**
 * B1559 永久锁：幽灵收尾——全库 unconsumed=0 终局红线。
 *
 * 撤除裁定：QNHJ_003（青囊海角经·体用并行）/ QWZJ_016（青乌葬经·风水总诀）/
 * XSJ_003（消砂地粒诀要·相地次第）三条均为 always+scoreDelta 0 的「总诀型」伪 rule
 * ——永不产生有效评分且制造「已接通」假象，违反红线 2（规则必须真实可计算）。
 * 撤除 = 删 rule 保留条文（C 档纪律）。
 *
 * 至此（B1546-B1559 十一波撤除）全库 FengshuiPassage.rule 中 unconsumed=0：
 * 每一条在册 rule 都有真实引擎产出链（registry 可达或端到端命中）。
 * 台账：docs/问题发现台账.md 一百一十五。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed } from '../../src/engine/fengshui/passages/coverage_audit';

const REMOVED = [
  { file: 'qingnang_haijiao', id: 'QNHJ_003', text: '峦头与理气并行而不悖' },
  { file: 'qingwu_zangjing', id: 'QWZJ_016', text: '内气萌生，外气成形' },
  { file: 'xiaosha_dili_jueyao', id: 'XSJ_003', text: '登山寻水口' },
];

describe('B1559 幽灵收尾波十二（总诀型伪 rule 3 条撤除 + 全库清零）', () => {
  it('撤除条目：条文保留、rule 已删、文本未缩水', () => {
    for (const r of REMOVED) {
      const p = getAllPassages().find((x) => x.id === r.id);
      expect(p, `${r.id} 存在`).toBeTruthy();
      expect(p!.text.includes(r.text.slice(0, 4)), `${r.id} 文本保留`).toBe(true);
      expect(p!.rule, `${r.id} rule 已删`).toBeUndefined();
      expect(p!.sourceVerification).toBe('verified_original');
    }
  });

  it('终局红线：全库 unconsumed=0（每条在册 rule 均有真实产出链）', () => {
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id)).toEqual([]);
  });
});
