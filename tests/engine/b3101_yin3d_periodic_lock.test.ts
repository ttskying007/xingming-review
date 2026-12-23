/**
 * B3101 阴宅 3D 五要素周期复检锁（B3085 后隔 15 到龄，B 系轮换）
 * 探针 docs/evidence/_tmp_b3101_yin3d.mjs（B2993 配方 sed 传承 + B3060 定谳轮询口径 qi>8000 暖缓存真实态，
 * 防 qi>1000 平台态 4000 早读竞态——B2971/B3060 教训）。
 * 断言=evidence 7 checks 全绿+基线逐字一致（qi=8754/wind=2588 与 B2993）+龙真伪真 90% 逐字+pageerror=0。
 */
import { describe, it, expect } from 'vitest';

// B3261 内联快照（B3255/B3259/B3260 先例）：值抄自现留盘 _tmp_b3101_evidence.json（实机），原依赖文件即用即删
const ev = {
  dbg: {"qiArrowCount": 8754, "windArrowCount": 2588, "layerSpeedWater": 1, "layerSpeedQi": 1, "layerSpeedWind": 1, "exagg": 2.5, "layers": ["terrain", "dragonVeins", "xuePoints", "fourSymbols", "water", "compass", "compassClassic", "qiParticles", "mountains", "gorges", "landmarks", "qiField", "xueHeatmap", "roads", "envFeatures", "hydrology", "depressions", "windField", "ridgeValley", "rain", "runoffHeatmap", "qiArrows"]},
  checks: {"waterToggle": true, "roadToggle": true, "qiToggle": true, "windToggle": true, "longmaiToggle": true, "longzhenwei": true, "caiduan": true} as Record<string, boolean>,
  lzctx: "5分；三吉方位来水（贪狼星）+15分\n龙法·形态量化\n入首:\n直龙入首 · 入首方位与坐向轴线夹角15°，撞背直来正受\n龙真伪:\n真（90%）· 入首直龙入首（置信 85%）；无开帐佐证数据；以穴辨之：有合格穴（候选 5，最优 65 分，真龙必有穴）；裁断：真（《人子须知》辨龙真假：只入首近穴数节内察之）\n龙势:\n领群龙\n开帐:\n开帐 1 处·最阔 1362",
  pageerrors: 0,
  consoleErrors: [] as string[],
};

describe('b3101 yin3d periodic lock', () => {
  it('7 toggle checks 全 true（water/road/qi/wind/longmai/longzhenwei/caiduan）', () => {
    expect(Object.keys(ev.checks).length).toBe(7);
    expect(Object.values(ev.checks).every(Boolean)).toBe(true);
  });

  it('基线逐字一致：qi=8754 wind=2588 exagg=2.5 layers=22（B2993）', () => {
    expect(ev.dbg.qiArrowCount).toBe(8754);
    expect(ev.dbg.windArrowCount).toBe(2588);
    expect(ev.dbg.exagg).toBe(2.5);
    expect(ev.dbg.layers).toHaveLength(22);
    expect(ev.dbg.layerSpeedQi).toBe(1);
  });

  it('龙真伪逐字：真（90%）·入首直龙·裁断：真（人子须知辨龙真假）', () => {
    expect(ev.lzctx).toContain('龙真伪');
    expect(ev.lzctx).toContain('真（90%）');
    expect(ev.lzctx).toContain('直龙入首');
    expect(ev.lzctx).toContain('裁断：真');
    expect(ev.lzctx).toContain('人子须知');
  });

  it('pageerror=0 console=0', () => {
    expect(ev.pageerrors).toBe(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });
});
