/**
 * B1545 永久锁：覆盖第八十一波——GEN 生成条文库全量 Δ/confidence 红线钳位收官。
 *
 * 规模：69 个 generated/*.ts，withRule=5484→5382（B1666 同步：B1556 撤 GEN_CHOUYAO 48 条 +
 * B1557 撤 GEN_LINGZHENG 54 条真幽灵 rule，删 rule 保留条文），钳中 5566 处（首轮 4608 + 数字前缀修正补扫 958），
 * over=0 全清。红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75。
 * 教训（台账一〇一）：状态机前缀正则 `[A-Z]+` 不匹配含数字前缀（GEN_DIZHI16/GEN_DRAGON72 等），
 * 须 `[A-Z0-9]+`；钳位后必须运行时 over 复扫。
 *
 * 交叉验证锚点：GEN_YZGEJU_104（4/0.75）、GEN_DOORROAD_001（4）、GEN_XINGJU_001（4）。
 * 锁演化：b1370（8/9→4）、b1371（7→4）、b1375（有效值 4→3）、b1541（7→4）已同步。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1545 覆盖第八十一波（GEN 全量钳位收官）', () => {
  it('GEN 全前缀红线：5382 条 rule |Δ|≤4 且 c≤0.75，over=0（B1666 同步幽灵撤除 102 条）', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('GEN_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(5382);
  });

  it('数字前缀条目已钳中（GEN_DIZHI16_013 / GEN_DRAGON72_002 交叉）', () => {
    const d = getAllPassages().find((x) => x.id === 'GEN_DIZHI16_013')!;
    expect(d.rule!.effect.scoreDelta).toBe(4);
    expect(d.rule!.effect.confidence).toBe(0.75);
    const r = getAllPassages().find((x) => x.id === 'GEN_DRAGON72_002')!;
    expect(r.rule!.effect.scoreDelta).toBe(4);
    expect(r.rule!.effect.confidence).toBe(0.75);
  });

  it('交叉锚点：GEN_YZGEJU_104 = 4/0.75', () => {
    const p = getAllPassages().find((x) => x.id === 'GEN_YZGEJU_104')!;
    expect(p.rule!.effect.scoreDelta).toBe(4);
    expect(p.rule!.effect.confidence).toBe(0.75);
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
