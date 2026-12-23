/**
 * B1221 永久测试：名墓对比管线引擎侧装配
 *
 * 对应 B1219 总台账 N6 批次表第 3 项（定位/立向量化对比管线）引擎侧：
 * - extractEngineOutputSide：穴位 → EngineOutputSide（luopan 主源 / wuxingValidation 降级 / null 诚实跳过）
 * - dragonBearingFromVein：穴→主脉首点方位角装配
 * - 端到端：compareWithCase(古籍记载, extractEngineOutputSide(穴位))
 *
 * 红线：纯量化不评分；无坐向产出诚实 null；单字记载忽略兼线。
 */
import { describe, it, expect } from 'vitest';
import {
  extractEngineOutputSide,
  dragonBearingFromVein,
  compareWithCase,
  angleDelta,
} from '../../src/engine/fengshui/yin/mingmu_compare.ts';
import { MINGMU_CASES } from '../../src/engine/fengshui/yin/mingmu_cases.ts';
import type { XuePoint } from '../../src/engine/fengshui/types.ts';

/** 最小 XuePoint 构造（对比管线只消费 luopan/wuxingValidation） */
function makePoint(opts: {
  luopanMountain?: string;
  wuxingMountain?: string;
}): XuePoint {
  return {
    coordinates: [34.0, 108.0],
    score: 80,
    scores: { dragon: 0, sand: 0, water: 0, xue: 0, facing: 0 },
    features: {} as XuePoint['features'],
    notes: '',
    ...(opts.luopanMountain
      ? { luopan: { mainFenjin: { mountain: opts.luopanMountain } } }
      : {}),
    ...(opts.wuxingMountain
      ? { wuxingValidation: { sittingMountain: opts.wuxingMountain } }
      : {}),
  } as unknown as XuePoint;
}

describe('B1221 名墓对比引擎侧装配', () => {
  it('主源：luopan.mainFenjin.mountain → 坐山度数 + 正向对冲', () => {
    const side = extractEngineOutputSide(makePoint({ luopanMountain: '丁' }))!;
    expect(side.sittingDeg).toBe(195);
    expect(side.facingDeg).toBe(15);
  });

  it('降级：罗盘缺→wuxingValidation.sittingMountain，且诚实标注', () => {
    const side = extractEngineOutputSide(makePoint({ wuxingMountain: '癸' }))!;
    expect(side.sittingDeg).toBe(15);
    expect(side.facingDeg).toBe(195);
  });

  it('诚实 null：无罗盘无五行校验 → null（不臆造坐向）', () => {
    expect(extractEngineOutputSide(makePoint({}))).toBeNull();
  });

  it('来龙方位装配：穴→脉首方位角（正北 0° 顺时针）', () => {
    // 穴在脉首正南 → 来龙从正北来 = 0°
    expect(dragonBearingFromVein([34.0, 108.0], { lat: 34.1, lng: 108.0 })).toBeCloseTo(0, 0);
    // 穴在脉首正西 → 来龙从正东来 = 90°
    expect(dragonBearingFromVein([34.0, 107.9], [34.0, 108.0])).toBeCloseTo(90, 0);
  });

  it('端到端：古籍丁山癸向 vs 引擎正向丁坐 → 轴差 0；偏 10° → 轴差 10', () => {
    const rec = MINGMU_CASES.find(c => c.zuoShan === '丁' && c.xiangShan === '癸')!;
    const engine = extractEngineOutputSide(makePoint({ luopanMountain: '丁' }), 180)!;
    const cmp = compareWithCase(rec, engine)!;
    expect(cmp.axisDeltaDeg).toBe(0);
    // B1223 修正后 mm-001 带「离龙」记载：引擎来龙 180°（离）→ 龙差 0；无龙记载案例 → null
    if (rec.longGuan === '离') {
      expect(cmp.longDeltaDeg).toBe(0);
    } else {
      expect(cmp.longDeltaDeg).toBeNull();
    }
    const noLong = MINGMU_CASES.find(c => c.longGuan == null)!;
    expect(compareWithCase(noLong, extractEngineOutputSide(makePoint({ luopanMountain: noLong.zuoShan }))!)!.longDeltaDeg).toBeNull();
    const cmp2 = compareWithCase(rec, {
      ...engine,
      facingDeg: (engine.facingDeg + 10) % 360,
    })!;
    expect(cmp2.axisDeltaDeg).toBe(10);
  });

  it('端到端：有龙记载案例 + 引擎龙方位 → 龙向差量化', () => {
    const rec = MINGMU_CASES.find(c => c.longGuan != null)!;
    const longBearing = rec.longGuan === '离' ? 180 : rec.longGuan === '艮' ? 45 : 15;
    const cmp = compareWithCase(rec, { sittingDeg: 0, facingDeg: 180, dragonBearing: longBearing })!;
    expect(cmp.longDeltaDeg).not.toBeNull();
    expect(angleDelta(longBearing, longBearing)).toBe(0);
  });
});
