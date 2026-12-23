/**
 * B3640 锁：同一贴图计划**不许重复合成**
 *
 * 实测（`localStorage.xmsy_perf_log='1'` 选装打点，阴宅实机，B3639 新增）：
 *   一次「点寻龙 → 切 3D」里 `卫星贴图` 被合成了 **3 次**：
 *     12 块 **10,478ms** → 36 块 **5,645ms** → 36 块 **12,390ms**（后两次计划完全相同）
 *   同期主线程长任务 44 个合计 **9.9s** —— 贴图合成与"取图/解码"互相抢资源，越抢越慢。
 *   顺带反证了我原本的猜测：`DEMStreams` 水文提取单次只要 **60–94ms**（4 次共 ~335ms），
 *   **不是**长任务来源（先量后改，省了一次无效优化）。
 *
 * 处置：计划签名（bbox 6 位小数 + zoom + 画布尺寸 + 配准偏移）不变且已有贴图 → 直接复用。
 * 偏移微调会改变签名 → 仍会重贴（B3630 的"毫秒级重贴"语义不变）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { satellitePlanSignature, buildSatellitePlan } from '../../src/engine/fengshui/yin/satellite_layout.ts';

const ROOT = process.cwd();
const ENG = fs.readFileSync(path.join(ROOT, 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');

const base = {
  zoom: 12,
  canvasW: 1792,
  canvasH: 1792,
  bbox: [109.24, 34.39, 109.32, 34.46] as [number, number, number, number],
  offsetMeters: null,
};

describe('B3640 贴图计划签名与复用', () => {
  it('锁1：签名对同输入稳定、对任一变化敏感（bbox/zoom/画布/偏移）', () => {
    expect(satellitePlanSignature(base)).toBe(satellitePlanSignature({ ...base }));
    expect(satellitePlanSignature(base)).not.toBe(satellitePlanSignature({ ...base, zoom: 13 }));
    expect(satellitePlanSignature(base)).not.toBe(satellitePlanSignature({ ...base, canvasW: 1024 }));
    expect(satellitePlanSignature(base)).not.toBe(
      satellitePlanSignature({ ...base, bbox: [109.24, 34.39, 109.33, 34.46] }),
    );
    // 配准偏移变化必须重贴（B3630 语义）
    expect(satellitePlanSignature(base)).not.toBe(
      satellitePlanSignature({ ...base, offsetMeters: { dx: 10, dy: 0 } }),
    );
    // 亚米级 bbox 抖动（6 位小数）也应区分——否则会复用到错位的贴图
    expect(satellitePlanSignature(base)).not.toBe(
      satellitePlanSignature({ ...base, bbox: [109.240001, 34.39, 109.32, 34.46] }),
    );
  });

  it('锁2：签名与真实计划同源（同一 bbox 两次 buildSatellitePlan 结果一致 → 签名一致）', () => {
    const a = buildSatellitePlan(base.bbox, { offsetMeters: null });
    const b = buildSatellitePlan(base.bbox, { offsetMeters: null });
    const sig = (p: typeof a) => satellitePlanSignature({ zoom: p.zoom, canvasW: p.canvasW, canvasH: p.canvasH, bbox: base.bbox, offsetMeters: null });
    expect(sig(a)).toBe(sig(b));
    // bbox 跨度 0.08° → 落在 13 档（>0.02 且 ≤0.1）；这里只验证两次构建一致，不猜档位
    expect(a.zoom).toBe(b.zoom);
  });

  it('锁3：引擎真的在做"同计划复用"（能力断言 + 反证不许每次都重合成）', () => {
    expect(ENG).toContain('satellitePlanSignature({');
    expect(ENG).toContain('private lastSatPlanKey');
    // 复用分支：命中签名且已有贴图 → 直接返回，不进合成
    const guardIdx = ENG.indexOf('planKey === this.lastSatPlanKey');
    expect(guardIdx).toBeGreaterThan(-1);
    expect(ENG.slice(guardIdx, guardIdx + 200)).toContain('return this.satTex');
    // 每条出图路径都必须记录签名（否则永远不复用）。
    // B3742/B3743 新增了"合成画布命中"这条更早的返回路径 → 断言改为数赋值次数，
    // 不再锁死在某一段 300 字符内（锁能力，不锁位置）。
    expect((ENG.match(/this\.lastSatPlanKey = planKey/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // 反证：不许在签名之前就创建画布/发请求（那样复用就白设了）
    const canvasIdx = ENG.indexOf("document.createElement('canvas')");
    expect(canvasIdx).toBeGreaterThan(guardIdx);
  });
});
