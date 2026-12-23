/**
 * B1515 永久锁：「寻龙」3D 视图黑屏修复（用户 P0 反馈）。
 *
 * 根因：B1343 DEM 水文兑底链 fallbackBodies 推 {lat,lng} 对象数组，
 * 而 buildOsmWaterFlow 内 `const [lat,lng] = raw[i]` 只支持 [lat,lng] 元组解构
 * → TypeError: object is not iterable → 引擎构造函数中断 → 黑屏
 * （OSM 水体缺失区域走兑底路径必现；实机 headless 复现取证，修复后
 *  canvas 平均亮度 47.1 / 非黑像素 100%）。
 *
 * 双防线：①normalizeWaterBodyPoint 点级双格式归一化；②构造函数 safeBuild
 * 单图层失败降级不中断初始化（禁止黑屏硬验收）。
 */
import { describe, it, expect } from 'vitest';
import { normalizeWaterBodyPoint, dragonTraceCameraPose } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

describe('B1515 寻龙 3D 黑屏修复锁', () => {
  it('锁1：normalizeWaterBodyPoint 元组格式（OSM 主链）', () => {
    expect(normalizeWaterBodyPoint([28.1, 111.8])).toEqual([28.1, 111.8]);
    expect(normalizeWaterBodyPoint([28.1, 111.8, 99])).toEqual([28.1, 111.8]);
  });

  it('锁2：normalizeWaterBodyPoint 对象格式（B1343 兑底链——黑屏根因回归）', () => {
    expect(normalizeWaterBodyPoint({ lat: 28.1, lng: 111.8 })).toEqual([28.1, 111.8]);
    expect(normalizeWaterBodyPoint({ lat: 28.1, lon: 111.8 })).toEqual([28.1, 111.8]);
  });

  it('锁3：非法点返回 null（跳过不崩）', () => {
    expect(normalizeWaterBodyPoint(null)).toBeNull();
    expect(normalizeWaterBodyPoint({ lat: NaN, lng: 111 })).toBeNull();
    expect(normalizeWaterBodyPoint([undefined as unknown as number, 111])).toBeNull();
    expect(normalizeWaterBodyPoint('x')).toBeNull();
  });

  it('锁4：dragonTraceCameraPose NaN/短路径回退 null（B1436 回归不变）', () => {
    const project = (lat: number, lng: number) => ({ x: lng * 100, y: lat * 50, z: lat * 10 });
    expect(dragonTraceCameraPose([], project, 2, 1000)).toBeNull();
    expect(dragonTraceCameraPose([[28.1, 111.8]], project, 2, 1000)).toBeNull();
    const pose = dragonTraceCameraPose([[28.1, 111.8], [28.2, 111.9]], project, 2, 1000);
    expect(pose).not.toBeNull();
    expect(pose!.camPos.y).toBeGreaterThanOrEqual(400);
  });
});
