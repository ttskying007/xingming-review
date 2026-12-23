/**
 * B2615 永久锁：以穴辨之第三佐证（《人子须知》L476「又须以穴辨之。假龙必无穴，真龙必有穴」）
 *
 * 口径：verdictDragonAuthenticity 第 3 参 xue {candidateCount, topScore}：
 *   candidateCount=0 → 决定性假门（xuePenalty 0.4，假龙必无穴）；
 *   有穴 topScore≥60 → 真佐证（置信 +0.05 上修，真龙必有穴）；
 *   有穴低分 → 记位不裁断。接线：index.ts bestPoints 汇总 → extended_analysis 第 11 参。
 */
import { describe, it, expect } from 'vitest';
import { verdictDragonAuthenticity } from '../../src/engine/fengshui/yin/dragon_classify';

describe('B2615 以穴辨之佐证', () => {
  it('① 假龙必无穴：conf0.85 高置信入首 + candidateCount=0 → 假（决定性）', () => {
    const v = verdictDragonAuthenticity(
      { type: '直龙入首', confidence: 0.85 },
      null,
      { candidateCount: 0, topScore: 0 },
    );
    expect(v.verdict).toBe('假');
    expect(v.tertiary?.candidateCount).toBe(0);
    expect(v.evidence).toContain('假龙必无穴');
    expect(v.confidence).toBeLessThanOrEqual(0.45); // 0.85-0.4
  });

  it('② 真龙必有穴：conf0.65 中段 + 有高分穴 → 上修为真', () => {
    const v = verdictDragonAuthenticity(
      { type: '直龙入首', confidence: 0.65 },
      { exitAngleDeg: 5, yingSong: { song: '双侧', ying: true } },
      { candidateCount: 3, topScore: 72 },
    );
    expect(v.verdict).toBe('真');
    expect(v.evidence).toContain('真龙必有穴');
    expect(v.confidence).toBeCloseTo(0.7, 2); // 0.65+0.05
  });

  it('③ 有穴低分：不触发真门（score<60 不上修，原裁断保留）', () => {
    const low = verdictDragonAuthenticity(
      { type: '直龙入首', confidence: 0.5 },
      null,
      { candidateCount: 2, topScore: 45 },
    );
    expect(low.verdict).toBe('存疑');
    expect(low.confidence).toBeCloseTo(0.5, 2);
    expect(low.evidence).toContain('分数平平');
  });

  it('④ 无穴数据：tertiary=null 向后兼容（B2607 行为不变）', () => {
    const v = verdictDragonAuthenticity({ type: '直龙入首', confidence: 0.85 }, null, null);
    expect(v.tertiary).toBeNull();
    expect(v.verdict).toBe('真');
  });

  it('⑤ 接线锚：index.ts bestPoints 汇总 + extended_analysis xueAuth 透传', () => {
    const fs = require('fs');
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(idx).toContain('B2615 以穴辨之：合格穴候选数+最优分');
    const ext = fs.readFileSync('src/engine/fengshui/yin/extended_analysis.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(ext).toContain('xueAuth?: { candidateCount: number; topScore: number } | null,');
  });
});
