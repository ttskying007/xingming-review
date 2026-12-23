import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B2644 阳宅 3D 实机探针钩子锁
 *
 * 背景：阴宅 3D 有 __yin3dDebug 引擎实例钩子（B1342 起），阳宅 House3DScene 一直缺
 * 同款实机探针锚——周期性实机复检（B2502 后未检）只能黑盒截图。本轮补 __yang3dDebug
 * （与阴宅同款诚实口径：只读快照+无性能影响），使阳宅 3D 可纳入实机复检配方。
 */

describe('B2644 阳宅 3D 探针钩子（__yang3dDebug）', () => {
  const scene = readFileSync('src/components/visualizations/House3DScene.tsx', 'utf-8').replace(/\r\n/g, '\n');

  it('锁1 __yang3dDebug 挂载于 House3DScene（window 全局，实机 Playwright 可读）', () => {
    expect(scene).toContain('window as unknown as { __yang3dDebug?: unknown }');
    expect(scene).toContain('__yang3dDebug');
  });

  it('锁2 快照字段：轨迹数/粒子总数/相机/控制句柄（五要素对应物：流场粒子+机位）', () => {
    expect(scene).toContain('trackCount: tracks.length');
    expect(scene).toContain('particleTotal: tracks.reduce');
    expect(scene).toContain('hasCamera: !!camera');
    expect(scene).toContain('hasControls: !!controls');
    // snapshot 闭包：实机可轮询相机位姿与运行时长（动画活性验证）
    expect(scene).toContain('snapshot: () => ({');
    expect(scene).toContain('cameraPos: camera.position.toArray()');
  });

  it('锁3 挂载点在动画循环启动前（viewCtlRef 赋值同域，tracks/flowPaths 可达）', () => {
    const mountIdx = scene.indexOf('__yang3dDebug');
    const ctlIdx = scene.indexOf('viewCtlRef.current = { camera, controls, wallMeshes }');
    const animIdx = scene.indexOf('const animate = () => {');
    expect(mountIdx).toBeGreaterThan(0);
    expect(ctlIdx).toBeGreaterThan(0);
    expect(animIdx).toBeGreaterThan(mountIdx);
    // tracks 定义早于挂载点（计数非空数组可达）
    const tracksIdx = scene.indexOf('const tracks: ParticleTrack[] = [];');
    expect(tracksIdx).toBeGreaterThan(0);
    expect(tracksIdx).toBeLessThan(mountIdx);
  });
});
