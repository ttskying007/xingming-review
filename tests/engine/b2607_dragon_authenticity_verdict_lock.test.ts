/**
 * B2607 永久锁：龙真伪联合裁断（人子须知 L476「只入首近穴数节内察之」实装）
 *
 * 语证：假龙误人甚多……故今辨龙真伪要诀，只入首近穴数节内察之。
 *   远龙虽寻常，入穴数节合格者决为真；远龙虽美，入穴数节内不吉者决为假。
 * 实现：verdictDragonAuthenticity(rushou, curtain) 纯函数——
 *   主判据=入首五格 confidence；佐证=B2606 开帐双门控（exitAngleDeg≥20°/迎送欠备）；
 *   三态：真/存疑/假（conf<0.4 或 penalty≥0.35 且 conf<0.75 → 假；conf≥0.6 且 penalty<0.2 → 真）。
 * 接线：runYinExtendedAnalysis 第 10 参 curtain（index.ts curtainMain 透传）→
 *   YinExtendedAnalysis.dragonAuthenticity 供面板/PDF 消费。
 */
import { describe, it, expect } from 'vitest';
import { verdictDragonAuthenticity } from '../../src/engine/fengshui/yin/dragon_classify';

describe('B2607 龙真伪联合裁断', () => {
  it('① 真裁断：直龙入首 conf0.85 + 中出双侧送有迎 → 真', () => {
    const v = verdictDragonAuthenticity(
      { type: '直龙入首', confidence: 0.85 },
      { exitAngleDeg: 8.2, yingSong: { song: '双侧', ying: true } },
    );
    expect(v.verdict).toBe('真');
    expect(v.confidence).toBeCloseTo(0.85, 2);
    expect(v.secondary?.penalty).toBe(0);
    expect(v.evidence).toContain('开帐佐证无反证');
    expect(v.evidence).toContain('只入首近穴数节内察之');
  });

  it('② 假裁断（佐证双扣）：横龙 conf0.7 + 偏出30°+迎送欠备 → penalty0.35 → 假', () => {
    const v = verdictDragonAuthenticity(
      { type: '横龙入首', confidence: 0.7 },
      { exitAngleDeg: 30.5, yingSong: { song: '无', ying: false } },
    );
    expect(v.verdict).toBe('假');
    expect(v.secondary?.penalty).toBeCloseTo(0.35, 2);
    expect(v.evidence).toContain('脉不穿心');
    expect(v.evidence).toContain('迎送欠备');
  });

  it('③ 假裁断（主判据不足）：潜龙 conf0.3 无开帐 → 假（远龙虽美入穴不吉决为假）', () => {
    const v = verdictDragonAuthenticity({ type: '潜龙入首', confidence: 0.3 }, null);
    expect(v.verdict).toBe('假');
    expect(v.secondary).toBeNull();
    expect(v.evidence).toContain('无开帐佐证数据');
  });

  it('④ 存疑裁断：conf0.5 中段或佐证冲突 → 存疑', () => {
    const mid = verdictDragonAuthenticity({ type: '直龙入首', confidence: 0.55 }, null);
    expect(mid.verdict).toBe('存疑');
    const conflict = verdictDragonAuthenticity(
      { type: '直龙入首', confidence: 0.85 },
      { exitAngleDeg: 25, yingSong: { song: '双侧', ying: true } },
    );
    // penalty=0.2 → adj0.65；trueGate 需 penalty<0.2 → 存疑
    expect(conflict.verdict).toBe('存疑');
    expect(conflict.confidence).toBeCloseTo(0.65, 2);
  });

  it('⑤ 接线锚：runYinExtendedAnalysis curtain+xueAuth 参 + dragonAuthenticity 字段 + index 透传', () => {
    const fs = require('fs');
    const ext = fs.readFileSync('src/engine/fengshui/yin/extended_analysis.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(ext).toContain('curtain?: import(\'../types.ts\').CurtainSpreadInfo | null,');
    // B2615：新增第 11 参 xueAuth（以穴辨之）
    expect(ext).toContain('verdictDragonAuthenticity(dragonClassification.rushou, curtain ?? null, xueAuth ?? null)');
    expect(ext).toContain('dragonAuthenticity,');
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(idx).toContain('slope, flowAcc, curtainMain,');
    expect(idx).toContain('{ candidateCount: bestPoints.length, topScore: bestPoints[0]?.score ?? 0 },');
  });
});
