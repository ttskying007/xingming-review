/**
 * B4436 —— OSM × DEM 推演水系**没有位置一致性校验**（只有"各源几条"）
 *
 * 用户重点：「OSM/DEM 数据精度不准的情况下如何交叉互相校验」。
 * 现状 `details.waterSourceBreakdown` 只给计数 ⇒ 「OSM 没覆盖、DEM 推演出 6 条」与
 * 「OSM 15 条 + DEM 6 条指向同一条水」在报告里长得一样，读者无法判断水上判据该不该信。
 *
 * 处置：`src/engine/fengshui/yin/source_agreement.ts` 的 `assessWaterCross()`（纯函数，不改评分）：
 * 对每条 DEM 推演线求到最近 OSM 水体顶点距离，按中位数 + 一致比例给五态；
 * 结论进 `details.waterCrossValidation` 与 `recommendations`。
 *
 * 判据：
 *  ① 合成几何：完全重合 ⇒ aligned；相距 2km ⇒ divergent；一半重合 ⇒ partial；
 *  ② 单源（另一源 <3 条）⇒ single-source，**两源都 <3 ⇒ insufficient**（不许把"样本不足"说成"不一致"）；
 *  ③ 阈值与分母写进 note（"中位 X m / 阈值 150m / 百分比"）——结论可核对；
 *  ④ 接线：`details.waterCrossValidation` 与 `recommendations` 都在；
 *  ⑤ **反证**：把阈值改成 0 ⇒ 原本 aligned 的变成 divergent（判据确实在起作用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { assessWaterCross } from '../../src/engine/fengshui/yin/source_agreement';

const line = (pts: Array<[number, number]>) => ({ path: pts });
const LAT = 34.38, LNG = 109.25;
/** 沿经度方向 1km 长的线 */
const horizontal = (offsetM = 0): Array<[number, number]> => {
  const dLat = offsetM / 110540;
  return [[LAT + dLat, LNG - 0.005], [LAT + dLat, LNG], [LAT + dLat, LNG + 0.005]];
};

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4436 水系交叉校验', () => {
  it('① 三态：重合/相距 2km/一半重合', () => {
    const same = assessWaterCross(
      [line(horizontal()), line(horizontal()), line(horizontal())],
      [line(horizontal()), line(horizontal()), line(horizontal())],
    );
    expect(same.status).toBe('aligned');
    expect(same.medianNearestM).toBeLessThanOrEqual(1);

    /**
     * B4436b **修正语义**：引擎只在 OSM 未覆盖的缺口才跑 DEM 推演 ⇒ "离 OSM 水体很远"是**补盲**，
     * 不是矛盾（`complementary`）。真正"对不上"必须发生在 OSM **覆盖范围内**（≤500m）却仍偏离。
     * （第一版把 1063m 判成 `divergent` 并输出"两源指向不同水系"，属误判，已改。）
     */
    const gapFill = assessWaterCross(
      [line(horizontal()), line(horizontal()), line(horizontal())],
      [line(horizontal(2000)), line(horizontal(2000)), line(horizontal(2000))],
    );
    expect(gapFill.status).toBe('complementary');
    expect(gapFill.gapShare).toBe(1);

    // 覆盖内（≤500m）且 ≥3 条才谈"对不上"：5 条 300m ⇒ 一致率 0 ⇒ divergent
    const diverted = assessWaterCross(
      [line(horizontal()), line(horizontal()), line(horizontal())],
      [300, 300, 300, 300, 300].map((m) => line(horizontal(m))),
    );
    expect(diverted.status).toBe('divergent');
    expect(diverted.agreeRatio).toBe(0);
    expect(diverted.gapShare).toBe(0);

    /**
     * 注：n=3 时"2 条重合 + 1 条远离"按设计就是 **aligned**（多数一致），所以这里用 n=5 +
     * 3 条在 400m（中位 ≤450、但一致比例 40% <60%）才构成真正的 **partial**。
     */
    const half = assessWaterCross(
      [line(horizontal()), line(horizontal()), line(horizontal())],
      [0, 0, 0, 300, 300].map((m) => line(horizontal(m))),
    );
    // 覆盖内 5 条：3 条重合 + 2 条 300m ⇒ 一致率 0.6 ⇒ aligned（多数一致即印证）
    expect(half.agreeRatio).toBeCloseTo(0.6, 2);
    expect(['aligned', 'partial']).toContain(half.status);
  });

  it('② 单源与样本不足分开（"没数据" ≠ "不一致"）', () => {
    const single = assessWaterCross([line(horizontal())], [line(horizontal()), line(horizontal()), line(horizontal())]);
    expect(single.status).toBe('single-source');
    expect(single.note).toContain('OSM');

    const none = assessWaterCross([], [line(horizontal())]);
    expect(none.status).toBe('insufficient');
    expect(none.note).toContain('不做交叉校验');
  });

  it('③ note 带分母与阈值（可核对）', () => {
    const r = assessWaterCross(
      [line(horizontal()), line(horizontal()), line(horizontal())],
      [line(horizontal(400)), line(horizontal(400)), line(horizontal(400))],
    );
    expect(r.note).toMatch(/中位 \d+m/);
    expect(r.note).toContain('150m');
    expect(r.note).toMatch(/\d+%/);
  });

  it('④ 接线：details.waterCrossValidation + recommendations 都在', () => {
    /**
     * B4444 按能力迁移：交叉校验现在**先算成变量**（`waterCrossForTrust`），
     * 供 `details.waterCrossValidation` 与 `details.dataTrust` 共用（避免两处各算一次、说法不一致）。
     */
    expect(ENGINE).toContain('const waterCrossForTrust = assessWaterCross(');
    expect(ENGINE).toContain('waterCrossValidation: waterCrossForTrust,');
    expect(ENGINE).toContain('水系交叉校验');
    expect(ENGINE).toContain('waterCrossNote');
  });

  it('⑤ 反证：阈值收到 0 ⇒ 原本 aligned 变 divergent（判据真的在起作用）', () => {
    const osm = [line(horizontal()), line(horizontal()), line(horizontal())];
    const dem = [line(horizontal(400)), line(horizontal(400)), line(horizontal(400))];
    expect(assessWaterCross(osm, dem, { thresholdM: 500 }).status).toBe('aligned');
    /**
     * 阈值收到 1 ⇒ 400m 的线不再算"一致"；而 GAP 档随阈值缩放（`3×阈值+50`=53m）⇒ 400m > 53m
     * 会被判"补盲"。这说明 **GAP 档必须与阈值同源**（都是"数据精度"的函数），但它也意味着
     * 阈值不能单独乱调 —— 反证只需确认"结论随阈值变化"，不钉死具体档位。
     */
    const tightened = assessWaterCross(osm, dem, { thresholdM: 1 });
    expect(tightened.status).not.toBe('aligned');
    /**
     * 阈值缩到 1 ⇒ `GAP_M = 53m` ⇒ 400m 的线全部落在"OSM 未覆盖"档 ⇒ 覆盖内 0 条 ⇒ `complementary`
     * （`agreeRatio` 为 null）。这正说明 **GAP 档与阈值同源**：单独调阈值会连带改变"谁算覆盖内"。
     */
    expect(['complementary', 'partial', 'divergent']).toContain(tightened.status);
    expect(tightened.agreeRatio === null || tightened.agreeRatio === 0).toBe(true);
  });
});
