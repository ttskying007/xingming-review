/**
 * B4476 —— **五系一致性恒为 `conflict`**：八字域分把"十神权重(0–18)"当成了"0–100 分"
 *
 * 现场（2026-11-16，4 个生辰 × 5 域）：
 * ```
 * 19/20 域 = conflict（95%），overallAgreement 0.62–0.66
 * 八字域分恒 10–23（tenGodScores 实测 {比肩5,劫财10,食神8,伤官4,偏财12,正财16,七杀3,正官0,偏印10,正印0}）
 * 紫微 40–94 ｜ 七政 36–88 ｜ 铁板 33–100 ｜ 邵子 29–76
 * ```
 * `computeFiveSystemAgreement` 用**原始分极差**判一致性（15/30/50 三档），而八字分被压在 0–23
 * ⇒ `maxDev > 50` 几乎必然 ⇒ "严重分歧"变成**恒定结论**，五系论证退化成一句模板话（用户："论证不够"）。
 *
 * 处置：八字域分改为**本命内部相对强度** `100 × 本域十神权重 / 本命最大十神权重`（定义清晰、不引入新权重），
 * 并在 `domains[*].bazi.scoreBasis` 写明口径（读者可核对"这一分是怎么来的"）。
 *
 * 实测效果（4 个生辰）：**conflict 19/20 → 8/20（95% → 40%）**，overallAgreement 0.62–0.66 → **0.69–0.78**，
 * 并且出现了 `moderate`（六亲）与 `strong`（健康）——一致性终于能区分"同向/不同向"。
 *
 * 判据：①归一公式（含 max 权重取全十神）；②`不现`(权重 0) 仍走最低档、不越界；
 * ③**反证**：源码不许再用"权重直接当年分"（`tenGodScores[s] ?? 50` 直接平均）；
 * ④端到端：2 个生辰里 conflict 占比 ≤ 60% 且至少 1 个非 conflict；⑤`scoreBasis` 字段存在。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';

const SRC = fs.readFileSync('src/engine/cross_system_integration.ts', 'utf8');

describe('B4476 八字域分归一（十神权重 → 相对强度 0-100）', () => {
  it('① 归一公式：100 × 本域均值权重 / 全盘最大权重', () => {
    // 源码结构断言（该函数未导出，用结构 + 端到端共同锁）
    expect(SRC).toContain('十神相对强度(0-100)');
    expect(SRC).toContain('const maxWeight = allWeights.length ? Math.max(...allWeights) : 0;');
    expect(SRC).toContain('score = Math.round((100 * avgW) / maxWeight);');
  });

  it('② 不现（权重 0）仍是最低档且不越界', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<{ domain: string; bazi?: { score: number; verdict: string } }> };
    };
    for (const d of rep.crossSystemReport!.domains!) {
      expect(d.bazi!.score).toBeGreaterThanOrEqual(10);
      expect(d.bazi!.score).toBeLessThanOrEqual(100);
    }
  }, 120000);

  it('③ 反证：源码不许再"权重直接当年分"', () => {
    expect(SRC).not.toContain('tenGodScores[s] ?? 50');
    expect(SRC).not.toContain('score = Math.round(relevantScores.reduce');
  });

  it('④ 端到端：conflict 不再恒定（2 个生辰 ≤60%，且至少 1 个非 conflict）', () => {
    const births = ['1990-05-12T10:30:00', '1978-11-25T06:40:00'];
    let total = 0;
    let conflict = 0;
    let nonConflict = 0;
    for (const b of births) {
      const rep = compileFullReport(b, 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
        crossSystemReport?: { overallAgreement?: number; domains?: Array<{ agreement?: string }> };
      };
      const cv = rep.crossSystemReport!;
      for (const d of cv.domains!) {
        total += 1;
        if (d.agreement === 'conflict') conflict += 1; else nonConflict += 1;
      }
      expect(cv.overallAgreement!).toBeGreaterThanOrEqual(0.6);
    }
    expect(total).toBe(10);
    expect(conflict / total).toBeLessThanOrEqual(0.6);   // 修前 19/20 = 0.95
    expect(nonConflict).toBeGreaterThanOrEqual(1);
  }, 180000);

  it('⑤ scoreBasis 随域透出（读者可核对可比性）', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      crossSystemReport?: { domains?: Array<{ bazi?: { scoreBasis?: string } }> };
    };
    for (const d of rep.crossSystemReport!.domains!) {
      expect(d.bazi!.scoreBasis).toBe('十神相对强度(0-100)');
    }
  }, 120000);
});
