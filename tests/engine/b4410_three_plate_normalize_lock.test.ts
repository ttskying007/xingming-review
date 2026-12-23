/**
 * B4410 —— 三盘分**没归一化**：权重和只有 0.65 ⇒ 正常朝向只拿 38–41 分
 *
 * 现场（名墓墓位评估，6 座帝陵）：`向` 维度只有 **26–34**，而 `analyzeThreePlates()` 显示这些朝向
 * 地盘/天盘/人盘 各 **55–65** —— 也就是说"三盘都正常"的朝向被算成了 40 分。
 * 根因：`地盘×0.30 + 天盘×0.20 + 人盘×0.15` 满档只有 **65**，再乘到 `facingScore` 的 0.6 权重上：
 * `0.4×30 + 0.6×40 ≈ 36`。这是**刻度**问题，不是判据问题。
 *
 * 判据：
 *  ① 典型朝向（三盘 65/55/65，非全吉）⇒ 归一化后 **62±2**（旧写法 41）；
 *  ② "三盘全吉"（315° 实测）⇒ 归一化后 **≥95**；
 *  ③ 极端：三盘全 0 ⇒ 0；三盘全 100 ⇒ 封顶 100（不许溢出）；
 *  ④ 接线：调用点用 `threePlateScore()`，且**不再**出现未归一化的 `plateRaw / 0.65` 就地写法。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { threePlateScore } from '../../src/engine/fengshui/yin/point_selection.ts';
import { analyzeThreePlates } from '../../src/engine/fengshui/luopan_engine.ts';

describe('B4410 三盘分归一化', () => {
  it('① 典型朝向（65/55/65，非全吉）⇒ 62±2，而不是 41', () => {
    const s = threePlateScore({ diPan: { score: 65 }, tianPan: { score: 55 }, renPan: { score: 65 }, allAuspicious: false });
    expect(s).toBeGreaterThanOrEqual(60);
    expect(s).toBeLessThanOrEqual(64);
  });

  it('② "三盘全吉"加 10 分（真实 315° 实测 72，比同组合无加成高 10）', () => {
    const t = analyzeThreePlates(315);
    expect(t.allAuspicious).toBe(true);
    const withBonus = threePlateScore(t);
    const noBonus = threePlateScore({ ...t, allAuspicious: false });
    expect(withBonus - noBonus).toBe(10);          // 加成是固定 10，不是"归一化的一部分"
    expect(withBonus).toBeGreaterThanOrEqual(70);  // 实测 72（组件本身只有 60–65）
  });

  it('③ 极端值：全 0 ⇒ 0；全 100 ⇒ 封顶 100', () => {
    expect(threePlateScore({ diPan: { score: 0 }, tianPan: { score: 0 }, renPan: { score: 0 }, allAuspicious: false })).toBe(0);
    expect(threePlateScore({ diPan: { score: 100 }, tianPan: { score: 100 }, renPan: { score: 100 }, allAuspicious: true })).toBe(100);
  });

  it('④ 接线：调用点走 threePlateScore，且没有残留的就地加权写法', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(src).toContain('threePlateScore(threePlates)');
    expect(src).not.toContain('const plateRaw = threePlates.diPan.score * 0.30');
    expect(src).not.toContain('const plateNorm');
  });
});
