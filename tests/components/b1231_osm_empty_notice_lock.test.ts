/**
 * B1231 永久锁：OSM 水系/道路矢量缺失时前端可见提示（诚实化 UI）。
 * B 编号登记理由：用户反馈「真实水系/道路完全没有被识别」——根因之一为 Overpass
 * 请求失败静默降级（空数组），仅 console.warn 用户不可见。红线：空数据必须明示。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1231 OSM 矢量缺失前端提示锁', () => {
  it('① 双空（水系+道路）时渲染琥珀色警示条，不阻塞交互', () => {
    expect(SRC).toContain('{(osmWaterBodies ?? []).length === 0 && (osmRoads ?? []).length === 0 && (');
    expect(SRC).toContain('bg-amber-950/85');
  });

  it('② 提示文案含可能原因与建议动作（诚实化；B1246 双分支：失败=红/合法空=琥珀）', () => {
    // B1246 P0 后拆为双分支：请求失败（红，含重试与扩半径说明）与合法空结果（琥珀）
    expect(SRC).toContain('真实水系/道路矢量（OSM）请求失败');
    expect(SRC).toContain('范围内 OSM 无水系/道路数据');
    expect(SRC).toContain('底图河道不会高亮为水脉');
  });
});
