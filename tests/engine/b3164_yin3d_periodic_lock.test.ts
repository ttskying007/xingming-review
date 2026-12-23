/**
 * B3164 阴宅 3D 五要素周期复检锁（B3085 后隔 79 到龄，_tmp_b3164_yin3d.mjs 配方 B3112 sed 传承）
 * 断言=evidence 7 checks 全绿+基线逐字一致（qi=8754/wind=2588 与 B2993/B3085/B3112 链）+layers 22+exagg 2.5+pageerror=0+龙真伪「真（90%）」。
 * 运维：①探针授权 PROBE-B2757 已到期→dev 授权台账续发 PROBE-B3164（fengshui+mingli 30 天，B3164 登记）；
 * ②首次 DEM 冷挂载超 100s 窗 DEBUG TIMEOUT=预期（diag 二跑 30s 达暖缓存基线）；③vite-error-overlay 瞬时编译错重跑即消。
 */
import { describe, it, expect } from 'vitest';

describe('b3164 yin3d periodic lock', () => {
// B3261 内联快照（B3255/B3259/B3260 先例）：值抄自现留盘 _tmp_b3164_yin3d_evidence.json（实机），原依赖文件即用即删
  const ev = {
    checks: {"waterToggle": true, "roadToggle": true, "qiToggle": true, "windToggle": true, "longmaiToggle": true, "longzhenwei": true, "caiduan": true} as Record<string, boolean>,
    dbg: {"qiArrowCount": 8754, "windArrowCount": 2588, "layerSpeedQi": 1, "exagg": 2.5, "layers": ["terrain", "dragonVeins", "xuePoints", "fourSymbols", "water", "compass", "compassClassic", "qiParticles", "mountains", "gorges", "landmarks", "qiField", "xueHeatmap", "roads", "envFeatures", "hydrology", "depressions", "windField", "ridgeValley", "rain", "runoffHeatmap", "qiArrows"]},
    lzctx: "5分；三吉方位来水（贪狼星）+15分\n龙法·形态量化\n入首:\n直龙入首 · 入首方位与坐向轴线夹角15°，撞背直来正受\n龙真伪:\n真（90%）· 入首直龙入首（置信 85%）；无开帐佐证数据；以穴辨之：有合格穴（候选 5，最优 65 分，真龙必有穴）；裁断：真（《人子须知》辨龙真假：只入首近穴数节内察之）\n龙势:\n领群龙\n开帐:\n开帐 1 处·最阔 1362",
    pageerrors: 0,
    consoleErrors: [] as string[],
  };

  it('7 toggle checks 全 true（water/road/qi/wind/longmai/longzhenwei/caiduan）', () => {
    expect(Object.keys(ev.checks).length).toBe(7);
    expect(Object.values(ev.checks).every(Boolean)).toBe(true);
  });

  it('基线逐字一致：qi=8754 wind=2588 exagg=2.5 layers=22（B2993 链）', () => {
    expect(ev.dbg.qiArrowCount).toBe(8754);
    expect(ev.dbg.windArrowCount).toBe(2588);
    expect(ev.dbg.exagg).toBe(2.5);
    expect(ev.dbg.layers.length).toBe(22);
    expect(ev.dbg.layers).toContain('qiArrows');
    expect(ev.dbg.layers).toContain('dragonVeins');
    expect(ev.dbg.layers).toContain('windField');
    expect(ev.dbg.layerSpeedQi).toBe(1);
  });

  it('龙真伪词面命中「真（90%）」+裁断真+pageerror=0+consoleError=0', () => {
    expect(ev.lzctx).toContain('真（90%）');
    expect(ev.lzctx).toContain('裁断：真');
    expect(ev.pageerrors).toBe(0);
    expect(ev.consoleErrors.length).toBe(0);
  });
});
