import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B2647 真3D（True3DView→DigitalTwinViewer→DigitalTwinEngine）实机探针钩子锁
 *
 * 背景：B2644 给阳宅 House3DScene（效果图）补了 __yang3dDebug，但真3D 数字孪生
 * （DigitalTwinViewer 壳 + digital_twin_engine 八图层引擎）无实机探针锚。
 * 本轮补 __true3dDebug（图层计数只读视图+房间数），B2644 差距①闭环。
 */

describe('B2647 真3D 数字孪生探针钩子（__true3dDebug）', () => {
  const viewer = readFileSync('src/components/visualizations/DigitalTwinViewer.tsx', 'utf-8').replace(/\r\n/g, '\n');
  const engine = readFileSync('src/engine/fengshui/yang/digital_twin_engine.ts', 'utf-8').replace(/\r\n/g, '\n');

  it('锁1 __true3dDebug 挂载于 DigitalTwinViewer engineRef 赋值后（cleanup 时删除防野引用）', () => {
    expect(viewer).toContain('__true3dDebug');
    expect(viewer).toContain('delete (window as unknown as { __true3dDebug?: unknown }).__true3dDebug;');
    // 挂载点在 engineRef.current = engine 之后（engine 实例可达）
    const mountIdx = viewer.indexOf('__true3dDebug');
    const refIdx = viewer.indexOf('engineRef.current = engine;');
    expect(mountIdx).toBeGreaterThan(refIdx);
    // dispose 同域清理
    expect(viewer.indexOf('delete')).toBeGreaterThan(viewer.indexOf('engine.dispose();'));
  });

  it('锁2 快照字段：图层计数（getLayerGroups 遍历）+ 房间数', () => {
    expect(viewer).toContain('layerCounts: () => {');
    expect(viewer).toContain('engine.getLayerGroups()');
    expect(viewer).toContain('roomCount: floorPlan?.rooms?.length ?? 0');
  });

  it('锁3 引擎公开只读 getter（layers private → getLayerGroups()，不改内部状态）', () => {
    expect(engine).toContain('getLayerGroups(): Map<LayerType, THREE.Group> {');
    expect(engine).toContain('return this.layers;');
    // 只读约束：getter 内无写入
    const getterStart = engine.indexOf('getLayerGroups()');
    const getterEnd = engine.indexOf('constructor(config: DigitalTwinConfig)');
    const getterBody = engine.slice(getterStart, getterEnd);
    expect(getterBody).not.toContain('this.layers.set');
    expect(getterBody).not.toContain('this.layers.delete');
    expect(getterBody).not.toContain('this.layers.clear');
  });
});
