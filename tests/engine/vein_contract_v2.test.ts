/**
 * 契约 v2 渲染单源测试（寻龙点穴优化阶段三 4.1）
 *
 * 覆盖：
 * 1. VEIN_RENDER_COLORS / NODE_CHAIN_COLORS / VEIN_CONTRACT_RENDER_MIN 导出与单源一致性
 * 2. branchVeins.renderStyle.color 按 rank 填色（Top3 强支脉 / 4-6 / 7+）
 * 3. mainVein.turnPoints 透传（v2 增量）
 * 4. legend 色值与 VEIN_RENDER_COLORS 对齐（main/branch-strong/branch-normal）
 */
import { describe, it, expect } from 'vitest';
import {
  assembleStandardOutput,
  VEIN_RENDER_COLORS,
  NODE_CHAIN_COLORS,
  VEIN_CONTRACT_RENDER_MIN,
} from '../../src/engine/fengshui/yin/vein_contract.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';

const dem: DEMGrid = {
  width: 20, height: 20,
  data: new Float32Array(20 * 20).fill(100),
  resolution: 90,
  bbox: [116.0, 39.0, 116.1, 39.1],
  metadata: { source: 'test', gridSize: 'hd' as const },
};

function mkVein(level: 'main' | 'branch', strength: number, pts = 20): DragonVein {
  const path: [number, number][] = [];
  for (let i = 0; i < pts; i++) path.push([39.0 + i * 0.0009, 116.0]);
  return {
    path, pathFull: path, level, strength,
    ridgeContinuity: 0.8, sinuosity: 1.1,
    ...(level === 'main' ? { turnPoints: [{ index: 5, angleDeg: 42 }] } : {}),
  } as DragonVein;
}

describe('渲染单源色表导出', () => {
  it('VEIN_RENDER_COLORS 关键键齐全且与 legend 对齐', () => {
    expect(VEIN_RENDER_COLORS.main).toBe('#ef4444');
    expect(VEIN_RENDER_COLORS.branch).toBe('#ff6b6b');
    expect(VEIN_RENDER_COLORS.sand).toBe('#ff8a8a');
    expect(VEIN_RENDER_COLORS.branchStrong).toBe('#f97316');
    expect(VEIN_RENDER_COLORS.branchNormal).toBe('#f59e0b');
    expect(VEIN_RENDER_COLORS.manual).toBe('#fbbf24');
  });

  it('NODE_CHAIN_COLORS 覆盖 2D/3D 沿线要素全键', () => {
    for (const k of ['taizu', 'shaozu', 'fumu', 'bohuan', 'guoxia', 'kaizhang', 'suqi', 'rushou', 'sanluo', 'xue']) {
      expect(NODE_CHAIN_COLORS[k]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('渲染端最低期望版本常量存在且 ≤2（v2 兼容）', () => {
    expect(VEIN_CONTRACT_RENDER_MIN).toBeGreaterThanOrEqual(1);
    expect(VEIN_CONTRACT_RENDER_MIN).toBeLessThanOrEqual(2);
  });
});

describe('branchVeins.renderStyle.color 按 rank 填色', () => {
  it('Top3 → branchStrong；4-6 → branchNormal；7+ → branchNormal + 虚线', () => {
    const veins: DragonVein[] = [mkVein('main', 90)];
    for (let i = 0; i < 8; i++) veins.push(mkVein('branch', 80 - i, 10 + i));
    const out = assembleStandardOutput({ veins, dem });
    const ranks = out.branchVeins.map((b) => ({ rank: b.rank, rs: b.renderStyle }));
    for (const { rank, rs } of ranks) {
      if (rank <= 3) expect(rs.color).toBe(VEIN_RENDER_COLORS.branchStrong);
      else expect(rs.color).toBe(VEIN_RENDER_COLORS.branchNormal);
    }
    const beyond6 = ranks.find(({ rank }) => rank > 6);
    if (beyond6) expect(beyond6.rs.dashArray).toBe('6,4');
  });
});

describe('mainVein.turnPoints 透传', () => {
  it('主脉 turnPoints 原样透出（v2 增量字段）', () => {
    const out = assembleStandardOutput({ veins: [mkVein('main', 90)], dem });
    expect(out.mainVein?.turnPoints).toEqual([{ index: 5, angleDeg: 42 }]);
  });

  it('无 turnPoints 时字段缺省（条件展开）', () => {
    const v = mkVein('main', 90);
    delete (v as { turnPoints?: unknown }).turnPoints;
    const out = assembleStandardOutput({ veins: [v], dem });
    expect('turnPoints' in (out.mainVein ?? {})).toBe(false);
  });
});

describe('meta.strictMode/strictDegraded 观测（阶段六）', () => {
  it('默认 strictMode=true、strictDegraded=false（主流程默认 strict）', () => {
    const out = assembleStandardOutput({ veins: [mkVein('main', 90)], dem });
    expect(out.meta.strictMode).toBe(true);
    expect(out.meta.strictDegraded).toBe(false);
  });

  it('降级重试时 strictDegraded 透传为 true（诚实化观测）', () => {
    const out = assembleStandardOutput({ veins: [mkVein('main', 90)], dem, strictMode: true, strictDegraded: true });
    expect(out.meta.strictMode).toBe(true);
    expect(out.meta.strictDegraded).toBe(true);
  });

  it('平洋龙模式 strictMode=false（平洋龙算法无 strict 语义）', () => {
    const out = assembleStandardOutput({ veins: [mkVein('main', 90)], dem, strictMode: false, strictDegraded: false });
    expect(out.meta.strictMode).toBe(false);
  });
});
