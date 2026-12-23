/**
 * 补遗（2026-08-16-yinxing-xingjia-p0-exec.md 遗留项）：
 * 入首线固定浮高 p.y += 0.25 改 liftM（0.3m 贴合余量）。
 *
 * M7 统一采样（latlngToScene(lat, lng, liftM)）已落地后，唯一未参数化的固定浮高
 * 是 buildDragonFeatureMarks 的入首段：`const p = this.latlngToScene(la, ln); p.y += 0.25;`。
 * 固定浮高的危害（根因 R4）：不随地形起伏贴合，且不同视角下相对位置漂移；
 * liftM 以米为单位换算场景单位（0.3m 贴合余量，与龙脉/穴位/山体轮廓一致）。
 *
 * 断言方式：3D 引擎强依赖 WebGLRenderer + DOM，无法在 vitest node 实例化，
 * 故采用源码级静态断言（与 yin_pipeline_coverage.test.ts 同模式）。
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..', '..');
const engineSrc = fs.readFileSync(
  path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);

/** 提取入首段源码（// 入首 注释 到 // 护砂 注释之间） */
function extractApproachBlock(src: string): string {
  const start = src.indexOf('// 入首：穴后入首段路径线');
  const end = src.indexOf('// 护砂：', start);
  expect(start, '入首段注释锚点存在').toBeGreaterThan(-1);
  expect(end, '护砂段注释锚点存在').toBeGreaterThan(start);
  return src.slice(start, end);
}

describe('补遗-liftM：入首线固定浮高参数化', () => {
  const approachBlock = extractApproachBlock(engineSrc);

  it('引擎源码不存在 p.y += 0.25 固定浮高残留', () => {
    expect(engineSrc).not.toContain('p.y += 0.25');
  });

  it('入首段调用 3 参 latlngToScene(la, ln, 0.3)（0.3m 贴合余量）', () => {
    expect(approachBlock).toContain('this.latlngToScene(la, ln, 0.3)');
  });

  it('入首段不再有任何 .y += 固定浮高', () => {
    expect(approachBlock).not.toMatch(/\.y\s*\+=/);
  });

  it('latlngToScene 签名保留 liftM 默认参数（统一采样入口）', () => {
    expect(engineSrc).toMatch(/private latlngToScene\(lat: number, lng: number, liftM = 0\)/);
  });

  it('龙脉管道仍使用 3 参 latlngToScene（0.3m 贴合余量统一）', () => {
    expect(engineSrc).toContain('this.latlngToScene(lat, lng, 0.3)');
  });
});
