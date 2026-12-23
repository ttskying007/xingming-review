/**
 * B3784 — 山路「每条一个 Line」= roads 图层 151 个对象里 43 条
 *
 * 实测（10-27 秦始皇陵）：`osmRoads 107`（trail 43 / 车行 64，3D 只画前 30 条车行缎带）。
 * 虚线不需要每线一个对象：`LineSegments` + 逐顶点 `lineDistance`，每条线各自从 0 排相位。
 * 山路本来就不参与点击拾取（raycast 只认 `type:'road'`），合并无功能损失。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3784 山路合批', () => {
  it('锁1：改用 LineSegments + lineDistance 属性（虚线观感保留）', () => {
    expect(SRC).toContain("geo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(trailDist, 1));");
    expect(SRC).toContain('const line = new THREE.LineSegments(geo, trailMat);');
    expect(SRC).toContain("type: 'mountain_trail_batch'");
  });

  it('锁2：每段的 lineDistance 是本线累计（相位从 0 开始，与逐线等价）', () => {
    expect(SRC).toContain('trailDist.push(cum, cum + d);');
    expect(SRC).toContain('let cum = 0;');
  });

  it('锁3：反证——循环里不许再 new THREE.Line( / setFromPoints', () => {
    const i = SRC.indexOf('const trailPos: number[] = [];');
    const j = SRC.indexOf('if (trailPos.length >= 6)', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('new THREE.Line(');
    expect(body).not.toContain('.setFromPoints(');
    expect(body).toContain('trailKept += 1;');
  });
});
