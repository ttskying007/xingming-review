/**
 * B1232 永久锁：四神标记贴地修复（对标参考图第⑤点复查发现的悬空隐患）。
 * B 编号登记理由：四象锥体/球体 y 曾用穴位点高程+0.5，而标记位于 0.2×地形宽度远处——
 *   山坡场景悬空/入地，夸张滑杆放大后更明显（与 B1229 箭头悬空同根因）。
 *   红线：所有贴地元素必须采样自身位置的地形高程（sceneToGeo 反算 → latlngToScene）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1232 四神标记贴地锁', () => {
  it('① 标记高程=sceneToGeo 反算 → latlngToScene 采样（非穴位高程偏移）', () => {
    expect(SRC).toContain('const markGeo = sceneToGeo(x, z,');
    expect(SRC).toContain('const markGround = this.latlngToScene(markGeo.lat, markGeo.lng);');
    expect(SRC).toContain('const y = markGround.y + 0.5;');
  });

  it('② 诚实化注释登记 B 编号与根因（夸张模式放大）', () => {
    expect(SRC).toContain('B1232：贴地修复——标记位置反算地理坐标后采样该处地形高程');
  });

  it('③ 球体/锥体/标签仍沿用贴地 y 基准（无残留 center.y 偏移）', () => {
    const block = SRC.slice(SRC.indexOf('private buildFourSymbols'), SRC.indexOf('private buildFourSymbols') + 4000);
    expect(block).not.toContain('const y = center.y + 0.5;');
  });
});
