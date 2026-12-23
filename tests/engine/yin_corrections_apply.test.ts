/**
 * 校正闭环引擎侧测试（寻龙点穴优化阶段二）
 *
 * 覆盖：
 * 1. waypointsToIndices：waypoints → 主路径索引区间换算（最近邻 min/max）
 * 2. buildSegments rerouteSegment waypoints 型补丁 → manual 段生效
 * 3. moveXue → xueWei.coord 替换 + manual 标注 + 诚实警告（score 未重评）
 * 4. moveNode → 同 kind 节点 coord 替换 + manual + evidence 注记；无匹配节点诚实忽略
 * 5. 非法/空补丁安全忽略
 */
import { describe, it, expect } from 'vitest';
import {
  assembleStandardOutput,
  waypointsToIndices,
} from '../../src/engine/fengshui/yin/vein_contract.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';
import type { CorrectionPatch } from '../../src/engine/fengshui/yin/vein_contract.ts';

const dem: DEMGrid = {
  width: 20, height: 20,
  data: new Float32Array(20 * 20).fill(100),
  resolution: 90,
  bbox: [116.0, 39.0, 116.1, 39.1],
  metadata: { source: 'test', gridSize: 'hd' as const },
};

/** 南北向主脉：每点纬度差 ≈ 0.0009°（约 100m），40 点 */
function mkMain(pts = 40): DragonVein {
  const path: [number, number][] = [];
  for (let i = 0; i < pts; i++) path.push([39.0 + i * 0.0009, 116.0 + Math.sin(i / 5) * 0.001]);
  return {
    path,
    pathFull: path.map(([la, ln]) => [la + 0.00001, ln] as [number, number]),
    level: 'main', strength: 85,
    ridgeContinuity: 0.8, sinuosity: 1.1,
  } as DragonVein;
}

function patch(type: CorrectionPatch['type'], payload: Record<string, unknown>): CorrectionPatch {
  return { type, payload, appliedAt: new Date().toISOString(), manual: true };
}

describe('waypointsToIndices', () => {
  const path: [number, number][] = [];
  for (let i = 0; i < 21; i++) path.push([39.0 + i * 0.0009, 116.0]);

  it('锚点最近邻换算：min/max 界定区间', () => {
    // 锚点分别贴近 path[5]（39.0045）与 path[12]（39.0108）
    const r = waypointsToIndices(path, [[39.0046, 116.0], [39.0107, 116.0]]);
    expect(r).not.toBeNull();
    expect(r!.startIdx).toBe(5);
    expect(r!.endIdx).toBe(12);
  });

  it('非法输入返回 null（非数组/空坐标/无路径）', () => {
    expect(waypointsToIndices(path, undefined)).toBeNull();
    expect(waypointsToIndices(path, [])).toBeNull();
    expect(waypointsToIndices(path, [[NaN, 116.0]])).toBeNull();
    expect(waypointsToIndices([], [[39.0, 116.0]])).toBeNull();
  });
});

describe('buildSegments rerouteSegment waypoints 型补丁', () => {
  it('UI 发 {waypoints:[coord]} → 对应段 manual:true / conf 1.0', () => {
    const main = mkMain();
    // 补丁锚点贴近 path[15]（39.0135, 116.0+sin(3)*0.001）
    const anchor: [number, number] = [39.0136, 116.0 + Math.sin(3) * 0.001];
    const out = assembleStandardOutput({
      veins: [main], dem,
      corrections: [patch('rerouteSegment', { waypoints: [anchor] })],
    });
    expect(out.mainVein).not.toBeNull();
    const manualSegs = out.mainVein!.segments.filter(s => s.manual === true);
    expect(manualSegs.length).toBeGreaterThan(0);
    // 命中段覆盖索引 15（segLen=10 → seg1: 10-20）
    expect(manualSegs.some(s => s.fromIdx <= 15 && s.toIdx >= 16)).toBe(true);
    for (const s of manualSegs) expect(s.crossConfidence).toBe(1);
  });

  it('无有效锚点的 rerouteSegment 补丁诚实忽略（不标注任何段）', () => {
    const main = mkMain();
    const out = assembleStandardOutput({
      veins: [main], dem,
      corrections: [patch('rerouteSegment', { waypoints: [[NaN, NaN]] })],
    });
    expect(out.mainVein!.segments.every(s => s.manual !== true)).toBe(true);
  });
});

describe('moveXue / moveNode 应用', () => {
  it('moveXue → xueWei.coord 替换 + manual + 诚实警告', () => {
    const main = mkMain();
    const newXue: [number, number] = [39.02, 116.0];
    const out = assembleStandardOutput({
      veins: [main], dem,
      xueCoord: [39.01, 116.0], xueScore: 72,
      corrections: [patch('moveXue', { coord: newXue })],
    });
    expect(out.xueWei).not.toBeNull();
    expect(out.xueWei!.coord).toEqual(newXue);
    expect(out.xueWei!.manual).toBe(true);
    expect(out.xueWei!.score).toBe(72); // 评分未重评（诚实保留）
    expect(out.meta.warnings.some(w => w.includes('人工校正') && w.includes('未对校正点重评'))).toBe(true);
  });

  it('moveNode kind:taizu（合成主脉必产节点）→ 同 kind 节点替换 + manual + evidence 注记 + labels 同步', () => {
    const main = mkMain();
    const out0 = assembleStandardOutput({ veins: [main], dem });
    const taizu0 = out0.nodes.find(n => n.kind === 'taizu');
    expect(taizu0).toBeDefined();
    const newCoord: [number, number] = [taizu0!.coord[0] + 0.002, taizu0!.coord[1]];
    const out = assembleStandardOutput({
      veins: [main], dem,
      corrections: [patch('moveNode', { kind: 'taizu', coord: newCoord })],
    });
    const moved = out.nodes.find(n => n.kind === 'taizu');
    expect(moved!.coord).toEqual(newCoord);
    expect(moved!.manual).toBe(true);
    expect(moved!.evidence.some(e => e.includes('人工校正'))).toBe(true);
    // labels 从校正后节点生成，坐标同步
    const label = out.labels.find(l => l.kind === 'taizu');
    expect(label?.coord).toEqual(newCoord);
  });

  it('moveNode 无匹配 kind → 忽略 + 诚实警告', () => {
    const main = mkMain();
    const out2 = assembleStandardOutput({
      veins: [main], dem,
      corrections: [patch('moveNode', { kind: 'rushou', coord: [39.05, 116.05] })],
    });
    // rushou 节点仅在收束特定条件下产出；未命中时无节点被改且警告诚实
    const rushou = out2.nodes.find(n => n.kind === 'rushou');
    if (!rushou) {
      expect(out2.meta.warnings.some(w => w.includes('moveNode 校正补丁未命中'))).toBe(true);
      expect(out2.nodes.every(n => n.manual !== true)).toBe(true);
    } else {
      expect(rushou.manual).toBe(true);
    }
  });

  it('非法 payload（非坐标/越界）安全忽略，不抛异常', () => {
    const main = mkMain();
    const out = assembleStandardOutput({
      veins: [main], dem,
      xueCoord: [39.01, 116.0],
      corrections: [
        patch('moveXue', { coord: [NaN, 116] }),
        patch('moveXue', { coord: 'bad' }),
        patch('moveNode', { kind: 'xia', coord: null }),
      ],
    });
    expect(out.xueWei!.coord).toEqual([39.01, 116.0]);
    expect(out.xueWei!.manual).toBeUndefined();
  });

  it('无 xueCoord 且无 moveXue → xueWei null；有 moveXue 时即使无自动穴也产出校正穴', () => {
    const main = mkMain();
    const out = assembleStandardOutput({ veins: [main], dem });
    expect(out.xueWei).toBeNull();
    const out2 = assembleStandardOutput({
      veins: [main], dem,
      corrections: [patch('moveXue', { coord: [39.02, 116.0] })],
    });
    expect(out2.xueWei).not.toBeNull();
    expect(out2.xueWei!.manual).toBe(true);
  });
});
