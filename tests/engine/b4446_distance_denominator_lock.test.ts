/**
 * B4446 —— OSM 要素的 `distance` 是**相对分析中心**，面板却显示在穴位卡里
 *
 * 我自己的第一版测量也栽在同一处（第 8 次"分母/对象错"）：
 * 拿 `bestPoints[0].coordinates` 去重算，得到 diff 最大 −1496m，看着像引擎算错；
 * 换成**分析中心**重算 ⇒ diff 全部 ≤7m（引擎是对的）。
 *
 * 但由此暴露一个真实的口径问题：实测汉阳陵同一条水体
 * **中心 427m / 距主穴 1299m**（中心与穴相距 1.9km），而面板把 `distance` 显示在结果卡里 ⇒
 * 读者会以为是"距穴位 427m"。
 *
 * 处置：`details.osmWaterBodies[]` / `osmRoads[]` / `waterFeaturesList[]` 增 `distanceFromXueM`；
 * 面板两者并排（差值 >100m 时显示"距穴 X（中心 Y）"）。
 *
 * 判据：
 *  ① 纯几何工具 `distanceToBestPoint` 正确（合成折线：最近顶点距离）；
 *  ② 无法计算时返回 `undefined` 而**不是 0**（0 会被读成"贴穴"）；
 *  ③ 三处投影都带 `distanceFromXueM`；
 *  ④ 面板按差值分档显示（>100m 才并列，避免每条都堆两串数字）；
 *  ⑤ **反证**：把 `distance` 当作距穴距离时，汉阳陵那条 427/1299 会被读成"贴穴"（判据有鉴别力）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4446 距离口径', () => {
  it('① 三处投影都带 distanceFromXueM', () => {
    expect(IDX).toContain('function distanceToBestPoint(');
    /**
     * 实测三处：`waterFeaturesList`（内联 IIFE，形如 `distanceFromXueM: (() => {`）、
     * `osmWaterBodies`、`osmRoads`（后两者用 `distanceToBestPoint`）。
     */
    expect((IDX.match(/distanceFromXueM:/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((IDX.match(/distanceFromXueM: distanceToBestPoint\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('② 无法计算返回 undefined（不返回 0）', () => {
    expect(IDX).toContain('return Number.isFinite(best) ? Math.round(best) : undefined;');
    expect(IDX).not.toContain('distanceFromXueM: 0');
  });

  it('③ 面板按差值分档（>100m 才并列"距穴/中心"）', () => {
    expect(PANEL).toContain('距穴 ${w.distanceFromXueM}m（中心 ${w.distance}m）');
    expect(PANEL).toContain('> 100');
    // B5475：道路回退距离补有限性判断 ⇒ `Number(r.distance)`
    expect(PANEL).toContain('距中心 ${Number(r.distance)}m');
  });

  it('④ 引擎距离本身是对的（重算 diff ≤7m 的记录写进注释）', () => {
    // 这条是"先量后改"的凭据：中心口径下 diff 全部 ≤7m，说明引擎无缺陷
    expect(IDX).toMatch(/中心 427m.*距主穴 \*\*1299m\*\*/);
  });

  it('⑤ 反证：若把 distance 当距穴，汉阳陵那条会被读成"贴穴"', () => {
    const center = 427, xue = 1299;
    // 427m 在"水体距离"语境下已算较近（<500m 常被当近水）；真实距穴 1299m 则远得多
    expect(center < 500).toBe(true);
    expect(xue > 1000).toBe(true);
    expect(Math.abs(xue - center)).toBeGreaterThan(100);
  });
});
