/**
 * 校正闭环 E2E（寻龙点穴优化阶段二）：
 * 发补丁存档（模拟 /api/fengshui/yin/correct 持久化）→ 重分析读档合并（mergeCorrections，
 * 模拟 /api/fengshui/yin 注入路径）→ assembleStandardOutput 生效断言。
 *
 * 覆盖：
 * 1. appendYinCorrections 往返 + 同键替换（waypoints 型 rerouteSegment 按首点区分不互覆）
 * 2. mergeCorrections：请求自带优先，同键存档剔除，异键存档追加
 * 3. 存档 moveXue/moveNode/rerouteSegment 全链路 → assemble 生效
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  appendYinCorrections,
  getYinCorrections,
  mergeCorrections,
} from '../../server/yin_corrections_store';
import { assembleStandardOutput } from '../../src/engine/fengshui/yin/vein_contract.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';
import type { CorrectionPatch } from '../../src/engine/fengshui/yin/vein_contract.ts';

let tmpDir: string;
beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'yin-correct-e2e-'));
  process.env.YIN_CORRECTIONS_FILE = join(tmpDir, 'corrections.json');
});
afterEach(() => {
  delete process.env.YIN_CORRECTIONS_FILE;
  try { rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 清理失败不阻塞 */ }
});

const dem: DEMGrid = {
  width: 20, height: 20,
  data: new Float32Array(20 * 20).fill(100),
  resolution: 90,
  bbox: [116.0, 39.0, 116.1, 39.1],
  metadata: { source: 'test', gridSize: 'hd' as const },
};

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

describe('存档往返与同键替换', () => {
  it('append → get 往返；waypoints 型 rerouteSegment 按首点区分（不同段不互覆）', () => {
    appendYinCorrections(39.02, 116.05, [
      patch('rerouteSegment', { waypoints: [[39.005, 116.0]] }),
      patch('rerouteSegment', { waypoints: [[39.012, 116.0]] }),
    ]);
    const got = getYinCorrections(39.02, 116.05);
    expect(got.length).toBe(2); // 两段修正共存
    // 同段重拖（亚米级抖动，量化后同键）→ 只留最新
    appendYinCorrections(39.02, 116.05, [patch('rerouteSegment', { waypoints: [[39.00504, 116.0]] })]);
    expect(getYinCorrections(39.02, 116.05).length).toBe(2);
  });

  it('地块键隔离：不同地块补丁互不可见', () => {
    appendYinCorrections(39.02, 116.05, [patch('moveXue', { coord: [39.02, 116.05] })]);
    expect(getYinCorrections(39.02, 116.05).length).toBe(1);
    expect(getYinCorrections(39.03, 116.05).length).toBe(0);
  });
});

describe('mergeCorrections 合并口径', () => {
  it('请求自带优先：同键存档补丁剔除；异键存档补丁追加在后', () => {
    const archivedMoveXue = patch('moveXue', { coord: [39.01, 116.0] });
    const archivedReroute = patch('rerouteSegment', { waypoints: [[39.005, 116.0]] });
    appendYinCorrections(39.02, 116.05, [archivedMoveXue, archivedReroute]);
    const bodyMoveXue = patch('moveXue', { coord: [39.02, 116.0] }); // 同键（同 type）→ 覆盖存档
    const bodyNode = patch('moveNode', { kind: 'xia', coord: [39.03, 116.0] });
    const merged = mergeCorrections([bodyMoveXue, bodyNode], getYinCorrections(39.02, 116.05));
    expect(merged.length).toBe(3); // body 2 + 存档 rerouteSegment 1（moveXue 同键被剔除）
    expect(merged[0].type).toBe('moveXue');
    expect(merged[0].payload.coord).toEqual([39.02, 116.0]); // 请求版坐标
    expect(merged.some(p => p.type === 'rerouteSegment')).toBe(true);
  });

  it('body 为空 → 全量存档补丁透传；非法 body 补丁过滤', () => {
    appendYinCorrections(39.02, 116.05, [patch('moveXue', { coord: [39.01, 116.0] })]);
    const merged = mergeCorrections(undefined, getYinCorrections(39.02, 116.05));
    expect(merged.length).toBe(1);
    const merged2 = mergeCorrections([null as unknown as CorrectionPatch], getYinCorrections(39.02, 116.05));
    expect(merged2.length).toBe(1);
  });
});

describe('全链路生效：存档 → 读档合并 → assembleStandardOutput', () => {
  it('存档补丁在重分析中生效（xueWei/manual 段/节点）', () => {
    const main = mkMain();
    const archivedXue: [number, number] = [39.021, 116.0];
    appendYinCorrections(39.02, 116.05, [
      patch('moveXue', { coord: archivedXue }),
      patch('rerouteSegment', { waypoints: [[39.0086, 116.0 + Math.sin(1) * 0.001]] }),
    ]);
    // 模拟 /api/fengshui/yin：读档合并后注入 input.corrections
    const corrections = mergeCorrections(undefined, getYinCorrections(39.02, 116.05));
    const out = assembleStandardOutput({
      veins: [main], dem, xueCoord: [39.01, 116.0], xueScore: 70,
      corrections,
    });
    expect(out.xueWei!.coord).toEqual(archivedXue);
    expect(out.xueWei!.manual).toBe(true);
    const manualSegs = out.mainVein!.segments.filter(s => s.manual === true);
    expect(manualSegs.length).toBeGreaterThan(0);
    expect(out.meta.warnings.some(w => w.includes('人工校正'))).toBe(true);
    // 再叠加一个请求自带 moveNode（body 优先场景；taizu 为合成主脉必产节点）
    const out0 = assembleStandardOutput({ veins: [main], dem });
    const taizu0 = out0.nodes.find(n => n.kind === 'taizu');
    const withNode = mergeCorrections(
      [patch('moveNode', { kind: 'taizu', coord: [taizu0!.coord[0] + 0.002, taizu0!.coord[1]] })],
      getYinCorrections(39.02, 116.05),
    );
    const out2 = assembleStandardOutput({ veins: [main], dem, corrections: withNode });
    const taizu = out2.nodes.find(n => n.kind === 'taizu');
    expect(taizu?.manual).toBe(true);
    expect(taizu?.coord).toEqual([taizu0!.coord[0] + 0.002, taizu0!.coord[1]]);
  });
});
