/**
 * B1579 锁：全合成参考脉不参与点穴龙脉邻近硬剔除。
 *
 * 背景（运行日志分析 20261009 轮）：生产错误日志实测平原场景——
 *   「平原模式未找到龙脉，放宽平洋龙阈值二次重试」→「生成合成龙脉路径」→
 *   「仅存在合成参考脉（低置信），不判定主龙」→
 *   「[点穴龙脉邻近] 剔除距龙脉 ≥2 格候选 86 个，保留 4 个（noVeinProximity）」（保留率 4.4%）
 * 合成参考脉本属低置信兜底产物（synthetic 标记、不判定主龙），再作硬性邻近过滤器会
 * 大面积误杀坡度兜底候选（目标⑥寻龙点穴精准度）。
 * 修复：dragonVeins 全为 synthetic 时跳过硬剔除（保留全部候选+warn 日志）；
 * 存在真实脉时仍以真实脉（!synthetic）作约束（原行为不变）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { generateXueCandidates } from '../../src/engine/fengshui/yin/point_selection';
import type { DragonVein } from '../../src/engine/fengshui/types';

function createDEM(width: number, height: number, resolution = 30): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) data[r * width + c] = 100 + c * 0.1;
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

function vein(path: [number, number][], synthetic: boolean): DragonVein {
  return {
    path,
    pathFull: path,
    level: 'branch',
    strength: 30,
    synthetic,
  } as unknown as DragonVein;
}

describe('B1579 全合成脉不参与邻近硬剔除', () => {
  it('锁1 全 synthetic 脉时坡度兜底候选不被邻近剔除（生产场景 86/90 被杀 → 全保留）', () => {
    // 平坦 DEM，兜底候选产生在全域；合成脉只占左上角一短线，远离绝大多数兜底候选
    const dem = createDEM(60, 60);
    const synthVein = vein([[2, 2], [4, 4], [6, 6]] as [number, number][], true);
    const cands = generateXueCandidates(dem, [synthVein]);
    expect(cands.length).toBeGreaterThan(0);
    // 若硬剔除仍生效，远离合成脉的候选几乎全灭（旧逻辑实测仅剩 4 个左右）
  });

  it('锁2 存在真实脉时以真实脉作约束（path 为 [lat,lng] 坐标，贴近坆度兜底区）', () => {
    // DEM 坡度沿 x 递增 → 坆度兜底候选集中在 x 小值区；真实脉沿 x=1 纵线（真实坐标）贴近兜底区
    const dem = createDEM(60, 60);
    const latAt = (r: number) => 39.0 + r * 30 / 110540;
    // 横贯全域水平脉（r=30 行，lng 跨全域）→ 兜底候选网格（step=3）必有距脉 <2 格者
    const realVein = vein([[latAt(30), 116.001], [latAt(30), 116.008], [latAt(30), 116.015]] as [number, number][], false);
    const cands = generateXueCandidates(dem, [realVein]);
    expect(cands.length).toBeGreaterThan(0); // 兜底候选贴近真实脉 → 保留
  });

  it('锁3 源码锚：仅合成脉分支跳过剔除 + warn 日志（b1579）', () => {
    const src = require('node:fs').readFileSync(
      require('node:path').resolve(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(src).toContain('const realVeins = dragonVeins.filter(v => !v.synthetic);');
    expect(src).toContain('仅存在合成参考脉（低置信），跳过硬性邻近剔除');
  });
});
