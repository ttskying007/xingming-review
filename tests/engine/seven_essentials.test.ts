/**
 * R15-T1.5 龙法七要 引擎测试：
 * - 得脉（脉气强度）/ 乘气（过峡束气综合）/ 识意（开帐剥换）/ 审变（龙身转折）/
 *   知势（祖少父高差链）/ 看星（九星峰形）/ 察咽（束气喉咽）；
 * - ≥5/7 得脉；旧格式 curtainSpread（单点数组）与空输入防御。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { evaluateSevenEssentials } from '../../src/engine/fengshui/yin/dragon_vein';
import type { DragonVeinFeatures, DragonVein } from '../../src/engine/fengshui/types';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

const COLS = [7, 11, 15, 19, 23, 27, 31, 35];

describe('evaluateSevenEssentials 龙法七要（R15-T1.5）', () => {
  it('强龙：祖少父高差链+蜂腰过峡+开帐+转折 → ≥5/7 得脉', () => {
    // 主脊沿 r=20 自西向东递降（祖山 400 → 穴 160），c=19 处抬升（剥换凸起），
    // c=29-31 过峡降 40（窄谷），c=18-22 两翼抬升 50（开帐）
    const dem = createDEM(40, 40, (c, r) => {
      const base = 400 - (c - 5) * 8;
      let h = base + Math.max(0, 60 - Math.abs(r - 20) * 12);
      if (c >= 18 && c <= 22 && (Math.abs(r - 17) <= 1 || Math.abs(r - 23) <= 1)) h += 50; // 开帐两翼
      if (c >= 19 && c <= 20 && Math.abs(r - 20) <= 2) h += 60;                            // 剥换凸起
      if (c >= 29 && c <= 31 && Math.abs(r - 20) <= 1) h -= 40;                            // 过峡窄谷
      return h;
    }, 90);
    const at = (c: number) => gridToCoord(dem, c, 20);

    const vein: DragonVein = {
      path: COLS.map(c => at(c)),
      level: 'main',
      strength: 78,
      turnPoints: [1, 2, 3, 4].map(i => ({ index: i, angleDeg: 30 + i * 5 })),
      truncated: false,
    };
    const features: DragonVeinFeatures = {
      ancestorMountain: at(7),
      lesserAncestorMountain: at(15),
      parentMountain: at(25),
      constriction: at(30),
      gorgeMorphs: [{ pos: at(30), elevDiff: 45, morph: '蜂腰', waistRatio: 0.3, desc: '谷宽比 0.30，蜂腰紧束' }],
      tuoxie: { distM: 600, dropM: 80, valid: true, desc: '束气点沿脉距穴 600m、高差 80m，脱卸有效' },
      curtainSpread: {
        pos: at(20), leftWing: at(16), rightWing: at(24), width: 300, aspect: '中出',
        exitBearing: 90, axisBearing: 90,
      },
    };
    const res = evaluateSevenEssentials(features, vein, at(34), dem);

    expect(res).not.toBeNull();
    expect(res!.total).toBe(7);
    const byKey = Object.fromEntries(res!.items.map(it => [it.key, it]));
    // 得脉：strength 78 ≥ 60
    expect(byKey['得脉'].ok).toBe(true);
    expect(byKey['得脉'].score).toBeGreaterThan(0.7);
    // 乘气：蜂腰(1)*0.75 + 脱卸有效 0.25 = 1.0
    expect(byKey['乘气'].ok).toBe(true);
    // 识意：有开帐 0.5 + 剥换凸起 ≥1 次 → 0.65
    expect(byKey['识意'].ok).toBe(true);
    // 审变：4 处转折 → 0.5+4/24=0.67
    expect(byKey['审变'].ok).toBe(true);
    expect(byKey['审变'].evidence).toContain('4 处');
    // 知势：3 级依序递降 + 总降 (400-160)=240 → 0.3+0.3+0.48
    expect(byKey['知势'].ok).toBe(true);
    expect(byKey['知势'].evidence).toContain('依序递降');
    // 看星：目标父山存在，score 落在 [0,1]
    expect(byKey['看星'].score).toBeGreaterThanOrEqual(0);
    expect(byKey['看星'].score).toBeLessThanOrEqual(1);
    // 察咽：束气 0.45 + 蜂腰 0.3 + 脱卸 0.25 = 1.0
    expect(byKey['察咽'].ok).toBe(true);
    expect(res!.passedCount).toBeGreaterThanOrEqual(5);
    expect(res!.passed).toBe(true);
  });

  it('弱龙：无峰/无过峡/直龙 → 七要全失', () => {
    const dem = createDEM(30, 30, 100, 90); // 平坦
    const vein: DragonVein = {
      path: [[39.004, 116.010], [39.004, 116.012], [39.004, 116.014], [39.004, 116.016]],
      level: 'main',
      strength: 25,
      turnPoints: [],
      truncated: true,
    };
    const res = evaluateSevenEssentials({}, vein, vein.path[vein.path.length - 1], dem);

    expect(res).not.toBeNull();
    expect(res!.passedCount).toBe(0);
    expect(res!.passed).toBe(false);
    for (const it of res!.items) {
      expect(it.ok).toBe(false);
    }
  });

  it('旧格式 curtainSpread 单点数组不抛异常，识意按无开帐计', () => {
    const dem = createDEM(20, 20, 100, 90);
    const vein: DragonVein = {
      path: [[39.004, 116.010], [39.004, 116.012], [39.004, 116.014], [39.004, 116.016]],
      level: 'main',
      strength: 40,
    };
    const features: DragonVeinFeatures = { curtainSpread: [39.005, 116.011] as [number, number] };
    const res = evaluateSevenEssentials(features, vein, vein.path[vein.path.length - 1], dem);
    expect(res).not.toBeNull();
    expect(res!.total).toBe(7);
  });

  it('空输入防御：features/vein/xuePoint 均缺省不抛异常', () => {
    const dem = createDEM(20, 20, 100, 90);
    const res = evaluateSevenEssentials({}, undefined, undefined, dem);
    expect(res).not.toBeNull();
    expect(res!.items.length).toBe(7);
  });
});
